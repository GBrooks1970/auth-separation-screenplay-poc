# Implementation log for counting the scenarios verify reports as passed

**Date:** 2026-12-15

**Session Goal:** Make `npm run verify` fail when Cucumber runs fewer scenarios than the feature
files declare, and print the counted number instead of a fixed 30.

**Backlog Items:** [POC-CAND-01](../backlog.md#maintenance)

**Git Branch / Commit:** `fix/poc-cand-01-count-verified-scenarios` / tests `18fb5d3`, fix `aa8c2e0`

## 1. Summary of work done

The owner approved [plan v1](../implementation-plans/2026-12-15_poc-cand-01-count-verified-scenarios.md)
with D1 to D5 as recommended. The approval and index were committed as `f9c4f32` on the plan
branch before implementation. The base was `origin/main` `364ffb7`.

  - **Tests first (`18fb5d3`):**
    - added `scripts/tests/scenario-count.test.mjs`, with seven `node:test` cases;
    - added a stub `scripts/lib/scenario-count.mjs` that, like the gate at the time, accepted
      any count.
  - **The fix (`aa8c2e0`):**
    - `scenarioCountProblem` now compares the run with the declared count. It reports when no
      scenario ran, when the count differs, or when the run was unsuccessful.
    - `verify.mjs` runs the unit tests as step 0.
    - In steps 5 and 6, `verify.mjs` passes `--format message:<temp>/<run>.ndjson` to Cucumber,
      counts that file and throws on any problem. It prints `<n> of <declared> declared BDD
      scenarios passed against <SUT>`, and removes the temporary folder in `finally`.
    - `run-polyglot-tests.mjs` passes its arguments on to Cucumber. Its fixed line now reads
      "Polyglot BDD execution passed; the Cucumber summary above gives the scenario count."
    - `package.json` gains `test:unit`.
  - **One difference from the plan.** There are seven tests, not six: a stream without
    `testRunFinished` is now treated as unsuccessful, and a test covers it. There are no other
    differences.

## 2. Validation and verification evidence

Environment:
  - Node 24.22.3;
  - .NET SDK 9.0.321;
  - Python 3.14.10, in a scratch virtual environment holding FastAPI 0.168.1, uvicorn 0.57.0 and
    Pydantic 2.14.4, put first on `PATH` so the polyglot launcher's `python` finds it.

| Check | Result |
|---|---|
| `node --test scripts/tests/scenario-count.test.mjs` on the stub (`18fb5d3`) | 7 tests, 4 pass, 3 fail: fewer scenarios, none, an unsuccessful run |
| `npm run test:unit` after the fix | 7 tests, 7 pass |
| `npm run build` | exit 0 (`tsc --noEmit`; `dotnet build` with 0 errors) |
| `node scripts/verify.mjs`, before (`364ffb7`) | exit 0; Cucumber ran 30 scenarios and 135 steps on each server |
| `node scripts/verify.mjs`, after | exit 0; `30 of 30 declared BDD scenarios passed` for the Node.js and the polyglot servers |
| `npm run check:api-docs` | PASS (deterministic, 4 contracts covered, 74538 bytes) |
| `npm run test:polyglot` on its own | exit 0, with 135 steps passed and the new neutral line |

Probes changed `paths` in `cucumber.json` and restored it afterwards:

| Probe | Before (`364ffb7`) | After (`aa8c2e0`) |
|---|---|---|
| paths narrowed to `features/authn/login.feature` | 4 scenarios ran on each server; "All 30" printed three times; exit 0 | exit 1: `Node.js SUT: Cucumber finished 4 scenario(s); the feature files declare 30.` |
| paths matching no file | no scenario ran; "VERIFICATION PASSED"; exit 0 | exit 1: `Node.js SUT: no scenario ran; the feature files declare 30.` |

After the runs, no `auth-poc-verify-*` folder was left in the temporary directory.

**Not run locally:**
  - Node 20 and 22, Python 3.12, and a `pip install` outside a virtual environment;
  - the CI matrix on the implementation PR covers them.

## 3. Decisions and residual risks

  - D1 to D5 are as approved: POC-CAND-01 only; Cucumber's message output; unit tests in `verify`
    plus probes; a neutral polyglot line; three PRs.
  - A future Scenario Outline or Rule would make step 3 undercount. `verify` would then fail on
    the mismatch, not pass silently.
  - Re-check the `testCaseFinished`, `willBeRetried` and `testRunFinished.success` fields at each
    Cucumber major upgrade. The unit tests pin them.
  - The rest of review finding R-02 (OpenAPI linting in `verify`, `check:api-docs` in PR CI,
    delegating to the lint scripts) and findings R-01, R-03 and R-04 are still not in the backlog.
