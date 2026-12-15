---
version: 2
created: 2026-12-15T14:45Z
updated: 2026-12-15T15:31Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: POC-CAND-01
status: implemented
approved: "2026-12-15"
approved-by: project owner
merge-authority: owner, given separately for each PR
delivered: "2026-12-15"
delivered-by: Claude Code under owner authority
pull-request: https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/21
merge-commit: 7423335dafbd4a187c8a2aa93eecfe34c33b1c5a
language: en-GB
---

# POC-CAND-01: count the scenarios `npm run verify` reports as passed

Read the [workflow](../../README.md#development-workflow) and [backlog](../backlog.md).

**Recommendation.** Reopen the project for this one candidate. Steps 5 and 6 of
`scripts/verify.mjs` should count the scenarios Cucumber actually finished, using Cucumber's own
message output. Each count must equal the step 3 count from the feature files, otherwise
`verify` fails. Keep the rest of the Antigravity Gemini 4 review's finding R-02 outside this plan.

## Goal and evidence

  - **Permission to reopen.** POC-CAND-01 is listed under "Candidates (not authorised)" in
    [backlog v10](../backlog.md). It needs this plan and the owner's approval. Approving this
    plan reopens the project for this item only.
  - **What was observed.** All runs were in worktree `C:\_dev\GitHub\auth-plan` at `origin/main`
    `364ffb7`, on 15 December 2026. The environment was:
    - Node 24.22.3;
    - .NET SDK 9.0.321;
    - Python 3.14.10, using a scratch virtual environment that holds the
      `sut-polyglot/python-authz/requirements.txt` packages (FastAPI 0.168.1, uvicorn 0.57.0,
      Pydantic 2.14.4).
  - **Baseline.** `node scripts/verify.mjs` exits 0:
    - step 3 counts 30 scenarios across 9 feature files;
    - steps 5 and 6 each print "30 scenarios (30 passed)" and "135 steps (135 passed)".
  - **The fault.** Probes changed `paths` in `cucumber.json` and restored it afterwards:

    | Probe | Cucumber ran | Printed | `verify` |
    |---|---|---|---|
    | paths narrowed to `features/authn/login.feature` | 4 scenarios, on each server | "All 30 BDD Scenarios passed 100% green", three times | exit 0, VERIFICATION PASSED |
    | paths matching no file | no scenarios | the same three lines | exit 0, VERIFICATION PASSED |

  - **Why it happens.** Steps 5 and 6 print fixed text after `execFileSync` returns.
    `scripts/run-polyglot-tests.mjs` prints its own fixed "All 30" line too. Cucumber exits 0
    when no scenario runs, so the only check is that no scenario failed.
  - **The counting source exists.** A run with `--format message:<file>` writes NDJSON. The
    baseline run wrote:
    - 30 `pickle` messages;
    - 30 `testCase` messages;
    - 30 `testCaseFinished` messages, none with `willBeRetried`;
    - `testRunFinished` with `success: true`.

    The profile's `summary` format still prints as before.
  - **Feature shape.** The features have no `Scenario Outline`, `Examples` or `Rule`. So each
    scenario that step 3 counts gives exactly one finished test case.
  - **Overlap with the review.** The [Antigravity Gemini 4 review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
    of 13 December rates R-02 HIGH. Its recommendation 3 is this candidate. Its other parts are
    not in the backlog yet:
    - real OpenAPI linting in `verify`;
    - `check:api-docs` in PR CI;
    - calling the two lint scripts instead of re-implementing them, which overlaps POC-CAND-02.

    The review's other HIGH findings (R-01, R-03 and R-04) are not in the backlog either.
  - **Required outcomes:**
    - each run's finished-scenario count is compared with the step 3 count, and a mismatch
      fails `verify`;
    - the printed lines report the counted numbers;
    - a recorded negative control shows `verify` failing when fewer scenarios run.
  - **Out of scope:**
    - step 1's OpenAPI check;
    - step 4's document check;
    - `check:api-docs`;
    - POC-CAND-02;
    - every SUT, feature and step file;
    - the CI workflow files.

## Design and sequence

**Current behaviour.** `verify.mjs` counts the declared scenarios in step 3, then runs
Cucumber twice:
  - in step 5 directly;
  - in step 6 through `run-polyglot-tests.mjs`.

It reports success with fixed text.

**Chosen approach:**

  - **A small library, `scripts/lib/scenario-count.mjs`,** with two pure functions:
    - `countFinishedScenarios(ndjsonText)`:
      - returns the number of `testCaseFinished` messages without `willBeRetried`;
      - returns whether `testRunFinished.success` is true;
      - throws on a line that is not JSON.
    - `scenarioCountProblem({ label, expected, finished })`:
      - returns `null` when the numbers match;
      - otherwise returns a message such as `Node.js SUT: Cucumber finished 4 scenarios; the
        feature files declare 30`;
      - zero gets its own wording: `no scenario ran`.
  - **Steps 5 and 6 in `verify.mjs`:**
    - make a temporary directory with `mkdtemp`;
    - pass `--format message:<dir>/<run>.ndjson` to the Cucumber run;
    - read the file and compare its count with `totalScenarios`;
    - on a mismatch, a missing file or `success: false`, throw an error, which fails
      `verify` as the other steps already do;
    - otherwise print, for example,
      `[PASS] 30 of 30 declared BDD scenarios passed against Node.js SUT.`;
    - remove the temporary directory in `finally`.
  - **`run-polyglot-tests.mjs`:**
    - passes its own command-line arguments on to Cucumber, so `verify` can add the message
      format;
    - its fixed "All 30" line becomes "[PASS] Polyglot BDD execution passed.";
    - Cucumber's summary still shows the count when it runs alone.
  - **Unit tests:**
    - `scripts/tests/scenario-count.test.mjs`, using `node:test` and inline NDJSON fixtures;
    - it covers: 30 of 30; 4 of 30; 0 of 30; a retried attempt not counted; `success: false`;
      a malformed line;
    - a new `test:unit` script runs it as `node --test scripts/tests/scenario-count.test.mjs`.
      The explicit path avoids test-file globbing, which Node 20 does not support on Windows;
    - `verify` runs the unit tests as a new step 0, before the contracts, so CI runs them on
      Node 20 and 22.

**Alternatives rejected:**
  - **Parsing the summary text:** fragile across Cucumber versions.
  - **The JSON formatter:** a legacy report shape. Messages are Cucumber's canonical record.
  - **Counting pickles:** that counts what was compiled, not what finished.
  - **Changing `cucumber.json` to write messages always:** this would leave files behind on
    every `npm test`.

**Risks:**
  - **A future Scenario Outline or Rule.** Step 3 would undercount. `verify` would then fail
    loudly on the mismatch, not pass silently. Matching step 3 to that case is left until a
    feature needs it.
  - **Cucumber's message format changing in a major upgrade.** Mitigation: the unit tests pin
    the fields used, and the AUTH-POC-MAINT-01 rule already re-checks discovery at each Cucumber
    upgrade.
  - **Trust boundary:** unchanged. The message file is written and read locally in a temporary
    directory.

**Ordered edits after approval:**
  1. Record the approval here, update the index and commit both on the plan branch.
  2. On `fix/poc-cand-01-count-verified-scenarios`, cut from the plan branch, add the unit
     tests and a stub library that behaves like today's gate: it accepts any count. Check that
     the fewer-scenario and zero-scenario tests fail. Then implement the library.
  3. Change `verify.mjs` and `run-polyglot-tests.mjs`, and add `test:unit` to `package.json`.
     No dependency or pin changes.
  4. Re-run the baseline and both probes.
  5. Reconcile the records:
     - backlog v11: POC-CAND-01 delivered, with its success criteria ticked;
     - README §"Validation Gate": add step 0, and say steps 5 and 6 report counted numbers;
     - CHANGELOG `[Unreleased]`;
     - this plan and the index;
     - an implementation log and a walkthrough.
  6. **Stop point.** If Cucumber 12.9.0 on Node 20 or 22 behaves differently in CI, stop and
     present a revision.

## Verification and rollback

  - **Locally, on Node 24.22.3:**
    - `npm run test:unit`: 6 tests pass. Before the library logic exists, the
      fewer-scenario and zero-scenario cases fail.
    - `npm run build`: exit 0.
    - `node scripts/verify.mjs`: exit 0, reporting 30 of 30 on both servers.
    - The probes re-run:
      - narrowed paths: exit 1, naming 4 of 30 on the Node run;
      - no matching paths: exit 1, saying no scenario ran.
  - **Not available locally:**
    - Node 20 and 22, Python 3.12 and a clean `pip install` outside a virtual environment;
    - the CI matrix on the PR covers them.
  - **The Pages build:** the change does not touch it. `npm run check:api-docs` is run locally
    once to confirm it is unaffected.
  - **Rollback:** revert the implementation merge commit. Confirm with the narrowed-paths probe,
    which should then exit 0 again. History is kept.

## Owner decisions

  - **D1 Scope.**
    - (a) POC-CAND-01 only.
    - (b) Also take the rest of R-02 in this plan: the OpenAPI lint, `check:api-docs` in CI
      and delegating to the lint scripts.
    - Recommended: (a). It is the approved backlog candidate. The rest of R-02 changes CI and
      overlaps POC-CAND-02, so it should first be added to the backlog with the other untracked
      review findings.
  - **D2 Counting source.**
    - (a) Cucumber's message output, written to a temporary file per run.
    - (b) The JSON formatter.
    - (c) Parsing the summary text.
    - Recommended: (a). It is Cucumber's own record of what finished.
  - **D3 Proof.**
    - (a) `node:test` unit tests for the library, run by `verify` as step 0, plus recorded
      probes.
    - (b) Probes only.
    - Recommended: (a). CI then fails if the counting stops working, which matches the
      portfolio's negative-control pattern.
  - **D4 The polyglot runner's fixed line.**
    - (a) Make it neutral and leave the counting to `verify`.
    - (b) Make the runner count on its own.
    - Recommended: (a), so the count lives in one place.
  - **D5 Delivery and merge authority.**
    - (a) Three PRs: the plan, the implementation stacked on it, and a record PR after both
      merge. The owner decides each merge.
    - (b) Combine the implementation and record PRs.
    - Recommended: (a).

## Owner authorisation

  - **Decision:** the project owner approved this plan, version 1, "as recommended" on
    2026-12-15 at 14:52Z, in the working session.
  - **Scope approved:** D1 to D5, each option (a):
    - D1: POC-CAND-01 only;
    - D2: Cucumber's message output;
    - D3: `node:test` unit tests run by `verify` as step 0, plus recorded probes;
    - D4: a neutral polyglot runner line;
    - D5: three PRs.
  - **Reopening:** this approval reopens the project for POC-CAND-01 only.
  - **Not covered:** merge authority. The owner gives it separately for each of the three PRs.

## Outcome

- **Implementation, 2026-12-15:** on `fix/poc-cand-01-count-verified-scenarios`, tests `18fb5d3` (against the stub: 7 tests, 4 pass, 3 fail) and fix `aa8c2e0` (7 of 7 pass; `verify` reports 30 of 30 on both servers; both probes exit 1). There are seven unit tests instead of six: a stream without `testRunFinished` is treated as unsuccessful. See the [implementation log](../implementation-logs/2026-12-15_poc-cand-01-count-verified-scenarios.md) and [walkthrough](../walkthroughs/2026-12-15_poc-cand-01-count-verified-scenarios.md). Merges and main CI are still to be recorded.
- **Version 2, 2026-12-15:** records delivery only; the approved design is unchanged.
- **Merges.** On the owner's authority ("Merge both once green"), each with `--match-head-commit` after CI passed on Node 20 and 22:

  | PR | Content | Head | Merge commit | Merged (UTC) |
  |---|---|---|---|---|
  | [#20](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/20) | Plan v1 and index, with approval | `f9c4f32` | `321d68b` | 15:02:18 |
  | [#21](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/21) | Tests, fix and records | `0fad992` | `7423335` | 15:02:22 |

- **Main CI.** [CI run 49570528926](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49570528926) at `7423335` passed on Node 20 and 22. The job log shows:
  - `tests 7` and `pass 7` for step 0;
  - `[PASS] 30 of 30 declared BDD scenarios passed against Node.js SUT.`;
  - `[PASS] 30 of 30 declared BDD scenarios passed against Polyglot SUT.`;
  - `VERIFICATION PASSED`.
- **Pages.** [Pages run 49570529180](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49570529180) built the API reference and deployed it.
- **Remaining:**
  - POC-CAND-02 stays an unauthorised candidate;
  - the rest of review finding R-02, and findings R-01, R-03 and R-04, are still to be added to the backlog;
  - the project returns to resting.
