"""FastAPI Reference Service for Authorisation API (AuthZ).

Implements OpenAPI 3.1 specification at specs/authz-api_v1.yaml.
"""

import hmac
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple
from fastapi import FastAPI, HTTPException, Request, Response, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException
from .models import (
    CheckPermissionRequest,
    CheckPermissionResponse,
    UserRolesResponse,
    PermissionsCatalogResponse,
    UserRole
)
from .policy import evaluate_policy

app = FastAPI(
    title="Authorisation API (AuthZ) — Python FastAPI Reference Implementation",
    description="Fine-grained policy evaluation engine implementing RBAC and ABAC dynamic access controls.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    # Bearer tokens travel in the Authorization header, not cookies, so no
    # credentialed cross-origin requests are needed. Browsers reject a
    # wildcard origin combined with credentials.
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

INITIAL_ROLES: Dict[str, Dict[str, List[str]]] = {
    "usr_alice_123": {
        "roles": ["SecurityAdmin"],
        "permissions": [
            "UserRole:UPDATE",
            "UserRole:CREATE",
            "SecurityPolicy:READ",
            "SecurityPolicy:UPDATE",
            "UserProfile:READ",
            "UserProfile:UPDATE"
        ]
    },
    "usr_bob_456": {
        "roles": ["StandardUser"],
        "permissions": ["UserProfile:READ", "UserProfile:UPDATE"]
    },
    "usr_charlie_789": {
        "roles": ["Guest"],
        "permissions": ["UserProfile:READ"]
    }
}

user_roles: Dict[str, Dict[str, List[str]]] = dict(INITIAL_ROLES)

def inline_schema(model) -> dict:
    """Returns a model's JSON schema with its $defs inlined, for an operation's request body."""
    schema = model.model_json_schema()
    definitions = schema.pop("$defs", {})

    def resolve(node):
        if isinstance(node, dict):
            ref = node.get("$ref", "")
            if ref.startswith("#/$defs/"):
                return resolve(definitions[ref.split("/")[-1]])
            return {key: resolve(value) for key, value in node.items()}
        if isinstance(node, list):
            return [resolve(item) for item in node]
        return node

    return resolve(schema)


ERROR_CODES = {
    status.HTTP_404_NOT_FOUND: "NOT_FOUND",
    status.HTTP_405_METHOD_NOT_ALLOWED: "METHOD_NOT_ALLOWED",
}


def validation_failed(errors: List[dict]) -> JSONResponse:
    """Builds the contract's 400 ValidationError body from Pydantic or FastAPI errors."""
    details = []
    for error in errors:
        # Name the top-level request property; FastAPI prefixes its locations with "body".
        location = [part for part in error.get("loc", ()) if part != "body"]
        field = str(location[0]) if location else "body"
        details.append({"field": field, "message": error.get("msg", "Invalid value")})
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"error": "Validation failed", "details": details},
    )


@app.exception_handler(RequestValidationError)
async def request_validation_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    return validation_failed(list(exc.errors()))


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
    code = ERROR_CODES.get(exc.status_code, f"HTTP_{exc.status_code}")
    message = exc.detail if isinstance(exc.detail, str) and exc.detail else "Request failed"
    return JSONResponse(
        status_code=exc.status_code,
        content={"code": code, "message": message},
        headers=getattr(exc, "headers", None),
    )

AUTHN_URL = os.environ.get("AUTHN_URL", "http://localhost:3001")


def authenticate(request: Request) -> Tuple[Optional[str], Optional[JSONResponse]]:
    """Verifies the caller's bearer token with AuthN.

    Returns the token's subject, or the error response to send.
    """
    header = request.headers.get("authorization", "")
    token = header[len("Bearer "):].strip() if header.startswith("Bearer ") else ""
    if not token:
        return None, JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"code": "UNAUTHENTICATED", "message": "A bearer access token is required"},
        )
    verify_request = urllib.request.Request(
        f"{AUTHN_URL}/auth/verify",
        data=json.dumps({"token": token}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(verify_request, timeout=2.0) as verify_response:
            verified = json.loads(verify_response.read().decode("utf-8"))
    except urllib.error.HTTPError:
        return None, JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"code": "INVALID_TOKEN", "message": "Invalid, expired or revoked token"},
        )
    except Exception:
        return None, JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"code": "AUTHN_UNAVAILABLE", "message": "The AuthN service could not be reached"},
        )
    subject = verified.get("user_id")
    if not subject:
        return None, JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"code": "INVALID_TOKEN", "message": "Token has no subject"},
        )
    return subject, None


