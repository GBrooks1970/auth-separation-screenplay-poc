# Implementation log for enforcing authentication and authorisation in every service

**Date:** 2026-12-15

**Session Goal:** Make every service verify bearer tokens with AuthN, make AuthZ take identity
from the token, make the User Profile API ask AuthZ before every write, fix the rest of review
finding R-03, and make the cross-service scenario assert real behaviour (R-01).

**Backlog Items:** [POC-CAND-03](../backlog.md#maintenance)

**Git Branches / Commits** (stacked, each cut from the one before):

| PR branch | Tests first | Fix |
|---|---|---|
| `fix/poc-cand-03-authn` | `a421012` | `3ef441a` |
| `fix/poc-cand-03-authz` | `8459b4e` | `419104c` |
| `fix/poc-cand-03-userprofile` | `b03b5df` | `6f3f84f`, plus the records commit |

## 1. Summary of work done

The owner approved [plan v2](../implementation-plans/2026-12-15_poc-cand-03-enforce-profile-authorisation.md)
("Approve v2") at 18:12Z, with D1 to D9 as recorded in the plan. The approval and index were
committed as `014c18d` on `docs/poc-cand-03-plan` before implementation. The base was
`origin/main` `b4068b5`.

  - **AuthN (`src/sut/authn/AuthNService.ts`):**
    - JWKS publishes the signing key's real `n` and `e`, from `createPublicKey(publicKey).export({ format: 'jwk' })`;
    - logout returns 401 `INVALID_TOKEN` without a valid token, and revokes the token. It
      removes a refresh token only if that token belongs to the caller. `SessionRevoked`
      records the token's `sub`;
    - refresh tokens are `rfr_` + `randomBytes(32).toString('base64url')`.
  - **AuthZ (`src/sut/authz/AuthZService.ts`, `sut-polyglot/python-authz/app/main.py` and `models.py`):**
    - every `/authz/*` endpoint verifies the bearer token with AuthN `/auth/verify`. The answer
      is 401 if the token is missing or not valid, and 503 if AuthN cannot be reached. Python
      uses `urllib`, so there is no new dependency;
    - `check-permission` uses the token's subject and the first role AuthZ records for it. A
      claimed `user_id` or `role` that differs, or no role record, gives 403 `DENIED` with a
      reason;
    - `user_id` and `role` are optional in `PermissionCheckRequest` (contract and Pydantic model);
    - Python CORS sets `allow_credentials=False`, with origins unchanged.
  - **User Profile (`src/sut/userinfo/UserProfileService.ts`, `sut-polyglot/dotnet-userinfo/Program.cs`):**
    - one guard on GET, PUT, PATCH and DELETE:
      - no bearer token: 401 `UNAUTHENTICATED`;
      - the token is verified with AuthN: 401 `INVALID_TOKEN` if not valid, 503 if AuthN is
        unreachable;
      - writes then call AuthZ `check-permission` with the caller's token, the action (UPDATE,
        or DELETE) and `resource_owner_id`. DENIED gives 403 `FORBIDDEN`;
    - `x-bypass-auth` is no longer read;
    - AuthN and AuthZ addresses come from `AUTHN_URL` and `AUTHZ_URL`. They default to
      `http://localhost:3001` and `http://127.0.0.1:3002`;
    - the contract gains 403 on PATCH.
  - **Tests and Screenplay:**
    - the cross-service steps now call the services. They assert the AuthZ decision, send
      Bob's PUT, assert the actual status, read Alice's profile back, check that the profile
      was saved, and check the audit records by event name and actor;
    - new scenarios:
      - forged token on a profile PUT;
      - bypass header only;
      - logout without a token;
      - Bob's logout recorded against `usr_bob_456`;
      - AuthZ without a token;
      - a false SecurityAdmin claim;
    - the JWKS scenario verifies a real token's signature with the published key. Alice's
      logout scenario checks the recorded user;
    - `CheckPermission` sends `user_id` and `role` only when the scenario sets them. The
      audit-logging setup step now gives Alice a token. `DeleteProfile` can send only given
      headers.
  - **Differences from the plan:**
    - **36 scenarios, not 35.** Bob's logout scenario was added because the hard-coded
      `usr_alice_123` in `SessionRevoked` would have passed a check on Alice's logout. The
      plan's "stronger existing scenario" step on Alice's logout is there as well.
    - **127.0.0.1 for AuthZ.** On this host, `localhost` costs about 2 seconds per call to
      Python AuthZ, which listens on IPv4 only. Measured: 132 ms at 127.0.0.1, against
      2051 ms at localhost. So the User Profile services default to `127.0.0.1:3002`.
    - **R-04's undeclared `js-yaml`** is already part of POC-CAND-02, so no new candidate was
      added for it. R-02's remaining parts are POC-CAND-04.

