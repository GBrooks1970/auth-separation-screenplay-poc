---
version: 1
created: 2026-12-21T19:09Z
updated: 2026-12-21T19:09Z
project: auth-separation-screenplay-poc
type: policy
language: en-GB
---

# Dependency Audit Policy

This policy defines how `auth-separation-screenplay-poc` audits dependencies across its three runtime and tooling stacks (Node.js, Python, and .NET 9) in accordance with portfolio programme `XPS-01` (Decision D6) and maintenance item `AUTH-POC-MAINT-02`.

## Audited stacks and thresholds

| Stack | Scope | Command | Threshold |
|---|---|---|---|
| Node.js (production) | `package.json` `dependencies` (`hand-baked-screenplay-pattern`) | `npm audit --package-lock-only --omit=dev` | Zero vulnerabilities (all severities) |
| Node.js (full tree) | Production + `devDependencies` in `package-lock.json` | `npm audit --package-lock-only` | Zero vulnerabilities (all severities; Decision `M2-D1(a)`) |
| Python (AuthZ SUT) | Pinned requirements in `sut-polyglot/python-authz/requirements.txt` | `pip-audit -r sut-polyglot/python-authz/requirements.txt --format json --output audit-evidence/pip-audit.json` | Zero known vulnerabilities |
| .NET 9 (User Profile SUT) | `sut-polyglot/dotnet-userinfo/UserProfileService.csproj` (top-level + transitive) | `node scripts/check-dotnet-audit.mjs --report audit-evidence/nuget-audit.json` | Zero vulnerable NuGet packages (fail-closed JSON check) |

## Cadence and CI enforcement

  - **Pull requests and `main` pushes:** `.github/workflows/ci.yml` executes lockfile-only `npm audit --package-lock-only --omit=dev` and `npm audit --package-lock-only` alongside the full build and `npm run verify` gate. `.github/workflows/dependency-audit.yml` also runs on pull requests that modify dependency manifests, lockfiles, audit scripts, or this policy.
  - **Weekly schedule:** `.github/workflows/dependency-audit.yml` runs every Monday at `06:00 UTC` (`0 6 * * 1`) and supports manual `workflow_dispatch`.
  - **Evidence retention:** Every run of `dependency-audit.yml` uploads structured JSON evidence under `audit-evidence/` (retained for 7 days) and writes a summary table to `$GITHUB_STEP_SUMMARY`. The workflow holds read-only `contents: read` permissions and cannot deploy Pages.

## Active npm overrides and removal criteria

Every override in `package.json` must remain minimal, scoped, and justified:

  - `fast-uri: ^3.1.7` and `uuid: ^11.1.1`: introduced in `POC-P3-02` to clear transitive SSRF and buffer bounds advisories in specification tooling. Remove once upstream direct dependencies require patched versions natively.
  - `@cucumber/cucumber@12.9.0` -> `glob: 14.0.9`: introduced in `AUTH-POC-MAINT-01` to clear transitive `glob`/`minimatch` advisories while keeping Node 20 and Node 22 compatibility.
  - `@cucumber/cucumber@12.9.0` -> `semver: 7.8.6`: introduced in `AUTH-POC-MAINT-02` (Decision `M2-D1(a)`) to clear `GHSA-rfgr-cjwv-66j6` on `semver@7.7.4` while keeping Node 20 and Node 22 compatibility (as of 2026-12-21, `@cucumber/cucumber@13.3.0` still depends on `semver@7.8.5` and drops Node 20).
  - **Removal rule:** Review all overrides whenever upgrading `@cucumber/cucumber` or `@redocly/cli`. Remove an override in a separately verified PR once an upstream release supports the active Node CI matrix with a clean `npm audit --package-lock-only` tree.

## Exception handling

If a newly disclosed advisory has no patched upstream release or safe override:

  1. Do not silently suppress the failing audit job.
  2. Document the advisory ID, affected package, exploitability analysis, compensating control, and a fixed review expiry date in a proposed implementation plan.
  3. Obtain explicit project-owner approval before adding any time-bounded exception.
