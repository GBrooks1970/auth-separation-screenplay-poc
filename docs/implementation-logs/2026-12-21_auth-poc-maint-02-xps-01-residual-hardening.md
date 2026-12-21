# Implementation log for AUTH-POC-MAINT-02 (XPS-01 Tranche 2 residual hardening)

**Date:** 2026-12-21

**Session Goal:** Execute owner-approved Tranche 2 child plan `AUTH-POC-MAINT-02 v1` across Workstreams A through E: resolve the live `semver@7.7.4` audit advisory and add three-stack weekly dependency auditing (`XPS-01` D6), close `POC-CAND-02` and `POC-CAND-04` with fail-closed verification gates and negative controls, close residual multi-stack parity, Swagger `/docs`, subprocess, and internal control route gaps (`R-03`, `R-05` to `R-08`, `R-10`, `R-11`), compute dynamic API reference statistics (`R-09`), reconcile project documentation, and harden GitHub Actions workflows.

**Backlog Items:** [AUTH-POC-MAINT-02](../backlog.md#auth-poc-maint-02-xps-01-tranche-2-residual-hardening-fail-closed-gates-weekly-audit-and-documentation-reconciliation) (subsuming `POC-CAND-02` and `POC-CAND-04`)

**Git Branch / Commits (`maint/auth-poc-maint-02-xps-01-residual-hardening`, base `main` at `2e5c791`):**

| Commit | Scope | Summary |
|---|---|---|
| `15c13b0` | Governance | Record owner approval of `AUTH-POC-MAINT-02 v1` in plan and `_index.md` first |
| `620a9b3` | Workstream A (isolated deps) | Declare `js-yaml ^4.3.3`, extend `@cucumber/cucumber@12.9.0` override with `semver: 7.8.6`, refresh `package-lock.json`, pin `sut-polyglot/python-authz/requirements.txt` |
| `caf7a69` | Workstream A (audit tooling) | Add fail-closed `scripts/check-dotnet-audit.mjs`, 6 unit negative controls (`scripts/tests/dotnet-audit.test.mjs`), `docs/dependency-audit-policy.md`, and weekly `.github/workflows/dependency-audit.yml` |
| `83fa8a1` | Workstream B (tests-first) | Add failing negative controls (`scripts/tests/contract-gates.test.mjs`, `scripts/tests/api-docs-gate.test.mjs`) |
| `8bacf75` | Workstream B (gates) | Wire `@redocly/cli` into `scripts/verify.mjs` Step 1, delegate Steps 2 and 3 to `validate-asyncapi.mjs` and `validate-gherkin.mjs`, wire `check-api-docs.mjs` as Step 5, update `package.json` `test:unit` |
| `d8a50f5` | Workstream C (tests-first) | Add 4 BDD scenarios (`PUT` 404, `PUT` missing `name` 400, `GET /authz/permissions` 200 and 401 -> 48 scenarios, 12/12 OpenAPI ops) |
| `d2b39ea` | Workstream C (SUT hardening) | Add `X-Internal-Test-Token` guards on `POST /events` and `POST /internal/reset`, extract `src/sut/httpHelpers.ts`, align Node and C# User Profile `PUT`/`PATCH` validation and nested `preferences.theme`, fix C# `/docs` spec resolution with SRI/`\u003c` escaping, harden `polyglotLauncher.ts`, `run-polyglot-tests.mjs`, `CallAnApi.ts`, and minor `R-07` step fixes |
| `dd3124a` | Workstream D (API ref + docs) | Compute dynamic stats bar in `scripts/render-api-docs-lib.mjs` (`12` REST ops across `9` paths), add `doc.security` fallback, assert dynamic stats in `scripts/check-api-docs.mjs`, reconcile `docs/project-contract.md`, `README.md`, `docs/backlog.md`, and `CHANGELOG.md` |
| `4d66fb6` | Workstream E (workflows) | SHA-pin all GitHub Actions with `persist-credentials: false`, add `concurrency`, lockfile-only `npm audit`, failure diagnostic uploads to `ci.yml`, and `timeout-minutes: 10` to `pages.yml` |
| records commit | Records | Immutable implementation log, walkthrough, updated plan Outcome and `_index.md` |

## 1. Summary of work done

Owner **Gary Brooks** approved [plan v1](../implementation-plans/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md) on `2026-12-21` with all residual local decisions `M2-D1` to `M2-D5` approved as option `(a)` and separate owner merge authority retained. Approval was committed first (`15c13b0`) before any dependency, code, or workflow edit.

  - **Workstream A (Dependencies and weekly 3-stack audit):**
    - Declared `"js-yaml": "^4.3.3"` in `package.json` `devDependencies` and extended `overrides["@cucumber/cucumber@12.9.0"]` with `"semver": "7.8.6"` (same 7.x major, Node `>=10`), regenerating `package-lock.json` cleanly in an isolated rollback-friendly commit (`620a9b3`).
    - Checked OSV advisories for Python packages before pinning: local `starlette==0.49.3` carried 10 known advisories, so `sut-polyglot/python-authz/requirements.txt` was pinned to OSV-clean wheel-backed versions `fastapi==0.168.4`, `uvicorn==0.58.0`, `pydantic==2.14.4`, and `starlette==1.11.2`.
    - Added fail-closed `scripts/check-dotnet-audit.mjs`, 6 negative-control tests in `scripts/tests/dotnet-audit.test.mjs`, `docs/dependency-audit-policy.md`, and weekly `.github/workflows/dependency-audit.yml` (Mondays 06:00 UTC + `workflow_dispatch` + path-filtered `pull_request`).
  - **Workstream B (Fail-closed verification gates, `POC-CAND-02` and `POC-CAND-04`):**
    - Replaced `scripts/verify.mjs` Step 1's literal `openapi: 3.1.0` check with `@redocly/cli` `lint`.
    - Refactored `scripts/validate-asyncapi.mjs`, `scripts/validate-gherkin.mjs`, and `scripts/check-api-docs.mjs` into importable modules that remain runnable as standalone CLIs, removing duplicated AsyncAPI and Gherkin logic from `verify.mjs` and wiring `check-api-docs.mjs` as Step 5.
    - Added `scripts/tests/contract-gates.test.mjs` and `scripts/tests/api-docs-gate.test.mjs`, wired with `dotnet-audit.test.mjs` into Step 0 of `verify.mjs` and `npm run test:unit` (28 tests total, up from 11).
  - **Workstream C (Multi-stack parity, Swagger `/docs`, subprocess and internal guards):**
    - Guarded `POST /events` (`AuthNService.ts`) and `POST /internal/reset` (`main.py`, `Program.cs`) fail-closed behind `X-Internal-Test-Token` (`403 FORBIDDEN` when `INTERNAL_CONTROL_TOKEN` is unset or header mismatches). Generated per-run tokens inside `createSutCluster()` and `createPolyglotCluster()`.
    - Extracted `src/sut/httpHelpers.ts` (64 KB body limit -> `413`, malformed JSON -> `400 ValidationError`, `sendJson`, `sendCorsPreflight`, constant-time `isValidInternalToken`, shared `EMAIL_REGEX`) and attached `server.on('error', reject)` and `closeAllConnections?.()` across all three Node services.
    - Replaced ASP.NET Core `[FromBody]` binding on `PUT`/`PATCH` in `Program.cs` with `TryReadProfileBodyAsync` so invalid JSON returns the contract's `400 ValidationError` after `GuardAsync` (full Node/C# parity, 64 KB limit).
    - Closed remaining User Profile drift: `ReplaceProfile.withDetails` sends `{ name, email, preferences: { theme } }`; removed top-level `theme` (and Node's top-level `email_notifications`) from Node and C#; enforced `404 PROFILE_NOT_FOUND` (no upsert), required `name`/`email` (`400`), and stricter email regex on both stacks; updated `profile.steps.ts` invalid-email test to include `name: 'Alice Smith'`; added 4 BDD scenarios (`PUT` 404, `PUT` missing `name` 400, `GET /authz/permissions` 200 and 401 -> **48 scenarios**, 12/12 OpenAPI ops).
    - Fixed C# `/docs` spec resolution via `USERINFO_SPEC_PATH` + parent-directory fallback + HTTP `500 SPEC_NOT_FOUND` when missing; escaped `<` as `\u003c` and HTML-escaped titles in `swaggerHtml.ts` and `Program.cs`; added verified SHA-384 SRI `integrity` and `crossorigin="anonymous"` attributes to all three `unpkg.com` Swagger assets.
    - Hardened `polyglotLauncher.ts` (4 KB bounded diagnostic ring buffers, cleanup on startup error, 5 s `SIGTERM` -> `SIGKILL`, fail-fast `/internal/reset`, stale C# Debug DLL `mtime` rebuild check, `/docs` content readiness verification), `run-polyglot-tests.mjs` (`dotnet build` stderr output), `CallAnApi.ts` (`10 s` fetch timeout), Python/C# `AUTHN_URL` + stderr event-bridge logging, and minor `R-07` step fixes (`authn.steps.ts`, `integration.steps.ts`).
  - **Workstream D (Dynamic API reference metrics and documentation reconciliation):**
    - Replaced hardcoded `9 REST Operations` and static `100% Green BDD Verification` in `scripts/render-api-docs-lib.mjs` with dynamically computed contract statistics (`4` contracts, `12` REST operations, `9` REST paths, `4` channels, `9` domain events, `32` schemas), added top-level `doc.security` fallback in `renderOperation()`, and asserted every stat in `scripts/check-api-docs.mjs`.
    - Reconciled `docs/project-contract.md`, `README.md`, `docs/backlog.md`, `CHANGELOG.md`, `src/support/stage.ts`, and `sut-polyglot/python-authz/app/main.py` (en-GB spelling).
  - **Workstream E (CI and Pages workflow hardening):**
    - Pinned all 19 `uses:` references across `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `.github/workflows/dependency-audit.yml` to 40-character commit SHAs with `persist-credentials: false`, added `concurrency`, lockfile-only `npm audit`, and failure-log uploads to `ci.yml`, and added `timeout-minutes: 10` to both `pages.yml` jobs.
  - **Differences from the plan:** Branch named `maint/auth-poc-maint-02-xps-01-residual-hardening` per task instruction (plan prose line 210 abbreviated `residual-`). Added `starlette==1.11.2` explicitly alongside `fastapi==0.168.4`, `uvicorn==0.58.0`, and `pydantic==2.14.4` in `sut-polyglot/python-authz/requirements.txt` to guarantee zero OSV advisories in `pip-audit`.

## 2. Validation and verification evidence

Local environment: Windows host, Node `v24.18.0`, npm `11.16.0`, Python `3.13.1`, `.NET SDK 10.0.405` targeting `net9.0`.

### Mandatory failing negative controls (all exited non-zero as expected)

| Control | When run | Command / probe | Empirical result |
|---|---|---|---|
| Contract & API-docs gate tests-first (`83fa8a1`) | Before Workstream B refactor | `node --test scripts/tests/contract-gates.test.mjs scripts/tests/api-docs-gate.test.mjs` | Exit `1`: 2/2 test files failed (`SyntaxError`: unrefactored scripts lacked exports) |
| New BDD scenarios tests-first on Node (`d8a50f5`) | Before Workstream C fix | `npm run test:bdd` | Exit `1`: `48 scenarios (2 failed, 46 passed)` (`PUT` unknown ID returned `200` instead of `404`; `PUT` missing `name` returned `200` instead of `400`) |
| New BDD scenarios tests-first on Polyglot (`d8a50f5`) | Before Workstream C fix | `npm run test:polyglot` | Exit `1`: `48 scenarios (2 failed, 46 passed)` (identical 2 failures on C# UserProfile) |
| Pre-fix Polyglot `/docs` & internal routes probe | Before Workstream C fix | Live cluster probe on `3001-3003` | `PRE_FIX_DOCS_EMPTY_SPEC: true`, `HAS_PROFILES_PATH: false`; `POST /events` = `200`, Python `/internal/reset` = `200`, C# `/internal/reset` = `200` |
| Disposable invalid OpenAPI `$ref` live gate probe | After Workstream E (`4d66fb6`) | Replaced `#/components/schemas/UserProfile` with `#/components/schemas/NonExistentProbeSchema` in `specs/userinfo-api_v1.yaml` (keeping `openapi: 3.1.0`), ran `npm run verify` | Exit `1` at Step 1 (`no-unresolved-refs` from `@redocly/cli`); restored via `git checkout -- specs/userinfo-api_v1.yaml`, clean recovery `npm run verify` exited `0` |
| Permanent automated negative controls in Step 0 | Every `npm run verify` and `npm run test:unit` | 5 test suites under `scripts/tests/` | All 28 tests pass (covering bad OpenAPI, bad AsyncAPI, bad Gherkin, drifted/poisoned API docs, empty/bad/missing/vulnerable NuGet JSON, Cucumber scenario count, and Stage reset) |

### Post-implementation positive verification checks (at `4d66fb6`)

| Check | Result |
|---|---|
| `npm ci` | Exit `0`: `added 302 packages, and audited 303 packages`, `found 0 vulnerabilities` |
| `npm audit --package-lock-only --omit=dev` | Exit `0`: `found 0 vulnerabilities` |
| `npm audit --package-lock-only` | Exit `0`: `found 0 vulnerabilities` |
| `npm audit --omit=dev` / `npm audit` | Exit `0`: `found 0 vulnerabilities` (both) |
| `npm ls --all --depth=0` & `npm explain semver/js-yaml/glob` | Exit `0`: `semver@7.8.6` overridden under `@cucumber/cucumber@12.9.0`, `js-yaml@4.3.3` direct devDependency, `glob@14.0.9` overridden |
| `node scripts/check-dotnet-audit.mjs` | Exit `0`: `OK: 0 vulnerable NuGet packages across 1 project (UserProfileService)` |
| `npm run build` | Exit `0`: `tsc --noEmit` clean; `dotnet build sut-polyglot/dotnet-userinfo` `0 Warning(s), 0 Error(s)` |
| `npm run test:unit` | Exit `0`: `28` tests, `28` passed, `0` failed |
| `npm run check:api-docs` & `npm run docs:api` | Exit `0`: `deterministic, 4 contracts, 12 REST ops across 9 paths, 4 channels, 9 events, 32 schemas, self-contained; 75147 bytes` |
| `npm run verify` (including post-probe recovery) | Exit `0`: Step 0 `28/28` unit tests; Step 1 Redocly 3 OpenAPI specs valid; Step 2 AsyncAPI 3.0.0 valid (4 channels, 4 ops, 0 warnings); Step 3 Gherkin 48 scenarios across 9 files; Step 4 contract/backlog aligned; Step 5 `check-api-docs` PASS; Step 6 Node SUT `48 of 48` scenarios (`218` steps); Step 7 Polyglot SUT `48 of 48` scenarios (`218` steps) |
| Post-fix runtime probe (Node cluster) | `docsStatus: 200` (with SRI), invalid JSON `PUT` -> `400 Validation failed`, top-level `theme: "light"` ignored (`preferences.theme` stayed `"dark"`), unauth & wrong-token `POST /events` -> `403`, ports `3001-3003` free after stop |
| Post-fix runtime probe (Polyglot cluster) | `docsStatus: 200` (`docsHasProfilesPath: true`, `docsHasSri: true`, no empty spec), unauth & wrong-token Python/C# `/internal/reset` and Node `/events` -> all `403`, invalid JSON `PUT` -> `400 Validation failed`, top-level `theme: "light"` ignored (`preferences.theme` stayed `"dark"`), ports `3001-3003` free after stop |
| Workflow YAML and SHA-pin verification | `ci.yml` (5 actions), `pages.yml` (4 actions), `dependency-audit.yml` (10 actions): all valid YAML, `0` unpinned actions |

**Not run locally:** Node 20, Node 22, Python 3.12, `pip-audit`, and GitHub Pages deployment. Hosted PR CI (`.github/workflows/ci.yml` and `.github/workflows/dependency-audit.yml`) covers Node 20, Node 22, Python 3.12, and `pip-audit`; `.github/workflows/pages.yml` runs on `main` after owner merge.

**Clean-up:** Temporary disposable probe edit restored immediately (`git status --short` clean). Ports `3001`, `3002`, and `3003` verified free after all cluster runs.

## 3. Status

Implemented and verified locally on branch `maint/auth-poc-maint-02-xps-01-residual-hardening`. Ready for PR publication, hosted PR CI verification, and explicit project-owner merge authority.
