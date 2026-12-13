# Architecture Assessment

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Previous: Recommendations](05_RECOMMENDATIONS.md) | [Next: Migration Plans ->](07_MIGRATION_PLANS.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z

---

## 1. Test Pyramid

- **Current distribution (inverted / middle-heavy):**
  - **Unit tests:** `0` across TypeScript, Python, and C# (also noted in `POC-CAND-02`).
  - **API / Service Integration BDD tests:** `30` canonical Gherkin scenarios (`135` steps) run twice (`Node.js` and `Polyglot`), covering AuthN (`11`), AuthZ (`7`), UserProfile (`7`), and cross-service integration (`5`), though 1 cross-service denial scenario is tautological (R-01).
  - **UI / Browser E2E tests:** `0` (appropriate -- this repository is an API/event architecture showcase, not a web UI application).
- **Assessment and gap:** Running all 30 API scenarios in ~0.76s (Node) and ~5.6s (Polyglot) provides fast feedback, so the cost penalty of an inverted pyramid is lower than in a browser suite. Nonetheless, the complete absence of unit tests leaves pure domain logic (`evaluatePolicy` in TS and Python, JWT sign/verify helpers, `render-api-docs-lib.mjs` HTML rendering, and verification script negative controls) untested in isolation. Adding a thin, deterministic unit layer (`node --test` and `pytest`) would immediately catch edge cases such as the C# PATCH preferences clobbering bug, the `9` vs `12` stats-bar bug, and `Auditor` role evaluation.

## 2. SOLID Principles

- **Single Responsibility Principle (SRP) -- Partially aligned:**
  - *Strengths:* Clean bounded-context separation across `AuthNService`, `AuthZService`, `UserProfileService`, and `EventBus`, plus clean Python split (`main.py`, `models.py`, `policy.py`) and Screenplay separation (`abilities/`, `tasks/`, `questions/`).
  - *Gaps:* [AuthNService.ts](src/sut/authn/AuthNService.ts) mixes identity/JWT issuance with acting as the polyglot HTTP event-bus ingress (`POST /events`, lines 291-297); [CheckPermission.ts](src/screenplay/tasks/CheckPermission.ts) (lines 11-19, 39-42) multiplexes two unrelated operations (permission check vs role query) via an `isRolesQuery` boolean; and [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) bundles `DiscoverKeys` (an AuthN JWKS task, lines 114-127) inside the profile task file!
- **Open/Closed Principle (OCP) -- Partially aligned:**
  - *Strengths:* `hand-baked-screenplay-pattern` enables adding new Abilities, Tasks, and Questions without altering existing Actor logic, and `SPEC_CONFIGS` in [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (lines 12-53) data-drives spec rendering cleanly.
  - *Gaps:* `evaluatePolicy` in both [AuthZService.ts](src/sut/authz/AuthZService.ts) (lines 66-124) and [policy.py](sut-polyglot/python-authz/app/policy.py) (lines 7-40) uses hardwired `if (role === ...)` branches rather than a declarative policy table; [stage.ts](src/support/stage.ts) (lines 35-38) switches only between two hardcoded clusters (`nodejs` vs `polyglot`).
- **Liskov Substitution Principle (LSP) -- Violated at contract edges:**
  - `GenericSutCluster` ([stage.ts](src/support/stage.ts) (lines 10-15)) cleanly substitutes `createSutCluster` and `createPolyglotCluster` at the lifecycle level. However, substituting Node AuthZ with Python AuthZ breaks LSP on 400/404 responses (FastAPI `422`/`detail` vs OpenAPI `400 ValidationError`/`404 ErrorResponse`), and substituting Node UserProfile with C# UserProfile breaks LSP on partial `PATCH` preferences and `ProfileUpdated.updated_fields` (R-05).
- **Interface Segregation Principle (ISP) -- Good:**
  - Screenplay Abilities (`CallAnApi`, `HoldTokens`, `ReceiveEvents`) expose small, cohesive interfaces, and Questions depend on the narrow `AnswersQuestions & UsesAbilities` intersection rather than concrete `Actor` internals.
- **Dependency Inversion Principle (DIP) -- Weakened by concrete SUT coupling:**
  - High-level Screenplay steps and Abilities depend directly on concrete Node.js SUT modules (`src/sut/authn/AuthNService.ts`, `src/sut/eventbus/EventBus.ts`, `src/sut/types.ts`) instead of contract-derived interfaces and HTTP adapters (R-07).

## 3. KISS (Keep It Simple, Stupid)

- **Strengths:** Zero unnecessary frameworks in the Node.js SUTs (native `node:http` and `node:crypto`), zero external build bundlers (`tsx` executes TypeScript directly), zero third-party NuGet dependencies in the C# Minimal API, and a self-contained pure-JS HTML generator for GitHub Pages.
- **Gaps:** Duplicating AsyncAPI and Gherkin validation inside [verify.mjs](scripts/verify.mjs) alongside standalone [validate-asyncapi.mjs](scripts/validate-asyncapi.mjs) and [validate-gherkin.mjs](scripts/validate-gherkin.mjs) adds needless complexity and drift; copying `parseBody`/`sendJson` across three Node services violates DRY; and encoding `isRolesQuery` state flags in `CheckPermission` is more convoluted than two 25-line Task classes.

## 4. YAGNI (You Aren't Gonna Need It)

- **Strengths:** Adopting Strategy 3 ([0001-strategy-3-phased-monorepo.md](docs/adr/0001-strategy-3-phased-monorepo.md)) avoided premature Docker/Kubernetes/Redis infrastructure during Phases 0-2 and delivered fast native execution.
- **Gaps:** [specs/events_v1.yaml](specs/events_v1.yaml) declares 9 events and a Redis server (`localhost:6379`) while 6 events and Redis are never used; [AuthNService.ts](src/sut/authn/AuthNService.ts) / [specs/authn-api_v1.yaml](specs/authn-api_v1.yaml) specify `423` lockout and [specs/authz-api_v1.yaml](specs/authz-api_v1.yaml) specifies `Auditor` role without implementing either; and [project-contract.md](docs/project-contract.md) references `docker compose` and `pytest` before they exist. Either implement these declared capabilities or trim/explicitly mark them as future contract extensions.

## 5. REST + OpenAPI (+ AsyncAPI)

- **Contract design quality -- Strong:** Resource-oriented URIs (`/.well-known/jwks.json`, `/auth/*`, `/authz/roles/{user_id}`, `/profiles/{user_id}`), appropriate HTTP verb semantics (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), consistent `bearerAuth` security schemes, distinct `ValidationError` vs `ErrorResponse` schemas, and clean AsyncAPI 3.0 channel/operation separation.
- **Minor spec gaps:** [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml) (lines 115-162) omits `403` on `PATCH /profiles/{user_id}` despite declaring it on `GET`, `PUT`, and `DELETE`; `POST /authz/check-permission` returning `403` with a `PermissionCheckResponse` body works for the BDD suite, though pure REST policy decision APIs often return `200 OK` with `{ decision: "DENIED" }` to distinguish transport-level auth denial from a successfully evaluated policy query (acceptable here as a deliberate contract choice, provided `401` vs `403` semantics are documented clearly).
- **Implementation conformance -- Weak (see R-03, R-05):** Missing Bearer verification on AuthZ/logout/UserProfile, dummy JWKS modulus, non-spec top-level `theme` field, `PUT` upsert instead of `404`, and Python `422`/`detail` error responses mean runtime conformance lags behind contract quality.

## 6. ISTQB Strategies

- **Equivalence Partitioning (EP):** Applied reasonably to AuthN login (valid user, wrong password, unknown user, missing password), token verification (valid, expired, tampered), and RBAC roles (`SecurityAdmin`, `StandardUser`, `Guest`). *Missing partitions:* `Auditor` role, invalid role/action enum values, malformed JSON bodies, and empty/whitespace-only strings.
- **Boundary Value Analysis (BVA):** Largely absent. No tests probe password/name length boundaries, token expiration boundary (`exp === now` vs `exp === now - 1`), email edge formats (`"@"`, `"a@b"`), or empty `PATCH` payloads (`{}`).
- **Decision Table Testing:** AuthZ RBAC + ABAC ownership (`role x action x resource x ownerMatch`) is a textbook Decision Table problem, yet only 6 combinations are covered in `permissions.feature` and `dynamic-policy.feature` (missing `StandardUser` `DELETE` own vs other, `Guest` `READ` `UserProfile` permitted, `SecurityAdmin` cross-user override, `Auditor` on `AuditLog`, and `StandardUser` `CREATE` on `UserProfile`).
- **State Transition Testing:** Partially exercised via `login -> verify (200) -> logout -> verify (401)` and `profile exists -> DELETE (204) -> GET (404)`. *Missing transitions:* `refresh -> replay old refresh token (401)`, `logout -> refresh with revoked refresh token (401)`, and `DELETE -> PUT/PATCH/DELETE again (404)`.
- **Use Case Testing:** Covered by [cross-service-flow.feature](features/integration/cross-service-flow.feature) (2 scenarios), though the negative use case is currently invalid due to R-01 and the positive use case skips persistence verification.

## 7. Pedagogical Comments

- **Strengths:** File-level docstrings in [validate-asyncapi.mjs](scripts/validate-asyncapi.mjs), [validate-gherkin.mjs](scripts/validate-gherkin.mjs), [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs), [EventBus.ts](src/sut/eventbus/EventBus.ts), [models.py](sut-polyglot/python-authz/app/models.py), and [policy.py](sut-polyglot/python-authz/app/policy.py) explain architectural intent concisely.
- **Gaps:** Screenplay files (`src/screenplay/**/*.ts`) contain zero explanatory docstrings explaining *why* Abilities, Tasks, and Questions are separated or why `CallAnApi` records `lastResponse` for Questions; conversely, three comments in [integration.steps.ts](src/steps/integration.steps.ts) (lines 17, 110, 125, 129) actively mislead learners by implying assertions occurred when they did not. Adding concise "why" comments on Screenplay seams and removing misleading placeholder comments will significantly raise teaching value for mid-level QA engineers.

---

[<- Previous: Recommendations](05_RECOMMENDATIONS.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Migration Plans ->](07_MIGRATION_PLANS.md)
