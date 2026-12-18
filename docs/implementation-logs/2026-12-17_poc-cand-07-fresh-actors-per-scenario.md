# Implementation log for starting every scenario with fresh actors

**Date:** 2026-12-17

**Session Goal:** Make `TestStageManager.reset()` leave no actor state behind between
scenarios, and prove it with tests that fail on the old code first.

**Backlog Items:** [POC-CAND-07](../backlog.md#poc-cand-07-start-every-scenario-with-fresh-actors)

**Git Branches / Commits:**

| Branch | Commit | What |
|---|---|---|
| `docs/poc-cand-07-plan` | `60479bf` | plan v1, index row, backlog candidate |
| `docs/poc-cand-07-plan` | `037f829` | owner approval recorded |
| `fix/poc-cand-07-fresh-actors` | `a0b9157` | tests first |
| `fix/poc-cand-07-fresh-actors` | `48eb3c9` | `reset()` fix |
| `fix/poc-cand-07-fresh-actors` | the records commit | backlog, README, CHANGELOG, this log, walkthrough |

## 1. Summary of work done

The owner approved [plan v1](../implementation-plans/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md)
("Approve v1") at 22:42Z, with D1 to D5 as recommended. The approval was committed as
`037f829` before implementation. The base was `origin/main` `a0b79cb`.

  - **`src/support/stage.ts`:** `reset()` first calls `this.stage.engage(new AuthTestCast())`,
    which dismisses every actor in play, so each `actorNamed(...)` after it builds a fresh actor
    with fresh abilities. After setting the default identities, it sets `currentActorName` to
    `'Alice'`.
  - **`scripts/tests/stage-reset.test.mjs`** (new): four `node:test` tests. Each gives an actor
    some state, calls `stageManager.reset()` and checks the state has gone:
    1. tokens gone, default identity kept;
    2. last API response gone (planted, since no server runs);
    3. `pendingCredentials` gone;
    4. spotlight on Alice.
  - **Wiring:** `npm run test:unit` and step 0 of `scripts/verify.mjs` run both unit test files
    with `--import tsx`.
  - **Scenarios:** unchanged, 44.
  - **Differences from the plan:** none.

## 2. Validation and verification evidence

Environment:
  - worktree `C:\_dev\GitHub\auth-plan`;
  - Node 24.22.3;
  - .NET SDK 10.0.405 as the default `dotnet`, building target `net9.0`;
  - Python 3.14.10 in a scratch virtual environment with FastAPI 0.168.3, Starlette 1.10.0,
    Pydantic 2.14.4 and uvicorn 0.58.0.

**Leftover-state probe before the fix** (a temporary `Before` hook, not committed, recording the
actors' state after `reset()`; `npm test` on the Node server at `a0b79cb`):

| At the start of a scenario | Scenarios (of 44) |
|---|---|
| an actor holds an access token | 43 |
| an actor holds a refresh token | 43 |
| an actor holds the last API response | 43 |
| an actor holds `pendingCredentials` | 43 |
| the spotlight is on Charlie | 44 |

At `a0b79cb`, each scenario also passed run alone (`npm test -- --name "^…$"`, 44 runs, 0
failures), and the suite passed 44 of 44 with `--order random:1` to `random:5`.

**Must-fail run** (`npm run test:unit` after `a0b9157`): exit 1.

```
✖ reset removes held access and refresh tokens and keeps the default identity
    actual: 'stale-access',  expected: undefined
✖ reset removes the last API response
    AssertionError [ERR_ASSERTION]: Missing expected exception.
✖ reset removes pending credentials
    actual: { username: 'bob@example.com', password: 'wrong' }
✖ reset puts the spotlight back on Alice
    'Charlie' !== 'Alice'
ℹ tests 11
ℹ pass 7
ℹ fail 4
```

`npm run verify` after `a0b9157` exited 1 at step 0 with the same 11 tests, 4 failed.

**After the fix (`48eb3c9`):**

| Check | Result |
|---|---|
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run test:unit` | 11 tests, 11 passed, 0 failed |
| `npm run verify` | exit 0: 11 unit tests passed, then "44 of 44 declared BDD scenarios passed" against the Node.js SUT and the Polyglot SUT, 202 steps each, then "VERIFICATION PASSED" |
| `npm run check:api-docs` | PASS, 4 contracts, 75161 bytes |
| leftover-state probe, re-run once and removed | 0 in every row; spotlight Alice in all 44 |
| each scenario alone | 44 runs, 0 failures |
| `--order random:1` to `random:5` | 44 of 44 in each |

**Not run locally:** Node 20 and 22, Python 3.12. The CI matrix on each PR covers them.

**Clean-up:** the probe hook was removed before the records commit (`git status` clean). No
process was left listening on ports 3001 to 3003.

## 3. Status

Implemented on `fix/poc-cand-07-fresh-actors`. The PRs, their CI and the merges are still to
come, and each merge needs the owner's authority.

**Update, 2026-12-18 08:21Z:** the owner authorised the merges. PRs 34 and 35 passed CI on
Node 20 and 22 and merged in order at 06:34:32Z and 06:34:39Z; the second merge is `4ecea62`.
On main, CI run 50241102495 reported 11 of 11 unit tests and 44 of 44 on both servers on Node
20 and 22, and Pages run 50241102348 deployed. The [plan's Outcome](../implementation-plans/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md#outcome)
has the merge table.