## 2. Validation and verification evidence

Environment:
  - worktree `C:\_dev\GitHub\auth-plan`;
  - Node 24.22.3;
  - .NET SDK 9.0.321 (10.0.405 also installed);
  - Python 3.14.10 in a scratch virtual environment with FastAPI 0.168.1, uvicorn 0.57.0 and
    Pydantic 2.14.4.

**Baseline at `b4068b5`:** `node scripts/verify.mjs` exited 0 in 11 s. It reported 30 scenarios
and 135 steps passed on each server.

**Probes before the fix** (`npm run start:sut`, Node):

| Request | Result |
|---|---|
| AuthZ: Bob, StandardUser, UPDATE UserProfile owned by `usr_alice_123` | 403 `DENIED` |
| `PUT /profiles/usr_alice_123` with Bob's token | 200; Alice's name read back "Hacked by Bob" |
| PUT with `Bearer not-a-jwt` | 200 |
| DELETE with only `x-bypass-auth: 1` | 204 |

**Must-fail runs** (`npm run test:bdd` and `npm run test:polyglot`, after each tests-first
commit, against the services before that PR's fix):

| PR | Scenarios | Failed (identical on both servers) |
|---|---|---|
| AuthN | 32 (3 failed, 29 passed) | Bob's logout recorded `usr_alice_123`; logout without a token got 200, expected 401; "The published JWKS key does not verify the token signature" |
| AuthZ | 34 (2 failed, 32 passed) | no token got 400 on Node and 422 on Python, expected 401; Bob claiming SecurityAdmin got 200, expected 403 |
| User Profile | 36 (3 failed, 33 passed) | Bob's PUT got 200, expected 403; forged token got 200, expected 401; bypass header got 204, expected 401 |

**After each fix:** `node scripts/verify.mjs` exited 0:
  - AuthN: 32 of 32 on both servers, 9 s;
  - AuthZ: 34 of 34 on both servers, 9 s;
  - User Profile: 36 of 36 on both servers (163 steps each), 9 s;
  - also after the User Profile fix: `npm run build` (TypeScript and `dotnet build`, 0
    warnings, 0 errors), `npm run test:unit` (7 of 7) and `npm run check:api-docs` ("PASS
    (deterministic, 4 contracts covered, self-contained; 75002 bytes)").

**Probes after the fixes:**
  - **AuthN:**
    - three refresh tokens were all different, each 47 characters and 32 decoded bytes;
    - the JWKS `n` is 342 characters, with `e` `AQAB`;
    - logout with `Bearer not-a-jwt` gives 401 `INVALID_TOKEN`.
  - **Python AuthZ, polyglot, at 127.0.0.1:3002:**
    - the CORS preflight from `http://example.test` gives `access-control-allow-origin: *` and
      no `access-control-allow-credentials` header;
    - no token gives 401 `UNAUTHENTICATED`, and a forged token gives 401 `INVALID_TOKEN`;
    - Bob claiming SecurityAdmin gives 403, with "Claimed role SecurityAdmin does not match
      the recorded role StandardUser";
    - Bob updating Alice's profile gives 403 DENIED, and Bob updating his own gives 200
      PERMITTED.
  - **User Profile, the same on Node and on polyglot C#:**

    | Request | Result |
    |---|---|
    | Bob PUT, PATCH or DELETE on Alice's profile | 403 `FORBIDDEN`, "StandardUser cannot modify profile owned by another user (usr_alice_123)" |
    | Alice's name after Bob's PUT | "Alice Smith" |
    | PUT with a forged token | 401 `INVALID_TOKEN` |
    | DELETE with only `x-bypass-auth` | 401 `UNAUTHENTICATED` |
    | Alice PUT on her own profile | 200 |
    | Alice (SecurityAdmin) PATCH on Bob's profile | 200 |
    | Bob GET on Alice's profile | 200 (reads need only a valid token) |

**Not run locally:** Node 20 and 22, Python 3.12. The CI matrix on each PR covers them.

**Clean-up:** every server started for the probes was stopped. No process was left listening on
ports 3001 to 3003.

## 3. Status

Implemented on the three branches. The PRs, their CI and the merges are still to come, and each
merge needs the owner's authority.

**Update, 2026-12-15 20:40Z:** the owner authorised the merges. PRs 23 to 26 passed CI on Node
20 and 22 and merged in stack order between 18:54:37Z and 18:55:00Z; the last merge is
`c53e41d`. On main, CI run 49620742862 reported 36 of 36 on both servers on Node 20 and 22, and
Pages run 49620742541 deployed. The [plan's Outcome](../implementation-plans/2026-12-15_poc-cand-03-enforce-profile-authorisation.md#outcome)
has the merge table.
