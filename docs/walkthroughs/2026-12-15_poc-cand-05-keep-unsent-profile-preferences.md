# Walkthrough — POC-CAND-05: both servers keep the profile preferences a request does not send

## Executive Summary

The project claims the Node and polyglot servers behave the same. At `6947f58` they did not:

  - Alice set her locale to `fr-FR` and turned notifications off. A PATCH that sent only a new
    theme then reset both to `en-GB` and on, on the C# server. The Node server kept them.
  - The C# `ProfileUpdated` event listed fixed field names, whatever the request sent.
  - None of the 36 scenarios noticed, because every seeded user already has the default values.

Now:
  - **The C# User Profile service** keeps every preference a PUT or PATCH leaves out.
  - **Its `ProfileUpdated` event** lists the fields the request sent, as Node does.

The results:
  - **Tests first:** three new scenarios failed on the polyglot server before the fix, and
    passed on the Node server.
  - **The full gate:** `npm run verify` passes with 39 of 39 scenarios on both servers (36
    before).
  - **Approval:** the owner approved plan v1, with D1 to D4, on 2026-12-15.

## 1. Changes Implemented

**C# User Profile** — [`Models/UserProfile.cs`](../../sut-polyglot/dotnet-userinfo/Models/UserProfile.cs), [`Program.cs`](../../sut-polyglot/dotnet-userinfo/Program.cs)
- Requests use `PreferencesUpdate`, whose fields are empty unless sent.
- PUT and PATCH keep the stored value of any preference not sent.
- `updated_fields` is read from the request body's top-level fields.

**Contracts** — [`specs/events_v1.yaml`](../../specs/events_v1.yaml), [`specs/userinfo-api_v1.yaml`](../../specs/userinfo-api_v1.yaml)
- `updated_fields` is described, and its example shows top-level names.
- PATCH says unsent fields keep their stored values.

**Tests** — `features/profile/update-profile.feature`, `features/integration/audit-logging.feature`, `src/steps/`
- Two scenarios set non-default preferences, then send a PATCH or PUT without them, and read
  the profile back.
- One scenario checks that a name-only PATCH reports exactly `["name"]`.

## 2. Verification Results

| Check | Result |
|---|---|
| Baseline at `6947f58` (main CI) | 36 of 36 on both servers |
| Probe before the fix, theme-only PATCH | Node `fr-FR`, `false`; C# `en-GB`, `true` |
| Tests before the fix | Node 39 of 39; polyglot 39 scenarios, 3 failed |
| `verify` after the fix | exit 0, 39 of 39 and 179 steps on both servers, 7 s |
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run test:unit` | 7 of 7 |
| `npm run check:api-docs` | PASS, 4 contracts, 75161 bytes |
| Probe after the fix, polyglot | `fr-FR`, `light`, `false` kept |

The [implementation log](../implementation-logs/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md)
has the exact commands, environment and output.

## 3. Not covered here

- Node 20 and 22 and Python 3.12 run in CI, not locally.
- The rest of R-05 (the top-level `theme` field, Python's error bodies, PUT creating missing
  profiles, the email check) and Node's treatment of empty strings are outside this item.
