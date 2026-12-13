# Implementation log for Auth POC development dependencies

**Date:** 2026-12-13

**Session Goal:** Clear the development dependency audit while preserving both Node runtimes and both implementations.

**Backlog Items:** [AUTH-POC-MAINT-01](../backlog.md#maintenance)

**Git Branch / Commit:** `codex/auth-poc-maint-01` / `08c10209972343c899ea5f3c862fd54a3efb500d`

## 1. Summary of work done

The [approved plan](../implementation-plans/2026-12-10_auth-poc-maint-01-development-dependencies.md)
and index preceded implementation in `02ae0a2`. The comparison used clean
exports of main at `434e1ce7837fa8b1f615c7d58da57a325d1066e9`.

  - Pinned Cucumber 12.9.0 and restricted the glob 14.0.9 override to that
    runner. Kept the existing fast-uri and uuid rules. No service, feature,
    provider, parser declaration, verification script or CI change was needed.
  - Used npm 11.19.1 to resolve each trial with
    `npm install --package-lock-only --ignore-scripts --no-audit` and then
    `npm update brace-expansion fast-uri js-yaml --package-lock-only --ignore-scripts --no-audit`.
    Ran the audits separately. The selected Git lock blob is
    `7398a98dffd3ed9c2917f8327527a1d1275e6eb7`.
  - `npm explain` traced cross-spawn 7.0.6 to foreground-child under glob
    10.5.0. That path disappeared. The new glob selects minimatch 11.0.13
    and brace-expansion 5.1.4. Spectral retains minimatch 3.1.5 with
    brace-expansion 1.1.22. fast-uri resolved to 3.1.9 and js-yaml to 4.3.3.

## 2. Validation and verification evidence

The baseline full audit reported 16 distinct advisory links across seven
affected package entries. Counts below are affected entries. Production
returned zero in every comparison.

| Resolution | Critical | High | Moderate | Full audit exit |
|---|---:|---:|---:|---:|
| Original Cucumber 11.3.0 | 1 | 2 | 4 | 1 |
| Cucumber 12.9.0 alone | 0 | 2 | 3 | 1 |
| Same runner with patches and native glob 13.0.7 | 0 | 0 | 2 | 1 |
| Same patches and scoped glob 14.0.9 | 0 | 0 | 0 | 0 |

Windows checks used Python 3.12.16 in a clean virtual environment,
`python -m pip install -r sut-polyglot/python-authz/requirements.txt`
and .NET SDK 9.0.321. Each row covers the Node and polyglot targets.

| Node | Baseline verify | Candidate verify | Broken binding | Restored verify |
|---|---:|---:|---:|---:|
| 20.20.2 | 13.018 s | 8.820 s | exit 1 | 6.087 s |
| 22.23.5 | 10.737 s | 7.771 s | exit 1 | 5.356 s |

  - `npm ci` preserved the locks. `npm ls --all` passed on both runtimes.
    `npm explain glob` confirmed the override from `^13.0.0`. The selected
    tree passed `npm audit --json` and `npm audit --omit=dev --json`, also
    with `--package-lock-only`. Each returned a valid report and exit 0.
  - `npm run lint:openapi`, `npm run lint:asyncapi`, `npm run lint:gherkin`
    and `npm run build` passed before and after. Three OpenAPI 3.1 documents,
    four AsyncAPI channels and operations, and nine feature files passed.
    The [Cucumber 12 release notes](https://github.com/cucumber/cucumber-js/releases/tag/v12.0.0)
    identify the removed runtime and configuration options. Neither target
    uses them. The existing tsx loader, step imports, hooks, CLI and target
    switch worked. Direct Gherkin 28.0.0 and messages 24.1.0 resolve separately
    from the runner's 38.0.0 and 32.3.1. TypeScript reported no errors.
  - `npm run verify` passed 30 scenarios and 135 steps per target. With
    `SUT_TARGET` set to `nodejs` and `polyglot`, separate runs of
    `npm test -- --format message:actual-<target>.ndjson` captured execution.
    All eight reports matched by feature, scenario name and ordered step
    text. Each had 30 distinct cases, one binding per step, no retries
    or skips and 76 registered definitions. Ports 3001 to 3003 were free
    after each run.
  - Renaming the username and password binding in disposable copies made
    verification stop on the Node target with 3 undefined scenarios,
    27 passed, 3 undefined steps, 11 skipped and 121 passed. Restoring
    the original bytes restored both targets on each runtime.
  - On Windows and Linux (Node 20 and 22), the runner's path resolver
    returned the same nine expected features and six support files for
    both the configured pattern and directory expansion under
    `Test {Auth POC} suite`. The pattern `fixtures/{allowed,included}/**/*.feature`
    matched the two expected paths. Direct glob exclusion also returned
    those two. The unfiltered control found all three. Linux used clean
    container installs with scripts disabled for this discovery check.
  - `npm run check:api-docs` and `npm run docs:api` passed. The 74,538-byte
    index and four contract files matched the baseline byte for byte.

## 3. Decisions and residual risks

  - The native range left glob and minimatch findings. Keep the scoped
    exception under review until the [removal criteria](../backlog.md#maintenance)
    are met. The checks cover the project's paths and fixtures.
  - npm retained the existing reflect-metadata 0.2.1 deprecation and
    install-script notices for esbuild and @scarf/scarf. No new script
    permissions were granted. Raw local reports stay with the maintainer.
  - The owner retains merge authority. Require hosted CI on both runtimes,
    integrated acceptance and Pages verification before delivery. Withdraw
    a failing draft or propose a reviewed revert of both dependency files.
