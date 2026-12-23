# auth-separation-screenplay-poc — Backlog

**Version:** 25. `AUTH-POC-MAINT-02` closed on 2026-12-23: [PR #37](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/37) merged as `305a393`, exact-head `main` [CI run `51292128603`](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/51292128603) and [Pages run `51292128547`](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/51292128547) passed (`28/28` unit tests, `48/48` BDD scenarios on Node and Polyglot, `0` advisories across Node/Python/.NET 9, weekly `dependency-audit.yml` added), and live GitHub Pages returned HTTP `200` (`75,147` B). No item is outstanding; the project rests.

Version 24 recorded `AUTH-POC-MAINT-02` as implemented on 2026-12-21 on branch `maint/auth-poc-maint-02-xps-01-residual-hardening` under owner-approved [plan v1](implementation-plans/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md) (subsuming `POC-CAND-02` and `POC-CAND-04`, awaiting owner merge authority). The ten roadmap tickets remain closed.

Version 23 closed POC-CAND-07 on 2026-12-18: [PR 34](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/34) merged as `5f210f8` and [PR 35](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/35) as `4ecea62`, and on main [CI run 50241102495](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241102495) reported 11 of 11 unit tests and 44 of 44 scenarios on both servers on Node 20 and 22. No item is outstanding. The ten roadmap tickets remain closed.

Version 22 recorded POC-CAND-07 as implemented on 2026-12-17 under the owner-approved [plan v1](implementation-plans/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md): `TestStageManager.reset()` dismisses every actor, so no scenario starts with another's tokens, response or credentials. Merges and main CI are still to be recorded. The ten roadmap tickets remain closed.

Version 21 recorded POC-CAND-07 as an unauthorised candidate on 2026-12-17, with [plan v1](implementation-plans/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md) proposed. Nothing is outstanding. The ten roadmap tickets remain closed.

Version 20 closed POC-CAND-06 on 2026-12-16: [PR 31](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/31) merged as `a978da3` and [PR 32](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/32) as `baaad1f`, and on main [CI run 49813683951](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813683951) reported 44 of 44 on both servers on Node 20 and 22. No item is outstanding. The ten roadmap tickets remain closed.

Version 19 recorded POC-CAND-06 as implemented on 2026-12-16 under the owner-approved [plan v1](implementation-plans/2026-12-16_poc-cand-06-authz-contract-error-responses.md): both AuthZ services give the contract's 400, 401 and 404 error responses, and Node refuses actions and roles outside the contract. Merges and main CI are still to be recorded. The ten roadmap tickets remain closed.

Version 18 recorded POC-CAND-06 as an unauthorised candidate on 2026-12-16, with [plan v1](implementation-plans/2026-12-16_poc-cand-06-authz-contract-error-responses.md) proposed. Nothing is outstanding. The ten roadmap tickets remain closed.

Version 17 closed POC-CAND-05 on 2026-12-16: [PR 28](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/28) merged as `0769992` and [PR 29](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/29) as `b72ac43`, and on main [CI run 49735870975](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49735870975) reported 39 of 39 on both servers on Node 20 and 22. No item is outstanding. The ten roadmap tickets remain closed.

Version 16 recorded POC-CAND-05 as implemented on 2026-12-15 under the owner-approved [plan v1](implementation-plans/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md): the C# User Profile service keeps the preferences a request does not send, and lists the fields sent in `ProfileUpdated`. Merges and main CI are still to be recorded. The ten roadmap tickets remain closed.

Version 15 recorded POC-CAND-05 as an unauthorised candidate on 2026-12-15, with [plan v1](implementation-plans/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md) proposed. Nothing is outstanding. The ten roadmap tickets remain closed.

Version 14 closed POC-CAND-03 on 2026-12-15: [PRs 23 to 26](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/26) merged, the last as `c53e41d`, and on main [CI run 49620742862](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49620742862) reported 36 of 36 on both servers on Node 20 and 22. No item is outstanding. The ten roadmap tickets remain closed.

Version 13 recorded POC-CAND-03 as implemented on 2026-12-15 under the owner-approved [plan v2](implementation-plans/2026-12-15_poc-cand-03-enforce-profile-authorisation.md): every service now verifies bearer tokens with AuthN, AuthZ takes identity from the token, and the User Profile API asks AuthZ before every write. POC-CAND-04 recorded as an unauthorised candidate. The ten roadmap tickets remain closed.

Version 12 closed POC-CAND-01 on 2026-12-15: [PR 20](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/20) merged as `321d68b` and [PR 21](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/21) as `7423335`, and [CI run 49570528926](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49570528926) passed on Node 20 and 22. The ten roadmap tickets remain closed.

Version 11 recorded POC-CAND-01 as implemented on 2026-12-15 under the owner-approved [plan v1](implementation-plans/2026-12-15_poc-cand-01-count-verified-scenarios.md): `verify` now counts the scenarios each run finished. The ten roadmap tickets remain closed.

Version 10 closed AUTH-POC-MAINT-01 on 2026-12-13.

Version 9 opened the approved tooling repair on 2026-12-13.

Version 8 recorded POC-CAND-02 from P-15 batch 2 on 2026-12-13. Nothing was outstanding.

Version 7 — One unauthorised candidate, POC-CAND-01, added from the portfolio verdict-script survey (P-15) on 2026-12-12.  
Version 6 — **Phase 3 Operational Hardening & Maintenance Complete** (2026-09-09). Strategy 3 (Specification-First Monorepo with Phased Multi-Stack Parity).  
**Last Updated:** 2026-12-21  
**Based on:** Original Design Specification Draft (archived outside this repository), Initial Code Review (`.review/CODE_REVIEW_Antigravity_v1_20260819T1000Z`), and Antigravity Gemini 4 v1 Code Review (`.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md`)

This backlog tracks the phased delivery of `auth-separation-screenplay-poc`. Ordering is by phase and priority score.

**Priority Scoring System:**
- **Score = Security Impact (0–10) + Breakage Probability (0–10) + Maintenance Burden (0–10)**
- **HIGH (20–30) / MEDIUM (10–19) / LOW (0–9)**

---

## Phase 0 — Specifications & BDD Gherkin Suite (Completed)

#### POC-P0-01: Author OpenAPI 3.1 & AsyncAPI 3.0 Contract Specs — Score: 18
**Priority Score:** Security Impact (4) + Breakage Probability (8) + Maintenance Burden (6) = **18 (MEDIUM)**  
**Status:** Closed (Delivered 2026-08-18)  
**Objective:** Author canonical OpenAPI 3.1 schemas for AuthN, AuthZ, and User Profile APIs, plus AsyncAPI 3.0 schemas for audit/notification event channels in `specs/`.  
**Success Criteria:**
- [x] OpenAPI 3.1 files (`authn-api_v1.yaml`, `authz-api_v1.yaml`, `userinfo-api_v1.yaml`) pass `@redocly/cli` linting (0 errors, 0 warnings).
- [x] AsyncAPI 3.0 file (`events_v1.yaml`) passes `@asyncapi/parser` validation.
- [x] `npm run verify` gate passes cleanly.

#### POC-P0-02: Author Canonical BDD Gherkin Feature Suite — Score: 17
**Priority Score:** Security Impact (3) + Breakage Probability (7) + Maintenance Burden (7) = **17 (MEDIUM)**  
**Status:** Closed (Delivered 2026-08-18)  
**Objective:** Author the single source of truth BDD Gherkin feature files under `features/` covering AuthN, AuthZ, User Profile, and Audit logging integration.  
**Success Criteria:**
- [x] Scenarios under `features/{authn,authz,profile,integration}/` cover happy path, negative authorization, and event audit logging (30 scenarios across 9 feature files).
- [x] All features pass `@cucumber/gherkin` parser validation.

---

## Phase 1 — Node.js Baseline SUT & Screenplay Test Suite (Completed)

#### POC-P1-01: Implement Node.js Reference SUT Services with Swagger UI — Score: 16
**Priority Score:** Security Impact (4) + Breakage Probability (6) + Maintenance Burden (6) = **16 (MEDIUM)**  
**Status:** Closed (Delivered 2026-08-18)  
**Objective:** Implement baseline Node.js SUT services for AuthN (port 3001), AuthZ (port 3002), and User Profile (port 3003) with in-memory state, event bus messaging, and embedded Swagger UI endpoints (`/docs`).  
**Success Criteria:**
- [x] SUT boots deterministically and cleanly via unified orchestrator `createSutCluster()`.
- [x] Swagger UI interactive docs available at `/docs` across AuthN, AuthZ, and User Profile services.
- [x] Key discovery (`/.well-known/jwks.json`) and token signing/verification working in AuthN.
- [x] RBAC and dynamic policy checks working in AuthZ.
- [x] Profile CRUD and event publishing working in UserProfile.

#### POC-P1-02: Implement Promise-Native Screenplay Test Harness — Score: 15
**Priority Score:** Security Impact (2) + Breakage Probability (6) + Maintenance Burden (7) = **15 (MEDIUM)**  
**Status:** Closed (Delivered 2026-08-18)  
**Objective:** Build the TypeScript Screenplay test layer using `hand-baked-screenplay-pattern` executing the shared `features/` Gherkin suite.  
**Success Criteria:**
- [x] Actors (`Alice`, `Bob`, `Charlie`), Abilities (`CallAnApi`, `ReceiveEvents`, `HoldTokens`), Tasks (`AuthenticateWith`, `VerifyToken`, `TerminateSession`, `CheckPermission`, `ManageProfile`), and Questions (`TheLastResponse`, `TheAccessDecision`, `TheEmittedEvents`, `TheProfileDetails`) execute all scenarios.
- [x] `npm test` runs 100% green against local SUTs (30/30 scenarios passed).
- [x] Unified `npm run verify` gate passes specifications, linting, and BDD tests.

---

## Phase 2 — Polyglot SUT Expansion & Secondary Test Runners (Completed)

#### POC-P2-01: Implement Secondary Polyglot SUT Services (Python / C#) — Score: 14
**Priority Score:** Security Impact (3) + Breakage Probability (5) + Maintenance Burden (6) = **14 (MEDIUM)**  
**Status:** Closed (Delivered 2026-08-18)  
**Objective:** Implement alternate service targets in Python (FastAPI AuthZ) and C# (.NET 9 ASP.NET Core User Profile) to demonstrate contract interchangeability against the exact same BDD features.  
**Success Criteria:**
- [x] Python FastAPI AuthZ service implemented under `sut-polyglot/python-authz/` conforming to `specs/authz-api_v1.yaml`.
- [x] C# ASP.NET Core User Profile service implemented under `sut-polyglot/dotnet-userinfo/` conforming to `specs/userinfo-api_v1.yaml`.
- [x] Multi-stack orchestrator `createPolyglotCluster()` spawns live Python and .NET targets and bridges audit events.
- [x] `npm run test:polyglot` executes all 30 canonical Gherkin scenarios against the polyglot stack with 100% green pass rate without changing any test or feature code.
- [x] Unified `npm run verify` gate validates contract linting, Node.js SUT execution, and Polyglot SUT execution.

---

## Phase 3 — Operational Hardening & Maintenance

#### POC-P3-01: Add GitHub Actions CI Matrix Workflow — Score: 18
**Priority Score:** Security Impact (3) + Breakage Probability (7) + Maintenance Burden (8) = **18 (MEDIUM)**  
**Status:** Closed (2026-09-07)  
**Objective:** Establish `.github/workflows/ci.yml` matrix executing `npm run verify` across Node 20/22, Python 3.11+, and .NET 9 SDK on pull requests and main pushes.  
**Success Criteria:**
- [x] `.github/workflows/ci.yml` configured with least-privilege permissions (`contents: read`).
- [x] Validates contract linting, static type checking, Node.js reference SUT, and polyglot SUT execution in GitHub Actions runner.
- [x] Status checks report green in repository pull requests and main branch runs.

#### POC-P3-02: Remediate npm audit Security Vulnerabilities — Score: 20
**Priority Score:** Security Impact (8) + Breakage Probability (6) + Maintenance Burden (6) = **20 (HIGH)**  
**Status:** Closed (2026-09-07)  
**Objective:** Remediate 21 vulnerabilities (6 high, 15 moderate) reported by `npm audit` across `@redocly/cli`, `fast-uri`, and `@cucumber/messages`.  
**Success Criteria:**
- [x] High-severity `fast-uri` (SSRF/host confusion) and `@faker-js/faker` advisories resolved.
- [x] `npm audit` reports 0 vulnerabilities (or only accepted low-risk non-exploitable transitive dev dependencies).
- [x] `npm run verify` continues to pass 100% green without contract, linter, or BDD test regressions.

#### POC-P3-03: Legal & Packaging Normalisation — Score: 8
**Priority Score:** Security Impact (1) + Breakage Probability (2) + Maintenance Burden (5) = **8 (LOW)**  
**Status:** Closed (2026-09-08)  
**Objective:** Add root `LICENSE` file (MIT) matching package declarations and reconcile README documentation with actual verification scripts.  
**Success Criteria:**
- [x] Root `LICENSE` file created with standard MIT text (2026 Gary Brooks).
- [x] GitHub repository correctly detected as MIT licensed.
- [x] README §"Validation Gate" accurately reflects `scripts/verify.mjs` execution model.

#### POC-P3-04: Decouple Provider from Sibling Workspace Path — Score: 16
**Priority Score:** Security Impact (2) + Breakage Probability (6) + Maintenance Burden (8) = **16 (MEDIUM)**  
**Status:** Closed (2026-09-08)  
**Objective:** Decouple `hand-baked-screenplay-pattern` from local relative file path (`file:../hand-baked-screenplay-pattern`) to permit standalone cloning and external CI runner execution.  
**Success Criteria:**
- [x] `package.json` pins immutable `hand-baked-screenplay-pattern` release (v0.3.0) or packaged bundle per ADR-0002 pattern.
- [x] Clean clone installs and runs `npm run verify` without requiring sibling repository checkout.

#### POC-P3-05: Publish Multi-Spec Static API Reference to GitHub Pages — Score: 15
**Priority Score:** Security Impact (2) + Breakage Probability (5) + Maintenance Burden (8) = **15 (MEDIUM)**  
**Status:** Closed (2026-09-09)  
**Objective:** Author a deterministic, dependency-free static API reference generator and validator covering all 4 microservice and event contracts (AuthN, AuthZ, User Profile, Domain & Audit Events), deploy via GitHub Pages workflow, and integrate the documentation action into the portfolio landing page.  
**Success Criteria:**
- [x] In-repo deterministic HTML/CSS renderer (`scripts/render-api-docs-lib.mjs`) generates self-contained multi-spec documentation site with interactive navigation, operation cards, schemas, and raw YAML download links.
- [x] Build script (`scripts/generate-api-docs.mjs`) and drift/integrity validator (`scripts/check-api-docs.mjs`) enforce 100% contract coverage, byte-stability, zero external network calls, and zero external asset loads.
- [x] GitHub Pages publication workflow (`.github/workflows/pages.yml`) deploys `docs-site/` on push to `main` via `actions/upload-pages-artifact@v5` and `actions/deploy-pages@v5`.
- [x] Published endpoint `https://gbrooks1970.github.io/auth-separation-screenplay-poc/` verified live (HTTP 200 OK, 74,538 bytes; PR #11, merged as `50efcd6`).
- [x] Linked on `portfolio-landing` showcase card under typed `documentation` action (`btn documentation` with document glyph; PR #45, merged as `598eec5`).

---

## Maintenance

### AUTH-POC-MAINT-01. Repair development dependencies

**Closed on 2026-12-13.** The project owner approved [v1](implementation-plans/2026-12-10_auth-poc-maint-01-development-dependencies.md)
and the merge of [PR 18](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/18).
[Verification on main](implementation-plans/2026-12-10_auth-poc-maint-01-development-dependencies.md#delivery-on-13-december-2026)
confirmed that the full audit fell from seven affected entries to zero.
Production stayed at zero. As with POC-P3-02, the priority was high
(20 points for security impact 8, breakage probability 6 and maintenance
burden 6). The [local verification log](implementation-logs/2026-12-13_auth-poc-maint-01-development-dependencies.md)
records the comparison and controls.

  - [x] Clear both audits locally without changing the provider, contracts or Node matrix.
  - [x] Preserve discovery and execution on both targets. Check a failed binding and recovery.
  - [x] Verify both hosted jobs, integrated checks and the deployed API reference.

Review the scoped glob override at each Cucumber upgrade. Remove it in a
separately verified change once the runner supports both Node versions with
a clean native dependency tree and passes the discovery and parity checks.

### POC-CAND-01. Count the scenarios `npm run verify` reports as passed

**Closed on 2026-12-15.** Raised as a candidate on 2026-12-12 by the portfolio
verdict-script survey (P-15), [section 2.1](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/portfolio-docs/PORTFOLIO_VERDICT_SCRIPT_NEGATIVE_CONTROLS_SURVEY_2026-12-12.md#21-gates-found-to-pass-on-empty-or-missing-input),
read at main `ce388ca`. The project owner approved [plan v1](implementation-plans/2026-12-15_poc-cand-01-count-verified-scenarios.md)
on 2026-12-15, reopening the project for this item only. The priority was low
(7 points for security impact 1, breakage probability 3 and maintenance burden 3).

Steps 5 and 6 of `scripts/verify.mjs` printed `All 30 BDD Scenarios passed 100% green` as
fixed text. At `364ffb7`, a Cucumber run narrowed to one feature (4 scenarios) and a run that
matched no feature both passed `verify`. Each run now writes Cucumber's message output to a
temporary file. `scripts/lib/scenario-count.mjs` counts the finished scenarios, and `verify` fails
when the count differs from the step 3 count, when none ran, or when Cucumber reports the run
as unsuccessful. The [implementation log](implementation-logs/2026-12-15_poc-cand-01-count-verified-scenarios.md)
records the controls. The owner authorised the merges of [PR 20](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/20)
and [PR 21](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/21). On main, [CI run 49570528926](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49570528926) reported 30 of 30 on both
servers on Node 20 and 22, and [Pages run 49570529180](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49570529180) deployed the API reference.

  - [x] Each run's scenario count is read from Cucumber's own output (the message formatter) and
        compared with the step 3 count; a mismatch fails `verify`.
  - [x] The printed line reports the counted number: `30 of 30 declared BDD scenarios passed`.
  - [x] Recorded negative controls: with one feature, `verify` exits 1 with "Cucumber finished 4
        scenario(s); the feature files declare 30"; with no feature, it exits 1 with "no scenario
        ran". Seven `node:test` cases, run by `verify` as step 0, keep this in CI.

The rest of the Antigravity Gemini 4 review's finding R-02, and its other findings, are not
tracked here yet. They are outside this item.

### POC-CAND-03. Enforce authentication and authorisation in every service

**Closed on 2026-12-15.** Raised from the [Antigravity Gemini 4 review](../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
of 13 December 2026, findings R-01 and R-03, both HIGH. The project owner approved
[plan v2](implementation-plans/2026-12-15_poc-cand-03-enforce-profile-authorisation.md) on
2026-12-15, reopening the project for this item only. The priority is high (20 points for
security impact 9, breakage probability 6 and maintenance burden 5).

At `b4068b5`, the cross-service scenario that claimed a 403 never called the User Profile API,
and both User Profile services accepted any non-empty `Authorization` header or an
undocumented `x-bypass-auth` header. With his own token, Bob overwrote Alice's profile (200);
a junk token got 200; the bypass header alone deleted a profile (204). AuthZ ignored bearer
tokens and trusted the role in the request; JWKS published a fake modulus; logout needed no
token and always recorded Alice; refresh tokens used `Math.random()`. The fixes went in as
three stacked PRs, one per service, each with a tests-first commit that failed against the
services before the fix. The [implementation log](implementation-logs/2026-12-15_poc-cand-03-enforce-profile-authorisation.md)
records the controls. The owner authorised the merges of [PR 23](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/23) to
[PR 26](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/26); the last merged as `c53e41d`. On main, [CI run 49620742862](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49620742862)
reported 36 of 36 on both servers on Node 20 and 22, and [Pages run 49620742541](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49620742541)
deployed the API reference.

  - [x] On both servers, Bob's PUT, PATCH and DELETE on Alice's profile return 403 and change
        nothing; Alice, a SecurityAdmin, may still edit Bob's.
  - [x] A missing or forged token gets 401 from logout, every `/authz/*` endpoint and every
        `/profiles/*` endpoint; the bypass header has no effect.
  - [x] AuthZ refuses a claimed user ID or role that differs from the token and its records.
  - [x] The JWKS key verifies a token AuthN issued; logout records the token's own user;
        refresh tokens carry 32 random bytes; Python AuthZ no longer allows credentials with
        wildcard origins.
  - [x] `verify` reports 36 of 36 on both servers (30 before); the cross-service steps call the
        services and assert what they return.

R-04's `npm audit` part was already clear (0 vulnerabilities on 15 December 2026). Its
undeclared `js-yaml` is part of POC-CAND-02. R-02's remaining parts are POC-CAND-04.

### POC-CAND-05. Keep the profile preferences a request does not send, on both servers

**Closed on 2026-12-16.** Raised from the [Antigravity Gemini 4 review](../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
of 13 December 2026, finding R-05 (MEDIUM), its C# PATCH and `updated_fields` parts. The
project owner approved [plan v1](implementation-plans/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md) on 2026-12-15, reopening
the project for this item only. The priority is medium (12 points for security impact 2,
breakage probability 6 and maintenance burden 4).

At `6947f58`, the C# User Profile service read a request's `preferences` into a type whose
fields default to `en-GB`, `dark` and notifications on. After Alice set `fr-FR` and
notifications off, a PATCH sending only `theme` reset both on the polyglot server; the Node
server kept them. C# also published a fixed `updated_fields` list. Requests now use nullable
fields, and `updated_fields` lists the top-level fields sent. A tests-first commit failed 3 of
39 scenarios on the polyglot server before the fix. The [implementation log](implementation-logs/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md)
records the controls. The owner authorised the merges of [PR 28](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/28) and
[PR 29](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/29); the second merged as `b72ac43`. On main, [CI run 49735870975](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49735870975)
reported 39 of 39 on both servers on Node 20 and 22, and [Pages run 49735870854](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49735870854)
deployed the API reference.

  - [x] On both servers, preferences a PUT or PATCH leaves out keep their stored values.
  - [x] On both servers, `ProfileUpdated.updated_fields` lists the fields the request sent.
  - [x] The new scenarios failed on the polyglot server before the fix, and `verify` reports
        39 of 39 on both servers after it (36 before).

The rest of R-05 is not tracked here yet.

### POC-CAND-06. Give the contract's AuthZ error responses on both servers

**Closed on 2026-12-16.** Raised from the [Antigravity Gemini 4 review](../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
of 13 December 2026, finding R-05 (MEDIUM), its Python vs Node error-schema part. The project
owner approved [plan v1](implementation-plans/2026-12-16_poc-cand-06-authz-contract-error-responses.md) on 2026-12-16, reopening
the project for this item only. The priority is medium (12 points for security impact 3,
breakage probability 5 and maintenance burden 4).

At `b07217c`, Python AuthZ answered every malformed permission check with FastAPI's 422 and
`{"detail": …}`, even without a token, and an unknown user's roles with 404 `{"detail": …}`.
Node AuthZ permitted the made-up action `PURGE` for a SecurityAdmin and answered the role
`Wizard` with 403. Python now checks the token first and returns the contract's bodies; Node
refuses out-of-contract values with 400. A tests-first commit failed 2 of 44 scenarios on the
Node server and 5 of 44 on the polyglot server. The [implementation log](implementation-logs/2026-12-16_poc-cand-06-authz-contract-error-responses.md)
records the controls. The owner authorised the merges of [PR 31](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/31) and
[PR 32](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/32); the second merged as `baaad1f`. On main, [CI run 49813683951](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813683951)
reported 44 of 44 on both servers on Node 20 and 22, and [Pages run 49813683704](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813683704)
deployed the API reference.

  - [x] On both servers, a malformed or out-of-contract permission check gets 400 with a
        `ValidationError` body naming the field, and a request without a token gets 401.
  - [x] On both servers, an unknown user's roles and an unknown `/authz/` path get 404 with an
        `ErrorResponse` body, code `NOT_FOUND`.
  - [x] The new scenarios failed on today's services first, and `verify` reports 44 of 44 on
        both servers after the fix (39 before).

The rest of R-05 is not tracked here yet.

### POC-CAND-07. Start every scenario with fresh actors

**Closed on 2026-12-18.** Implemented on 2026-12-17. Raised from the [Antigravity Gemini 4 review](../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
of 13 December 2026, finding R-07 (MEDIUM), its token and response leakage part. The project
owner approved [plan v1](implementation-plans/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md) on 2026-12-17, reopening
the project for this item only. The priority is medium (10 points for security impact 1,
breakage probability 4 and maintenance burden 5).

At `a0b79cb`, `TestStageManager.reset()` merged the default identities into the actors' old
state. In 43 of 44 scenarios an actor started with the previous scenario's access token,
refresh token, last API response and `pendingCredentials`, and in all 44 the spotlight started
on Charlie. No scenario depended on it. `reset()` now dismisses every actor with
`Stage.engage` and puts the spotlight on Alice. Four unit tests of `reset()` failed on the old
code first. The [implementation log](implementation-logs/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md)
records the controls. The owner authorised the merges of [PR 34](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/34) and
[PR 35](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/35); the second merged as `4ecea62`. On main, [CI run 50241102495](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241102495)
reported 11 of 11 unit tests and 44 of 44 on both servers on Node 20 and 22, and [Pages run 50241102348](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241102348)
deployed the API reference.

  - [x] After `reset()`, no actor holds a token, refresh token, last response or
        `pendingCredentials`, the spotlight is on Alice, and the default identities remain.
  - [x] Four unit tests of `reset()` failed on the old code first, then passed, and run in
        step 0 of `verify`.
  - [x] `verify` still reports 44 of 44 on both servers.

The rest of R-07 is not tracked here yet.

### AUTH-POC-MAINT-02. XPS-01 Tranche 2 residual hardening, fail-closed gates, weekly audit and documentation reconciliation

**In progress (implemented on branch `maint/auth-poc-maint-02-xps-01-residual-hardening`, awaiting owner merge authority).** Approved by Gary Brooks on 2026-12-21 under [plan v1](implementation-plans/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md) (decisions `M2-D1` to `M2-D5` option a; owner retains sole merge authority). Closes the remaining findings from the Antigravity Gemini 4 v1 review (`R-02` to `R-11`), delivers `POC-CAND-02` and `POC-CAND-04`, adds the weekly three-stack dependency-audit workflow (`XPS-01` D6), resolves `semver@7.7.4` (`GHSA-rfgr-cjwv-66j6`), and reconciles static API reference metrics and project documentation.

  - [x] Workstream A: explicit `js-yaml`, scoped `semver: 7.8.6` override (`0/0` npm audit), pinned Python requirements, fail-closed `scripts/check-dotnet-audit.mjs`, weekly `.github/workflows/dependency-audit.yml`, and `docs/dependency-audit-policy.md`.
  - [x] Workstream B (`POC-CAND-02`, `POC-CAND-04`): `@redocly/cli` wired in `verify.mjs` Step 1, delegated `validate-asyncapi.mjs` and `validate-gherkin.mjs`, `check-api-docs.mjs` wired in Step 5, and permanent `node:test` negative controls in Step 0.
  - [x] Workstream C: `X-Internal-Test-Token` guards on `POST /events` and `POST /internal/reset`, shared `src/sut/httpHelpers.ts`, User Profile `PUT` `404`/`400` and nested `preferences.theme` parity across Node and C#, 4 new BDD scenarios (48 total, 12/12 OpenAPI ops), fixed C# `/docs` with SRI and `\u003c` escaping, hardened polyglot launcher and HTTP client timeouts, and minor `R-07` step fixes.
  - [x] Workstream D: dynamic stats bar in `render-api-docs-lib.mjs` (`12` REST ops across `9` paths) with `doc.security` fallback and `check-api-docs.mjs` assertions; reconciled `docs/project-contract.md`, `README.md`, `docs/backlog.md`, and `CHANGELOG.md`.
  - [x] Workstream E: SHA-pinned GitHub Actions with `persist-credentials: false`, `concurrency`, lockfile-only `npm audit`, failure uploads in `ci.yml`, and `timeout-minutes: 10` in `pages.yml`.
  - [ ] Owner merge and post-merge main CI / Pages verification.

## Candidates (subsumed by AUTH-POC-MAINT-02; closing upon merge)

Both previously recorded candidates are implemented in `AUTH-POC-MAINT-02` and will close once the owner merges the maintenance PR.

#### POC-CAND-02: Prove the API reference and specification lint scripts fail on bad input — Score: 5
**Priority Score:** Security Impact (1) + Breakage Probability (2) + Maintenance Burden (2) = **5 (LOW)**  
**Status:** Implemented in `AUTH-POC-MAINT-02` (2026-12-21); awaiting owner merge.  
**Provenance:** Portfolio [verdict-script survey](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/portfolio-docs/PORTFOLIO_VERDICT_SCRIPT_NEGATIVE_CONTROLS_SURVEY_2026-12-12.md) (P-15), read at `ce388ca` and re-checked at `56fee8e`, under the owner-approved [batch 2 plan](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/docs/implementation-plans/2026-12-12_p15-phase1-batch2-sort-remaining-rows.md).  
**Problem:** The repository has no unit tests, so nothing proves that `scripts/check-api-docs.mjs` (`check:api-docs`, the Pages "Check API reference" step), `scripts/validate-asyncapi.mjs` or `scripts/validate-gherkin.mjs` fails on a missing, empty or malformed input. The last two are also outside the `verify` chain, which re-implements them. `check-api-docs.mjs` imports `js-yaml`, which is not a declared devDependency.  
**Success Criteria:**
- [x] One bad-input fixture per script, with a test that expects a non-zero exit (`scripts/tests/contract-gates.test.mjs`, `scripts/tests/api-docs-gate.test.mjs`).
- [x] Duplicate logic removed from `scripts/verify.mjs`; Steps 2 and 3 delegate to `validate-asyncapi.mjs` and `validate-gherkin.mjs`, and `js-yaml` is declared in `package.json` `devDependencies`.

#### POC-CAND-04: Lint the OpenAPI contracts in `verify` and check the API reference on pull requests — Score: 9
**Priority Score:** Security Impact (2) + Breakage Probability (4) + Maintenance Burden (3) = **9 (LOW)**  
**Status:** Implemented in `AUTH-POC-MAINT-02` (2026-12-21); awaiting owner merge.  
**Provenance:** The [Antigravity Gemini 4 review](../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md) of 13 December 2026, finding R-02 (HIGH). Its scenario-count part was POC-CAND-01; delegating to the lint scripts overlaps POC-CAND-02.  
**Problem:** Step 1 of `verify` only checks that each OpenAPI file contains the text `openapi: 3.1.0`; it does not lint it, so a contract can break without failing the gate. `check:api-docs` runs only in the Pages workflow, so a pull request can change a contract without the API reference check.  
**Success Criteria:**
- [x] `verify` Step 1 runs `@redocly/cli` `lint` across all OpenAPI 3.1 specs, with permanent and live failing controls recorded.
- [x] `verify` Step 5 runs `scripts/check-api-docs.mjs` on every pull request in `.github/workflows/ci.yml`.

---

## Risk Summary

| Priority | Count | Status Distribution |
|---|---|---|
| HIGH (20–30) | 1 | 1 In Progress (`AUTH-POC-MAINT-02`, awaiting owner merge); 3 Closed (`POC-P3-02`, `AUTH-POC-MAINT-01`, `POC-CAND-03`) |
| MEDIUM (10–19) | 0 | 11 Closed (`POC-P0-01`, `POC-P0-02`, `POC-P1-01`, `POC-P1-02`, `POC-P2-01`, `POC-P3-01`, `POC-P3-04`, `POC-P3-05`, `POC-CAND-05`, `POC-CAND-06`, `POC-CAND-07`) |
| LOW (0–9) | 0 | 2 Closed (`POC-P3-03`, `POC-CAND-01`); `POC-CAND-02` and `POC-CAND-04` implemented under `AUTH-POC-MAINT-02` |
| **Total Outstanding** | **1** | `AUTH-POC-MAINT-02` implemented on branch and awaiting owner merge. |
| Resolved | 16 | POC-P0-01, POC-P0-02, POC-P1-01, POC-P1-02, POC-P2-01, POC-P3-01, POC-P3-02, POC-P3-03, POC-P3-04, POC-P3-05, AUTH-POC-MAINT-01, POC-CAND-01, POC-CAND-03, POC-CAND-05, POC-CAND-06, POC-CAND-07 |

