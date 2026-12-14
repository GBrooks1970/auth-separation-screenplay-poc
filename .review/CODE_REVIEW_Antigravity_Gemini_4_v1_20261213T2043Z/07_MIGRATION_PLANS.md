# Migration Plans

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Previous: Architecture Assessment](06_ARCHITECTURE_ASSESSMENT.md) | [Next: Annex Metrics ->](ANNEX/METRICS.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z

---

## Plan 1: Single Source of Truth for Features and Contract-to-SUT Enforcement

*Objective: Turn the committed OpenAPI 3.1, AsyncAPI 3.0, and Gherkin specifications into an actively enforced contract across all three SUT stacks and the Screenplay harness (remediating R-01, R-02, R-03, R-05, R-07, R-09, and R-10).*

- **1. Author and approve a Phase 4 implementation plan:** Following [README.md](README.md) (lines 5-38), create an indexed plan under `docs/implementation-plans/` scoping contract enforcement, assertion repair, and test-isolation fixes before modifying code.
- **2. Eliminate white-box SUT coupling and fix scenario isolation:** Extract shared contract DTO types to `src/contracts/types.ts`, pass configurable service URLs (`AUTHN_URL`, `AUTHZ_URL`, `USERINFO_URL`) into `CallAnApi`, split `DiscoverKeys` and `QueryUserRoles` into domain-aligned Task files, replace `(actor as any).pendingCredentials` with typed Actor notes, and recreate a clean `Stage` (or clear `HoldTokens` and `CallAnApi`) in `Before` ([stage.ts](src/support/stage.ts)).
- **3. Repair simulated integration assertions and contract mismatches:** Fix [ReplaceProfile.withDetails](src/screenplay/tasks/ManageProfile.ts) (line 33) to send `{ name, email, preferences: { theme } }`; replace the no-op and tautological `403` assertions in [integration.steps.ts](src/steps/integration.steps.ts) (lines 109-131) with real `TheAccessDecision`, `ReplaceProfile` (`403`), `RetrieveProfile` persistence, and named audit-event checks; and add `403` to `PATCH /profiles/{user_id}` in [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml).
- **4. Implement genuine security boundaries across Node, Python, and C#:** Export the real RSA public JWK from [AuthNService.ts](src/sut/authn/AuthNService.ts), enforce JWT verification + `sub` extraction on `/auth/logout`, `/authz/*`, and `/profiles/*`, remove `x-bypass-auth`, replace `Math.random()` with `crypto.randomBytes()`, fix C#'s nullable `PatchUserPreferences` DTO and dynamic `updated_fields`, and add FastAPI `400`/`404` exception handlers in [main.py](sut-polyglot/python-authz/app/main.py).
- **5. Consolidate verification and dynamic API reference metrics:** Refactor [verify.mjs](scripts/verify.mjs) to invoke `npm run lint:openapi`, `npm run lint:asyncapi`, `npm run lint:gherkin`, and `npm run check:api-docs`; verify Cucumber's executed scenario count against the parsed feature count (`POC-CAND-01`); and compute the stats bar dynamically from `parsedSpecs` in [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (correcting `9` -> `12` REST operations).
- **6. Add unit tests, negative controls, and Gherkin tags:** Add domain/intent tags to `features/`, introduce `node --test` unit tests for Node policy logic, `render-api-docs-lib.mjs`, and bad-input gate negative controls (`POC-CAND-02`), and add BDD scenarios for `GET /authz/permissions`, `Auditor`, AuthZ `401`/`400`/`404`, and refresh-token replay rejection.
- **7. Optional runtime schema validation:** Add an Ajv-based response validator in `CallAnApi` keyed to `specs/*.yaml` so any future payload or status drift fails the test suite immediately across both stacks.

---

## Plan 2: Docker Compose for Local Development and Polyglot Runtime Hardening

*Objective: Harden the fast native polyglot launcher immediately while providing an optional, reproducible Docker Compose profile aligned with [project-contract.md](docs/project-contract.md) and portfolio Docker conventions (remediating R-06 and R-08).*

- **1. Harden native `polyglotLauncher.ts` first (keep zero-Docker fast path):** Drain child `stdout`/`stderr` pipes into bounded diagnostic buffers, wrap `start()` in `try/catch` calling `stop()` on failure, await child `'close'` events with a 5s `SIGKILL` fallback in `stop()`, fail hard if `/internal/reset` fails or returns non-2xx, and attach `server.on('error', reject)` + `closeAllConnections()` to all Node.js SUT HTTP servers.
- **2. Fix C# `/docs` spec resolution and build freshness:** Pass `USERINFO_SPEC_PATH` from [polyglotLauncher.ts](src/support/polyglotLauncher.ts) into the C# process (with a parent-directory fallback in [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs)), verify `/docs` contains `User Profile API` during readiness polling, and surface `dotnet build` diagnostics on failure in [run-polyglot-tests.mjs](scripts/run-polyglot-tests.mjs).
- **3. Pin Python and .NET container/toolchain versions:** Pin exact versions in [requirements.txt](sut-polyglot/python-authz/requirements.txt) (or add a lockfile) and add a `global.json` (or document `.NET 9` SDK target explicitly) so local and containerised builds match deterministically.
- **4. Author digest-pinned Dockerfiles per microservice (opt-in profile):** Add minimal multi-stage Dockerfiles for Node AuthN (`node:22-alpine@sha256:...`), Python AuthZ (`python:3.12-slim@sha256:...`), and C# UserProfile (`mcr.microsoft.com/dotnet/sdk:9.0` -> `aspnet:9.0` digest-pinned), ensuring `specs/*.yaml` are copied into each image so `/docs` renders offline.
- **5. Compose multi-service stack with healthchecks and optional Redis broker:** Author `docker-compose.yml` defining `authn` (3001), `authz` (3002), `userinfo` (3003), and optionally `redis` (`6379`, fulfilling [events_v1.yaml](specs/events_v1.yaml)) with explicit `healthcheck:` blocks, internal network isolation, and zero host volume persistence (disposable in-memory state; respecting `E:\_DockerData` on local Windows hosts).
- **6. Wire `SUT_TARGET=external` in the Screenplay harness:** Allow `npm run test:bdd` to run against already-booted Docker Compose URLs (`AUTHN_URL`, `AUTHZ_URL`, `USERINFO_URL`) without spawning local subprocesses, using HTTP-only login and event query endpoints.
- **7. Reconcile `docs/project-contract.md` and `README.md`:** Document both the fast native verification gate (`npm run verify`) and the optional containerised stack clearly, removing any stale tool references until implemented.

---

## Plan 3: GitHub Actions / CI-CD Hardening and Security Gates

*Objective: Close PR validation blind spots, eliminate active devDependency vulnerabilities, and bring [ci.yml](.github/workflows/ci.yml) and [pages.yml](.github/workflows/pages.yml) up to portfolio security and observability standards (remediating R-02, R-04, and R-11).*

- **1. Remediate the 7 active `npm audit` vulnerabilities first:** Declare `js-yaml` explicitly in `devDependencies`, bump `overrides.fast-uri` past `3.1.8`, run `npm audit fix` to patch `cross-spawn`, `brace-expansion`, and `js-yaml`, and plan the `@cucumber/cucumber` (`11.3.0` -> `13.3.0`) and `@redocly/cli` (`2.51.2` -> `2.91.0`) upgrades to clear `glob`/`minimatch` and gain official Node 24 support.
- **2. Gate OpenAPI linting and API-docs drift on every pull request:** Ensure [ci.yml](.github/workflows/ci.yml) runs `npm run lint:openapi` and `npm run check:api-docs` (either directly or inside `npm run verify`) on every PR so spec or renderer regressions fail before merge rather than breaking [pages.yml](.github/workflows/pages.yml) on `main`.
- **3. Pin GitHub Actions to commit SHAs and add workflow guards:** Replace floating `@v4`/`@v5` tags in [ci.yml](.github/workflows/ci.yml) and [pages.yml](.github/workflows/pages.yml) with immutable commit SHAs plus version comments, add a `concurrency:` block with `cancel-in-progress: true` on PR runs in `ci.yml`, and add `timeout-minutes: 10` to both jobs in `pages.yml`.
- **4. Expand matrix and dependency caching cleanly:** Add Node `24` to [ci.yml](.github/workflows/ci.yml) once `@cucumber/cucumber` supports it, cache NuGet packages (`~/.nuget/packages`) alongside `npm` and `pip`, and use pinned Python requirements for deterministic pip installs.
- **5. Publish structured test artefacts from CI:** Configure Cucumber to emit JSON and HTML reports (`--format json:reports/cucumber-nodejs.json` and `reports/cucumber-polyglot.json`) and upload them via `actions/upload-artifact` (`if: always()`) so reviewers can inspect scenario timing, step counts, and failure traces without trawling raw logs.
- **6. Add a scheduled multi-stack security audit workflow:** Create `.github/workflows/security-audit.yml` (weekly `schedule:` + `workflow_dispatch`, `permissions: { contents: read }`) running `npm audit`, `dotnet list sut-polyglot/dotnet-userinfo/UserProfileService.csproj package --vulnerable`, and `pip-audit -r sut-polyglot/python-authz/requirements.txt` so transitive advisories cannot silently accumulate after a phase closes.
- **7. Verify live GitHub Pages publication post-merge:** Retain the existing post-merge Pages deployment gate and add an explicit check confirming the published HTML contains `12` REST operations (dynamically generated) and HTTP 200 across `index.html` and all four raw YAML specs.

---

[<- Previous: Architecture Assessment](06_ARCHITECTURE_ASSESSMENT.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Annex Metrics ->](ANNEX/METRICS.md)
