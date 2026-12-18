---
version: 2
created: 2026-12-17T08:24Z
updated: 2026-12-18T08:21Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: POC-CAND-07
status: implemented
approved: "2026-12-17"
approved-by: project owner
merge-authority: owner, given separately for each PR
delivered: "2026-12-18"
delivered-by: Claude Code under owner authority
pull-request: https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/35
merge-commit: 4ecea62cd725e488c2031fd7cba708d3968930c0
language: en-GB
---

# POC-CAND-07: start every scenario with fresh actors

Read the [workflow](../../README.md#development-workflow) and [backlog](../backlog.md).

**Recommendation.** Reopen the project for this one candidate. It fixes the test-isolation part
of review finding R-07. Today every scenario starts with whatever Alice, Bob and Charlie were
left holding by the scenario before it:

  - **The fix:** `TestStageManager.reset()` dismisses every actor before setting the default
    identities again, using the Screenplay library's own `Stage.engage(cast)`, and puts the
    spotlight back on Alice.
  - **The proof:** four `node:test` unit tests of `reset()` fail on today's code first, then
    pass. They join step 0 of `verify` and `npm run test:unit`.
  - **No scenario changes.** All 44 scenarios already pass with fresh actors, so the fix
    removes a hidden hazard rather than a current failure.

The rest of R-07 stays out of this item (see Out of scope).

## Revision history

  - **Version 1**, 08:24Z (commit `60479bf`): first proposal.
  - **Version 2**, 2026-12-18 08:21Z: records the merges and the main CI and Pages runs in the
    Outcome.

## Goal and evidence

  - **Permission to reopen.** [Backlog v20](../backlog.md) has nothing outstanding. This item
    comes from the [Antigravity Gemini 4 review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
    of 13 December 2026, finding R-07 (MEDIUM), its "token and response leakage" part.
    Approving this plan reopens the project for POC-CAND-07 only.
  - **The cause.** The `Before` hook in `src/support/hooks.ts` calls
    `TestStageManager.reset()` (`src/support/stage.ts`, line 57). It resets the services and
    the event bus, then calls `HoldTokens.set(...)` for each actor. `set` merges into the
    existing state (`src/screenplay/abilities/HoldTokens.ts`), so `token` and `refreshToken`
    survive. Nothing clears `CallAnApi.lastResponse`, or the `pendingCredentials` that
    `src/steps/authn.steps.ts` (lines 15, 20 and 25) stores on the actor. Because `reset()`
    names Charlie last, the spotlight is on Charlie when each scenario starts.
  - **What the harness does.** Observed on 17 December 2026 in worktree
    `C:\_dev\GitHub\auth-plan` at `origin/main` `a0b79cb`, Node 24.22.3, Node server, with a
    temporary `Before` hook (not committed) that recorded the actors' state after `reset()`:

    | At the start of a scenario | Scenarios affected (of 44) |
    |---|---|
    | an actor still holds an access token | 43 |
    | an actor still holds a refresh token | 43 |
    | an actor still holds the last API response | 43 |
    | an actor still holds `pendingCredentials` | 43 |
    | the spotlight is on Charlie, not Alice | 44 |

    The one clean scenario is the first to run.
  - **Why nothing fails yet.** With the same probe and a temporary `reset()` that dismissed
    every actor, `npm test` passed 44 of 44 (202 steps), and every leftover count was 0. At
    `a0b79cb`, each of the 44 scenarios also passed run on its own (`--name`, 44 runs, 0
    failures), and the whole suite passed 44 of 44 in five random orders (seeds 1 to 5). So no
    current scenario depends on leftover state.
  - **Why it still matters.** A new scenario that forgets a `Given` step can pass on a token,
    password or response from the scenario before it, and fail when run alone. A step that
    reads `theActorInTheSpotlight()` before naming an actor gets Charlie. In a project that
    demonstrates test automation, isolation should be enforced, not assumed.
  - **Required outcomes:**
    - after `reset()`, no actor holds an access token, refresh token, last response or
      `pendingCredentials`, and the spotlight is on Alice;
    - Alice, Bob and Charlie keep their default user ID, username and role;
    - recorded must-fail runs show the four unit tests failing on today's code;
    - `verify` still reports 44 of 44 on both servers.
  - **Out of scope:**
    - the rest of R-07:
      - the unused `CallAnApi.baseUrl` and the hardcoded service addresses in the Tasks;
      - moving the contract types out of `src/sut/types.ts`;
      - the steps that call the services' own code (`createActiveJwt`, `globalEventBus`);
      - the steps that hardcode `alice@example.com` or ignore their endpoint parameter;
      - replacing `(actor as any).pendingCredentials` with a typed ability;
    - the other review findings (R-06, R-08 to R-11), POC-CAND-02 and POC-CAND-04;
    - the CI workflow files and the shared Screenplay library in `vendor/`.

## Design and sequence

  - **`src/support/stage.ts`:** at the start of `reset()`, call
    `this.stage.engage(new AuthTestCast())`. The library's `engage` swaps in the cast and
    dismisses every actor in play, so the next `actorNamed(...)` builds a fresh actor with
    fresh abilities. At the end of `reset()`, set `currentActorName` back to `'Alice'` (D2).
  - **Unit tests,** new file `scripts/tests/stage-reset.test.mjs`, run with `--import tsx`.
    Each gives an actor some state, calls `stageManager.reset()` and checks it has gone:
    1. "reset removes held access and refresh tokens and keeps the default identity";
    2. "reset removes the last API response";
    3. "reset removes pending credentials";
    4. "reset puts the spotlight back on Alice".
    `reset()` on the Node cluster is in-process, so no server is started. Before the fix, all
    four fail.
  - **Wiring:** step 0 of `scripts/verify.mjs` and `npm run test:unit` run both unit test
    files, so `test:unit` reports 11 tests.
  - **Scenarios:** unchanged, 44.
  - **Sequence, one implementation branch `fix/poc-cand-07-fresh-actors`:**
    1. tests-first commit: the unit tests and wiring; record that `test:unit` and `verify`
       fail with the four tests failing;
    2. fix commit: the `reset()` change;
    3. records commit: backlog, README, CHANGELOG, implementation log and walkthrough.

## Delivery

| PR | Branch | Contents | Merge |
|---|---|---|---|
| 1 | `docs/poc-cand-07-plan` | this plan, the index row and the backlog candidate | owner authority |
| 2 | `fix/poc-cand-07-fresh-actors` | tests first, then the fix, then the records | owner authority |
| 3 | `docs/poc-cand-07-outcome` | merges and main CI in the plan, index and backlog | owner authority |

PR 2 targets `main` and contains PR 1's commits until PR 1 merges, because CI runs only on pull
requests to `main`.

## Verification and rollback

  - **Locally, on Node 24.22.3 and .NET SDK 9, with a scratch Python 3.14.10 environment:**
    - before the fix: `npm run test:unit` fails 4 of 11, and `verify` stops at step 0;
    - after the fix:
      - `npm run build` exits 0, and `dotnet build` reports 0 warnings and 0 errors;
      - `npm run test:unit` passes 11 of 11;
      - `npm run verify` exits 0, reporting 44 of 44 on both servers;
      - the leftover-state probe in Goal and evidence, re-run once and then removed, reports 0
        in every row;
      - each scenario still passes run on its own, and the suite passes in five random orders.
  - **Not available locally:** Node 20 and 22, and Python 3.12. The CI matrix on each PR covers
    them.
  - **Rollback:** revert PR 2's merge commit. History is kept.

## Owner decisions (answered on 2026-12-17)

  - **D1 Scope:** fresh actors per scenario only, as above (recommended); or also the wider
    R-07 refactor (service addresses, contract types, black-box steps), which would need its
    own plan.
  - **D2 Mechanism:** dismiss every actor with `Stage.engage` (recommended: one library call,
    and it also clears state added in future); or add a `clear()` to each ability and call
    them, which leaves untyped actor properties such as `pendingCredentials` behind.
  - **D3 Proof:** four `node:test` unit tests in step 0 (recommended); or Gherkin scenarios
    that check the harness, which would depend on scenario order to show a leak.
  - **D4 Delivery:** one implementation PR, then a record PR, as above (recommended).
  - **D5 Merge authority:** the owner decides each merge separately (recommended).

The owner chose the recommended option for each.

## Owner authorisation

  - **Decision:** the project owner approved this plan, version 1, on 2026-12-17 at 22:42Z, in
    the working session ("Approve v1").
  - **Scope approved:** D1 to D5, each the recommended option.
  - **Reopening:** this approval reopens the project for POC-CAND-07 only.
  - **Not covered:** merge authority. The owner gives it separately for each PR.

## Outcome

- **Implementation, 2026-12-17:** on `fix/poc-cand-07-fresh-actors`, tests first:

  | Commit | What |
  |---|---|
  | `a0b9157` | the four unit tests and their wiring; `test:unit` 11 tests, 4 failed |
  | `48eb3c9` | `reset()` dismisses every actor and puts the spotlight on Alice |

  After the fix, `test:unit` passes 11 of 11, `verify` reports 44 of 44 on both servers, and
  the leftover-state probe reports 0 in every row. See the [implementation log](../implementation-logs/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md)
  and [walkthrough](../walkthroughs/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md).
- **Differences from the plan:** none.
- **Still to record (version 1):** the PRs, their CI, the merges and main CI.
- **Merges, 2026-12-18 (version 2):** the owner authorised them ("Merge both"). Each PR
  passed CI on Node 20 and 22 first, and each was merged with `--match-head-commit`, in
  order:

  | PR | Head | Merge commit | Merged (UTC) |
  |---|---|---|---|
  | [PR 34](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/34), plan and approval | `037f829` | `5f210f8` | 06:34:32 |
  | [PR 35](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/35), tests, fix and records | `e7a5eb9` | `4ecea62` | 06:34:39 |

  Both heads are ancestors of `origin/main`.
- **Main CI:** [run 50241102495](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241102495) at `4ecea62` passed, as did
  [run 50241083493](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241083493) at `5f210f8`. On Node 20 and 22, the
  `4ecea62` log reports 11 unit tests passed and 0 failed, "44 of 44 declared BDD scenarios
  passed" against the Node.js server and against the polyglot server, then "VERIFICATION
  PASSED".
- **Pages:** [run 50241102348](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241102348) at `4ecea62` built and deployed
  the API reference; [run 50241083448](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/50241083448) at `5f210f8` also passed.
- **Remaining:** none for POC-CAND-07. The rest of R-07, POC-CAND-02 and POC-CAND-04, and
  the review's other findings, are not authorised.
