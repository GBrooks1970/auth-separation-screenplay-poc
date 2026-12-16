# Walkthrough — POC-CAND-06: both AuthZ servers give the contract's error responses

## Executive Summary

The project claims the Node and polyglot servers behave the same. At `b07217c`, for a bad
permission check, they did not, and neither followed `specs/authz-api_v1.yaml`:

  - Python AuthZ answered every malformed check with FastAPI's 422 and `{"detail": …}`, even
    from a caller with no token, and an unknown user's roles with `{"detail": …}`.
  - Node AuthZ permitted the made-up action `PURGE` for a SecurityAdmin (200), and answered the
    made-up role `Wizard` with 403.
  - None of the 39 scenarios sent a bad check or asked for an unknown user.

Now:
  - **Python AuthZ** checks the token first, then returns 400 `ValidationError` or 404
    `ErrorResponse` (`NOT_FOUND`).
  - **Node AuthZ** refuses an action or role outside the contract with 400.

The results:
  - **Tests first:** five new scenarios failed before the fix: 2 on the Node server, 5 on the
    polyglot server.
  - **The full gate:** `npm run verify` passes with 44 of 44 scenarios on both servers (39
    before).
  - **Approval:** the owner approved plan v1, with D1 to D4, on 2026-12-16.

## 1. Changes Implemented

**Python AuthZ** — [`app/main.py`](../../sut-polyglot/python-authz/app/main.py)
- The permission check authenticates before it reads and validates the body.
- Validation errors and HTTP errors use the contract's bodies.
- The generated `/docs` keeps the request schema.

**Node AuthZ** — [`AuthZService.ts`](../../src/sut/authz/AuthZService.ts)
- `action` and `role` are checked against the contract's lists before policy evaluation.

**Tests** — `features/authz/permissions.feature`, `features/authz/dynamic-policy.feature`, `src/steps/authz.steps.ts`
- Four permission-check scenarios: no action, `PURGE`, `Wizard`, and no token with no action.
- One roles scenario: an unknown user gets 404 `NOT_FOUND`.

## 2. Verification Results

| Check | Result |
|---|---|
| Baseline at `b07217c` (main CI) | 39 of 39 on both servers |
| Probe before the fix | Python 422 on six requests; Node 200 for `PURGE`, 403 for `Wizard` |
| Tests before the fix | Node 44 scenarios, 2 failed; polyglot 44 scenarios, 5 failed |
| `verify` after the fix | exit 0, 44 of 44 and 202 steps on both servers |
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run test:unit` | 7 of 7 |
| `npm run check:api-docs` | PASS, 4 contracts, 75161 bytes |
| Probe after the fix | same status and body shape on both servers for every request |

The [implementation log](../implementation-logs/2026-12-16_poc-cand-06-authz-contract-error-responses.md)
has the exact commands, environment and output.

## 3. Not covered here

- Node 20 and 22 and Python 3.12 run in CI, not locally.
- For a body that is not JSON, Node names the field `action` and Python names `body`.
- The error `message` texts still differ between servers.
- The rest of R-05 (the top-level `theme` field, PUT creating missing profiles, the email
  check, the PATCH 403 in the User Profile contract) is outside this item.
