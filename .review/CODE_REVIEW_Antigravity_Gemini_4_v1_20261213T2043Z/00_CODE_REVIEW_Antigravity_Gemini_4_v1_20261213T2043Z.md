# Code Review: auth-separation-screenplay-poc

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z
**Repository:** `auth-separation-screenplay-poc` (`main` at commit `434e1ce`)
**Canonical Status Source:** [backlog.md](docs/backlog.md) (Version 8, updated 2026-12-13)
**Scope:** Full codebase, specifications, Gherkin suite, Screenplay harness, Node.js reference SUT, Python FastAPI AuthZ SUT, C# .NET 9 UserProfile SUT, static API reference generator, CI/Pages workflows, dependencies, security, licence, and governance documentation.

---

## Table of Contents

1. [Executive Summary](01_EXECUTIVE_SUMMARY.md) -- Overall verdict, design and code quality highlights, pedagogical assessment, and backlog reconciliation summary.
2. [Risks and Issues](02_RISKS_AND_ISSUES.md) -- Eleven prioritised findings (4 HIGH, 5 MEDIUM, 2 LOW) with exact file/line evidence, impact analysis, remediation strategies, and the dependency, security, and licence audit pass.
3. [Project Review: auth-separation-screenplay-poc](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md) -- Single-repository deep dive across architecture, Screenplay faithfulness, runtime lifecycle, data/auth assumptions, CI, and deferred/untested contract coverage.
4. [Cross-Project Analysis](04_CROSS_PROJECT_ANALYSIS.md) -- Cross-cutting evaluation of the test suite, Node.js/Python/C# SUT parity, CI/Pages pipelines, documentation, logging, and coverage metrics across all nine template dimensions.
5. [Recommendations](05_RECOMMENDATIONS.md) -- Prioritised refactor roadmap, immediate next steps, future ideas, and recorded owner questions from this unattended review.
6. [Architecture Assessment](06_ARCHITECTURE_ASSESSMENT.md) -- Structured evaluation against Test Pyramid, SOLID, KISS, YAGNI, REST + OpenAPI/AsyncAPI, ISTQB test design techniques, and pedagogical comments.
7. [Migration Plans](07_MIGRATION_PLANS.md) -- Concrete step-by-step migration plans for contract-backed single-source-of-truth testing, Docker Compose local polyglot development, and GitHub Actions CI/CD hardening.
8. [Annex: Metrics and Verification Evidence](ANNEX/METRICS.md) -- Captured command outputs, dependency audit tables, contract-to-Gherkin coverage matrix, and backlog claim verification ledger.

---

## Structure Summary

