---
version: 3
created: 2026-12-15T17:40Z
updated: 2026-12-15T20:40Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: POC-CAND-03
status: implemented
approved: "2026-12-15"
approved-by: project owner
merge-authority: owner, given separately for each PR
delivered: "2026-12-15"
delivered-by: Claude Code under owner authority
pull-request: https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/26
merge-commit: c53e41d5e7abbf5df07c84cfc439b24f773f1145
language: en-GB
---

# POC-CAND-03: enforce authentication and authorisation in every service, and test it for real

Read the [workflow](../../README.md#development-workflow) and [backlog](../backlog.md).

**Recommendation.** Reopen the project for this one candidate. It fixes review finding R-01 and
all of finding R-03:

  - **Every service checks the bearer token with AuthN:**
    - AuthN logout;
    - both AuthZ services;
    - both User Profile services.
  - **AuthZ decides who is asking from the token and its own role records**, not from the
    request body.
  - **The User Profile services ask AuthZ before every write.** The `x-bypass-auth` header is
    removed.
  - **AuthN:**
    - publishes its real public key;
    - records the real user on logout;
    - makes refresh tokens with a secure random generator.
  - **Python AuthZ** stops allowing credentials alongside wildcard origins.
  - **The cross-service steps** call the services and check what they return.

R-02's remaining parts and R-04 go into the backlog as unauthorised candidates.

## Revision history

  - **Version 1**, 17:40Z, commit `d44bc18`, never approved. It covered R-01 and the User
    Profile part of R-03 only.
  - **Version 2**, 18:10Z, from the owner's answers on 15 December 2026:
    - D1: all of R-03;
    - D2: User Profile asks AuthZ;
    - D3: reads check the token only;
    - D4: two new profile scenarios;
    - D6: AuthZ takes identity from the token and its own role records;
    - D7: one implementation PR per service;
    - D8: scenarios plus probes;
    - D9: drop credentials from Python CORS.

    D2's role lookup is no longer needed, because AuthZ now finds the role itself (D6).
  - **Version 3**, 20:40Z: records the merges and the main CI and Pages runs in the Outcome.
    The approved design is unchanged.

## Goal and evidence

  - **Permission to reopen.** [Backlog v12](../backlog.md) has nothing outstanding. This item
    comes from the [Antigravity Gemini 4 review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
    of 13 December 2026, findings R-01 and R-03, both HIGH. Approving this plan adds it to the
    backlog as POC-CAND-03 and reopens the project for it only.
  - **R-01: what the test claims.** "Unauthorised profile mutation attempt across service
    boundary" ends "the User Profile API should reject the request with status 403". The step in
    `src/steps/integration.steps.ts` behind that line:
    - never calls the User Profile API;
    - only asserts that the number 403, read from the feature file, equals 403.

    In the same file:
    - "the AuthZ evaluation should result in {string}" is an empty function;
    - "the updated profile details should be persisted" is an empty function;
    - the audit step only checks that at least 3 audit events exist.
  - **What the User Profile services do.** Observed on 15 December 2026 in worktree
    `C:\_dev\GitHub\auth-plan` at `origin/main` `b4068b5`, Node 24.22.3, against
    `npm run start:sut`:

    | Request | Result |
    |---|---|
    | Bob logs in; AuthN `/auth/verify` on his token | 200, `user_id` `usr_bob_456` |
    | AuthZ `check-permission`: Bob, StandardUser, UPDATE UserProfile owned by `usr_alice_123` | 403, `DENIED` |
    | `PUT /profiles/usr_alice_123` with Bob's token | **200**, and Alice's name reads back as "Hacked by Bob" |
    | `PUT /profiles/usr_alice_123` with `Authorization: Bearer not-a-jwt` | **200** |
    | `DELETE /profiles/usr_alice_123` with only `x-bypass-auth: 1` | **204** |

    `UserProfileService.ts` (line 147) and `Program.cs` (lines 53 to 58) check only that an
    `Authorization` or `x-bypass-auth` header is not empty. The C# service was read, not run.
  - **The rest of R-03, read from the code at `b4068b5`:**

    | Service | File | What it does |
    |---|---|---|
    | AuthN JWKS | `AuthNService.ts` lines 142 to 155 | publishes `n` = base64url of the text `mock_rsa_modulus_2048`, not the signing key's modulus |
    | AuthN logout | `AuthNService.ts` lines 264 to 288 | accepts no token or any token; always returns 200; `SessionRevoked` hard-codes `usr_alice_123` |
    | AuthN refresh tokens | `AuthNService.ts`, login and refresh | `rfr_` + `Date.now()` + 6 characters of `Math.random()` |
    | Node AuthZ | `AuthZService.ts` lines 151 to 225 | never reads `Authorization`; decides on the body's `user_id` and `role` |
    | Python AuthZ | `main.py` lines 76 to 155 | the same; CORS sets `allow_origins=["*"]` with `allow_credentials=True` |

  - **What the contracts say.**
    - Every AuthZ and User Profile operation declares `bearerAuth`, a JWT issued by AuthN, and a
      401 response. AuthN logout declares `bearerAuth` and a 401 too. So the token checks bring
      the code into line with the contracts.
    - Two contract changes are needed:
      - `CheckPermissionRequest` in `authz-api_v1.yaml` requires `user_id` and `role`, and D6
        makes them optional;
      - PATCH in `userinfo-api_v1.yaml` lacks the 403 that PUT and DELETE have.
  - **The policy already exists.** In both AuthZ services:
    - a StandardUser may READ any profile, and may UPDATE or DELETE only their own;
    - a SecurityAdmin may do anything;
    - a Guest may only READ profiles.

    The seeded roles are:
    - `usr_alice_123`: SecurityAdmin;
    - `usr_bob_456`: StandardUser;
    - `usr_charlie_789`: Guest.
  - **Existing scenarios.**
    - In every AuthZ scenario, the role it declares is the role AuthZ holds for that user, so
      taking the role from AuthZ's records keeps their meaning.
    - Every profile write is the caller changing their own profile.
    - One setup step must change: "Alice evaluates an access decision for user {string} with
      role {string}" (audit logging) gives the actor no token. It will create one, as the other
      setup steps do.
  - **Required outcomes:**
    - on both servers, Bob's PUT to Alice's profile returns 403 and changes nothing;
    - every protected endpoint refuses a missing or forged token with 401;
    - the bypass header has no effect;
    - AuthZ refuses a request that claims a different user or role;
    - the JWKS key verifies a token AuthN issued;
    - logout records the token's own user;
    - recorded must-fail runs show the new checks failing against today's services.
  - **Out of scope:**
    - R-02's remaining parts, R-04's undeclared `js-yaml`, and POC-CAND-02;
    - the other review findings (R-05 to R-11);
    - the CI workflow files and the shared Screenplay library in `vendor/`.

## Design and sequence

**AuthN (Node, used by both servers):**
  - **JWKS:** export the real public key as a JWK (`publicKey.export({ format: 'jwk' })`), keep
    `kid`, `use` and `alg`.
  - **Logout:**
    - no valid bearer token returns 401 `INVALID_TOKEN`, and nothing is revoked;
    - otherwise, revoke the token and any refresh token sent;
    - `SessionRevoked` records the token's `sub`.
  - **Refresh tokens:** `rfr_` + `randomBytes(32).toString('base64url')`. The seeded test token
    `rfr_alice_valid_001` stays.

**AuthZ (Node `AuthZService.ts` and Python `main.py`):**
  - **Every `/authz/*` endpoint** needs a bearer token:
    - it is verified with AuthN `POST /auth/verify`, using `urllib` in Python, which is already
      imported, so no new dependency;
    - missing or not valid: 401;
    - AuthN unreachable: 503.
  - **`check-permission`:**
    - the user is the token's subject, and the role is AuthZ's first recorded role for that user;
    - if the body sends a `user_id` or `role` that differs, the answer is 403 `DENIED`, with a
      reason saying the claimed identity does not match;
    - a user with no role record gets 403 `DENIED`;
    - `user_id` and `role` become optional in the contract and the Python model.
  - **Python CORS:** `allow_credentials=False`, origins unchanged. Bearer tokens are sent in a
    header, not cookies.

**User Profile (Node `UserProfileService.ts` and C# `Program.cs`).** Every `/profiles/{user_id}`
request goes through one guard:
  1. **No bearer token:** 401 `UNAUTHENTICATED`. `x-bypass-auth` is no longer read.
  2. **Verify the token with AuthN.**
     - Not valid: 401 `INVALID_TOKEN`.
     - AuthN unreachable: 503, and nothing changes.
  3. **Reads** (GET) stop here (D3).
  4. **Writes** (PUT and PATCH as UPDATE, DELETE as DELETE):
     - call AuthZ `check-permission`, forwarding the caller's token, with the action,
       `resource` `UserProfile` and `resource_owner_id` = the path's `user_id`;
     - `DENIED`: 403 `FORBIDDEN`, with no change and no `ProfileUpdated` event;
     - `PERMITTED`: carry on as now.

The AuthN and AuthZ addresses become constructor or environment settings, defaulting to today's
ports. C# already posts its events to port 3001.

**Contracts:**
  - `authz-api_v1.yaml`: make `user_id` and `role` optional in `CheckPermissionRequest`, and
    describe the match rule;
  - `userinfo-api_v1.yaml`: add 403 to PATCH;
  - `npm run check:api-docs` re-checks the API reference built from them.

**Tests (D4 and D8).** 30 scenarios become 35.
  - **Cross-service:**
    - in the unauthorised scenario, the AuthZ step asserts the real decision;
    - Bob then sends `PUT /profiles/usr_alice_123` with his token;
    - the 403 step asserts the actual response;
    - a new step checks that Alice's profile still reads "Alice Smith";
    - in the authorised scenario, "persisted" reads the profile back;
    - the audit step checks for an `AuditRecordLogged` record for each of `UserAuthenticated`,
      `AccessDecisionLogged` and `ProfileUpdated`, each with actor `usr_alice_123`.
  - **New scenarios (5):**
    - profile PUT with a forged token returns 401;
    - profile DELETE with only `x-bypass-auth` returns 401;
    - logout without a token returns 401;
    - AuthZ `check-permission` without a token returns 401;
    - Bob's token claiming role SecurityAdmin returns 403 `DENIED`.
  - **Stronger existing scenarios, with new steps but no new scenarios:**
    - "Retrieve JWKS public verification keys" also checks that the published key verifies
      Alice's token signature;
    - "Alice terminates active session upon logout" also checks that `SessionRevoked` records
      `usr_alice_123` from her token.
  - **Recorded probes, not scenarios:**
    - Python AuthZ's CORS response headers;
    - two refresh tokens differ and carry 32 random bytes.
  - **Screenplay tasks** gain what the steps need, for example sending a raw `Authorization`
    header.

**Alternatives rejected:**
  - **An ownership check inside User Profile** copies the policy and stops a SecurityAdmin.
  - **Verifying JWTs locally from JWKS in each service:** C# and Python would need their own RSA
    code, and revocation would not apply. `/auth/verify` covers both.
  - **AuthZ keeps trusting the body's role:** a caller could claim SecurityAdmin.
  - **One implementation PR:** one large review across three languages.

**Risks:**
  - **AuthN becomes a dependency of every call.** If it is down, the other services answer 503.
    Both servers start AuthN first, and the 503 path is covered by code review, not a scenario.
  - **More audit events.** Each profile write now adds an `AccessDecisionLogged` event, so steps
    that search events by name may find a different one. Mitigation: match events by user and
    decision where it matters, and run the full suite on both servers.
  - **State leaking between scenarios.** A role change or a revoked token without `reset()`
    could refuse a later call. Mitigation: the existing reset hooks, and a full-suite run on both
    servers in each PR.
  - **Slower scenarios.** Each profile write makes up to three local HTTP calls. Run times are
    recorded.
  - **The contract change** to `CheckPermissionRequest` makes the schema looser, not stricter.
    Existing clients that send `user_id` and `role` keep working while those values match.
  - **Trust boundary:** User Profile and AuthZ trust AuthN, and User Profile trusts AuthZ, on
    fixed local addresses, as the architecture intends. No secrets or new dependencies.

**Delivery (D7).** Four PRs after the plan PR, stacked and merged in order:

| PR | Branch | Content |
|---|---|---|
| 1 | `fix/poc-cand-03-authn` | JWKS, logout, refresh tokens; the JWKS and logout steps and scenario |
| 2 | `fix/poc-cand-03-authz` | Node and Python AuthZ token identity, CORS, contract; the AuthZ scenarios and the audit setup step |
| 3 | `fix/poc-cand-03-userprofile` | Node and C# guard, bypass removal, PATCH 403; the R-01 steps and the profile scenarios |
| 4 | `docs/poc-cand-03-outcome` | merge commits and main CI, recorded after PRs 1 to 3 merge |

Each implementation PR has its own tests-first commit, fix commit and CI, and ends with
`verify` green on both servers.

**Ordered edits after approval:**
  1. Record the approval here, update the index and commit both on the plan branch.
  2. For each of PRs 1, 2 and 3, in order, each cut from the one before:
     - change only features, steps and Screenplay tasks;
     - run them against the current services on both servers, record which new checks fail,
       and commit;
     - then change the services and contracts;
     - run `npm run build`, `npm run test:unit`, `npm run verify` and `npm run check:api-docs`,
       plus the probes, on both servers.
  3. Reconcile the records in PR 3, as the last implementation PR:
     - backlog v13: POC-CAND-03 delivered;
     - unauthorised candidates for R-02's remaining parts and R-04's undeclared `js-yaml`;
     - R-04's `npm audit` part recorded as already clear, with 0 vulnerabilities on 15 December
       2026;
     - README, where it describes security behaviour or scenario counts;
     - CHANGELOG `[Unreleased]`, under "Fixed" and "Security";
     - this plan and the index;
     - an implementation log and a walkthrough.
  4. **Stop point.** Stop and present a revision if:
     - an existing scenario needs its meaning changed, not just its setup;
     - a polyglot service cannot reach AuthN or AuthZ;
     - CI on Node 20 or 22, Python 3.12 and .NET 9 behaves differently.

## Verification and rollback

  - **Locally, on Node 24.22.3 and .NET SDK 9.0.321, with a scratch Python environment:**
    - before each service change: the new checks fail against today's services, on both servers;
    - after PR 3:
      - `npm run build` exits 0;
      - `npm run test:unit` passes 7 of 7;
      - `npm run verify` exits 0, reporting 35 of 35 on both servers;
      - `npm run check:api-docs` passes.
    - **Probes, re-run against each server:**
      - Bob's PUT: 403, and Alice's name unchanged;
      - forged token on a profile write, a logout and an AuthZ check: 401 each;
      - bypass header only: 401;
      - Alice's own PUT: 200;
      - the JWKS key verifies a token;
      - Python AuthZ CORS headers;
      - refresh-token randomness.
  - **Not available locally:** Node 20 and 22, and Python 3.12. The CI matrix on each PR covers
    them.
  - **Rollback:** revert the PR merge commits, the newest first, then confirm Bob's PUT returns
    200 again. History is kept.

## Owner decisions (answered on 2026-12-15)

  - **D1 Scope:** all of R-03, as well as R-01.
  - **D2 How User Profile decides:** check the token with AuthN, then ask AuthZ on writes.
  - **D3 Reads:** check the token only.
  - **D4 Profile scenarios:** add the forged-token and bypass-header scenarios.
  - **D5 Merge authority:** the owner decides each merge separately.
  - **D6 AuthZ identity:**
    - the user comes from the token and the role from AuthZ's own records;
    - the body's `user_id` and `role` become optional, and must match if sent.
  - **D7 Delivery:** one implementation PR per service (AuthN, AuthZ, User Profile), stacked,
    then a record PR.
  - **D8 Proving the other R-03 fixes:** scenarios for what a client sees, and recorded probes
    for CORS and refresh-token randomness.
  - **D9 Python CORS:** set `allow_credentials` off and keep the wildcard origins.

## Owner authorisation

  - **Decision:** the project owner approved this plan, version 2, on 2026-12-15 at 18:12Z, in
    the working session ("Approve v2").
  - **Scope approved:** D1 to D9 as recorded above.
  - **Reopening:** this approval reopens the project for POC-CAND-03 only.
  - **Not covered:** merge authority. The owner gives it separately for each PR.

## Outcome

- **Implementation, 2026-12-15:** three stacked branches, each with tests first:

  | Branch | Tests | Fix | Before the fix, both servers |
  |---|---|---|---|
  | `fix/poc-cand-03-authn` | `a421012` | `3ef441a` | 32 scenarios, 3 failed |
  | `fix/poc-cand-03-authz` | `8459b4e` | `419104c` | 34 scenarios, 2 failed |
  | `fix/poc-cand-03-userprofile` | `b03b5df` | `6f3f84f` | 36 scenarios, 3 failed |

  After the last fix, `verify` reports 36 of 36 on both servers, and the probes give 403 for Bob's writes to Alice's profile and 401 for forged tokens and the bypass header. See the [implementation log](../implementation-logs/2026-12-15_poc-cand-03-enforce-profile-authorisation.md) and [walkthrough](../walkthroughs/2026-12-15_poc-cand-03-enforce-profile-authorisation.md).
- **Differences from the plan:**
  - 36 scenarios, not 35: Bob's logout scenario was added, because the hard-coded `usr_alice_123` would pass a check on Alice's logout.
  - The User Profile services call AuthZ at `127.0.0.1:3002` by default. On this host, `localhost` costs about 2 seconds per call to Python AuthZ, which listens on IPv4 only.
  - R-04's undeclared `js-yaml` is already in POC-CAND-02, so only R-02's remaining parts became a new candidate (POC-CAND-04).
- **Still to record (version 2):** the PRs, their CI, the merges and main CI.
- **Merges, 2026-12-15 (version 3):** the owner authorised them ("Merge all once green").
  Each PR passed CI on Node 20 and 22 first, and each was merged with `--match-head-commit`,
  in stack order:

  | PR | Head | Merge commit | Merged (UTC) |
  |---|---|---|---|
  | [PR 23](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/23), plan | `014c18d` | `a05dc97` | 18:54:37 |
  | [PR 24](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/24), AuthN | `3ef441a` | `5a826b9` | 18:54:45 |
  | [PR 25](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/25), AuthZ | `419104c` | `f5cd2dd` | 18:54:52 |
  | [PR 26](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/26), User Profile and records | `44ad197` | `c53e41d` | 18:55:00 |

  All four heads are ancestors of `origin/main`.
- **Main CI:** [run 49620742862](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49620742862) at `c53e41d` passed. On
  Node 20 and 22, its log reports "36 of 36 declared BDD scenarios passed" against the
  Node.js server and against the polyglot server, then "VERIFICATION PASSED".
- **Pages:** [run 49620742541](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49620742541) deployed the API reference.
  The Pages runs for `5a826b9` and `f5cd2dd` were cancelled by the newer pushes; their CI
  runs passed.
- **Remaining:** none for POC-CAND-03. POC-CAND-02 and POC-CAND-04, and the review's other
  findings, are not authorised.
