# Cross-Project Analysis

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Previous: Project Reviews](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md) | [Next: Recommendations ->](05_RECOMMENDATIONS.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z

*Note: Because `auth-separation-screenplay-poc` is a single-repository polyglot showcase, this section analyses cross-cutting alignment across its internal subsystems: canonical contracts (`specs/`), Gherkin suite (`features/`), Screenplay harness (`src/screenplay/`, `src/steps/`), Node.js reference SUT (`src/sut/`), Python FastAPI and C# .NET 9 SUTs (`sut-polyglot/`), static API reference pipeline (`scripts/`), CI/Pages workflows (`.github/workflows/`), and governance docs (`docs/`, `README.md`, `CHANGELOG.md`).*

---

## 1. Tool-Agnostic Tests

- **Clean Gherkin abstraction at the specification layer:** All 9 feature files under `features/` express business intent (`Alice authenticates with valid credentials`, `User is denied updating another user's profile resource`) without naming Cucumber, Playwright, Axios, Fetch, or HTTP client libraries, except for one explicit path reference (`"/.well-known/jwks.json"` in [token-verification.feature](features/authn/token-verification.feature) (line 26)) and HTTP status assertions (`200`, `204`, `400`, `401`, `403`, `404`), which are appropriate for API-contract BDD.
- **Single runner implementation today:** Only one test harness exists (`@cucumber/cucumber` + `hand-baked-screenplay-pattern` in TypeScript). Although [0001-strategy-3-phased-monorepo.md](docs/adr/0001-strategy-3-phased-monorepo.md) (line 15) and [project-contract.md](docs/project-contract.md) (line 11) mention secondary runners (`pytest`), no Python or C# test runner consumes `features/`.
- **Step glue depends on Cucumber global hooks and Node singleton state:** [hooks.ts](src/support/hooks.ts) and [stage.ts](src/support/stage.ts) tie execution to a process-global `TestStageManager` singleton and direct Node.js `AuthNService` / `globalEventBus` instances, making portability to an alternative runner (for example Playwright-BDD, pytest-bdd, or Reqnroll) require a black-box HTTP adapter for token fixtures and event queries.

## 2. Code-Agnostic Tests

- **Proven polyglot swap for AuthZ and UserProfile:** Switching `SUT_TARGET=nodejs` to `SUT_TARGET=polyglot` replaces TypeScript AuthZ with Python FastAPI ([main.py](sut-polyglot/python-authz/app/main.py)) and TypeScript UserProfile with C# .NET 9 ([Program.cs](sut-polyglot/dotnet-userinfo/Program.cs)), executing all 30 scenarios (135 steps) without editing a single `.feature` or `.ts` step file.
- **AuthN remains tightly coupled to Node.js internals:** Even in `polyglot` mode, [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (line 37) runs the in-process TypeScript `AuthNService`, and four step files ([authn.steps.ts](src/steps/authn.steps.ts) (lines 48, 55), [authz.steps.ts](src/steps/authz.steps.ts) (lines 13, 19), [integration.steps.ts](src/steps/integration.steps.ts) (line 54), [profile.steps.ts](src/steps/profile.steps.ts) (lines 11, 18)) invoke `stageManager.sut.authn.createActiveJwt()` directly. Swapping AuthN to another language would break the harness immediately.
- **Hidden language-level behavioural divergence:** Code-agnostic execution currently passes partly because the suite omits tests where the languages diverge: Python AuthZ returns HTTP 422 / `{"detail": ...}` on invalid payloads or 404s instead of Node's `400 ValidationError` / `404 ErrorResponse`, and C# UserProfile clobbers omitted `UserPreferences` fields on `PATCH` and emits hardcoded `updated_fields` arrays (R-05).

## 3. Single Source of Truth

- **Strong canonical source for Gherkin and YAML contracts:** One `features/` tree drives both SUT stacks, and one `specs/` folder feeds Redocly linting, AsyncAPI parsing, Node Swagger UI (`/docs`), and the GitHub Pages static API reference ([render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs)).
- **Duplicated seed data and policy rules across stacks:** Fixture accounts (`usr_alice_123`, `usr_bob_456`, `usr_charlie_789`) and RBAC/ABAC policy logic are manually duplicated across [AuthZService.ts](src/sut/authz/AuthZService.ts), [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts), [main.py](sut-polyglot/python-authz/app/main.py), [policy.py](sut-polyglot/python-authz/app/policy.py), [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs), and [stage.ts](src/support/stage.ts) with no shared JSON fixture file.
- **Broken SSoT in C# `/docs` and hardcoded static reference counts:** C# [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (line 80) looks for `specs/userinfo-api_v1.yaml` under `sut-polyglot/dotnet-userinfo/` and fails silently to an empty string; [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (lines 747-754) hardcodes stats-bar counts (falsely printing `9 REST Operations` instead of `12`); and [verify.mjs](scripts/verify.mjs) (lines 28-78, 96, 104) duplicates `validate-*.mjs` and hardcodes `30`.

## 4. API Contract Compliance

- **Spec files themselves are syntactically exemplary:** All three OpenAPI 3.1 contracts pass `npm run lint:openapi` (0 errors, 0 warnings), and [events_v1.yaml](specs/events_v1.yaml) passes `npm run lint:asyncapi` (0 errors, 0 warnings).
- **Significant runtime non-compliance across all three services:**
  - AuthN: `/.well-known/jwks.json` returns a dummy modulus (`AuthNService.ts` line 150), `POST /auth/logout` omits `401` auth enforcement and hardcodes Alice's `user_id` (lines 264-288), and `423` account lockout is unimplemented.
  - AuthZ: Neither Node nor Python enforces `bearerAuth` (`401`), Python returns `422`/`detail` instead of `400 ValidationError` / `404 ErrorResponse`, and Node omits enum validation on `role`/`action`.
  - UserProfile: [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (line 33) sends a non-spec top-level `theme` field; both Node and C# tolerate it instead of validating `UpdateProfileRequest`, upsert on `PUT` instead of returning `404`, skip `403` ownership checks, and accept an undocumented `x-bypass-auth` header.
- **No runtime schema validation in the test suite:** Neither `CallAnApi` nor CI validates live HTTP responses or emitted AsyncAPI payloads against the YAML schemas (e.g. via Ajv or OpenAPI response validator), allowing every drift item above to pass unnoticed.

## 5. Screenplay Parity

- **Consistent Screenplay vocabulary across domains:** Every business domain (`authn`, `authz`, `profile`, `integration`) maps cleanly onto Actors, Abilities (`CallAnApi`, `HoldTokens`, `ReceiveEvents`), Tasks (`AuthenticateWith`, `VerifyToken`, `TerminateSession`, `RefreshToken`, `CheckPermission`, `RetrieveProfile`, `ReplaceProfile`, `PatchProfile`, `DeleteProfile`, `DiscoverKeys`), and Questions (`TheLastResponse`, `TheAccessDecision`, `TheEmittedEvents`, `TheProfileDetails`).
- **Abstraction leaks break Screenplay discipline in key places:** [authn.steps.ts](src/steps/authn.steps.ts) (lines 13, 18) attaches untyped `(actor as any).pendingCredentials` directly onto `Actor` instead of using an Ability or Actor notes; `CallAnApi.baseUrl` is configured in [stage.ts](src/support/stage.ts) (line 20) but ignored by every Task; and [CheckPermission.ts](src/screenplay/tasks/CheckPermission.ts) (lines 11-19, 39-42) overloads one Task class with a mutable `isRolesQuery` boolean flag instead of defining a dedicated `QueryUserRoles` Task.
- **Step glue assertion parity breaks down in `integration.steps.ts`:** While `authn.steps.ts`, `authz.steps.ts`, and `profile.steps.ts` consistently answer Screenplay Questions (`TheLastResponse`, `TheAccessDecision`, `TheProfileDetails`), [integration.steps.ts](src/steps/integration.steps.ts) (lines 109-131) drops into empty no-ops and `assert.equal(expectedStatus, 403)`, breaking both Screenplay purity and test validity.

## 6. Batch File Design

N/A - This repository contains no `.bat` or `.ps1` batch parity scripts; cross-stack orchestration and verification live in Node.js ES modules under `scripts/` (`verify.mjs`, `run-polyglot-tests.mjs`, `generate-api-docs.mjs`, `check-api-docs.mjs`).

## 7. Documentation Alignment

- **Core backlog (`docs/backlog.md` v8) vs `README.md`:** [README.md](README.md) (lines 7, 52, 63, 81) conflicts with current state in four places -- citing backlog `v6` instead of `v8`, "three live API references" instead of four published contracts, dot-case event names instead of PascalCase AsyncAPI names, and claiming `verify.mjs` validates OpenAPI schemas when it checks only `openapi: 3.1.0`.
- **`docs/backlog.md` vs live repository evidence:** `POC-P3-02` records 0 `npm audit` vulnerabilities, whereas `npm audit` currently fails with 7 devDependency findings (consistent with [2026-12-10_lifecycle-p7-b3-workflow.md](docs/implementation-plans/2026-12-10_lifecycle-p7-b3-workflow.md) (lines 108-110)). `backlog.md` (line 7) also contains a relative link (`../../project-specs/...`) that escapes the repository root.
- **Contract and changelog drift:** [project-contract.md](docs/project-contract.md) (line 11) names `docker compose` and `pytest` despite neither existing in the repository; [CHANGELOG.md](CHANGELOG.md) (lines 8-32) omits `POC-P3-05` and `LIFECYCLE-P7-B3`; and [docs/implementation-logs/](docs/implementation-logs/) stopped after the 2026-08-17 onboarding record.
- **Static API reference accuracy:** [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (line 749) publishes `9 REST Operations` on GitHub Pages even though the three OpenAPI contracts contain 12 REST operations.

## 8. Logging Alignment

- **Unstructured, inconsistent stdout logging across subsystems:** Node SUTs log startup/shutdown with leading spaces (`' [SUT] ...'`), `scripts/verify.mjs` logs `[PASS]`/`[INFO]` banners, `check-api-docs.mjs` logs `check-api-docs: PASS (...)`, and [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 52, 65) suppresses all Python `uvicorn` and C# ASP.NET Core logs into unread `stdio: 'pipe'` streams.
- **Swallowed operational errors hinder debugging:** [run-polyglot-tests.mjs](scripts/run-polyglot-tests.mjs) (lines 9-20) hides `dotnet build` output (`stdio: 'ignore'`) and discards caught error details; [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 106-107) swallows `/internal/reset` errors; and both [main.py](sut-polyglot/python-authz/app/main.py) (lines 71-73) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 71-74) silently catch and discard event-bridge HTTP failures.
- **No structured audit correlation across services:** [EventBus.ts](src/sut/eventbus/EventBus.ts) (line 30) fabricates a fresh `correlation_id: corr_${Date.now()}` per published event rather than propagating a request correlation header (`X-Correlation-Id`) from AuthN through AuthZ to UserProfile, limiting end-to-end traceability in the audit ledger.

## 9. Test Coverage Metrics

- **BDD scenario execution (verified locally 2026-12-13):** 30 scenarios (135 steps) across 9 `.feature` files pass 100% against both Node.js (`0.761s`) and polyglot (`5.596s`) clusters via `npm run verify`; however, 1 scenario (`Unauthorised profile mutation attempt across service boundary`) performs no effective assertion and 1 positive step (`the updated profile details should be persisted`) is a no-op, reducing effective verified scenarios to 29 of 30 (and 28 fully verified end-to-end).
- **REST operation coverage:** 11 of 12 OpenAPI operations are invoked at least once (`GET /authz/permissions` has 0 scenarios); only 18 of 36 documented HTTP status-code responses across the 3 specs are exercised by BDD scenarios (50%).
- **AsyncAPI event coverage:** 3 of 9 declared domain events (`UserAuthenticated`, `AccessDecisionLogged`, `ProfileUpdated`) are explicitly asserted by name/channel; 6 of 9 (`AuthenticationFailed`, `SessionRevoked`, `RoleAssigned`, `PermissionRevoked`, `ProfileDeleted`, and `AuditRecordLogged` payload contract) have zero targeted assertions.
- **Unit test and negative-control coverage:** 0 unit tests exist across TypeScript, Python, and C#, and 0 negative-control tests verify that `verify.mjs`, `check-api-docs.mjs`, `validate-asyncapi.mjs`, or `validate-gherkin.mjs` fail on malformed inputs (`POC-CAND-02`).

---

[<- Previous: Project Reviews](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Recommendations ->](05_RECOMMENDATIONS.md)
