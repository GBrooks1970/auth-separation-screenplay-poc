---
version: 1
created: 2026-12-21T16:33Z
updated: 2026-12-23T10:48Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: AUTH-POC-MAINT-02
status: implemented
approved: "2026-12-21"
approved-by: Gary Brooks
merge-authority: owner
delivered: "2026-12-23"
delivered-by: Antigravity (merged on owner authority)
pull-request: GBrooks1970/auth-separation-screenplay-poc#37
merge-commit: 305a393
language: en-GB
---

# Implementation plan: AUTH-POC-MAINT-02 - XPS-01 Tranche 2 residual hardening, fail-closed gates, weekly audit and documentation reconciliation

Read the [workflow](../../README.md#development-workflow), [project contract](../project-contract.md), [backlog](../backlog.md), and [plan index](_index.md). This child plan operates under the owner-approved portfolio umbrella programme `XPS-01 v1` (Tranche 2, 2026-12-14, Decisions D1, D2, D6 and D7) and scopes only the verified remaining deltas on `main` at `2e5c791` after the 2026-12-13 to 2026-12-18 merges (`AUTH-POC-MAINT-01` and `POC-CAND-01`, `03`, `05`, `06` and `07`).

## Goal, scope, exclusions and acceptance criteria

**Goal.** Reopen `auth-separation-screenplay-poc` for one consolidated Tranche 2 maintenance item (`AUTH-POC-MAINT-02`) that closes every verified residual gap from the [Antigravity Gemini 4 v1 code review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md) (`R-02` to `R-11`), delivers the two remaining backlog candidates (`POC-CAND-02` and `POC-CAND-04`), introduces the portfolio-standard weekly three-stack dependency-audit workflow (`XPS-01` D6), resolves the newly disclosed `semver@7.7.4` audit advisory, and removes all remaining Section D documentation and API-reference contradictions.

### In scope

  - **Workstream A (Theme 1 and XPS-01 D6 - dependencies and weekly audit):**
    - Declare `js-yaml` (`^4.3.3`) explicitly in `package.json` `devDependencies` (closing the phantom-dependency part of `R-04` and `POC-CAND-02`).
    - Resolve the live `npm audit` failure (`semver@7.7.4`, `GHSA-rfgr-cjwv-66j6`, 3 moderate affected entries under `@cucumber/cucumber@12.9.0`) via scoped override `semver: 7.8.6` (Decision M2-D1) while preserving Node 20 and 22 support and the existing override removal criteria.
    - Pin exact tested package versions in `sut-polyglot/python-authz/requirements.txt` for reproducible CI installs and `pip-audit` checks.
    - Add a fail-closed `.NET` NuGet JSON audit checker (`scripts/check-dotnet-audit.mjs`), a weekly scheduled three-stack audit workflow (`.github/workflows/dependency-audit.yml` covering Node, Python `pip-audit`, and `.NET 9`), and `docs/dependency-audit-policy.md`.
  - **Workstream B (Theme 2 / `POC-CAND-02` and `POC-CAND-04` - fail-closed verification gates and negative controls):**
    - Replace `scripts/verify.mjs` Step 1's literal `openapi: 3.1.0` substring check with real `@redocly/cli` linting (`redocly lint`).
    - Eliminate duplicated AsyncAPI and Gherkin validation code by delegating `scripts/verify.mjs` Steps 2 and 3 to `scripts/validate-asyncapi.mjs` and `scripts/validate-gherkin.mjs` (refactored into importable modules that also remain runnable as standalone CLIs).
    - Wire `npm run check:api-docs` into `scripts/verify.mjs` so pull-request CI blocks API-reference drift before merge.
    - Add `node:test` negative-control tests proving non-zero failure on bad inputs for OpenAPI Redocly linting, `validate-asyncapi.mjs`, `validate-gherkin.mjs`, `check-api-docs.mjs`, and `check-dotnet-audit.mjs`, wired into `npm run test:unit` and `scripts/verify.mjs` Step 0.
  - **Workstream C (Theme 3 and residual `R-03`, `R-05`, `R-06`, `R-07`, `R-08`, `R-10`, `R-11` - multi-stack parity, Swagger `/docs`, subprocess reliability and internal control guards):**
    - Guard internal test-only routes (`POST /events` in `AuthNService.ts`, `POST /internal/reset` in `main.py` and `Program.cs`) behind an opt-in shared test-control token header (`X-Internal-Test-Token`, set via `INTERNAL_CONTROL_TOKEN` by cluster launchers) while preserving `POC-CAND-03`'s delivered AuthN/AuthZ/UserProfile security design (Decision M2-D2).
    - Close remaining `R-05` User Profile contract drift: update `ManageProfile.ts` (`ReplaceProfile.withDetails`) to send `{ name, email, preferences: { theme } }`, remove undocumented top-level `theme` (and Node's top-level `email_notifications`) from Node and C#, enforce `404 PROFILE_NOT_FOUND` (no upsert) and required `name`/`email` (`400 ValidationError`) on `PUT /profiles/{user_id}` across both stacks, tighten email validation consistently, and update `src/steps/profile.steps.ts` so the invalid-email test supplies a valid `name`.
    - Add BDD scenarios (tests-first) for `PUT` on a non-existent profile (`404`), `PUT` missing required `name` (`400`), and `GET /authz/permissions` (`200` and `401`, bringing OpenAPI operation coverage from 11/12 to 12/12).
    - Fix C# `/docs` Swagger UI spec path resolution (`R-06`) via `USERINFO_SPEC_PATH` with parent-directory fallback and fail-fast HTTP `500` if missing; escape `<` as `\u003c` and HTML-escape titles in `swaggerHtml.ts` and `Program.cs`; add SRI `integrity` and `crossorigin="anonymous"` attributes to `unpkg.com` Swagger assets; verify non-empty `/docs` spec content in polyglot checks.
    - Harden Node HTTP servers and polyglot process lifecycle (`R-08`, `R-11`): extract shared `src/sut/httpHelpers.ts` (64 KB body cap, explicit `400` on invalid JSON instead of silent `{}` coercion), attach `server.on('error', reject)` and `closeAllConnections?.()`, add `AbortSignal.timeout(10_000)` in `CallAnApi.ts`, drain child pipes into bounded diagnostic buffers, clean up child processes on startup failure, await child exit with 5 s `SIGKILL` escalation, fail fast on `/internal/reset` errors, avoid executing stale C# Debug DLLs when sources are newer, propagate `dotnet build` stderr in `run-polyglot-tests.mjs`, and read `AUTHN_URL` for Python/C# event forwarding with stderr logging on error.
    - Fix the two small `R-07` step hardcodings (`authn.steps.ts` line 123 and `integration.steps.ts` line 15 hardcoded `alice@example.com`; `authn.steps.ts` line 85 ignored endpoint argument).
  - **Workstream D (Theme 4 and `R-09`, `R-11` - static API reference metrics and documentation reconciliation):**
    - Derive all stats-bar counts dynamically from `parsedSpecs` in `scripts/render-api-docs-lib.mjs` (`4` Service Contracts, `12` REST Operations, `9` REST Paths, `4` Event Channels, `9` Domain Events, `32` Contract Schemas; replacing hardcoded `9 REST Operations` and static `100% Green BDD Verification`), honour top-level `doc.security` fallback in `renderOperation()`, and assert every computed stat count in `scripts/check-api-docs.mjs`.
    - Reconcile `docs/project-contract.md` (remove non-existent `docker compose` and `pytest`), `README.md` (remove stale `backlog v6`, `"all three live API references"`, wrong snake_case event names, inaccurate Step 1 wording, US spelling `synchronization`; add vendored Apache-2.0 attribution and audit policy link), `docs/backlog.md` (fix broken `../../project-specs/potential-project-outlines/auth-separation-screenplay-poc.md` link, update `Last Updated`, close `POC-CAND-02` and `POC-CAND-04` under `AUTH-POC-MAINT-02`), `CHANGELOG.md` (record missing `POC-P3-05`, `LIFECYCLE-P7-B3`, `AUTH-POC-MAINT-01` and new `AUTH-POC-MAINT-02`), and en-GB comments in touched files (`stage.ts`, `main.py`).
  - **Workstream E (Theme 5 and `R-11` - CI and Pages workflow hardening):**
    - Pin all GitHub Actions in `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, and `.github/workflows/dependency-audit.yml` to full commit SHAs with version comments and `persist-credentials: false`.
    - Add `concurrency` (`cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}`), lockfile-only `npm audit` verification, and failure-artefact upload to `.github/workflows/ci.yml`.
    - Add `timeout-minutes: 10` to both jobs in `.github/workflows/pages.yml`.

### Exclusions (out of scope)

  - **Work already delivered and closed on `main` (`2e5c791`):** Do not re-implement or revert `AUTH-POC-MAINT-01` (Cucumber `12.9.0` + `glob 14.0.9`), `POC-CAND-01` (scenario-count check and 7 unit tests), `POC-CAND-03` (real RSA JWKS, `/auth/verify` across AuthN/AuthZ/UserProfile, cross-user `403`, `x-bypass-auth` removal, `randomBytes(32)` refresh tokens, real logout `sub`, Python `allow_credentials=False`, real `integration.steps.ts` assertions), `POC-CAND-05` (C# `PreferencesUpdate` nullable DTO and `SentFieldsAsync`), `POC-CAND-06` (Python/Node AuthZ `400`/`401`/`404` contract error parity), or `POC-CAND-07` (`Stage.engage` actor reset and 4 unit tests).
  - **Wider `R-07` Screenplay white-box decoupling:** Replacing `createActiveJwt`/`globalEventBus` in-process test helpers with HTTP-only event querying, injecting a `ServiceEndpoints` map across all tasks, extracting `src/contracts/types.ts`, or replacing `(actor as any).pendingCredentials` remains deferred, consistent with owner Decision D1 of `POC-CAND-07`.
  - **Wider `R-10` contract/suite expansion:** Implementing `423` account lockout, `Auditor` policy rules, Gherkin domain tags, or Python `pytest`/xUnit test suites remains out of scope for this maintenance pass (only the single untested REST endpoint `GET /authz/permissions` plus `PUT` `404`/`400` parity scenarios are added).
  - **Provider tarball and ADRs:** `vendor/hand-baked-screenplay-pattern-0.3.0.tgz` (`ADR-0002`) and `ADR-0001` remain unchanged.
  - **Merging and post-merge root updates:** Owner retains separate merge authority for every PR; paired handover v6 (`XPS-01` D2) and `portfolio-prompts/registry.yml` updates follow in separate support-repository PRs only after target-repo merges and main CI/Pages pass.

### Acceptance criteria

  - `npm audit --package-lock-only --omit=dev` exits `0` (`0` vulnerabilities); `npm audit --package-lock-only` exits `0` (`0` vulnerabilities if M2-D1(a) is approved, or `0` high/critical with a documented exception if M2-D1(b) is chosen); `js-yaml` is explicitly declared in `package.json` `devDependencies`.
  - `node scripts/check-dotnet-audit.mjs` exits `0` confirming `UserProfileService` audited with `0` vulnerable NuGet packages; `.github/workflows/dependency-audit.yml` runs green on the PR covering Node, Python (`pip-audit`), and `.NET 9`.
  - `npm run test:unit` runs all existing 11 unit tests plus new negative-control tests proving non-zero failure on invalid OpenAPI, AsyncAPI, Gherkin, API-reference, and NuGet-audit inputs.
  - `npm run verify` runs Step 0 unit tests, Step 1 `@redocly/cli` OpenAPI linting, Step 2 `validate-asyncapi.mjs`, Step 3 `validate-gherkin.mjs`, Step 4 project-contract/backlog checks, Step 5 `check-api-docs.mjs`, and Steps 6 to 7 Node and Polyglot BDD suites (expected **48 of 48** declared scenarios passing on both servers: 44 existing + 4 new scenarios for `PUT` `404`, `PUT` missing `name` `400`, `GET /authz/permissions` `200`, and `GET /authz/permissions` `401`).
  - Both Node and C# User Profile services reject `PUT` on a non-existent profile with `404 PROFILE_NOT_FOUND`, reject `PUT` missing required `name`/`email` with `400 ValidationError`, reject undocumented top-level `theme`, and reject malformed JSON with `400`; `GET http://localhost:3003/docs` in polyglot mode returns HTTP `200` embedding the real non-empty `User Profile API` OpenAPI specification; unauthenticated calls to `POST /events` and `POST /internal/reset` fail closed (`403`).
  - Live-rendered static API reference reports `12` REST Operations, `9` REST Paths, `4` Service Contracts, `4` Event Channels, `9` Domain Events, and `32` Contract Schemas computed dynamically from `specs/*.yaml`, and `npm run check:api-docs` passes deterministically in both `verify` and PR CI.
  - Zero remaining contradictions in `docs/project-contract.md`, `README.md`, `docs/backlog.md`, and `CHANGELOG.md`; CI runs green on both Node 20 and Node 22 matrix jobs, and Pages deploys cleanly after merge.

## Evidence gathered before planning

All checks below ran read-only on `2026-12-21` against `auth-separation-screenplay-poc` `main` at `2e5c791` (Windows host: Node `v24.18.0`, npm `11.16.0`, Python `3.13.1`, `.NET SDK 10.0.405` with `net9.0` target). Nothing in the repository was changed during evidence collection.

### Concurrent-merge delta verified on `main` (`2e5c791`)

Between the code review (`434e1ce`, 2026-12-13) and `2e5c791` (2026-12-18), 54 commits merged across six completed items (last main CI run `50241102495`: 11/11 unit tests, 44/44 scenarios on Node 20 and 22, 0 open PRs):

| Review finding / XPS-01 item | Already delivered on `main` (`2e5c791`) | Verified remaining delta for `AUTH-POC-MAINT-02` |
|---|---|---|
| `R-01` (HIGH) Tautological `403` and empty steps | **100% closed** by [POC-CAND-03](2026-12-15_poc-cand-03-enforce-profile-authorisation.md) (PRs #23 to #26, `c53e41d`). Verified in `src/steps/integration.steps.ts` and `src/steps/common.steps.ts`: zero tautological or empty `Then` steps remain. | None. |
| `R-02` (HIGH) Gate bypass, zero-scenario pass, no PR doc check | **Partial:** [POC-CAND-01](2026-12-15_poc-cand-01-count-verified-scenarios.md) (PRs #20 to #21, `7423335`) added NDJSON scenario counting (`scripts/lib/scenario-count.mjs`) and 7 unit tests. | **`POC-CAND-02` + `POC-CAND-04` remain open:** `verify.mjs` Step 1 still checks `content.includes('openapi: 3.1.0')` (line 28); Steps 2 to 3 duplicate `validate-asyncapi.mjs` and `validate-gherkin.mjs`; `check:api-docs` is absent from `verify.mjs` and `ci.yml`; no negative-control tests exist for OpenAPI/AsyncAPI/Gherkin/API-docs scripts. |
| `R-03` (HIGH) / `XPS-01` D7 Security boundaries | **Almost 100% closed** by [POC-CAND-03](2026-12-15_poc-cand-03-enforce-profile-authorisation.md) (owner-approved 2026-12-15, post-XPS-01): real RSA JWK in `AuthNService.ts:18`, real logout `401` and `sub` attribution, `randomBytes(32)` refresh tokens, AuthN `/auth/verify` enforcement on every `/authz/*` and `/profiles/*` route across Node/Python/C#, AuthZ token-derived identity and role check, UserProfile write calls to AuthZ returning `403`, removal of `x-bypass-auth`, Python `allow_credentials=False` (D9). | Unauthenticated internal mutation routes remain exposed on main HTTP ports: `POST /events` (`AuthNService.ts:306`) and `POST /internal/reset` (`main.py:308`, `Program.cs:375`). Confirm `POC-CAND-03` D2/D9 closes `XPS-01` D7 (Decision M2-D2). |
| `R-04` (HIGH) / `XPS-01` D6 Dependencies and audits | **Partial:** [AUTH-POC-MAINT-01](2026-12-10_auth-poc-maint-01-development-dependencies.md) (PR #18, `ee07451`) cleared all 7 review-era advisories (`cross-spawn`, `brace-expansion`, `js-yaml`, `fast-uri`, `glob`, `minimatch`) via Cucumber `12.9.0` + scoped `glob 14.0.9`. | **New live advisory + 3 gaps:** `npm audit --package-lock-only` now fails (exit 1) with 3 moderate entries from `semver@7.7.4` (`GHSA-rfgr-cjwv-66j6`); `js-yaml` is still undeclared in `package.json`; `sut-polyglot/python-authz/requirements.txt` uses unpinned `>=` bounds; weekly three-stack audit workflow (D6) does not exist. |
| `R-05` (MEDIUM) Multi-stack contract drift | **Mostly closed** by [POC-CAND-05](2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md) (`b72ac43`, C# nullable `PreferencesUpdate` + `SentFieldsAsync`) and [POC-CAND-06](2026-12-16_poc-cand-06-authz-contract-error-responses.md) (`baaad1f`, Python/Node AuthZ `400`/`401`/`404` parity). | **3 remaining profile gaps:** `ManageProfile.ts:33` still sends non-spec top-level `theme` (accepted by `UserProfileService.ts:247,295`, `UserProfile.cs:58`, `Program.cs:269,327`); both `PUT /profiles/{user_id}` handlers upsert unknown IDs instead of `404` and skip required `name`/`email`; weak `@`-only email check and missing `name` in `profile.steps.ts:119`. |
| `R-06` (MEDIUM) Broken C# `/docs` and unhardened Swagger HTML | Not touched. | **100% remaining:** `Program.cs:169-170` reads missing `sut-polyglot/dotnet-userinfo/specs/userinfo-api_v1.yaml` and serves `""`; `swaggerHtml.ts` and `Program.cs` omit SRI hashes and `\u003c` escaping. |
| `R-07` (MEDIUM) Test isolation and Screenplay coupling | **Isolation part closed** by [POC-CAND-07](2026-12-17_poc-cand-07-fresh-actors-per-scenario.md) (PRs #34 to #35, `4ecea62`, `Stage.engage` + 4 unit tests). | Small step bugs remain (`authn.steps.ts:123` and `integration.steps.ts:15` hardcode `alice@example.com`; `authn.steps.ts:85` ignores `_endpoint`). Deeper white-box decoupling remains explicitly deferred. |
| `R-08` (MEDIUM) Subprocess lifecycle and server hardening | Not touched. | **100% remaining:** unread child pipes, leaked processes on startup failure, non-awaited `SIGTERM`, swallowed `/internal/reset` errors, stale C# Debug DLL hazard in `polyglotLauncher.ts`; suppressed `dotnet build` stderr in `run-polyglot-tests.mjs`; missing `error` listener/`closeAllConnections` in Node services; missing timeout in `CallAnApi.ts`; hardcoded `localhost:3001/events` with silent catch in Python/C#. |
| `R-09` (MEDIUM) Documentation and Pages metric drift | Partially refreshed per PR (`README.md` scenario count `44`, `CHANGELOG.md` entries for `POC-CAND-01..07`). | **Remaining contradictions:** `render-api-docs-lib.mjs:749,753` hardcodes `9 REST Operations` (actual: `12`) and `100% Green BDD Verification`; `docs/project-contract.md:11` cites non-existent `docker compose` and `pytest`; `README.md` cites `backlog v6` (line 7), `"all three live API references"` (line 52), wrong snake_case event names (line 70), US `synchronization` (line 92); `docs/backlog.md:38` has broken `../../project-specs/potential-project-outlines/auth-separation-screenplay-poc.md` link; `CHANGELOG.md` omits `POC-P3-05`, `LIFECYCLE-P7-B3`, `AUTH-POC-MAINT-01`. |
| `R-10` (LOW) Untested endpoints and unit tests | Unit test runner added (`11` tests in `scripts/tests/`); `44` scenarios now cover most error paths. | `GET /authz/permissions` remains the sole OpenAPI operation with 0 BDD scenarios (11/12 covered). |
| `R-11` (LOW) CI hardening, HTTP boilerplate, renderer, licence | Not touched. | **100% remaining:** floating `@v4`/`@v5` tags in `ci.yml` and `pages.yml`; missing `concurrency` in `ci.yml`; missing `timeout-minutes` in `pages.yml`; duplicated `parseBody`/`sendJson` with no body limit and silent `{}` on invalid JSON; `renderOperation` ignores `doc.security`; no Apache-2.0 attribution note for vendored Screenplay tarball. |

### Live read-only audit and inspection findings (`2026-12-21`, `main` at `2e5c791`)

| Finding | Consequence for the plan |
|---|---|
| `git status --short` clean on `main` at `2e5c791`; `gh pr list --state open` returns `0` open PRs. | Clean baseline with no in-flight conflicts to reconcile. |
| `npm audit --package-lock-only --omit=dev` exits `0` (`found 0 vulnerabilities`). | Production runtime surface (`hand-baked-screenplay-pattern@0.3.0`) remains clean. |
| `npm audit --package-lock-only` exits `1`: 3 moderate affected entries (`semver`, `@cucumber/cucumber`, `@cucumber/pretty-formatter`), 0 critical, 0 high, all from `semver@7.7.4` (`GHSA-rfgr-cjwv-66j6`, range `7.0.0 - 7.8.5`, fixed in `7.8.6`). | `@cucumber/cucumber@12.9.0` pins `semver: 7.7.4`, and read-only `npm view @cucumber/cucumber@13.3.0 dependencies` shows latest 13.3.0 still pins `semver: 7.8.5` (and drops Node 20). A scoped override `semver: 7.8.6` under `@cucumber/cucumber@12.9.0` (Node `>=10`, same major) clears all 3 moderate entries while preserving Node 20 and 22 (Decision M2-D1). |
| `js-yaml` is locked transitively at `4.3.3` (0 advisories; `v4-legacy` latest) and imported directly by `scripts/render-api-docs-lib.mjs:10` and `scripts/check-api-docs.mjs:8`, but omitted from `package.json`. | Add `"js-yaml": "^4.3.3"` to `devDependencies` (zero runtime API change vs `5.x` breaking changes). |
| `dotnet list sut-polyglot/dotnet-userinfo/UserProfileService.csproj package --vulnerable --include-transitive` exits `0` with `0` vulnerable packages. | Baseline is clean; because `dotnet list sut-polyglot/dotnet-userinfo/UserProfileService.csproj package --vulnerable --include-transitive` exits `0` even when advisories exist, `scripts/check-dotnet-audit.mjs` must parse `--format json` fail-closed. |
| Host `C:\Python313\python.exe` has `fastapi 0.121.2`, `uvicorn 0.38.0`, `pydantic 2.12.4`, `starlette 0.49.3`, and no `pip-audit` module; `sut-polyglot/python-authz/requirements.txt` uses unpinned `>=` lower bounds. | Pin exact tested versions in `requirements.txt` and run `pip-audit` inside the weekly CI audit workflow on Python 3.12 (noting local unavailability honestly). |
| Programmatic count across `specs/*.yaml` gives `4` contracts, `9` REST paths, `12` REST operations (`authn`: 5, `authz`: 3, `userinfo`: 4), `4` event channels, `9` domain events, `32` schemas (`23` OpenAPI + `9` AsyncAPI). | Replace hardcoded `9 REST Operations` and static `100% Green BDD Verification` in `scripts/render-api-docs-lib.mjs` with computed counts and assert them in `scripts/check-api-docs.mjs`. |

## Proposed design

### Workstream A: Dependencies and weekly three-stack audit (`Theme 1` and `XPS-01` D6)

  - **Manifest and lockfile (`package.json`, `package-lock.json`):**
    - Add `"js-yaml": "^4.3.3"` to `devDependencies` so static API-reference scripts no longer rely on transitive hoisting.
    - Under Decision M2-D1(a) (recommended), extend the existing `"@cucumber/cucumber@12.9.0"` override block in `package.json` from `{ "glob": "14.0.9" }` to `{ "glob": "14.0.9", "semver": "7.8.6" }`, preserving the existing `fast-uri` and `uuid` rules and keeping `hand-baked-screenplay-pattern` untouched. Regenerate `package-lock.json` cleanly in an isolated commit and record the same override removal criteria (remove once an upstream Cucumber release supports the active Node matrix with a clean native dependency tree).
  - **Python dependency pinning (`sut-polyglot/python-authz/requirements.txt`):**
    - Pin exact versions verified clean on Python 3.12 (CI) and Python 3.13 (local) for `fastapi`, `uvicorn`, and `pydantic` (verifying compatibility via `pip-audit` in CI).
  - **Fail-closed `.NET` NuGet audit script (`scripts/check-dotnet-audit.mjs`):**
    - Modelled on sibling portfolio projects, invoke `dotnet list sut-polyglot/dotnet-userinfo/UserProfileService.csproj package --vulnerable --include-transitive --format json` (or read `--input <path>` for unit negative controls), fail closed if output is empty, invalid JSON, missing `projects`, missing `UserProfileService`, or contains any vulnerability entry across `topLevelPackages` or `transitivePackages`, and optionally write `--report <path>` JSON evidence.
  - **Weekly scheduled audit workflow (`.github/workflows/dependency-audit.yml`) and policy (`docs/dependency-audit-policy.md`):**
    - Modelled on `gb.automation.smoketests.sudoku.poc` and Tranche 1 sibling repos: schedule `cron: '0 6 * * 1'` (Mondays 06:00 UTC), `workflow_dispatch`, and path-filtered `pull_request` (covering workflow, policy, `package.json`, `package-lock.json`, `sut-polyglot/python-authz/requirements.txt`, `sut-polyglot/dotnet-userinfo/UserProfileService.csproj`, and `scripts/check-dotnet-audit.mjs`).
    - Least-privilege `permissions: { contents: read }`, `concurrency` with `cancel-in-progress: false`, `timeout-minutes: 15`, SHA-pinned actions with `persist-credentials: false`.
    - Audits all three stacks:
      1. **Node:** `npm audit --package-lock-only --omit=dev` (0 tolerance) + `npm audit --package-lock-only` (0 tolerance if M2-D1(a) approved; `--audit-level=high` if M2-D1(b) selected) + `npm audit --package-lock-only --json` saved as evidence (no `npm ci` install scripts needed for Node audit).
      2. **Python:** install `sut-polyglot/python-authz/requirements.txt` and `pip-audit` on Python 3.12, run `pip-audit -r sut-polyglot/python-authz/requirements.txt --format json --output audit-evidence/pip-audit.json` (fails non-zero on any known vulnerability).
      3. **`.NET 9`:** `dotnet restore sut-polyglot/dotnet-userinfo/UserProfileService.csproj` + `node --test scripts/tests/dotnet-audit.test.mjs` + `node scripts/check-dotnet-audit.mjs --report audit-evidence/nuget-audit.json`.
    - Upload `audit-evidence/` with `if: always()`, `retention-days: 7`, `if-no-files-found: error`, and append a concise Markdown summary to `$GITHUB_STEP_SUMMARY`.

### Workstream B: Fail-closed verification gate and negative controls (`POC-CAND-02` and `POC-CAND-04`)

  - **`scripts/verify.mjs` refactor:**
    - **Step 0:** Run `node --import tsx --test` across all unit and negative-control test files (`scenario-count.test.mjs`, `stage-reset.test.mjs`, `contract-gates.test.mjs`, `api-docs-gate.test.mjs`, `dotnet-audit.test.mjs`), keeping `package.json` `test:unit` identical.
    - **Step 1 (replaces substring check):** Run `@redocly/cli` directly via `execFileSync(process.execPath, ['./node_modules/@redocly/cli/bin/cli.js', 'lint'], { stdio: 'inherit' })` so any broken OpenAPI 3.1 syntax, missing schema ref, or lint error fails `verify` and PR CI.
    - **Step 2:** Delegate to `validateAsyncApi()` exported from `scripts/validate-asyncapi.mjs` (which remains runnable directly as a CLI with an optional spec-path argument).
    - **Step 3:** Delegate to `validateGherkin()` exported from `scripts/validate-gherkin.mjs` (returning `{ files, totalScenarios }`, accepting an optional directory argument and optional minimum scenario floor, removing the duplicated AST loop from `verify.mjs`).
    - **Step 4:** Project contract and backlog check (updated to verify `docs/project-contract.md` lists `npm run verify` and contains no removed `docker compose`/`pytest` claims, and `docs/backlog.md` references `auth-separation-screenplay-poc`).
    - **Step 5 (new in `verify`):** Run `checkApiDocs()` (or `scripts/check-api-docs.mjs`) so contract changes cannot break static API documentation on `main` post-merge.
    - **Steps 6 and 7:** Existing Node.js and Polyglot BDD executions with Cucumber NDJSON message counting against Step 3's `totalScenarios` (`POC-CAND-01`, preserved intact).
  - **Negative-control unit tests (`scripts/tests/`):**
    - `contract-gates.test.mjs`: temporary fixture directories proving `redocly lint`, `validate-asyncapi.mjs`, and `validate-gherkin.mjs` each exit non-zero on missing, empty, dual-Feature, zero-scenario, or malformed YAML/Gherkin input.
    - `api-docs-gate.test.mjs`: proves `check-api-docs.mjs` (or its exported verifier) fails on a missing/corrupted spec, drifted REST operation count, or injected external `<script src="https://evil.example/x.js">` / `fetch(` payload.
    - `dotnet-audit.test.mjs`: proves `check-dotnet-audit.mjs` fails closed on empty input, malformed JSON, missing `UserProfileService` project entry, and a synthetic vulnerable NuGet package entry, and passes on clean valid JSON.

### Workstream C: Multi-stack parity, Swagger `/docs`, subprocess reliability and internal control guards

  - **Internal test-control boundary (`R-03` residual):**
    - Generate a per-run random token (`INTERNAL_CONTROL_TOKEN`) in `createPolyglotCluster()` (and read `process.env.INTERNAL_CONTROL_TOKEN` in `AuthNService.ts`, `main.py`, and `Program.cs`).
    - Require header `X-Internal-Test-Token` matching `INTERNAL_CONTROL_TOKEN` on `POST /events` (`AuthNService.ts`) and `POST /internal/reset` (`main.py` and `Program.cs`). When `INTERNAL_CONTROL_TOKEN` is unset or the header does not match, return HTTP `403` `FORBIDDEN` so internal mutation routes fail closed by default.
    - Forward `X-Internal-Test-Token` from Python `emit_event` and C# `EmitEventAsync` (using `AUTHN_URL` rather than hardcoded `http://localhost:3001`) and from `polyglotLauncher.ts` `reset()`. Log event-bridge failures to `stderr` instead of silently ignoring them.
  - **Shared Node HTTP helpers (`src/sut/httpHelpers.ts`, `R-08` and `R-11`):**
    - Centralise `parseJsonBody(req, maxBytes = 65_536)` and `sendJson(res, statusCode, payload)` across `AuthNService.ts`, `AuthZService.ts`, and `UserProfileService.ts`.
    - Reject bodies exceeding 64 KB with `413 PAYLOAD_TOO_LARGE` and reject non-empty malformed JSON with `400 ValidationError` (`details: [{ field: 'body', message: 'The request body must be valid JSON' }]`), eliminating silent `{}` coercion and achieving full Node/Python parity on invalid JSON noted in `POC-CAND-06`.
    - Attach `server.on('error', reject)` before `server.listen()` and invoke `this.server.closeAllConnections?.()` in `stop()` across all three Node services.
  - **Remaining User Profile parity (`R-05` residual):**
    - Update `src/screenplay/tasks/ManageProfile.ts` (`ReplaceProfile.withDetails`) to send `{ name, email, preferences: { theme } }`.
    - Remove undocumented top-level `theme` from `UserProfileService.ts`, `UserProfile.cs`, and `Program.cs` (and top-level `body.email_notifications` from `UserProfileService.ts`).
    - Enforce `specs/userinfo-api_v1.yaml` `PUT /profiles/{user_id}` semantics identically on Node and C#:
      - Return `404 PROFILE_NOT_FOUND` if `userId` does not exist (no silent upsert).
      - Return `400 ValidationError` naming `name` or `email` if either required field is missing or blank.
      - Validate `email` consistently on both stacks with a shared stricter regex (`^[^\s@]+@[^\s@]+\.[^\s@]+$`) rather than bare `@` presence.
    - Update `src/steps/profile.steps.ts:119` so the invalid-email scenario sends `{ name: 'Alice Smith', email: invalidEmail }`.
    - Add 4 new BDD scenarios (tests-first, failing before fix on one or both stacks):
      1. `PUT` on a non-existent profile returns `404 PROFILE_NOT_FOUND` (`features/profile/update-profile.feature`).
      2. `PUT` omitting required `name` returns `400 ValidationError` highlighting `name` (`features/profile/update-profile.feature`).
      3. `GET /authz/permissions` with a valid bearer token returns `200` with `roles`, `actions`, and `resources` (`features/authz/dynamic-policy.feature` or `permissions.feature`).
      4. `GET /authz/permissions` without a bearer token returns `401 UNAUTHENTICATED`.
    - Add a small `QueryPermissionsCatalog` task or factory on `CheckPermission` for `GET /authz/permissions`.
  - **C# `/docs` fix and Swagger HTML hardening (`R-06`):**
    - In `sut-polyglot/dotnet-userinfo/Program.cs`: resolve `specs/userinfo-api_v1.yaml` via `USERINFO_SPEC_PATH` env var first, falling back to walking up parent directories from `Directory.GetCurrentDirectory()` and `AppContext.BaseDirectory` to locate `specs/userinfo-api_v1.yaml`; if still missing, return HTTP `500` `SPEC_NOT_FOUND` instead of silent `""`.
    - In both `src/sut/swagger/swaggerHtml.ts` and `Program.cs`: escape `<` as `\u003c` in serialised spec JSON, HTML-escape `specTitle`, and add verified SRI `integrity` + `crossorigin="anonymous"` attributes on the `unpkg.com` Swagger UI and `js-yaml` `<link>`/`<script>` tags.
    - In `src/support/polyglotLauncher.ts`: pass `USERINFO_SPEC_PATH: join(process.cwd(), 'specs', 'userinfo-api_v1.yaml')` to the `.NET` process, and assert during readiness check that `GET /docs` returns HTTP `200` and includes `User Profile API`.
  - **Polyglot launcher and HTTP client hardening (`R-08`):**
    - In `src/support/polyglotLauncher.ts`: drain child `stdout`/`stderr` into bounded diagnostic ring buffers (e.g. last 4 KB each) included in startup error messages; wrap `start()` in `try/catch` calling `stop()` on any error so processes never leak; await child `'close'` events in `stop()` with a 5 s timeout escalating to `SIGKILL`; fail fast (throw) if either `/internal/reset` call rejects or returns non-2xx; check C# source `mtime` against `UserProfileService.dll` so stale Debug binaries are never launched silently (rebuild via `dotnet build` or run `dotnet run` if stale).
    - In `scripts/run-polyglot-tests.mjs`: capture `dotnet build` output (`pipe`) and print `stdout`/`stderr` on failure instead of `stdio: 'ignore'`.
    - In `src/screenplay/abilities/CallAnApi.ts`: pass `signal: AbortSignal.timeout(10_000)` to `fetch()`.
  - **Minor step hardcoding fixes (`R-07`):**
    - In `src/steps/authn.steps.ts:123` and `src/steps/integration.steps.ts:15`: read `username` from the actor's `HoldTokens` identity (defaulting to `alice@example.com` only if unset) instead of hardcoding `alice@example.com`.
    - In `src/steps/authn.steps.ts:85`: pass the feature's `{string}` endpoint parameter into `DiscoverKeys.from(endpoint)` instead of ignoring `_endpoint`.

### Workstream D: Dynamic API-reference metrics and documentation reconciliation (`R-09`, `R-11`)

  - **`scripts/render-api-docs-lib.mjs` and `scripts/check-api-docs.mjs`:**
    - Compute all stats-bar metrics directly from `parsedSpecs`: `contracts` (4), `restOperations` (12), `restPaths` (9), `eventChannels` (4), `domainEvents` (9), and `contractSchemas` (32), replacing the hardcoded `9 REST Operations` bug and the static `100% Green BDD Verification` badge.
    - Pass `doc.security` into `renderOperation()` so effective security falls back to document-level security when `op.security` is omitted (`R-11`).
    - Assert every computed stat value in `scripts/check-api-docs.mjs` so future contract edits cannot drift silently.
  - **Documentation reconciliation:**
    - `docs/project-contract.md`: replace `docker compose`, `pytest` on line 11 with actual CLI gates (`npm run verify`, `npm run build`, `npm run test:unit`, `npm run check:api-docs`).
    - `README.md`: update line 7 (`backlog v6` -> current authoritative `docs/backlog.md`), line 52 (`all three live API references` -> `all four contracts in the live API reference`), line 70 (actual PascalCase event names `UserAuthenticated`, `AccessDecisionLogged`, `ProfileUpdated`, `AuditRecordLogged` across `authn.events`, `authz.events`, `userinfo.events`, `audit.events`), lines 88 to 101 (Step 0 unit/negative controls, Step 1 `@redocly/cli` OpenAPI linting, Step 5 `check:api-docs`, updated scenario count, `npm run verify` wording, US `synchronization` -> `synchronisation`, `docs/dependency-audit-policy.md` link, and brief Apache-2.0 attribution for `vendor/hand-baked-screenplay-pattern-0.3.0.tgz`).
    - `docs/backlog.md`: fix broken `../../project-specs/potential-project-outlines/auth-separation-screenplay-poc.md` link on line 38, update `Last Updated`, and record `AUTH-POC-MAINT-02` closing `POC-CAND-02` and `POC-CAND-04` upon verified delivery.
    - `CHANGELOG.md`: add missing `POC-P3-05`, `LIFECYCLE-P7-B3`, and `AUTH-POC-MAINT-01` historical bullets and record `AUTH-POC-MAINT-02`.
    - Normalise en-GB comments in touched source files (`src/support/stage.ts` `initialisation`, `sut-polyglot/python-authz/app/main.py` `centralised`).

### Workstream E: CI and Pages workflow hardening (`Theme 5`, `R-11`)

  - **`.github/workflows/ci.yml`:**
    - Pin `actions/checkout`, `actions/setup-node`, `actions/setup-python`, `actions/setup-dotnet`, and `actions/upload-artifact` to full commit SHAs with version comments and `persist-credentials: false`.
    - Add `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: ${{ github.ref != 'refs/heads/main' }} }`.
    - Add a fast lockfile-only `npm audit` step (`--package-lock-only --omit=dev` and full/high threshold per M2-D1) so PRs never silently introduce Node advisories, and upload diagnostic logs/reports on failure (`if: failure()`).
    - Keep Node `[20, 22]` matrix by default (Decision M2-D3).
  - **`.github/workflows/pages.yml`:**
    - Pin `actions/checkout`, `actions/setup-node`, `actions/upload-pages-artifact`, and `actions/deploy-pages` to full commit SHAs with `persist-credentials: false`.
    - Add `timeout-minutes: 10` on both `build` and `deploy` jobs.

### Alternatives considered, trade-offs and risks

  - **Alternative 1 (split into 4 to 5 separate PRs by finding):** Rejected in favour of `XPS-01` D1 (one consolidated maintenance PR with clean, ordered, bisectable commits per workstream) to minimise PR review churn while keeping lockfile updates isolated for clean rollback.
  - **Alternative 2 (upgrade `@cucumber/cucumber` `12.9.0 -> 13.3.0` to fix `semver`):** Empirically rejected: read-only `npm view` proved `13.3.0` still depends on vulnerable `semver@7.8.5` AND drops Node 20. A scoped `semver: 7.8.6` override on `@cucumber/cucumber@12.9.0` stays inside `7.x` (`node >=10`) and clears all 3 moderate entries immediately.
  - **Alternative 3 (local JWKS verification in Python/C# instead of AuthN `/auth/verify`):** Already rejected by owner Decision D2 of `POC-CAND-03` because local JWKS verification alone cannot enforce immediate token revocation after `/auth/logout` and duplicates RSA parsing across Python and C#.
  - **Key risks and mitigations:**
    - *Risk 1 - Stricter `PUT` validation or top-level `theme` removal breaks an existing scenario:* Mitigated by running the full Node and Polyglot BDD suites tests-first and verifying `profile.steps.ts:119` and `ManageProfile.ts:33` updates together.
    - *Risk 2 - `INTERNAL_CONTROL_TOKEN` breaks standalone manual `npm run start:sut` / `start:polyglot` runs:* Mitigated by generating a per-run token automatically inside `createPolyglotCluster()` and `createSutCluster()` when `INTERNAL_CONTROL_TOKEN` is unset, so `npm run start:polyglot` and `npm test` work zero-config while unauthenticated callers still receive `403`.
    - *Risk 3 - SRI hashes on `unpkg.com` mismatch browser loading of `/docs`:* Mitigated by computing exact SHA-384 hashes from the pinned `swagger-ui-dist@5.18.2` and `js-yaml@4.1.0` assets during implementation and checking them in a probe.
    - *Risk 4 - Scoped `semver: 7.8.6` override incompatibility with `@cucumber/cucumber@12.9.0`:* Low risk (`7.7.4 -> 7.8.6` is a minor/patch ReDoS fix within `7.x`); mitigated by isolating the manifest/lockfile commit and running `npm ls --all`, `npm explain semver`, and full CI on Node 20 and 22.
    - *Risk 5 - Python pinned versions differ between local Python 3.13 and CI Python 3.12:* Mitigated by selecting wheel-backed versions published for both Python 3.12 and 3.13 and verifying on the PR CI job + `dependency-audit.yml` `pip-audit` job before merge.

## Steps

All steps execute only after explicit owner approval of this exact plan version (`AUTH-POC-MAINT-02 v1`), starting on a clean branch `maint/auth-poc-maint-02-xps-01-hardening` from updated `origin/main` (`2e5c791`):

1. **Commit approved plan and index first:** Record the owner's verbatim approval, date, identity, version, scope, and merge authority in this file (`status: approved`, `approved: "<UTC date>"`), update `docs/implementation-plans/_index.md`, and commit these two planning records separately before any code or dependency edits.
2. **Workstream A - Dependencies and audit tooling (isolated commit):**
   - Update `package.json` (`devDependencies.js-yaml: ^4.3.3`; per M2-D1(a), add `"semver": "7.8.6"` inside `overrides["@cucumber/cucumber@12.9.0"]`) and refresh `package-lock.json`.
   - Pin exact versions in `sut-polyglot/python-authz/requirements.txt`.
   - Create `scripts/check-dotnet-audit.mjs`, `scripts/tests/dotnet-audit.test.mjs`, `docs/dependency-audit-policy.md`, and `.github/workflows/dependency-audit.yml`.
   - Verify `npm audit --package-lock-only --omit=dev`, `npm audit --package-lock-only`, `npm ls --all`, `node --test scripts/tests/dotnet-audit.test.mjs`, and `node scripts/check-dotnet-audit.mjs`.
3. **Workstream B - Fail-closed gates and negative controls (tests-first commit, then gate refactor commit):**
   - Add `scripts/tests/contract-gates.test.mjs` and `scripts/tests/api-docs-gate.test.mjs`; confirm negative controls fail against unhardened scripts where applicable.
   - Refactor `scripts/validate-asyncapi.mjs`, `scripts/validate-gherkin.mjs`, `scripts/check-api-docs.mjs`, and `scripts/verify.mjs` (wire `@redocly/cli` in Step 1, delegate Steps 2 and 3, add `check:api-docs` as Step 5, run all unit/negative-control suites in Step 0); update `package.json` `test:unit`.
4. **Workstream C - Multi-stack parity, Swagger `/docs`, subprocess and internal route hardening (tests-first commit, then implementation commit):**
   - Add the 4 new BDD scenarios in `features/profile/update-profile.feature` and `features/authz/dynamic-policy.feature` (or `permissions.feature`), plus step definitions in `src/steps/profile.steps.ts` and `src/steps/authz.steps.ts` and `CheckPermission.queryPermissionsCatalog()`, plus unit/probe checks for C# `/docs` and internal token guards; record must-fail output on both Node and Polyglot targets.
   - Implement `src/sut/httpHelpers.ts`; update `src/sut/authn/AuthNService.ts`, `src/sut/authz/AuthZService.ts`, `src/sut/userinfo/UserProfileService.ts`, `src/sut/swagger/swaggerHtml.ts`, `sut-polyglot/dotnet-userinfo/Models/UserProfile.cs`, `sut-polyglot/dotnet-userinfo/Program.cs`, `sut-polyglot/python-authz/app/main.py`, `src/screenplay/abilities/CallAnApi.ts`, `src/screenplay/tasks/ManageProfile.ts`, `src/steps/authn.steps.ts`, `src/steps/integration.steps.ts`, `src/support/polyglotLauncher.ts`, `src/sut/server.ts`, `scripts/run-polyglot-tests.mjs`, and `src/support/stage.ts`.
5. **Workstream D - Dynamic API-reference metrics and documentation reconciliation:**
   - Update `scripts/render-api-docs-lib.mjs` (dynamic stats bar, `doc.security` fallback) and `scripts/check-api-docs.mjs` (assert dynamic counts); run `npm run check:api-docs` and `npm run docs:api`.
   - Update `docs/project-contract.md`, `README.md`, `docs/backlog.md`, and `CHANGELOG.md`.
6. **Workstream E - CI and Pages workflow hardening:**
   - Pin all action SHAs and add `concurrency`, `persist-credentials: false`, failure uploads, and lockfile-only `npm audit` in `.github/workflows/ci.yml`; pin action SHAs and add `timeout-minutes: 10` in `.github/workflows/pages.yml`.
7. **Full verification, records and PR publication:**
   - Run all local verification gates and probes, record empirical results in an immutable implementation log (`docs/implementation-logs/YYYY-MM-DD_auth-poc-maint-02-xps-01-residual-hardening.md`) and walkthrough (`docs/walkthroughs/YYYY-MM-DD_auth-poc-maint-02-xps-01-residual-hardening.md`), update this plan's Outcome and `_index.md`, open the PR targeting `main`, verify green PR CI across Node 20/22 and `dependency-audit.yml`, and stop for explicit owner merge authority.
8. **Stop points:** Pause and propose a revised plan (`_v2.md`) if:
   - `semver: 7.8.6` or pinned Python versions break Node 20/22 or Python 3.12 compatibility;
   - `pip-audit` uncovers an unfixable Python advisory requiring a policy exception;
   - any existing OpenAPI/AsyncAPI contract requires breaking schema changes beyond current documented responses;
   - any existing BDD scenario changes meaning rather than fixing invalid fixture input (`profile.steps.ts:119`).

## Verification

### Positive checks (all must exit `0`)

  - `npm audit --package-lock-only --omit=dev` -> `0` vulnerabilities.
  - `npm audit --package-lock-only` -> `0` vulnerabilities (under M2-D1(a)) or `0` high/critical (under M2-D1(b)).
  - `npm ls --all` and `npm explain semver` / `npm explain glob` / `npm explain js-yaml`.
  - `node scripts/check-dotnet-audit.mjs` -> `OK: 0 vulnerable NuGet packages across 1 project (UserProfileService)`.
  - `npm run test:unit` -> all 11 existing unit tests plus all new negative-control tests pass.
  - `npm run build` -> `tsc --noEmit` and `dotnet build sut-polyglot/dotnet-userinfo` pass with `0` warnings and `0` errors.
  - `npm run verify` -> all steps pass, including Redocly OpenAPI linting, delegated AsyncAPI and Gherkin validation, `check:api-docs`, and **48 of 48** declared BDD scenarios passing on both Node.js and Polyglot servers.
  - `npm run docs:api` and `npm run check:api-docs` -> deterministic, self-contained, 4 contracts covered, `12` REST Operations, `9` REST Paths, `4` Event Channels, `9` Domain Events, `32` Contract Schemas.
  - **Runtime probes (Node and Polyglot clusters, cleaned up afterwards with ports 3001 to 3003 verified free):**
    - `GET http://localhost:3003/docs` on Polyglot returns HTTP `200` and includes `User Profile API` and `/profiles/{user_id}` (non-empty spec).
    - `POST http://localhost:3001/events` and `POST http://localhost:3002/internal/reset` / `http://localhost:3003/internal/reset` without `X-Internal-Test-Token` return HTTP `403`.
    - `PUT /profiles/usr_alice_123` with invalid JSON body returns HTTP `400 ValidationError` on both servers.
    - `PUT /profiles/usr_alice_123` with top-level `{ "name": "Alice", "email": "alice@example.com", "theme": "light" }` does not mutate `preferences.theme`.
  - **Hosted CI (covers checks unavailable locally: Node 20, Node 22, Python 3.12, `pip-audit`, and Pages deploy):**
    - `.github/workflows/ci.yml` passes on both Node 20 and Node 22 jobs.
    - `.github/workflows/dependency-audit.yml` passes across Node, Python (`pip-audit`), and `.NET 9` jobs and uploads `audit-evidence/`.
    - After owner merge, `.github/workflows/pages.yml` deploys cleanly and live `https://gbrooks1970.github.io/auth-separation-screenplay-poc/` displays `12` REST Operations.

### Mandatory failing negative controls (each must exit non-zero)

  - **Before implementation (tests-first commit):**
    - The 4 new BDD scenarios fail on current services (`PUT` unknown ID returns `200` instead of `404`; `PUT` missing `name` returns `200` instead of `400`).
    - Polyglot `/docs` probe fails before `R-06` fix (serves `const rawSpec = "";`).
    - Unauthenticated `POST /events` and `POST /internal/reset` probes return `200` instead of `403` before `R-03` residual fix.
  - **Automated negative-control unit tests (kept permanently in Step 0 of `verify`):**
    - Invalid OpenAPI YAML fixture -> `redocly lint` exits non-zero.
    - Missing/malformed AsyncAPI fixture -> `validate-asyncapi.mjs` exits non-zero.
    - Empty directory, dual-Feature file, zero-scenario file, and syntax-error `.feature` fixture -> `validate-gherkin.mjs` exits non-zero.
    - Corrupted spec or injected `<script src="https://evil.example/x.js">` -> `check-api-docs.mjs` fails non-zero.
    - Empty stdout, malformed JSON, missing `UserProfileService` project, and synthetic vulnerable NuGet JSON -> `check-dotnet-audit.mjs` exits non-zero.
  - **Live gate probe (disposable modification, restored immediately):** Temporarily introduce an invalid OpenAPI rule/key in one spec -> `npm run verify` exits non-zero at Step 1 (where `2e5c791` previously exited `0`); restore and verify `npm run verify` returns exit `0`.

## Delivery

  - **Target repository (`GBrooks1970/auth-separation-screenplay-poc`):** One consolidated maintenance branch `maint/auth-poc-maint-02-xps-01-hardening` and one PR targeting `main` (per `XPS-01` D1), containing clean, scoped commits (approval commit first, then isolated dependency commit, tests-first commits, implementation commits, docs/workflow commits, and log/walkthrough records).
  - **Merge authority:** **Owner authorises every merge explicitly** after reviewing PR diffs and green hosted CI (`ci.yml` on Node 20/22 and `dependency-audit.yml`). No autonomous merging.
  - **Post-merge follow-up in support repositories (separate PRs after target merge and live Pages verification):**
    - `test-automation-portfolio` (root): write paired handover v6 (`session-notes/auth-separation-screenplay-poc_session-notes_v6_<UTC>.{md,html}`) per `XPS-01` D2 and rebuild `session-notes/manifest.json`.
    - `portfolio-prompts`: refresh `registry.yml` row for `auth-separation-screenplay-poc` (updating stale `30 scenarios` prose to verified post-merge count and current status) and re-render `README.md`.

## Rollback

  - **Before merge:** Withdraw or close the draft PR; `main` remains at `2e5c791` untouched.
  - **After merge:** Revert the merge commit via a reviewed revert PR (`git revert -m 1 <merge-sha>`). Because dependency/lockfile edits live in an isolated commit inside the PR, a toolchain regression can also be reverted selectively without losing gate, bug, or documentation fixes.
  - **Verify recovery:** After revert, confirm `npm ci`, `npm run build`, `npm run verify`, `npm run check:api-docs`, and hosted CI/Pages pass cleanly on the reverted revision, and record the rollback in `docs/backlog.md` and this plan's Outcome while preserving history.

## Decisions put to the owner

| Decision | Options | Recommended | Owner's answer |
|---|---|---|---|
| **M2-D1 - Live `semver@7.7.4` (`GHSA-rfgr-cjwv-66j6`, 3 moderate dev entries)** | (a) Extend `@cucumber/cucumber@12.9.0` override with `"semver": "7.8.6"` (same 7.x major, Node `>=10`) to reach `0/0` full `npm audit` while keeping Node 20 and 22, under existing removal criteria; (b) Keep `semver@7.7.4` and record a dated dev-only moderate exception under `--audit-level=high`. | **(a)** Scoped `semver: 7.8.6` override for `0/0` clean audit. | **(a)** Approved by Gary Brooks on 2026-12-21 |
| **M2-D2 - Confirm `XPS-01` D7 security closure post-`POC-CAND-03`** | (a) Accept `POC-CAND-03`'s owner-approved D2 (`/auth/verify` RS256 + revocation across all stacks) and D9 (Python `allow_credentials=False`, wildcard origins unchanged for Bearer-header APIs) as satisfying `XPS-01` D7, and close the remaining `R-03` gap by guarding `/events` and `/internal/reset` with `X-Internal-Test-Token`; (b) Also restrict CORS origins from `*` to loopback origins across all services and/or add local offline JWKS verification inside Python and C#. | **(a)** Preserve `POC-CAND-03` D2/D9 and guard `/events` and `/internal/reset`. | **(a)** Approved by Gary Brooks on 2026-12-21 |
| **M2-D3 - Node 24 CI matrix coverage** | (a) Keep `.github/workflows/ci.yml` matrix on `[20, 22]` (consistent with `AUTH-POC-MAINT-01` and `README.md`) until Node 20 retirement; (b) Expand `ci.yml` matrix to `[20, 22, 24]` now (`@cucumber/cucumber@12.9.0` supports `20 \|\| 22 \|\| >=24`). | **(a)** Keep `[20, 22]` for this maintenance PR. | **(a)** Approved by Gary Brooks on 2026-12-21 |
| **M2-D4 - Package version and changelog release cut** | (a) Keep `package.json` at `0.3.0` and reconcile `CHANGELOG.md` `[Unreleased]`; (b) Bump `package.json` to `0.4.0` and cut a dated `0.4.0` section in `CHANGELOG.md`. | **(a)** Keep `0.3.0` and reconcile `[Unreleased]`. | **(a)** Approved by Gary Brooks on 2026-12-21 |
| **M2-D5 - Plan approval, scope, rollback and merge authority** | Approve `AUTH-POC-MAINT-02 v1` as one consolidated maintenance PR (plan approval commit first, owner retains separate merge authority for every PR, post-merge handover v6 and registry sync in support repos), revise it, or decline. | Approve `AUTH-POC-MAINT-02 v1` with M2-D1(a) to M2-D4(a). | **(a)** Approved by Gary Brooks on 2026-12-21 (owner retains sole merge authority) |

Summary of owner questions for explicit review:

  - **M2-D1:** Should we clear the new `semver@7.7.4` moderate advisory (`GHSA-rfgr-cjwv-66j6`) via a scoped `"semver": "7.8.6"` override under `@cucumber/cucumber@12.9.0` (recommended), or retain `7.7.4` under a dated `--audit-level=high` exception?
  - **M2-D2:** Do you confirm `POC-CAND-03`'s D2 (`/auth/verify`) and D9 (`allow_credentials=False`, wildcard origins) stand as satisfying `XPS-01` D7, leaving only the `X-Internal-Test-Token` guard on `/events` and `/internal/reset` (recommended), or should we also narrow CORS origins to loopback and/or add local Python/C# JWKS verification?
  - **M2-D3:** Should `.github/workflows/ci.yml` stay on Node `[20, 22]` (recommended) or expand to `[20, 22, 24]` now?
  - **M2-D4:** Should `package.json` remain at `0.3.0` with `CHANGELOG.md` reconciled under `[Unreleased]` (recommended), or cut `0.4.0`?
  - **M2-D5:** Do you approve `AUTH-POC-MAINT-02` plan `v1` for implementation under these decisions, with separate owner merge authority retained for every PR?

## Owner authorisation

Approved on **2026-12-21** by project owner **Gary Brooks** for `AUTH-POC-MAINT-02 v1` with all residual local decisions `M2-D1` to `M2-D5` approved as recommended option `(a)`, and with separate owner merge authority retained strictly for every PR.

Verbatim owner decision:

> Plan approved:
> 1 - auth-separation-screenplay-poc
> 2 - bfx-ws-screenplay
> 3 - auth-separation
> 4 - saleor-graphql-automation
> 5 - orangehrm-pim-automation

## Outcome

Implemented and verified locally on branch `maint/auth-poc-maint-02-xps-01-residual-hardening` (commits `15c13b0` through `4d66fb6` plus records commit; base `main` at `2e5c791`). Awaiting hosted PR CI verification and explicit project-owner merge authority (`status: in-progress`, `delivered: in-progress` retained until after owner merge and main CI/Pages verification).

  - **Local audits:** `npm audit --package-lock-only --omit=dev` = `0`, `npm audit --package-lock-only` = `0`, `npm audit` = `0`; `node scripts/check-dotnet-audit.mjs` = `OK: 0 vulnerable NuGet packages across 1 project (UserProfileService)`.
  - **Local build & unit suite:** `npm run build` (`0` warnings, `0` errors); `npm run test:unit` = `28/28` passed (11 existing + 17 new negative-control/gate tests).
  - **Unified verification gate (`npm run verify`):** exit `0` across Steps 0 to 7 (`28/28` unit tests, 3 OpenAPI specs linted by `@redocly/cli`, AsyncAPI 3.0.0 valid, 48 Gherkin scenarios across 9 feature files, `check-api-docs` PASS with `4` contracts / `12` REST ops / `9` paths / `4` channels / `9` events / `32` schemas / `75147` bytes, **48 of 48** declared BDD scenarios passing on both Node.js SUT and Polyglot SUT, `218` steps each).
  - **Negative controls:** Workstream B tests-first (`83fa8a1`) exited `1`; Workstream C tests-first (`d8a50f5`) exited `1` on both Node and Polyglot (`48 scenarios: 2 failed, 46 passed`); pre-fix Polyglot probes confirmed empty `/docs` spec and unauthenticated `200` on `/events` and `/internal/reset`; post-fix probes confirmed `/docs` HTTP `200` with spec + SRI, `403` on unauthenticated/wrong-token internal routes, `400` on invalid JSON `PUT`, top-level `theme` ignored, and ports `3001-3003` free; disposable invalid-OpenAPI `$ref` probe exited `1` at Step 1 (`no-unresolved-refs`) and recovered cleanly to exit `0` upon restoration.
  - **Records:** [implementation log](../implementation-logs/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md) and [walkthrough](../walkthroughs/2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md).
  - **Merge & exact-head `main` verification (2026-12-23):** Owner authorised merge of [PR #37](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/37) into `main` at `305a393` (`2026-12-23`); PR CI runs `50917077937` (Node 20/22) and `50917078311` (Node/Python/.NET audits) passed 5/5. Exact-head post-merge `main` runs [`51292128603`](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/51292128603) (`CI`) and [`51292128547`](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/51292128547) (`Pages`) both passed, and live GitHub Pages (`https://gbrooks1970.github.io/auth-separation-screenplay-poc/`) returned HTTP `200` (`75,147` bytes — `Authentication Separation Architecture — API Reference`). Plan closed (`status: implemented`, `delivered: "2026-12-23"`).
