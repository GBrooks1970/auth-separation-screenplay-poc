# Walkthrough — POC-CAND-07: every scenario starts with fresh actors

## Executive Summary

Before each scenario, `TestStageManager.reset()` resets the services and sets each actor's
default identity. At `a0b79cb` it merged that identity into the actors' old state, so:

  - in 43 of 44 scenarios, an actor started with the previous scenario's access token, refresh
    token, last API response and pending login credentials;
  - in all 44, the spotlight started on Charlie, the last actor set up.

No scenario depended on it: each passed alone and in five random orders. But a new scenario
that forgot a `Given` step could have passed on another scenario's token.

Now:
  - **`reset()`** dismisses every actor with the Screenplay library's `Stage.engage`, then sets
    the default identities and puts the spotlight on Alice.

The results:
  - **Tests first:** four new unit tests of `reset()` failed on the old code (11 tests, 4
    failed).
  - **The full gate:** `npm run verify` passes 11 of 11 unit tests and 44 of 44 scenarios on
    both servers.
  - **Approval:** the owner approved plan v1, with D1 to D5, on 2026-12-17.

## 1. Changes Implemented

**Stage manager** — [`src/support/stage.ts`](../../src/support/stage.ts)
- `reset()` calls `this.stage.engage(new AuthTestCast())` first and sets the spotlight to Alice
  last.

**Unit tests** — [`scripts/tests/stage-reset.test.mjs`](../../scripts/tests/stage-reset.test.mjs)
- Tokens, the last response and pending credentials are gone after `reset()`; the default
  identity stays; the spotlight is on Alice.
- They run in `npm run test:unit` and step 0 of `verify`, with `--import tsx`.

## 2. Verification Results

| Check | Result |
|---|---|
| Probe before the fix | leftover state in 43 of 44 scenarios; spotlight on Charlie in 44 |
| Unit tests before the fix | 11 tests, 4 failed |
| `verify` after the fix | exit 0; 11 of 11 unit tests; 44 of 44 and 202 steps on both servers |
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run check:api-docs` | PASS, 4 contracts, 75161 bytes |
| Probe after the fix | 0 in every row; spotlight on Alice in 44 |
| Each scenario alone, after the fix | 44 runs, 0 failures |
| Five random orders, after the fix | 44 of 44 each |

The [implementation log](../implementation-logs/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md)
has the exact commands, environment and output.

## 3. Not covered here

- Node 20 and 22 and Python 3.12 run in CI, not locally.
- The rest of R-07 (the unused `CallAnApi.baseUrl`, hardcoded service addresses, contract
  types in `src/sut/types.ts`, steps that call the services' own code, and the untyped
  `pendingCredentials`) is outside this item.
