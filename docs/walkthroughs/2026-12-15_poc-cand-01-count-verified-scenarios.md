# Walkthrough — POC-CAND-01: `npm run verify` counts the scenarios it reports as passed

## Executive Summary

`npm run verify` used to print "All 30 BDD Scenarios passed 100% green" as fixed text after each
Cucumber run. At `364ffb7`, two runs still passed:
  - a run narrowed to one feature, which ran 4 scenarios;
  - a run that matched no feature, which ran none.

Steps 5 and 6 now count the scenarios Cucumber finished, from its own message output. They fail
unless that count equals the 30 declared in the feature files.

  - **Unit tests:** 7 `node:test` cases, which `verify` runs as step 0. Against a stub that
    accepted any count, 3 of them failed.
  - **The full gate:** passes with "30 of 30" on the Node.js and polyglot servers.
  - **Both probes:** now exit 1.
  - **Approval:** the owner approved plan v1, with D1 to D5 as recommended, on 2026-12-15.

## 1. Changes Implemented

**Counting**
- [`scripts/lib/scenario-count.mjs`](../../scripts/lib/scenario-count.mjs), with two functions:
  - `countFinishedScenarios` counts `testCaseFinished` messages that will not be retried, and
    reads `testRunFinished.success`. It throws on a line that is not JSON.
  - `scenarioCountProblem` reports when no scenario ran, when the count differs, or when the run
    was unsuccessful.

**The gate**
- [`scripts/verify.mjs`](../../scripts/verify.mjs):
  - a new step 0 runs the unit tests;
  - steps 5 and 6 write Cucumber's message output to a temporary file, check the count and print
    it. The temporary folder is removed afterwards.
- [`scripts/run-polyglot-tests.mjs`](../../scripts/run-polyglot-tests.mjs): passes its arguments
  on to Cucumber, and prints a neutral pass line instead of "All 30".
- [`package.json`](../../package.json): adds `test:unit`.

**Tests**
- [`scripts/tests/scenario-count.test.mjs`](../../scripts/tests/scenario-count.test.mjs): seven
  cases:
  - 30 of 30;
  - 4 of 30;
  - none;
  - a retried attempt;
  - an unsuccessful run;
  - a malformed line;
  - a stream without `testRunFinished`.

**Docs:**
- [backlog](../backlog.md) v11: POC-CAND-01 moves to Maintenance, implemented;
- the README's "Validation Gate" steps;
- the CHANGELOG;
- the [plan](../implementation-plans/2026-12-15_poc-cand-01-count-verified-scenarios.md) and its
  [index](../implementation-plans/_index.md);
- the [implementation log](../implementation-logs/2026-12-15_poc-cand-01-count-verified-scenarios.md).

## 2. Verification & Test Evidence

Base `364ffb7`; Node 24.22.3, .NET SDK 9.0.321, Python 3.14.10 in a scratch virtual environment.
Commits: tests `18fb5d3`, fix `aa8c2e0`.

| Command | Quality Gate / Suite | Status | Metrics (Passed/Total) | Duration |
|---|---|---|---|---|
| `node --test scripts/tests/scenario-count.test.mjs` (stub) | Must-fail | ✅ red | 4/7; fewer, none and an unsuccessful run fail | ~0.1 s |
| `npm run test:unit` (fix) | Unit | ✅ | 7/7 | ~0.1 s |
| `npm run build` | TypeScript + .NET | ✅ | exit 0, 0 errors | ~2 s |
| `node scripts/verify.mjs` | Full gate | ✅ | 30 of 30 on Node.js; 30 of 30 on polyglot | — |
| `npm run check:api-docs` | API reference | ✅ | PASS, 4 contracts | — |
| `npm run test:polyglot` | Standalone polyglot | ✅ | 135 steps passed | ~1.4 s |

| Probe (`cucumber.json` paths) | Before | After |
|---|---|---|
| `features/authn/login.feature` only | exit 0; 4 ran; "All 30" printed | exit 1: `Cucumber finished 4 scenario(s); the feature files declare 30.` |
| no matching file | exit 0; none ran; "VERIFICATION PASSED" | exit 1: `no scenario ran; the feature files declare 30.` |

**Not run locally:**
- Node 20 and 22, and Python 3.12;
- the CI matrix on the implementation PR runs `npm run build` and `npm run verify` on both Node
  versions.

## 3. Delivery

  - **Plan PR:** [#20](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/20), the
    plan and index, with the approval recorded in `f9c4f32`.
  - **Implementation PR:** stacked on #20. The owner gives merge authority for each PR separately.
  - **Afterwards:** a record PR fills in the plan's Outcome and the main CI result.
  - **Rollback:** revert the implementation merge commit. The one-feature probe then passes again,
    with exit 0.
