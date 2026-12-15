---
version: 1
created: 2026-12-15T17:40Z
updated: 2026-12-15T17:40Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: POC-CAND-03
status: proposed
merge-authority: owner, given separately for each PR
language: en-GB
---

# POC-CAND-03: make the User Profile API enforce the AuthZ decision, and test it for real

Read the [workflow](../../README.md#development-workflow) and [backlog](../backlog.md).

**Recommendation.** Reopen the project for this one candidate:

  - Both User Profile services, Node and C#, should verify the bearer token with AuthN, and ask
    AuthZ before every write.
  - Remove the `x-bypass-auth` header.
  - Replace the empty and self-confirming steps in `cross-service-flow.feature` with steps that
    call the services and check what they return.

This covers review finding R-01, and the User Profile part of R-03. The rest of R-03, and R-02
and R-04, go into the backlog as unauthorised candidates.

## Goal and evidence

  - **Permission to reopen.** [Backlog v12](../backlog.md) has nothing outstanding. This item is
    new, from the [Antigravity Gemini 4 review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
    of 13 December 2026, findings R-01 and R-03, both HIGH. Approving this plan adds it to the
    backlog as POC-CAND-03 and reopens the project for it only.
  - **What the test claims.** "Unauthorised profile mutation attempt across service boundary"
    ends "the User Profile API should reject the request with status 403". The step in
    `src/steps/integration.steps.ts` behind that line:
    - never calls the User Profile API;
    - only asserts that the number 403, read from the feature file, equals 403.

    In the same file:
    - "the AuthZ evaluation should result in {string}" is an empty function;
    - "the updated profile details should be persisted" is an empty function;
    - the audit step only checks that at least 3 audit events exist.
  - **What the services do.** Observed on 15 December 2026 in worktree `C:\_dev\GitHub\auth-plan`
    at `origin/main` `b4068b5`, Node 24.22.3, against `npm run start:sut`:

    | Request | Result |
    |---|---|
    | Bob logs in; AuthN `/auth/verify` on his token | 200, `user_id` `usr_bob_456` |
    | AuthZ `check-permission`: Bob, StandardUser, UPDATE UserProfile owned by `usr_alice_123` | 403, `DENIED` |
    | `PUT /profiles/usr_alice_123` with Bob's token | **200**, and Alice's name reads back as "Hacked by Bob" |
    | `PUT /profiles/usr_alice_123` with `Authorization: Bearer not-a-jwt` | **200** |
    | `DELETE /profiles/usr_alice_123` with only `x-bypass-auth: 1` | **204** |

  - **Why.** `UserProfileService.ts` (line 147) and `Program.cs` (lines 53 to 58) check only
    that an `Authorization` or `x-bypass-auth` header is not empty. Neither service calls AuthN
    or AuthZ. The C# service was read, not run. Its handlers have the same check.
  - **What the contract says.** `specs/userinfo-api_v1.yaml` declares `bearerAuth` (a JWT issued
    by AuthN) on every operation. It lists 403 for GET, PUT and DELETE, but not for PATCH.
  - **The policy already exists.** In both AuthZ services, a StandardUser may READ any profile,
    and may UPDATE or DELETE only their own. A SecurityAdmin may do anything. The seeded roles
    are:
    - `usr_alice_123`: SecurityAdmin;
    - `usr_bob_456`: StandardUser;
    - `usr_charlie_789`: Guest.
  - **Existing scenarios stay valid.** Every write in `features/profile` is the caller changing
    their own profile with a token from `createActiveJwt`, which AuthN verifies. The 404 read
    and the 401 read without a token do not depend on ownership.
  - **Required outcomes:**
    - on both servers, Bob's PUT to Alice's profile returns 403 and changes nothing;
    - a forged token, or no token, is refused with 401, and the bypass header has no effect;
    - the cross-service steps call the services and assert what they return;
    - recorded must-fail runs show the new checks failing against today's services.
  - **Out of scope:**
    - the rest of R-03: the JWKS modulus, `/auth/logout`, AuthZ trusting the caller's role,
      CORS in Python AuthZ, and refresh-token randomness;
    - R-02's remaining parts, R-04's `js-yaml` declaration, and POC-CAND-02;
    - AuthN and both AuthZ services;
    - the CI workflow files.

## Design and sequence

**Chosen approach: the User Profile services delegate.** In Node `UserProfileService.ts` and
C# `Program.cs`, every `/profiles/{user_id}` request goes through one guard:

  1. **No bearer token:** 401 `UNAUTHENTICATED`, as now. `x-bypass-auth` is no longer read.
  2. **Verify the token.** Call AuthN `POST http://localhost:3001/auth/verify`.
     - Not valid: 401 `INVALID_TOKEN`.
     - AuthN unreachable: 503, and the write does not happen.
  3. **Reads** (GET) stop here. In the policy, all three seeded roles (SecurityAdmin, StandardUser and Guest)
     may read, and the contract's GET 404 case stays as it is.
  4. **Writes** (PUT and PATCH as UPDATE, DELETE as DELETE):
     - fetch the caller's role from AuthZ `GET /authz/roles/{sub}`, and use the first role;
     - call `POST /authz/check-permission` with `user_id` = the token's subject, that role,
       the action, `resource` `UserProfile` and `resource_owner_id` = the path's `user_id`;
     - `DENIED`, or no role mapping: 403 `FORBIDDEN`, with no change and no `ProfileUpdated` event;
     - `PERMITTED`: carry on as now.

The AuthN and AuthZ addresses become constructor or environment settings, defaulting to
today's ports. C# already posts its events to port 3001.

**Contract.** Add the 403 response, which already exists on PUT, to PATCH in
`userinfo-api_v1.yaml`. Then run `npm run check:api-docs`, since the API reference is built
from the specs.

**Tests (Screenplay and Gherkin):**

  - **Unauthorised scenario.** The last step becomes these steps, so it acts and then checks:
    - "the AuthZ evaluation should result in {string}" asserts the decision in the
      `check-permission` response;
    - a new step: Bob submits `PUT /profiles/usr_alice_123` with his own token;
    - "the User Profile API should reject the request with status {int}" asserts the actual
      response status;
    - a new step: Alice's profile still reads "Alice Smith".
  - **Authorised scenario:**
    - "persisted" reads the profile back and compares the name and email;
    - the audit step checks that `audit.events` has an `AuditRecordLogged` record for each of
      `UserAuthenticated`, `AccessDecisionLogged` and `ProfileUpdated`, each with actor
      `usr_alice_123`.
  - **Two new scenarios in `update-profile.feature`:**
    - a PUT with a forged token returns 401;
    - a DELETE with only `x-bypass-auth` returns 401.

    The declared count goes from 30 to 32. `verify` checks the new count through POC-CAND-01.
  - Screenplay tasks gain what the steps need, for example a raw `Authorization` header. The
    shared library in `vendor/` is not changed.

**Alternatives rejected:**
  - **An ownership check inside the User Profile service** (token subject equals path
    `user_id`). It is simpler, but it copies the AuthZ policy into Node and C#, and it stops a
    SecurityAdmin. The repository exists to show that authorisation lives in one place.
  - **Verifying the JWT locally from JWKS.** The JWKS modulus is fake (R-03), and C# would need
    its own RSA code. The AuthN `/auth/verify` call also applies revocation.
  - **Changing only the tests.** The 403 scenario would then fail on both servers. That finding
    needs a fix in the services.

**Risks:**
  - **AuthZ still trusts the role in the request (R-03).** The User Profile services take the
    role from AuthZ's own roles endpoint, so this change does not depend on that flaw. Fixing
    it stays a candidate.
  - **More audit events.** Each write now adds an `AccessDecisionLogged` event. Steps that
    search events by name may find a different one. Mitigation: run the full suite on both
    servers, and match events by user and decision where it matters.
  - **State leaking between scenarios.** If a dynamic-policy scenario changes roles without
    `reset()`, a later profile write could be refused. Mitigation: the existing reset hooks,
    and a full-suite run on both servers.
  - **Slower scenarios.** Each write makes up to three local HTTP calls. This is expected to be
    small, and the run times are recorded.
  - **Trust boundary:** User Profile now trusts AuthN and AuthZ on fixed local addresses, as
    the architecture intends. No secrets or new dependencies.

**Ordered edits after approval:**
  1. Record the approval here, update the index and commit both on the plan branch.
  2. On `fix/poc-cand-03-enforce-profile-authorisation`, cut from the plan branch, change only
     the features, steps and Screenplay tasks. Run them against today's services on both
     servers, and record which checks fail. The expected failures: 403 (got 200), profile
     unchanged, forged token (got 200) and bypass header (got 204). Commit.
  3. Add the guard to Node `UserProfileService.ts` and C# `Program.cs`. Add PATCH 403 to the
     contract.
  4. Run `npm run build`, `npm run test:unit`, `npm run verify` (32 of 32 on both servers),
     `npm run check:api-docs`, and the probes from the table above on both servers.
  5. Reconcile the records:
     - backlog v13: POC-CAND-03 delivered. Unauthorised candidates are added for the rest of
       R-03, R-02's remaining parts, and R-04's undeclared `js-yaml`. R-04's `npm audit` part is
       recorded as already clear (0 vulnerabilities on 15 December 2026);
     - README, where it describes the services' security behaviour or scenario counts;
     - CHANGELOG `[Unreleased]`, under "Fixed" and "Security";
     - this plan and the index;
     - an implementation log and a walkthrough.
  6. **Stop point.** Stop and present a revision if:
     - an existing scenario fails because of the guard and needs its meaning changed;
     - the C# service cannot call AuthN or AuthZ in the polyglot run;
     - CI on Node 20 or 22, Python 3.12 and .NET 9 behaves differently.

## Verification and rollback

  - **Locally, on Node 24.22.3 and .NET SDK 9.0.321, with a scratch Python environment:**
    - before the service change: the new checks fail as listed in edit 2, on both servers;
    - after it: `npm run build` exits 0; `npm run test:unit` passes 7 of 7; `npm run verify`
      exits 0, reporting 32 of 32 on both servers; `npm run check:api-docs` passes;
    - the probe table, re-run against each server:
      - Bob's PUT: 403, and Alice's name unchanged;
      - forged token: 401;
      - bypass header only: 401;
      - Alice's own PUT: 200.
  - **Not available locally:** Node 20 and 22, and Python 3.12. The CI matrix on the PR covers
    them.
  - **Rollback:** revert the implementation merge commit, then confirm Bob's PUT returns 200
    again. History is kept.

## Owner decisions

  - **D1 Scope.**
    - (a) R-01, plus the User Profile part of R-03 (token verification, the AuthZ call, removing
      the bypass header). The rest of R-03, R-02 and R-04 are added to the backlog as candidates.
    - (b) R-01 tests only. The 403 scenario then fails, so this needs (a) anyway.
    - (c) All of R-03, across AuthN, AuthZ and User Profile.
    - Recommended: (a). It is the smallest change that makes the headline scenario true, and
      (c) touches every service.
  - **D2 How User Profile decides.**
    - (a) Verify with AuthN, then ask AuthZ for each write.
    - (b) Verify with AuthN, then check ownership locally.
    - Recommended: (a). The policy stays in AuthZ only, which is what the project demonstrates.
  - **D3 Reads.**
    - (a) GET verifies the token but does not call AuthZ.
    - (b) GET also asks AuthZ for READ.
    - Recommended: (a). Today's policy lets all three seeded roles read, and (a) keeps the
      change small. (b) can follow if the policy changes.
  - **D4 New scenarios.**
    - (a) Add the forged-token and bypass-header scenarios (30 becomes 32).
    - (b) Probes only, with no new scenarios.
    - Recommended: (a). The suite then keeps proving that the guard rejects them.
  - **D5 Delivery and merge authority.**
    - (a) Three PRs: the plan, the implementation stacked on it, and a record PR after both
      merge. The owner decides each merge.
    - (b) Combine the implementation and record PRs.
    - Recommended: (a).

## Outcome

Not started. Awaiting owner approval of version 1.
