# Walkthrough — POC-CAND-03: every service enforces authentication and authorisation

## Executive Summary

The repository demonstrates authentication and authorisation as separate services, but at
`b4068b5` none of them enforced it:

  - With his own token, Bob overwrote Alice's profile (200), even though AuthZ said DENIED.
  - A junk token got 200, and an undocumented `x-bypass-auth` header alone deleted a profile.
  - The scenario that claimed a 403 never called the User Profile API. It compared the number
    403 with itself.
  - AuthZ trusted the role in the request; JWKS published a fake key; logout needed no token
    and always recorded Alice; refresh tokens used `Math.random()`.

Now:
  - **AuthN** verifies every protected call, publishes its real key, records the real user on
    logout, and makes refresh tokens from 32 secure random bytes.
  - **AuthZ** takes the user from the token and the role from its own records.
  - **The User Profile API** asks AuthZ before every write.

The results:
  - **Tests first:** each of the three PRs began with tests that failed against the services
    before its fix: 3, 2 and 3 failures, the same on both servers.
  - **The full gate:** `npm run verify` passes with 36 of 36 scenarios on the Node.js and
    polyglot servers (30 before).
  - **Approval:** the owner approved plan v2, with D1 to D9, on 2026-12-15.

## 1. Changes Implemented

**AuthN** — [`src/sut/authn/AuthNService.ts`](../../src/sut/authn/AuthNService.ts)
- JWKS exports the real public key as a JWK.
- Logout requires a valid token (401 otherwise) and records the token's `sub` in `SessionRevoked`.
- Refresh tokens come from `randomBytes(32)`.

**AuthZ** — [`src/sut/authz/AuthZService.ts`](../../src/sut/authz/AuthZService.ts), [`sut-polyglot/python-authz/app/main.py`](../../sut-polyglot/python-authz/app/main.py)
- Every `/authz/*` endpoint verifies the bearer token with AuthN.
- `check-permission` uses the token's subject and AuthZ's recorded role. It denies a claimed
  `user_id` or `role` that differs.
- Python CORS no longer allows credentials with wildcard origins.

**User Profile** — [`src/sut/userinfo/UserProfileService.ts`](../../src/sut/userinfo/UserProfileService.ts), [`sut-polyglot/dotnet-userinfo/Program.cs`](../../sut-polyglot/dotnet-userinfo/Program.cs)
- One guard checks the token with AuthN, then on writes asks AuthZ with the caller's token.
  DENIED returns 403 and changes nothing.
- `x-bypass-auth` is removed.

**Contracts** — [`specs/authz-api_v1.yaml`](../../specs/authz-api_v1.yaml), [`specs/userinfo-api_v1.yaml`](../../specs/userinfo-api_v1.yaml)
- `user_id` and `role` are optional claims, which must match if sent.
- PATCH gains its 403 response.

**Tests** — `features/`, `src/steps/`, `src/screenplay/tasks/`
- The cross-service steps call the services and assert the decision, the status, the saved
  profile and the audit records.
- Six new scenarios, and stronger JWKS and logout checks.

## 2. Verification Results

| Check | Result |
|---|---|
| Baseline `verify` at `b4068b5` | exit 0, 30 of 30 on both servers |
| AuthN tests before the fix | 32 scenarios, 3 failed, on both servers |
| AuthZ tests before the fix | 34 scenarios, 2 failed, on both servers |
| User Profile tests before the fix | 36 scenarios, 3 failed, on both servers |
| `verify` after all fixes | exit 0, 36 of 36 and 163 steps on Node.js and polyglot, 9 s |
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run test:unit` | 7 of 7 |
| `npm run check:api-docs` | PASS, 4 contracts, 75002 bytes |
| Bob's PUT, PATCH, DELETE on Alice (Node and C#) | 403 each; Alice's name unchanged |
| Forged token / bypass header (Node and C#) | 401 / 401 |
| Alice's own PUT; Alice (SecurityAdmin) PATCH on Bob | 200 / 200 |

The [implementation log](../implementation-logs/2026-12-15_poc-cand-03-enforce-profile-authorisation.md)
has the exact commands, environment and output.

## 3. Not covered here

- Node 20 and 22 and Python 3.12 run in CI, not locally.
- The rest of the review's findings are outside this item. R-02's remaining parts are
  POC-CAND-04, and R-04's undeclared `js-yaml` is part of POC-CAND-02.
