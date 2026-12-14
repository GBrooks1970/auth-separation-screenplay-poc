# Executive Summary

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Risks and Issues ->](02_RISKS_AND_ISSUES.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z

---

## Verdict

**A well-structured, fast, and genuinely runnable polyglot SDD + BDD Screenplay demonstration whose external packaging and contract artefacts are strong, but whose internal test assertions, security controls, and verification gates contain high-severity gaps that materially weaken its claims.**

`auth-separation-screenplay-poc` succeeds in assembling an immediately cloneable, Docker-free multi-stack repository (Node.js AuthN, Node.js/Python FastAPI AuthZ, Node.js/C# .NET 9 User Profile) driven by four clean specification contracts (`specs/*.yaml`) and 30 business-readable Gherkin scenarios (`features/**/*.feature`). Both the Node.js reference cluster (0.761s) and the live polyglot cluster (5.596s) execute 30 scenarios (135 steps) cleanly via `npm run verify`.

However, deep code inspection contradicts several headline claims in [backlog.md](docs/backlog.md), [README.md](README.md), and the earlier v1 review. The flagship negative cross-service authorisation scenario relies on an empty AuthZ assertion and a hardcoded tautology (`assert.equal(expectedStatus, 403)`) that never calls the User Profile API. All three services omit or stub key security boundaries (dummy JWKS modulus, unauthenticated AuthZ and logout endpoints, undocumented `x-bypass-auth` header, no cross-user `403` enforcement). The `npm run verify` gate performs only a literal substring check on OpenAPI specs rather than invoking Redocly, PR CI omits both `lint:openapi` and `check:api-docs`, and `npm audit` currently fails with 7 devDependency advisories (1 critical, 2 high, 4 moderate).

---

## Design Quality

- **Clear bounded-context separation at the contract layer:** [authn-api_v1.yaml](specs/authn-api_v1.yaml), [authz-api_v1.yaml](specs/authz-api_v1.yaml), [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml), and [events_v1.yaml](specs/events_v1.yaml) model clean, decoupled AuthN, AuthZ, User Profile, and Domain Event boundaries that pass `@redocly/cli` and `@asyncapi/parser` with zero errors or warnings.
- **Standalone portability via ADR-0002:** Vendoring `hand-baked-screenplay-pattern-0.3.0.tgz` inside [vendor/](vendor/hand-baked-screenplay-pattern-0.3.0.tgz) cleanly decouples the repository from sibling portfolio checkouts, enabling deterministic fresh clones and simple CI execution.
- **Self-contained static API reference pipeline:** [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) and [check-api-docs.mjs](scripts/check-api-docs.mjs) build a deterministic, zero-network HTML reference across all four contracts (though its hardcoded stats bar erroneously reports 9 REST operations instead of 12).
- **Incomplete boundary enforcement and white-box harness coupling:** Screenplay steps bypass HTTP to call `stageManager.sut.authn.createActiveJwt()` directly and read the in-process `globalEventBus` singleton, while every Task ignores `CallAnApi.baseUrl` in favour of hardcoded `http://localhost:300{1,2,3}` URLs.
- **Scenario isolation gaps:** [stage.ts](src/support/stage.ts) (lines 57-70) merges defaults into `HoldTokens` without calling `clear()` or resetting `CallAnApi.lastResponse` or ad-hoc `actor.pendingCredentials`, creating latent state leakage across scenarios.

---

## Code Quality

- **Strict TypeScript and clean .NET 9 compilation:** `npm run build` passes with zero errors and zero warnings across strict TypeScript (`strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noImplicitOverride`) and nullable-enabled .NET 9 (`<Nullable>enable</Nullable>`).
- **Readable, modular Screenplay and polyglot structure:** Abilities, Tasks, Questions, Python FastAPI modules (`main.py`, `models.py`, `policy.py`), and C# Minimal API files are compact, legible, and easy for mid-level engineers to navigate.
- **Simulated shortcuts hidden behind passing steps:** [integration.steps.ts](src/steps/integration.steps.ts) contains three no-op or tautological `Then` definitions (lines 109-111, 124-131), and [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (line 33) sends a non-spec top-level `theme` field that both User Profile services silently tolerate instead of rejecting.
- **Subtle cross-stack runtime defects:** C# [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) has a broken `/docs` relative path (line 80), a `PATCH` preferences data-clobbering bug caused by non-nullable DTO defaults (lines 231-236), and hardcoded `updated_fields` event arrays (lines 187, 247); Python [main.py](sut-polyglot/python-authz/app/main.py) returns FastAPI `422`/`detail` error envelopes rather than the OpenAPI `ValidationError`/`ErrorResponse` schemas.
- **Fragile subprocess and error handling:** [polyglotLauncher.ts](src/support/polyglotLauncher.ts) leaves child `stdout`/`stderr` pipes unread, skips process cleanup on startup failure, ignores `/internal/reset` errors, and can silently run stale C# Debug DLLs.

---

## Main Highlights

- **Fast, reproducible dual-stack BDD execution:** Executing all 30 scenarios (135 steps) against both Node.js and live Node + Python + C# stacks completes in ~6.4 seconds locally with zero Docker overhead.
- **Zero-warning contract definitions:** All three OpenAPI 3.1 contracts pass Redocly linting (`recommended` ruleset) and the AsyncAPI 3.0 event contract parses with 0 errors and 0 warnings.
- **Mature local governance trail:** [2026-12-10_lifecycle-p7-b3-workflow.md](docs/implementation-plans/2026-12-10_lifecycle-p7-b3-workflow.md) and [backlog.md](docs/backlog.md) (v8) establish transparent plan-before-implementation governance and already capture two honest low-priority gate weaknesses (`POC-CAND-01` and `POC-CAND-02`).
- **Clean production dependency surface and zero committed secrets:** `npm audit --omit=dev` reports 0 vulnerabilities, `dotnet list ... --vulnerable` reports 0 vulnerable NuGet packages, and secret scanning found no leaked credentials or private keys.

---

## Pedagogical Value

- **Strong conceptual scaffolding:** For mid-level QA automation engineers and developers, the repository clearly illustrates how one Gherkin store and one Screenplay vocabulary can exercise interchangeable HTTP backends implemented in three different languages.
- **Significant pedagogical hazard until R-01 and R-03 are fixed:** Because the repository markets itself as teaching clean AuthN/AuthZ/Profile security separation "without simulated shortcuts", shipping a tautological `403` step, an undocumented `x-bypass-auth` header, a fake JWKS modulus, unauthenticated AuthZ endpoints, and an unverified `openapi: 3.1.0` substring gate risks teaching anti-patterns unless either repaired or explicitly labelled as stubbed boundaries.

---

## Backlog Reconciliation Summary

Against [backlog.md](docs/backlog.md) (Version 8, 2026-12-13; 10 closed items, 0 outstanding, 2 unauthorised candidates):

- **Confirmed accurate:** `POC-P0-02` (30 scenarios across 9 feature files parse cleanly), `POC-P3-04` (vendored `hand-baked-screenplay-pattern-0.3.0.tgz` eliminates sibling checkout coupling), `POC-CAND-01` (hardcoded `30` in `verify.mjs`), and `POC-CAND-02` (zero unit tests, duplicate lint logic, undeclared `js-yaml`).
- **Contradicted by current evidence:**
  - `POC-P0-01` / `POC-P3-01`: `npm run verify` and `.github/workflows/ci.yml` do **not** run `@redocly/cli` linting (only a substring check for `openapi: 3.1.0`).
  - `POC-P1-01` / `POC-P1-02` / `POC-P2-01`: Cross-service negative authorisation is faked in `integration.steps.ts`; JWKS returns a mock modulus; AuthZ/logout omit Bearer checks; C# `/docs` serves an empty spec; and Node/Python/C# diverge on error envelopes and PATCH behaviour.
  - `POC-P3-02`: `npm audit` currently fails with 7 devDependency vulnerabilities (1 critical, 2 high, 4 moderate), not 0 (also corroborated by the 2026-12-10 workflow plan Outcome).
  - `POC-P3-03` / `POC-P3-05`: `README.md` cites backlog v6 (now v8), 3 live API references (4 published), and inaccurate `verify.mjs` step 1 behaviour; the published static API reference hardcodes 9 REST operations instead of 12; `docs/project-contract.md` references non-existent `docker compose` and `pytest`.

---

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Risks and Issues ->](02_RISKS_AND_ISSUES.md)
