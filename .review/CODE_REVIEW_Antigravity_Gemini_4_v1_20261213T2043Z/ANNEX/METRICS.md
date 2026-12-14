# Annex: Metrics and Verification Evidence

[<- Back to Index](../00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Previous: Migration Plans](../07_MIGRATION_PLANS.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z
**Reviewed Revision:** `main` at `434e1ce7837fa8b1f615c7d58da57a325d1066e9`

---

## 1. Local Toolchain and Validation Command Results

Captured locally on Windows on 2026-12-13 (Node `v24.18.0`, npm `11.16.0`, Python `3.13.1`, `fastapi 0.121.2`, `uvicorn 0.38.0`, `pydantic 2.12.4`, .NET SDK `10.0.405` with .NET `9.0.321` SDK / `9.0.23` runtime):

| Command | Result | Exit | Key Captured Output |
|---|---|---|---|
| `npx tsc --noEmit` | PASS | 0 | Clean strict TypeScript check (0 errors) |
| `npm run lint:openapi` | PASS | 0 | All 3 OpenAPI 3.1 specs valid (`authn`, `authz`, `userinfo`); Redocly `2.91.0` update notice |
| `npm run lint:asyncapi` | PASS | 0 | `specs/events_v1.yaml`: valid AsyncAPI `3.0.0`, 4 channels, 4 operations, 0 warnings |
| `npm run lint:gherkin` | PASS | 0 | 30 scenarios across 9 `.feature` files |
| `npm run check:api-docs` | PASS | 0 | Deterministic, 4 contracts covered, self-contained, `74,538` bytes |
| `cucumber-js --dry-run` | PASS | 0 | 30 scenarios (30 skipped), 135 steps (135 skipped) in `0m00.199s`; Node v24 untested warning |
| `npm run test:bdd` | PASS | 0 | 30 scenarios (30 passed), 135 steps (135 passed) in `0m00.660s` |
| `npm run build` | PASS | 0 | `tsc --noEmit` + `dotnet build sut-polyglot/dotnet-userinfo`: 0 warnings, 0 errors (`27.27s`) |
| `npm run verify` | PASS | 0 | Node SUT: 30/30 (`0m00.761s`); Polyglot SUT: 30/30 (`0m05.596s`) |
| `npm audit` | FAIL | 1 | 7 vulnerabilities (4 moderate, 2 high, 1 critical) in `devDependencies` |
| `npm audit --omit=dev` | PASS | 0 | `found 0 vulnerabilities` |
| `dotnet list ... package --vulnerable` | PASS | 0 | 0 vulnerable NuGet packages |
| `pip-audit` | SKIPPED | N/A | `pip-audit` not installed in host Python environment |

---

## 2. Active `npm audit` Vulnerability Ledger

Captured from `npm audit` on `434e1ce`:

| Package | Locked Version | Scope | Severity | Advisory IDs | Remediation Path |
|---|---|---|---|---|---|
| `cross-spawn` | `7.0.6` | dev | CRITICAL | `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f` | `npm audit fix` |
| `brace-expansion` | `2.1.4` | dev | HIGH | `GHSA-q2hr-2g5m-vwhr`, `GHSA-qhr7-859c-m2p7`, `GHSA-6j4f-fj2g-mc7p` | `npm audit fix` |
| `js-yaml` | `4.3.1` | dev (phantom direct import) | HIGH | `GHSA-2883-xcg3-v3hh` | Declare in `devDependencies` + `npm audit fix` |
| `fast-uri` | `3.1.7` | dev (override in `package.json`) | MODERATE | `GHSA-hrr3-gc8f-f4qj`, `GHSA-w74x-v6f9-j3xg`, `GHSA-xhq7-xmqj-769h`, `GHSA-wjr9-j795-jxcr`, `GHSA-333x-w4r6-6crp` | Bump override past `3.1.8` + `npm audit fix` |
| `glob` | `<=14.0.5` | dev (via `@cucumber/cucumber`) | MODERATE | `GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g` | Upgrade `@cucumber/cucumber` (`11.3.0` -> `13.3.0`) |
| `minimatch` | `7.0.0 - 11.0.7` | dev (via `@cucumber/cucumber`) | MODERATE | `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4` | Upgrade `@cucumber/cucumber` (`11.3.0` -> `13.3.0`) |
| `@cucumber/cucumber` | `11.3.0` | dev | MODERATE | Transitive via `glob` / `minimatch` | Upgrade to `13.3.0` (breaking change) |

---

## 3. Outdated Direct npm Dependencies

Captured from `npm outdated` on `434e1ce`:

| Package | Current | Wanted | Latest | Notes |
|---|---|---|---|---|
| `@asyncapi/parser` | `3.6.3` | `3.6.6` | `3.6.6` | Minor patch behind |
| `@cucumber/cucumber` | `11.3.0` | `11.3.0` | `13.3.0` | Major behind; warns on Node 24; carries `glob`/`minimatch` advisories |
| `@cucumber/gherkin` | `28.0.0` | `28.0.0` | `43.1.0` | Major behind |
| `@cucumber/messages` | `24.1.0` | `24.1.0` | `35.0.0` | Major behind |
| `@redocly/cli` | `2.51.2` | `2.91.0` | `2.91.0` | Minor behind (40 minor releases) |
| `@types/node` | `22.20.1` | `22.20.8` | `26.6.12` | Aligned to Node 22 CI target |
| `tsx` | `4.23.12` | `4.23.16` | `4.23.16` | Patch behind |
| `typescript` | `5.9.3` | `5.9.3` | `7.0.2` | Current 5.x series |

Production dependency: `hand-baked-screenplay-pattern@0.3.0` (`file:vendor/hand-baked-screenplay-pattern-0.3.0.tgz`, `76,438` bytes, `Apache-2.0`, 0 transitive dependencies).

---

## 4. Contract-to-BDD Coverage Matrix

### OpenAPI 3.1 REST Operations (12 Operations Across 9 Paths; 32 Total Schemas Across All 4 Specs)

Note: [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (line 749) erroneously displays `9 REST Operations` instead of `12`.

| Service | Operation | Documented Status Codes | Exercised in BDD | Untested / Gap Notes |
|---|---|---|---|---|
| AuthN | `GET /.well-known/jwks.json` | 200, 404, 500 | 200 | 404, 500; mock modulus `mock_rsa_modulus_2048` returned (R-03) |
| AuthN | `POST /auth/login` | 200, 400, 401, 423 | 200, 400, 401 | 423 lockout unimplemented and untested |
| AuthN | `POST /auth/verify` | 200, 401 | 200, 401 | Missing token 401 path untested |
| AuthN | `POST /auth/refresh` | 200, 401 | 200, 401 | Token rotation / replay of consumed refresh token untested |
| AuthN | `POST /auth/logout` | 200, 401 | 200 | 401 unimplemented and untested; `SessionRevoked` hardcodes Alice (R-03) |
| AuthZ | `POST /authz/check-permission` | 200, 400, 401, 403 | 200, 403 | 400, 401 untested; 401 unimplemented; Python returns 422 on bad body (R-05) |
| AuthZ | `GET /authz/roles/{user_id}` | 200, 401, 404 | 200 | 401, 404 untested; Python returns `detail` instead of `ErrorResponse` (R-05) |
| AuthZ | `GET /authz/permissions` | 200, 401 | **None** | Entire endpoint untested in BDD |
| UserProfile | `GET /profiles/{user_id}` | 200, 401, 403, 404 | 200, 401, 404 | 403 unimplemented and untested |
| UserProfile | `PUT /profiles/{user_id}` | 200, 400, 401, 403, 404 | 200, 400 | 401, 403, 404 untested; 403/404 unimplemented; faked 403 in integration step (R-01) |
| UserProfile | `PATCH /profiles/{user_id}` | 200, 400, 401, 404 (403 missing from spec) | 200 | 400, 401, 403, 404 untested; C# clobbers omitted `preferences` fields (R-05) |
| UserProfile | `DELETE /profiles/{user_id}` | 204, 401, 403, 404 | 204 | 401, 403, 404 untested; 403 unimplemented |

### AsyncAPI 3.0 Domain Events (4 Channels, 9 Messages)

| Channel | Event Message | Emitted by SUTs | Asserted in BDD | Notes |
|---|---|---|---|---|
| `authn.events` | `UserAuthenticated` | Yes (Node AuthN) | Yes (`audit-logging.feature`) | `ip_address` omitted |
| `authn.events` | `AuthenticationFailed` | Yes (Node AuthN) | No | Emitted on 401 login, never asserted |
| `authn.events` | `SessionRevoked` | Yes (Node AuthN) | No | Hardcodes `usr_alice_123` (R-03) |
| `authz.events` | `AccessDecisionLogged` | Yes (Node & Python) | Yes (`audit-logging`, `cross-service-flow`) | Python swallows HTTP bridge failures |
| `authz.events` | `RoleAssigned` | No | No | Contract-only; no role-mutation endpoint |
| `authz.events` | `PermissionRevoked` | No | No | Contract-only; no permission-mutation endpoint |
| `userinfo.events` | `ProfileUpdated` | Yes (Node & C#) | Yes (`audit-logging.feature`) | C# hardcodes `updated_fields` (R-05) |
| `userinfo.events` | `ProfileDeleted` | Yes (Node & C#) | No | Emitted on DELETE, never asserted |
| `audit.events` | `AuditRecordLogged` | Yes (`EventBus.ts` mirror) | Partial (`length >= 3` only) | Event names and payload schema never asserted (R-01) |

---

## 5. Backlog Claim Verification Ledger

| Backlog Item / Doc Claim | Claimed Status (`docs/backlog.md` v8) | Verified Empirical Status (`434e1ce`) |
|---|---|---|
| `POC-P0-01` (OpenAPI & AsyncAPI specs + `verify`) | Closed | Specs pass `lint:openapi`/`lint:asyncapi` individually, but `verify.mjs` skips Redocly (R-02) |
| `POC-P0-02` (30 BDD Gherkin scenarios) | Closed | Verified: 30 scenarios across 9 feature files parse cleanly (0 tags) |
| `POC-P1-01` (Node SUT + Swagger UI + JWKS + RBAC) | Closed | Partial mismatch: JWKS returns mock modulus, AuthZ/logout skip Bearer auth, UserProfile has `x-bypass-auth` & no `403` (R-03) |
| `POC-P1-02` (Screenplay harness, 30/30 green) | Closed | 30/30 exit 0, but `integration.steps.ts` fakes `403` and skips persistence check (R-01) |
| `POC-P2-01` (Polyglot Python/C# parity) | Closed | 30/30 exit 0, but C# `/docs` is broken (R-06), C# `PATCH` clobbers preferences, and Python returns `422`/`detail` (R-05) |
| `POC-P3-01` (GitHub Actions CI matrix) | Closed | Exists and runs `build` + `verify`, but omits `lint:openapi`, `check:api-docs`, and `npm audit` (R-02, R-11) |
| `POC-P3-02` (Remediate `npm audit` to 0 vulns) | Closed | **Contradicted:** `npm audit` currently fails with 7 devDependency vulnerabilities (1 critical, 2 high, 4 moderate) (R-04) |
| `POC-P3-03` (MIT `LICENSE` & `README` sync) | Closed | `LICENSE` matches MIT; `README.md` has drifted (backlog v6, 3 refs, inaccurate `verify.mjs` step 1) (R-09) |
| `POC-P3-04` (Vendored Screenplay tarball) | Closed | Verified: `vendor/hand-baked-screenplay-pattern-0.3.0.tgz` decouples sibling checkouts cleanly |
| `POC-P3-05` (Multi-spec static API reference) | Closed | Deterministic and self-contained (`74,538` bytes), but hardcodes `9 REST Operations` instead of `12` (R-09) |
| `POC-CAND-01` (Count executed Cucumber scenarios) | Unauthorised candidate (LOW 7) | Confirmed still open in `verify.mjs` lines 96 & 104 (R-02) |
| `POC-CAND-02` (Negative controls & `js-yaml`) | Unauthorised candidate (LOW 5) | Confirmed still open: 0 unit tests, duplicated lint logic, undeclared `js-yaml` (R-02, R-04) |

---

[<- Previous: Migration Plans](../07_MIGRATION_PLANS.md) | [Back to Index](../00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md)
