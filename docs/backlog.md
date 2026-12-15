# auth-separation-screenplay-poc — Backlog

**Version:** 12. POC-CAND-01 closed on 2026-12-15: [PR 20](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/20) merged as `321d68b` and [PR 21](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/21) as `7423335`, and [CI run 49570528926](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49570528926) passed on Node 20 and 22. The ten roadmap tickets remain closed.

Version 11 recorded POC-CAND-01 as implemented on 2026-12-15 under the owner-approved [plan v1](implementation-plans/2026-12-15_poc-cand-01-count-verified-scenarios.md): `verify` now counts the scenarios each run finished. The ten roadmap tickets remain closed.

Version 10 closed AUTH-POC-MAINT-01 on 2026-12-13.

Version 9 opened the approved tooling repair on 2026-12-13.

Version 8 recorded POC-CAND-02 from P-15 batch 2 on 2026-12-13. Nothing was outstanding.

Version 7 — One unauthorised candidate, POC-CAND-01, added from the portfolio verdict-script survey (P-15) on 2026-12-12.  
Version 6 — **Phase 3 Operational Hardening & Maintenance Complete** (2026-09-09). Strategy 3 (Specification-First Monorepo with Phased Multi-Stack Parity).  
**Last Updated:** 2026-12-15  
**Based on:** Design Specification Draft ([`../project-specs/potential-project-outlines/auth-separation-screenplay-poc.md`](../../project-specs/potential-project-outlines/auth-separation-screenplay-poc.md)) and Initial Code Review (`.review/CODE_REVIEW_Antigravity_v1_20260819T1000Z`)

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

## Candidates (not authorised)

These are recorded for the owner. None is started or authorised, and each needs an implementation plan and owner approval first. They do not count as outstanding.

#### POC-CAND-02: Prove the API reference and specification lint scripts fail on bad input — Score: 5
**Priority Score:** Security Impact (1) + Breakage Probability (2) + Maintenance Burden (2) = **5 (LOW)**  
**Status:** Candidate, added 2026-12-13. Not started and not authorised.  
**Provenance:** Portfolio [verdict-script survey](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/portfolio-docs/PORTFOLIO_VERDICT_SCRIPT_NEGATIVE_CONTROLS_SURVEY_2026-12-12.md) (P-15), read at `ce388ca` and re-checked at `56fee8e`, under the owner-approved [batch 2 plan](https://github.com/GBrooks1970/test-automation-portfolio/blob/main/docs/implementation-plans/2026-12-12_p15-phase1-batch2-sort-remaining-rows.md).  
**Problem:** The repository has no unit tests, so nothing proves that `scripts/check-api-docs.mjs` (`check:api-docs`, the Pages "Check API reference" step), `scripts/validate-asyncapi.mjs` or `scripts/validate-gherkin.mjs` fails on a missing, empty or malformed input. The last two are also outside the `verify` chain, which re-implements them. `check-api-docs.mjs` imports `js-yaml`, which is not a declared devDependency.  
**Success Criteria:**
- [ ] One bad-input fixture per script, with a test that expects a non-zero exit.
- [ ] Either the two lint scripts join `verify`, or the duplicate logic in `verify.mjs` is removed and they are called instead.

---

## Risk Summary

| Priority | Count | Status Distribution |
|---|---|---|
| HIGH (20–30) | 0 | 2 closed (POC-P3-02, AUTH-POC-MAINT-01) |
| MEDIUM (10–19) | 0 | 8 Closed (POC-P0-01, POC-P0-02, POC-P1-01, POC-P1-02, POC-P2-01, POC-P3-01, POC-P3-04, POC-P3-05) |
| LOW (0–9) | 0 | 2 Closed (POC-P3-03, POC-CAND-01) |
| **Total Outstanding** | **0** | The unauthorised candidate POC-CAND-02 remains excluded. |
| Resolved | 12 | POC-P0-01, POC-P0-02, POC-P1-01, POC-P1-02, POC-P2-01, POC-P3-01, POC-P3-02, POC-P3-03, POC-P3-04, POC-P3-05, AUTH-POC-MAINT-01, POC-CAND-01 |

