# Changelog

All notable changes to `auth-separation-screenplay-poc` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Security
- **XPS-01 Tranche 2 residual hardening, three-stack audits and internal control guards (`AUTH-POC-MAINT-02`)**:
  - Declared `js-yaml` (`^4.3.3`) explicitly in `devDependencies`, added scoped `"semver": "7.8.6"` override under `@cucumber/cucumber@12.9.0` clearing `GHSA-rfgr-cjwv-66j6` (`0/0` `npm audit`), and pinned exact Python AuthZ versions in `sut-polyglot/python-authz/requirements.txt`.
  - Added fail-closed `.NET 9` NuGet JSON audit checker (`scripts/check-dotnet-audit.mjs` + unit negative controls), weekly three-stack dependency-audit workflow (`.github/workflows/dependency-audit.yml`), and `docs/dependency-audit-policy.md`.
  - Guarded internal test-control routes (`POST /events` in Node AuthN; `POST /internal/reset` in Python AuthZ and C# User Profile) fail-closed behind `X-Internal-Test-Token` (`403 FORBIDDEN` when missing or mismatched).
  - Hardened Swagger UI HTML in Node (`src/sut/swagger/swaggerHtml.ts`) and C# (`Program.cs`) with HTML-escaped titles, `\u003c` escaping for embedded spec JSON, and verified SHA-384 SRI `integrity` attributes.
  - Pinned all GitHub Actions in `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `.github/workflows/dependency-audit.yml` to full commit SHAs with `persist-credentials: false`, added `concurrency`, lockfile-only `npm audit`, and failure-artefact uploads to `ci.yml`, and added `timeout-minutes: 10` to `pages.yml`.
- **Repair development dependencies (`AUTH-POC-MAINT-01`)**:
  - Upgraded `@cucumber/cucumber` to `12.9.0` with a scoped `glob: 14.0.9` override, clearing all 7 review-era development advisories (`cross-spawn`, `brace-expansion`, `js-yaml`, `fast-uri`, `glob`, `minimatch`) across Node 20 and 22.
- **Enforce authentication and authorisation in every service (`POC-CAND-03`)**:
  - The User Profile services (Node and C#) verify every bearer token with AuthN and ask AuthZ before each PUT, PATCH and DELETE. Before this change, any non-empty `Authorization` header was accepted, and so was the undocumented `x-bypass-auth` header, which is now removed. A DENIED decision returns 403 and changes nothing.
  - AuthZ (Node and Python) requires a verified bearer token on every `/authz/*` endpoint. It takes the subject from the token and the role from its own records, and denies a claimed `user_id` or `role` that differs. Both fields become optional in `PermissionCheckRequest`.
  - AuthN publishes its real signing key in JWKS. Logout requires a valid token and records the token's own user. Refresh tokens use 32 bytes from `randomBytes`.
  - Python AuthZ no longer allows credentials with wildcard CORS origins.
  - The User Profile contract gains the 403 response on PATCH.

### Fixed
- **Fail-closed verification gates, multi-stack parity, Swagger `/docs`, and dynamic API reference (`AUTH-POC-MAINT-02`, closing `POC-CAND-02` and `POC-CAND-04`)**:
  - Replaced `scripts/verify.mjs` Step 1's literal `openapi: 3.1.0` check with `@redocly/cli` `lint`, delegated Steps 2 and 3 to `scripts/validate-asyncapi.mjs` and `scripts/validate-gherkin.mjs`, wired `scripts/check-api-docs.mjs` as Step 5, and added permanent `node:test` negative controls for all verification gates in Step 0 and `npm run test:unit`.
  - Extracted shared `src/sut/httpHelpers.ts` (64 KB body limit, explicit `400 ValidationError` on malformed JSON, `server.on('error', reject)`, `closeAllConnections`) across all Node SUT services, with matching 64 KB cap and `400` malformed-JSON parity in C# `Program.cs`.
  - Closed remaining User Profile contract drift across Node and C#: `ReplaceProfile.withDetails` sends nested `preferences: { theme }`, removed undocumented top-level `theme`/`email_notifications`, enforced `404 PROFILE_NOT_FOUND` (no upsert) and required `name`/`email` (`400`) on `PUT /profiles/{user_id}`, tightened email validation consistently, and added 4 BDD scenarios (`PUT` 404, `PUT` missing name 400, `GET /authz/permissions` 200/401 — **48 scenarios**, 12/12 OpenAPI operations covered).
  - Fixed C# `/docs` spec loading via `USERINFO_SPEC_PATH` with parent-directory fallback and HTTP `500 SPEC_NOT_FOUND` if missing; hardened `polyglotLauncher.ts` (bounded pipe buffers, startup cleanup on failure, 5 s `SIGTERM` -> `SIGKILL`, fail-fast `/internal/reset`, stale C# Debug DLL rebuild check), `run-polyglot-tests.mjs` (`dotnet build` stderr propagation), `CallAnApi.ts` (`10 s` timeout), and `authn.steps.ts`/`integration.steps.ts` minor hardcodings.
  - Replaced hardcoded `9 REST Operations` and static `100% Green BDD Verification` in `scripts/render-api-docs-lib.mjs` with dynamically computed contract counts (`12` REST operations across `9` paths, `4` contracts, `4` channels, `9` events, `32` schemas), added top-level `doc.security` fallback, and asserted every stat in `scripts/check-api-docs.mjs`.
  - Reconciled `docs/project-contract.md`, `README.md`, `docs/backlog.md`, and `CHANGELOG.md` with current gates, event names, Apache-2.0 vendored provider attribution, and en-GB spelling.
- **Start every scenario with fresh actors (`POC-CAND-07`)**:
  - `TestStageManager.reset()` dismisses every actor before setting the default identities again. Before, it merged them into the old state, so in 43 of 44 scenarios an actor started with the previous scenario's access token, refresh token, last API response and pending credentials, and every scenario started with the spotlight on Charlie.
  - Four `node:test` unit tests of `reset()` run in step 0 of `verify` and in `npm run test:unit` (7 tests become 11). The 44 scenarios are unchanged.
- **Give the contract's AuthZ error responses on both servers (`POC-CAND-06`)**:
  - Python AuthZ returns the contract's 400 `ValidationError` for a malformed permission check, and `ErrorResponse` bodies (`NOT_FOUND` for 404), instead of FastAPI's 422 and `{"detail": …}`. It checks the bearer token before the body, so an anonymous caller gets 401 whatever it sends.
  - Node AuthZ refuses an `action` or `role` outside the contract's lists with 400. Before, it evaluated them: a SecurityAdmin was permitted the made-up action `PURGE`.
  - Five new scenarios cover both (39 become 44).
- **Keep the profile preferences a request does not send (`POC-CAND-05`)**:
  - The C# User Profile service no longer resets preferences that a PUT or PATCH leaves out. It read them into a type whose fields default to `en-GB`, `dark` and notifications on, so a theme-only PATCH reset a user's locale and notification choice. The Node service already kept them.
  - The C# `ProfileUpdated` event lists the top-level fields the request sent, as Node does, instead of a fixed list. The AsyncAPI contract now describes `updated_fields`.
  - Three new scenarios cover both (36 become 39).
- **Cross-service scenarios assert real behaviour (`POC-CAND-03`)**:
  - The "unauthorised profile mutation" scenario now sends Bob's PUT to the User Profile API and asserts the 403 and an unchanged profile. Before, it compared the number 403 with itself. The AuthZ-decision and persistence steps were empty; the audit step now checks records by event name and actor.
  - Six new scenarios cover a forged token, the bypass header, logout without a token, Bob's logout record, AuthZ without a token and a false role claim (30 become 36). The JWKS scenario now checks that the key verifies a real token.
- **Count the scenarios `npm run verify` reports as passed (`POC-CAND-01`)**:
  - Steps 5 and 6 of `scripts/verify.mjs` now read Cucumber's message output and fail unless the finished scenarios equal the count declared in the feature files. They print the counted number instead of a fixed `All 30`.
  - Added `scripts/lib/scenario-count.mjs` and seven `node:test` cases (`npm run test:unit`), which `verify` runs as step 0.
  - `scripts/run-polyglot-tests.mjs` passes its arguments on to Cucumber and no longer prints a fixed count.

### Added
- **Phase 3: Publish Multi-Spec Static API Reference to GitHub Pages (`POC-P3-05`)**:
  - Added deterministic, self-contained HTML/CSS renderer (`scripts/render-api-docs-lib.mjs`), generator (`scripts/generate-api-docs.mjs`), drift/integrity gate (`scripts/check-api-docs.mjs`), and `.github/workflows/pages.yml` publishing all 4 contracts to GitHub Pages.
- **Development Workflow Governance (`LIFECYCLE-P7-B3`)**:
  - Recorded standalone plan-first development workflow, approval/delivery metadata rules, and local verification checks in `README.md` and `docs/implementation-plans/`.
- **Phase 3: GitHub Actions CI Matrix Workflow (`POC-P3-01`)**:
  - Added `.github/workflows/ci.yml` executing unified verification gate across Node.js 20 and 22 with least-privilege permissions (`contents: read`).
  - Configured multi-stack dependencies including Python 3.12 (FastAPI), .NET 9 SDK (ASP.NET Core User Profile), and automated checkout/build of `hand-baked-screenplay-pattern` provider.

### Security
- **Phase 3: Remediate npm audit Security Vulnerabilities (`POC-P3-02`)**:
  - Upgraded `@redocly/cli` to `^2.51.2` eliminating `@faker-js/faker` arbitrary code execution advisory and OpenTelemetry transitive vulnerabilities.
  - Added dependency overrides for `fast-uri` (`^3.1.7`) and `uuid` (`^11.1.1`), resolving SSRF/host confusion and buffer bounds check vulnerabilities.
  - Reduced `npm audit` advisories from 21 (6 high, 15 moderate) to 0 vulnerabilities.

### Documentation
- **Phase 3: Legal & Packaging Normalisation (`POC-P3-03`)**:
  - Added root `LICENSE` file (MIT, 2026 Gary Brooks) matching package declarations.
  - Reconciled `README.md` §"Validation Gate" to accurately document `scripts/verify.mjs` multi-stage execution model and quality commands.
  - Normalised en-GB spelling across architecture and overview sections.

### Changed
- **Phase 3: Decouple Provider from Sibling Workspace Path (`POC-P3-04`)**:
  - Adopted ADR-0002, vendoring `hand-baked-screenplay-pattern-0.3.0.tgz` within `vendor/` and pinning `package.json` to `file:vendor/hand-baked-screenplay-pattern-0.3.0.tgz`.
  - Decoupled test harness from local sibling folder (`file:../hand-baked-screenplay-pattern`), allowing standalone cloning and execution.
  - Streamlined `.github/workflows/ci.yml` by removing multi-repository provider checkout and compilation steps.

## [0.3.0] - 2026-08-18

### Added
- **Phase 2: Polyglot SUT Expansion (`POC-P2-01`)**:
  - Implemented **Python FastAPI Authorisation Service** (`sut-polyglot/python-authz/`) on port 3002 implementing RBAC (`SecurityAdmin`, `StandardUser`, `Auditor`, `Guest`) and dynamic ABAC ownership evaluation conforming strictly to `specs/authz-api_v1.yaml` with interactive Swagger UI at `/docs`.
  - Implemented **C# ASP.NET Core User Profile Service** (`sut-polyglot/dotnet-userinfo/`) on port 3003 in .NET 9 Minimal API implementing full profile CRUD (`GET`, `PUT`, `PATCH`, `DELETE`) with email format validation and bearer token enforcement conforming to `specs/userinfo-api_v1.yaml` with Swagger UI at `/docs`.
  - Added **Polyglot SUT Cluster Manager** (`src/support/polyglotLauncher.ts`) and standalone server runner (`src/sut/polyglotServer.ts`) managing multi-process lifecycle across Node.js, Python, and .NET.
  - Implemented cross-process event bridge forwarding domain events (`AccessDecisionLogged`, `ProfileUpdated`, `ProfileDeleted`) to the central audit broker over HTTP.
  - Enabled dynamic SUT target switching (`SUT_TARGET=nodejs` vs `SUT_TARGET=polyglot`).
  - Added `npm run test:polyglot` executing all **30 canonical BDD Gherkin scenarios** against the multi-stack polyglot backend with a **100% green pass rate** without altering a single scenario or test step.
  - Updated unified verification gate `scripts/verify.mjs` to validate contract linters, Node.js SUT execution, and Polyglot SUT execution end-to-end.

## [0.2.0] - 2026-08-18

### Added
- **Phase 1: Node.js Baseline SUT & Screenplay Test Suite (`POC-P1-01` & `POC-P1-02`)**:
  - Implemented Node.js reference SUT services with Swagger UI (`/docs`): AuthN (`AuthNService.ts`), AuthZ (`AuthZService.ts`), User Profile (`UserProfileService.ts`), EventBus (`EventBus.ts`), and cluster orchestrator (`server.ts`).
  - Implemented Promise-native Screenplay test automation harness using `hand-baked-screenplay-pattern` (Abilities, Tasks, Questions, Cucumber steps).
  - Executed all 30 canonical Gherkin scenarios in `features/` with 100% green pass rate.

## [0.1.0] - 2026-08-18

### Added
- **Phase 0: Specifications & BDD Gherkin Suite (`POC-P0-01` & `POC-P0-02`)**:
  - Expanded OpenAPI 3.1 contract schemas (`specs/authn-api_v1.yaml`, `specs/authz-api_v1.yaml`, `specs/userinfo-api_v1.yaml`).
  - Expanded AsyncAPI 3.0 contract (`specs/events_v1.yaml`).
  - Authored canonical BDD Gherkin feature suite under `features/` (30 scenarios across 9 feature files).
  - Integrated verification gate in `scripts/verify.mjs`.
