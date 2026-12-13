# Recommendations

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Previous: Cross-Project Analysis](04_CROSS_PROJECT_ANALYSIS.md) | [Next: Architecture Assessment ->](06_ARCHITECTURE_ASSESSMENT.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z

---

## Recommended Refactors

- **Eliminate simulated assertions and enforce real security boundaries (R-01, R-03):** Replace the no-op and tautological `403` steps in [integration.steps.ts](src/steps/integration.steps.ts) (lines 109-131) with real AuthZ decision assertions, an actual User Profile `PUT` call expecting `403`, and a follow-up `GET` persistence check. Export the real RSA public JWK in [AuthNService.ts](src/sut/authn/AuthNService.ts) (line 150), remove `x-bypass-auth` from both User Profile services, and enforce real Bearer JWT verification and cross-user ownership checks across `/auth/logout`, `/authz/*`, and `/profiles/*`.
- **Harden the verification gate and PR CI pipeline (R-02, R-04, R-11):** Wire `npm run lint:openapi` (Redocly) and `npm run check:api-docs` into [verify.mjs](scripts/verify.mjs) and [ci.yml](.github/workflows/ci.yml) so invalid specs and doc drift fail pull requests before merge. Parse Cucumber's JSON/message report to compare executed vs declared scenario counts (`POC-CAND-01`), add negative-control tests (`POC-CAND-02`), declare `js-yaml` explicitly in [package.json](package.json), and clear the 7 `npm audit` devDependency vulnerabilities.
- **Close multi-stack contract drift and fix C# `/docs` (R-05, R-06):** Send `{ name, email, preferences: { theme } }` in [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (line 33), replace C#'s non-nullable `UserPreferences` patch model with nullable patch fields in [UserProfile.cs](sut-polyglot/dotnet-userinfo/Models/UserProfile.cs), add FastAPI `400`/`404` exception handlers matching `authz-api_v1.yaml` in [main.py](sut-polyglot/python-authz/app/main.py), compute C# `updated_fields` dynamically, and fix C# `/docs` spec path resolution in [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (line 80).
- **Fix scenario isolation and decouple Screenplay from SUT internals (R-07, R-08):** Reset `HoldTokens`, `CallAnApi`, and `Stage` cleanly in `Before` ([stage.ts](src/support/stage.ts) (lines 57-70)), configure `CallAnApi` with injectable service URLs used by all Tasks, split `QueryUserRoles` out of `CheckPermission`, and harden [polyglotLauncher.ts](src/support/polyglotLauncher.ts) to drain child pipes, clean up on startup failure, await process exit, and fail hard on `/internal/reset` errors.
- **Reconcile documentation and dynamic API reference metrics (R-09):** Compute all stats-bar metrics dynamically from `parsedSpecs` in [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (correcting `9` -> `12` REST operations), align [README.md](README.md), [project-contract.md](docs/project-contract.md), [backlog.md](docs/backlog.md), and [CHANGELOG.md](CHANGELOG.md), and fix the broken external relative link in `backlog.md` (line 7).

---

## Next Steps

- **Step 1 -- Triage findings and decide Phase 4 scope with the project owner:** Review the recorded questions below (`Q-01` through `Q-04`) and decide which findings become authorised Phase 4 backlog items (following the local approval workflow in [README.md](README.md) (lines 5-38)).
- **Step 2 -- Land low-risk hygiene and gate-honesty fixes first:** Under an approved plan, wire `redocly lint` and `check:api-docs` into `verify.mjs` and `ci.yml`, fix the `9` -> `12` REST operations count in [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs), resolve the 7 `npm audit` findings + undeclared `js-yaml`, and reconcile `README.md` / `project-contract.md` / `backlog.md` / `CHANGELOG.md`.
- **Step 3 -- Repair assertion integrity and security controls (R-01, R-03, R-05, R-06):** Remove tautological `integration.steps.ts` assertions, implement real JWKS export and JWT/ownership enforcement across Node, Python, and C#, fix C# PATCH preferences and `/docs` path resolution, and align Python FastAPI error envelopes with `authz-api_v1.yaml`.
- **Step 4 -- Strengthen test isolation, subprocess lifecycle, and Test Pyramid (R-07, R-08, R-10):** Reset Actor state per scenario, inject endpoint URLs into `CallAnApi`, harden `polyglotLauncher.ts`, add Gherkin tags, and introduce unit tests for policy engines and verification scripts (`POC-CAND-01`, `POC-CAND-02`).

---

## Future Project Ideas

- **Runtime OpenAPI & AsyncAPI Contract Validator Middleware:** Add an Ajv/OpenAPI-backend verification wrapper inside `CallAnApi` and `ReceiveEvents` so every live HTTP response and emitted domain event is automatically validated against `specs/*.yaml` during BDD execution.
- **Polyglot AuthN Service (Go or Rust) for True 3-of-3 Interchangeability:** Add a third-language AuthN implementation (serving real RS256 JWKS and HTTP-only test control) to prove that the Screenplay harness is 100% black-box and language-agnostic across all three bounded contexts, not only AuthZ and UserProfile.
- **Secondary BDD Runner Parity (Python `pytest-bdd` or C# Reqnroll):** Implement a minimal secondary Screenplay/BDD consumer executing the exact same `features/` files to validate the tool-agnostic claim in [0001-strategy-3-phased-monorepo.md](docs/adr/0001-strategy-3-phased-monorepo.md).
- **Optional Containerised Profile (`docker-compose.yml`) with Real Redis Pub/Sub:** Provide an opt-in Docker Compose topology backed by real Redis pub/sub (`specs/events_v1.yaml` declares `localhost:6379` Redis) alongside the fast native local runner, eliminating the HTTP `/events` test bridge in containerised runs.

---

## Recorded Questions for Project Owner (Unattended Run)

Because this review ran unattended, the following decision points are recorded here rather than blocking execution:

- **Q-01 (Security Boundary Depth in Pedagogical SUT):** Should `UserProfileService` (Node & C#), `AuthZService` (Node & Python), and `AuthNService` (`/auth/logout`, JWKS) be upgraded to enforce real RS256 JWT verification and cross-user `403` isolation (removing `x-bypass-auth` and fixing the tautological `403` step in [integration.steps.ts](src/steps/integration.steps.ts)), or should the repository explicitly document specific boundary checks as simulated? *Recommendation: enforce real JWT verification and `403` checks so the showcase backs every architectural claim empirically.*
- **Q-02 (Dependency Audit Remediation & Node 24 Support):** Should a Phase 4 maintenance ticket remediate the 7 `npm audit` devDependency vulnerabilities -- including the breaking upgrade `@cucumber/cucumber` `11.3.0` -> `13.3.0` needed to clear `glob`/`minimatch` and eliminate the Node 24 untested warning -- and add Node 24 to [ci.yml](.github/workflows/ci.yml)?
- **Q-03 (Authorisation of Backlog Candidates `POC-CAND-01` and `POC-CAND-02`):** Should the owner authorise `POC-CAND-01` (verifying Cucumber's actual scenario count in `verify.mjs`) and `POC-CAND-02` (negative-control unit tests for lint/docs scripts + declaring `js-yaml`) together with wiring `redocly lint` and `check:api-docs` into `verify.mjs` and PR CI?
- **Q-04 (Reconciliation of `docs/project-contract.md` Tooling References):** [project-contract.md](docs/project-contract.md) (line 11) names `docker compose` and `pytest`, neither of which exists in the repository. Should `project-contract.md` be updated immediately to reflect the real native CLI gates (`npm run verify`, `npm run build`, `npm run check:api-docs`), or is adding Docker Compose and `pytest` planned?

---

[<- Previous: Cross-Project Analysis](04_CROSS_PROJECT_ANALYSIS.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Architecture Assessment ->](06_ARCHITECTURE_ASSESSMENT.md)
