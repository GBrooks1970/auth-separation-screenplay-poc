# Walkthrough: AUTH-POC-MAINT-02 (XPS-01 Tranche 2 residual hardening)

**Date:** 2026-12-21  
**Branch:** `maint/auth-poc-maint-02-xps-01-residual-hardening` (from `main` at `2e5c791`)  
**Plan:** [AUTH-POC-MAINT-02 v1](../implementation-plans/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md)  
**Implementation Log:** [2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md](../implementation-logs/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md)

## 1. Changes delivered across Workstreams A to E

  - **Approval recorded first (`15c13b0`):** Recorded Gary Brooks's verbatim approval (`2026-12-21`, decisions `M2-D1` to `M2-D5` option a, owner merge authority) in the plan and `_index.md` before any code, dependency, or workflow edit.
  - **Workstream A - Dependencies and three-stack weekly audit (`620a9b3`, `caf7a69`):**
    - Isolated manifest/lockfile commit: added direct `devDependencies.js-yaml` (`^4.3.3`), scoped `"semver": "7.8.6"` override under `@cucumber/cucumber@12.9.0`, and pinned OSV-clean Python AuthZ requirements (`fastapi==0.168.4`, `uvicorn==0.58.0`, `pydantic==2.14.4`, `starlette==1.11.2`).
    - Added fail-closed `scripts/check-dotnet-audit.mjs`, 6 unit negative controls (`scripts/tests/dotnet-audit.test.mjs`), `docs/dependency-audit-policy.md`, and weekly `.github/workflows/dependency-audit.yml` (Mondays 06:00 UTC + `workflow_dispatch` + path-filtered PR trigger).
  - **Workstream B - Fail-closed verification gates (`83fa8a1`, `8bacf75`):**
    - Replaced `verify.mjs` Step 1's literal `openapi: 3.1.0` check with `@redocly/cli` `lint`.
    - Delegated Steps 2 and 3 to refactored `scripts/validate-asyncapi.mjs` and `scripts/validate-gherkin.mjs`, wired `scripts/check-api-docs.mjs` as Step 5, and expanded Step 0 / `npm run test:unit` to 5 unit/negative-control suites (28 tests).
  - **Workstream C - Multi-stack parity, Swagger `/docs`, subprocess and internal route hardening (`d8a50f5`, `d2b39ea`):**
    - Guarded `POST /events` (Node AuthN) and `POST /internal/reset` (Python AuthZ, C# User Profile) fail-closed behind `X-Internal-Test-Token` (`403 FORBIDDEN`).
    - Extracted shared `src/sut/httpHelpers.ts` (64 KB body limit, explicit `400 ValidationError` on malformed JSON, constant-time token check, stricter email regex), added matching C# body parsing and 64 KB cap in `Program.cs`, and hardened Node `server.on('error', reject)` / `closeAllConnections?.()`.
    - Aligned User Profile `PUT`/`PATCH` across Node and C#: nested `preferences.theme`, removed undocumented top-level `theme`/`email_notifications`, enforced `PUT` `404 PROFILE_NOT_FOUND` (no upsert) and required `name`/`email` (`400`), added 4 BDD scenarios (**48 scenarios**, 12/12 OpenAPI ops).
    - Fixed C# `/docs` via `USERINFO_SPEC_PATH` + parent-directory fallback + HTTP `500` on missing spec; added `\u003c` escaping, HTML-escaped titles, and verified SHA-384 SRI attributes in Node and C#.
    - Hardened `polyglotLauncher.ts` (4 KB ring buffers, startup cleanup, 5 s `SIGTERM` -> `SIGKILL`, fail-fast `/internal/reset`, stale C# Debug DLL check, `/docs` content readiness check), `run-polyglot-tests.mjs`, `CallAnApi.ts` (`10 s` timeout), and minor `R-07` step fixes.
  - **Workstream D - Dynamic API reference metrics and documentation reconciliation (`dd3124a`):**
    - Computed all stats-bar metrics dynamically in `scripts/render-api-docs-lib.mjs` (`4` contracts, `12` REST operations, `9` REST paths, `4` channels, `9` events, `32` schemas; removing `9 REST Operations` and static `100% Green BDD Verification`), added `doc.security` fallback, and asserted every stat in `scripts/check-api-docs.mjs`.
    - Reconciled `docs/project-contract.md`, `README.md`, `docs/backlog.md`, and `CHANGELOG.md`.
  - **Workstream E - Workflow hardening (`4d66fb6`):**
    - Pinned all 19 action references across `ci.yml`, `pages.yml`, and `dependency-audit.yml` to commit SHAs with `persist-credentials: false`, added `concurrency`, lockfile-only `npm audit`, and failure-log uploads to `ci.yml`, and added `timeout-minutes: 10` to `pages.yml`.

## 2. Empirical verification highlights

  - **Audits:** `npm audit --package-lock-only --omit=dev` = `0`, `npm audit --package-lock-only` = `0`, `npm audit` = `0`; `node scripts/check-dotnet-audit.mjs` = `OK: 0 vulnerable NuGet packages across 1 project (UserProfileService)`.
  - **Build & Unit:** `npm run build` (`0` warnings, `0` errors); `npm run test:unit` (`28/28` passed).
  - **Verification Gate (`npm run verify`):** `28/28` unit tests, 3/3 OpenAPI Redocly lint, AsyncAPI 3.0.0 valid, 48/48 Gherkin declared, `check-api-docs` PASS (`75147` bytes, `12` REST ops across `9` paths), **48/48** BDD scenarios (`218` steps) on Node SUT, **48/48** BDD scenarios (`218` steps) on Polyglot SUT.
  - **Mandatory Negative Controls:**
    - Workstream B tests-first (`83fa8a1`): exit `1` (2/2 suites failed before refactor).
    - Workstream C tests-first (`d8a50f5`): exit `1` on both Node and Polyglot (`48 scenarios: 2 failed, 46 passed`).
    - Pre-fix Polyglot probes: `/docs` had `const rawSpec = "";`; unauthenticated `/events` and `/internal/reset` returned `200`.
    - Post-fix probes: `/docs` returned `200` with real spec and SRI; unauthenticated and wrong-token `/events` and `/internal/reset` returned `403`; invalid JSON `PUT` returned `400 Validation failed`; top-level `theme` was ignored; ports `3001-3003` verified free.
    - Disposable live invalid-OpenAPI `$ref` probe: `npm run verify` exited `1` at Step 1 (`no-unresolved-refs`); restored immediately and recovery `npm run verify` exited `0`.

## 3. Operational state and next steps

  - All local checks are green; hosted PR CI (`.github/workflows/ci.yml` on Node 20/22 + `.github/workflows/dependency-audit.yml` across Node, Python `pip-audit`, and `.NET 9`) validates cross-version and Python audit coverage on the PR.
  - **Next action:** Owner reviews PR diff and green CI checks and decides merge authority. Post-merge, verify main CI and GitHub Pages (`12 REST Operations`), then publish paired handover v6 and registry sync in separate support-repository PRs.