def emit_event(channel: str, name: str, payload: dict):
    """Dispatches domain event to centralised event broker."""
    headers = {"Content-Type": "application/json"}
    control_token = os.environ.get("INTERNAL_CONTROL_TOKEN", "")
    if control_token:
        headers["X-Internal-Test-Token"] = control_token
    try:
        req = urllib.request.Request(
            f"{AUTHN_URL}/events",
            data=json.dumps({"channel": channel, "name": name, "payload": payload}).encode("utf-8"),
            headers=headers
        )
        with urllib.request.urlopen(req, timeout=2.0) as resp:
            if resp.status >= 300:
                print(
                    f"[authz-python] Event bridge rejected {name} on {channel} with HTTP {resp.status}",
                    file=sys.stderr,
                    flush=True,
                )
    except Exception as exc:
        print(
            f"[authz-python] Failed to emit event {name} on {channel}: {exc}",
            file=sys.stderr,
            flush=True,
        )


@app.post(
    "/authz/check-permission",
    response_model=CheckPermissionResponse,
    summary="Evaluate access control policy",
    responses={
        200: {"description": "Access is permitted"},
        403: {"description": "Access is denied by security policy"},
        400: {"description": "Validation failed"}
    },
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {"application/json": {"schema": inline_schema(CheckPermissionRequest)}},
        }
    },
)
async def check_permission(http_request: Request, response: Response):
    # The token is checked before the body, so an anonymous caller gets 401 whatever it sends.
    caller_id, error = await run_in_threadpool(authenticate, http_request)
    if error:
        return error

    try:
        body = await http_request.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        return validation_failed([{"loc": (), "msg": "The request body must be a JSON object"}])
    try:
        request = CheckPermissionRequest.model_validate(body)
    except ValidationError as exc:
        return validation_failed(list(exc.errors()))

    return await run_in_threadpool(evaluate_check, caller_id, request, response)


def evaluate_check(caller_id: str, request: CheckPermissionRequest, response: Response):
    # The subject is the token's user; the role is AuthZ's own record for that user.
    mapping = user_roles.get(caller_id)
    recorded_role = UserRole(mapping["roles"][0]) if mapping and mapping["roles"] else None

    if request.user_id and request.user_id != caller_id:
        permitted, reason = False, f"Claimed user ID {request.user_id} does not match the token subject {caller_id}"
    elif recorded_role is None:
        permitted, reason = False, f"No role is recorded for user {caller_id}"
    elif request.role and request.role != recorded_role:
        permitted, reason = False, (
            f"Claimed role {request.role.value} does not match the recorded role {recorded_role.value}"
        )
    else:
        permitted, reason = evaluate_policy(
            user_id=caller_id,
            role=recorded_role,
            action=request.action,
            resource=request.resource,
            resource_owner_id=request.resource_owner_id
        )

    decision = "PERMITTED" if permitted else "DENIED"
    evaluated_at = datetime.now(timezone.utc).isoformat()

    # Emit domain event to broker
    emit_event(
        channel="authz.events",
        name="AccessDecisionLogged",
        payload={
            "event_id": f"evt_authz_{int(datetime.now().timestamp() * 1000)}",
            "user_id": caller_id,
            "role": (recorded_role or request.role).value if (recorded_role or request.role) else "none",
            "action": request.action.value,
            "resource": request.resource,
            "decision": decision,
            "timestamp": evaluated_at
        }
    )

    if not permitted:
        response.status_code = status.HTTP_403_FORBIDDEN

    return CheckPermissionResponse(
        decision=decision,
        user_id=caller_id,
        action=request.action,
        resource=request.resource,
        reason=reason,
        evaluated_at=evaluated_at
    )


@app.get(
    "/authz/roles/{user_id}",
    response_model=UserRolesResponse,
    summary="Query assigned roles for a subject"
)
def get_user_roles(user_id: str, http_request: Request):
    _, error = authenticate(http_request)
    if error:
        return error
    mapping = user_roles.get(user_id)
    if not mapping:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No role assignment found for user ID {user_id}"
        )
    return UserRolesResponse(
        user_id=user_id,
        roles=mapping["roles"],
        permissions=mapping["permissions"]
    )


@app.get(
    "/authz/permissions",
    response_model=PermissionsCatalogResponse,
    summary="List available roles and permissions"
)
def get_permissions_catalog(http_request: Request):
    _, error = authenticate(http_request)
    if error:
        return error
    return PermissionsCatalogResponse(
        roles=["SecurityAdmin", "StandardUser", "Auditor", "Guest"],
        actions=["CREATE", "READ", "UPDATE", "DELETE"],
        resources=["UserRole", "SecurityPolicy", "UserProfile", "AuditLog"]
    )


@app.post("/internal/reset", summary="Reset in-memory state for test isolation")
def reset_state(http_request: Request):
    expected_token = os.environ.get("INTERNAL_CONTROL_TOKEN", "")
    provided_token = http_request.headers.get("x-internal-test-token", "")
    if not expected_token or not provided_token or not hmac.compare_digest(provided_token, expected_token):
        return JSONResponse(
            status_code=status.HTTP_403_FORBIDDEN,
            content={"code": "FORBIDDEN", "message": "Valid X-Internal-Test-Token header is required"},
        )
    global user_roles
    user_roles = dict(INITIAL_ROLES)
    return {"status": "reset", "service": "authz-python"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=3002)