This review follows the portfolio single-repository code-review contract (`templates/code-review.template.md`). Because `auth-separation-screenplay-poc` is a single repository containing multiple polyglot runtime stacks (TypeScript/Node.js, Python FastAPI, and C# .NET 9), [PROJECT_001_auth-separation-screenplay-poc.md](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md) assesses the repository as one cohesive system, while [04_CROSS_PROJECT_ANALYSIS.md](04_CROSS_PROJECT_ANALYSIS.md) examines cross-cutting alignment across the canonical specifications, Screenplay harness, three SUT implementations, static documentation pipeline, and GitHub Actions workflows.

This is the first review authored by `Antigravity_Gemini_4` (`v1`). It supersedes the earlier superficial review in `.review/CODE_REVIEW_Antigravity_v1_20260819T1000Z/` with empirical verification against current `main` (`434e1ce`), including Phase 3 hardening (`POC-P3-01` through `POC-P3-05`), `LIFECYCLE-P7-B3`, and candidates `POC-CAND-01` and `POC-CAND-02`.

---

## Key Findings

1. **R-01 [HIGH] -- Tautological and no-op assertions mask unimplemented cross-service authorisation enforcement:** In [integration.steps.ts](src/steps/integration.steps.ts) (lines 124-131), `Then('the AuthZ evaluation should result in {string}')` is an empty no-op and `Then('the User Profile API should reject the request with status {int}')` executes `assert.equal(expectedStatus, 403)` without ever calling the User Profile API. Neither [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 147-152) nor [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 53-58) validates JWT signatures or enforces cross-user `403` isolation. This contradicts [backlog.md](docs/backlog.md) (lines 33, 57, 72) claiming end-to-end negative authorisation verification.
2. **R-02 [HIGH] -- Verification gate and CI omit real OpenAPI linting and PR API-docs drift checks:** [verify.mjs](scripts/verify.mjs) (lines 18-25) checks only `content.includes('openapi: 3.1.0')` instead of running `redocly lint`, contradicting [README.md](README.md) (line 81) and [backlog.md](docs/backlog.md) (lines 24-26, 85). Neither `npm run lint:openapi` nor `npm run check:api-docs` runs in [ci.yml](.github/workflows/ci.yml) on pull requests. Additionally, `verify.mjs` (lines 90-104) prints a hardcoded `30` scenario count without verifying Cucumber's executed count (`POC-CAND-01`), and zero negative-control unit tests exist (`POC-CAND-02`).
3. **R-03 [HIGH] -- Broken authentication and security controls across all three services:** [AuthNService.ts](src/sut/authn/AuthNService.ts) serves a hardcoded dummy RSA modulus (`mock_rsa_modulus_2048`) at `/.well-known/jwks.json` (line 150), skips authentication on `POST /auth/logout` (lines 264-288), and hardcodes `usr_alice_123` in every `SessionRevoked` audit event (line 279). Both [AuthZService.ts](src/sut/authz/AuthZService.ts) and [main.py](sut-polyglot/python-authz/app/main.py) omit Bearer authentication entirely, while both User Profile services ship an undocumented `x-bypass-auth` bypass header.
4. **R-04 [HIGH] -- Seven active `npm audit` vulnerabilities (1 critical, 2 high, 4 moderate) and undeclared `js-yaml` dependency:** Running `npm audit` on `434e1ce` fails (exit 1) with critical Windows command-injection advisories in `cross-spawn` (`7.0.6`), high advisories in `brace-expansion` (`2.1.4`) and `js-yaml` (`4.3.1`), and moderate advisories in `fast-uri` (`3.1.7`), `glob`, and `minimatch` via `@cucumber/cucumber` (`11.3.0`). Production-only `npm audit --omit=dev` returns 0 vulnerabilities. This contradicts the stale zero-vulnerability status in [backlog.md](docs/backlog.md) (`POC-P3-02`, lines 88-95), while corroborating [2026-12-10_lifecycle-p7-b3-workflow.md](docs/implementation-plans/2026-12-10_lifecycle-p7-b3-workflow.md) (lines 108-110). Furthermore, `js-yaml` is imported directly by [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (line 10) and [check-api-docs.mjs](scripts/check-api-docs.mjs) (line 8) without being declared in [package.json](package.json).
5. **R-05 [MEDIUM] -- Multi-stack contract drift hidden by test gaps:** [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (line 33) sends a non-spec top-level `theme` property instead of `preferences.theme`; C# [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 231-236) clobbers omitted `UserPreferences` fields back to non-nullable defaults on `PATCH` and hardcodes `updated_fields` in events (lines 187, 247); Python [main.py](sut-polyglot/python-authz/app/main.py) returns FastAPI's `422`/`detail` error format instead of OpenAPI `400 ValidationError` and `404 ErrorResponse`; and C# `/docs` (line 80) resolves `specs/userinfo-api_v1.yaml` relative to `sut-polyglot/dotnet-userinfo/`, serving an empty specification in polyglot mode (R-06).

---

## Validation Commands Executed

All commands below were executed locally against `main` (`434e1ce`) on Node `v24.18.0`, npm `11.16.0`, Python `3.13.1` (`fastapi 0.121.2`, `uvicorn 0.38.0`, `pydantic 2.12.4`), and .NET SDK `10.0.405` (with .NET `9.0.321` SDK / `9.0.23` runtime):

- `npx tsc --noEmit`: **PASS** (exit 0)
- `npm run lint:openapi`: **PASS** (exit 0; 3 OpenAPI specs valid; Redocly CLI 2.91.0 update notice)
- `npm run lint:asyncapi`: **PASS** (exit 0; AsyncAPI 3.0.0, 4 channels, 4 operations, 0 warnings)
- `npm run lint:gherkin`: **PASS** (exit 0; 30 scenarios across 9 feature files)
- `npm run check:api-docs`: **PASS** (exit 0; deterministic, 4 contracts covered, self-contained, 74,538 bytes)
- `node --import tsx ./node_modules/@cucumber/cucumber/bin/cucumber.js --dry-run`: **PASS** (exit 0; 30 scenarios, 135 steps; Node v24 untested warning)
- `npm run test:bdd`: **PASS** (exit 0; 30/30 scenarios, 135/135 steps in 0.660s)
- `npm run build`: **PASS** (exit 0; `tsc --noEmit` + `dotnet build sut-polyglot/dotnet-userinfo`, 0 warnings, 0 errors)
- `npm run verify`: **PASS** (exit 0; Node SUT 30/30 in 0.761s, Polyglot SUT 30/30 in 5.596s)
- `npm audit`: **FAIL** (exit 1; 7 vulnerabilities: 4 moderate, 2 high, 1 critical in devDependencies)
- `npm audit --omit=dev`: **PASS** (exit 0; 0 production vulnerabilities)
- `dotnet list sut-polyglot/dotnet-userinfo/UserProfileService.csproj package --vulnerable`: **PASS** (exit 0; 0 vulnerable packages)
- Python vulnerability scan (`pip-audit`): **SKIPPED** (`pip-audit` is not installed in the local Python environment)

---

## Navigation Guide

- **Hiring managers and technical leads:** Start with [01_EXECUTIVE_SUMMARY.md](01_EXECUTIVE_SUMMARY.md), then scan the top findings in [02_RISKS_AND_ISSUES.md](02_RISKS_AND_ISSUES.md) and the architecture evaluation in [06_ARCHITECTURE_ASSESSMENT.md](06_ARCHITECTURE_ASSESSMENT.md).
- **Engineers planning remediation:** Read [02_RISKS_AND_ISSUES.md](02_RISKS_AND_ISSUES.md) in full, review the owner questions and priorities in [05_RECOMMENDATIONS.md](05_RECOMMENDATIONS.md), and use [07_MIGRATION_PLANS.md](07_MIGRATION_PLANS.md) and [ANNEX/METRICS.md](ANNEX/METRICS.md) to author an implementation plan under the repository's local workflow.
- **QA automation specialists:** Focus on [03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md), [04_CROSS_PROJECT_ANALYSIS.md](04_CROSS_PROJECT_ANALYSIS.md), and the contract coverage matrix in [ANNEX/METRICS.md](ANNEX/METRICS.md).

---

[Next: Executive Summary ->](01_EXECUTIVE_SUMMARY.md)
