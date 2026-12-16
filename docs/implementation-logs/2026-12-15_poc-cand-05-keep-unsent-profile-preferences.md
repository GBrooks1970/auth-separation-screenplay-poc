# Implementation log for keeping the profile preferences a request does not send

**Date:** 2026-12-15

**Session Goal:** Stop the C# User Profile service resetting the preferences a PUT or PATCH
leaves out, and make its `ProfileUpdated.updated_fields` list the fields the request sent, as
the Node service does.

**Backlog Items:** [POC-CAND-05](../backlog.md#maintenance)

**Git Branches / Commits:**

| Branch | Commit | What |
|---|---|---|
| `docs/poc-cand-05-plan` | `abd1605` | plan v1, index row, backlog candidate |
| `docs/poc-cand-05-plan` | `4bdd397` | owner approval recorded |
| `fix/poc-cand-05-keep-preferences` | `a40214d` | tests first |
| `fix/poc-cand-05-keep-preferences` | `4a75645` | C# fix |
| `fix/poc-cand-05-keep-preferences` | the records commit | backlog, README, CHANGELOG, this log, walkthrough |

## 1. Summary of work done

The owner approved [plan v1](../implementation-plans/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md)
("Approve v1") at 22:40Z, with D1 to D4 as recommended. The approval was committed as
`4bdd397` before implementation. The base was `origin/main` `6947f58`.

  - **C# request model (`sut-polyglot/dotnet-userinfo/Models/UserProfile.cs`):** new
    `PreferencesUpdate` with nullable `Locale`, `Theme` and `EmailNotifications`, used by
    `UpdateProfileRequest.Preferences`. `UserPreferences` remains the stored and returned type.
  - **C# handlers (`sut-polyglot/dotnet-userinfo/Program.cs`):**
    - PUT and PATCH take each preference from the body only when it was sent; otherwise the
      stored value (or, on PUT of a new profile, the existing defaults);
    - a middleware calls `EnableBuffering()` on each request, and `SentFieldsAsync` re-reads the
      body to list its top-level property names. Both PUT and PATCH publish that list as
      `updated_fields`.
  - **Node:** unchanged.
  - **Contracts:**
    - `specs/events_v1.yaml`: `updated_fields` gains the description "The top-level request
      fields the update sent, in the order sent", and its example becomes `name`, `preferences`;
    - `specs/userinfo-api_v1.yaml`: the PATCH description says fields and preferences the
      request leaves out keep their stored values.
  - **Tests and Screenplay:**
    - `update-profile.feature`: "A preference patch keeps the preferences it does not send" and
      "A profile replacement keeps the preferences it does not send";
    - `audit-logging.feature`: "The profile event lists the fields the update sent";
    - new steps in `profile.steps.ts` and `integration.steps.ts`; `PatchProfile.withRawPayload`
      in `ManageProfile.ts`.
  - **Differences from the plan:** none.

## 2. Validation and verification evidence

Environment:
  - worktree `C:\_dev\GitHub\auth-plan`;
  - Node 24.22.3;
  - .NET SDK 9.0.321 (10.0.405 also installed), target `net9.0`;
  - Python 3.14.10 in a scratch virtual environment with FastAPI 0.168.1 and uvicorn 0.57.0.

**Baseline at `6947f58`:** main CI run 49642476278 reported 36 of 36 on both servers on Node 20
and 22.

**Probe before the fix** (Alice, own token; `fr-FR`, `dark`, notifications off set first, then a
PATCH sending only `preferences.theme: light`):

| Server | Preferences after the PATCH |
|---|---|
| Node (`npm run start:sut`) | `fr-FR`, `light`, `false` |
| Polyglot (`npm run start:polyglot`) | `en-GB`, `light`, `true` |

**Must-fail run** (`npm run verify` after `a40214d`, against the unfixed services): exit 1.

| Server | Result |
|---|---|
| Node.js | 39 scenarios (39 passed), "39 of 39 declared BDD scenarios passed" |
| Polyglot | 39 scenarios (3 failed, 36 passed); 179 steps (3 failed, 176 passed) |

The three polyglot failures:
  - both "keeps the preferences" scenarios: `'en-GB' !== 'fr-FR'` on the stored profile;
  - the event scenario: `updated_fields` was `['preferences']`, expected `['name']`.

**After the fix (`4a75645`):**

| Check | Result |
|---|---|
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run test:unit` | 7 tests, 7 passed, 0 failed |
| `npm run verify` | exit 0 in 7 s; 39 scenarios and 179 steps passed on each server; "VERIFICATION PASSED" |
| `npm run check:api-docs` | PASS, 4 contracts, 75161 bytes |
| Probe on the polyglot server | after the theme-only PATCH: `fr-FR`, `light`, `false`; after a PUT sending only `theme`: `fr-FR`, `dark`, `false` |

**Not run locally:** Node 20 and 22, Python 3.12. The CI matrix on the PR covers them.

**Clean-up:** every server started for the probes was stopped. No process was left listening on
ports 3001 to 3003.

## 3. Status

Implemented on `fix/poc-cand-05-keep-preferences`. The PRs, their CI and the merges are still to
come, and each merge needs the owner's authority.

**Update, 2026-12-16 06:35Z:** the owner authorised the merges. PRs 28 and 29 passed CI on
Node 20 and 22 and merged in order at 06:33:07Z and 06:33:19Z; the second merge is `b72ac43`.
On main, CI run 49735870975 reported 39 of 39 on both servers on Node 20 and 22, and Pages run
49735870854 deployed. The [plan's Outcome](../implementation-plans/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md#outcome)
has the merge table.
