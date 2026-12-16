---
version: 2
created: 2026-12-15T22:21Z
updated: 2026-12-16T06:35Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: POC-CAND-05
status: implemented
approved: "2026-12-15"
approved-by: project owner
merge-authority: owner, given separately for each PR
delivered: "2026-12-16"
delivered-by: Claude Code under owner authority
pull-request: https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/29
merge-commit: b72ac4385928ec03e84bc13357eac8534c158510
language: en-GB
---

# POC-CAND-05: keep the profile preferences a request does not send, on both servers

Read the [workflow](../../README.md#development-workflow) and [backlog](../backlog.md).

**Recommendation.** Reopen the project for this one candidate. It fixes the C# part of review
finding R-05 that corrupts stored data:

  - **The C# User Profile service** stops resetting the preferences a PUT or PATCH leaves out.
    Today it puts the defaults (`en-GB`, notifications on) in their place.
  - **Its `ProfileUpdated` event** lists the fields the request sent, as the Node service does,
    instead of a fixed list.
  - **Three new scenarios** prove both, and fail on the polyglot server before the fix.

The rest of R-05 stays out of this item (see Out of scope).

## Revision history

  - **Version 1**, 22:21Z: first proposal.
  - **Version 2**, 16 December 2026 06:35Z: records the merges and the main CI and Pages
    runs in the Outcome.

## Goal and evidence

  - **Permission to reopen.** [Backlog v14](../backlog.md) has nothing outstanding. This item
    comes from the [Antigravity Gemini 4 review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
    of 13 December 2026, finding R-05 (MEDIUM). Approving this plan reopens the project for
    POC-CAND-05 only.
  - **The cause.** In `sut-polyglot/dotnet-userinfo/Models/UserProfile.cs`:
    - `UpdateProfileRequest.Preferences` (line 62) uses the stored-record type `UserPreferences`
      (line 5);
    - its fields cannot be empty and start as `Locale = "en-GB"`, `Theme = "dark"` and
      `EmailNotifications = true`;
    - so when a request body has `preferences` but leaves a field out, the deserialiser fills in
      that default, and the handler cannot tell it apart from a value the caller sent.

    `Program.cs` then prefers the body's value over the stored one: PUT at lines 249 to 254 and
    PATCH at lines 307 to 312. The Node service reads the raw JSON, so a missing field stays
    `undefined` and the stored value is kept.
  - **What the servers do.** Observed on 15 December 2026 in worktree `C:\_dev\GitHub\auth-plan`
    at `origin/main` `6947f58`, Node 24.22.3 and .NET SDK 9, as Alice with her own token:

    | Step | Node server | Polyglot server (C#) |
    |---|---|---|
    | GET (seed) | `en-GB`, `dark`, notifications `true` | `en-GB`, `dark`, `true` |
    | PATCH `preferences` `{locale: fr-FR, theme: dark, email_notifications: false}` | `fr-FR`, `dark`, `false` | `fr-FR`, `dark`, `false` |
    | PATCH `preferences` `{theme: light}` only | **`fr-FR`**, `light`, **`false`** | **`en-GB`**, `light`, **`true`** |
    | GET (read back) | `fr-FR`, `light`, `false` | `en-GB`, `light`, `true` |

    The C# service lost Alice's locale and her notification choice. The same code path runs on
    PUT.
  - **`updated_fields`.** Node publishes `Object.keys(body)` (`UserProfileService.ts`). C#
    publishes `["name", "email", "theme"]` on every PUT (`Program.cs` line 265) and
    `["preferences"]` on every PATCH (line 323), whatever was sent. `specs/events_v1.yaml`
    requires the field but does not say what goes in it; its example is `name` and
    `preferences.theme`.
  - **Why the 36 scenarios miss it.** Every seeded user has locale `en-GB` and notifications on,
    so a reset gives back the value that was already there. The one PATCH scenario sends both
    `theme` and `email_notifications`. The audit scenario only checks that `updated_fields` is an
    array.
  - **Required outcomes:**
    - on both servers, a PATCH or PUT that sends `preferences` without some fields keeps the
      stored values of those fields;
    - on both servers, `ProfileUpdated.updated_fields` lists the top-level fields the request
      sent;
    - recorded must-fail runs show the new scenarios failing on the polyglot server before the
      fix, and passing on the Node server throughout.
  - **Out of scope:**
    - the rest of R-05:
      - the top-level `theme` field that is not in the contract;
      - Python AuthZ's 422 and `{detail}` error bodies;
      - PUT creating a profile that does not exist, and not requiring `name` and `email`;
      - the weak email check;
    - Node's use of `||`, which treats an empty string as not sent;
    - the other review findings (R-06 to R-11), POC-CAND-02 and POC-CAND-04;
    - the CI workflow files and the shared Screenplay library in `vendor/`.

## Design and sequence

  - **C# request model** (`Models/UserProfile.cs`): add `PreferencesUpdate`, with nullable
    `string? Locale`, `string? Theme` and `bool? EmailNotifications`, and use it for
    `UpdateProfileRequest.Preferences`. `UserPreferences` stays as the stored and returned type.
  - **C# handlers** (`Program.cs`):
    - PUT and PATCH take each preference from the body only when it was sent, otherwise from the
      stored profile (and, on PUT of a new profile, the current defaults);
    - `updated_fields` lists the top-level properties present in the request body, in the order
      sent, as Node does. The handler reads them from the request JSON, because the typed body
      cannot show which properties were present.
  - **Node:** no change. It already behaves as required.
  - **Contracts:** `specs/events_v1.yaml` gains a description on `updated_fields`: "the top-level
    request fields the update sent", and its example becomes `name` and `preferences` (D2).
    `userinfo-api_v1.yaml` PATCH gains one sentence: preferences it leaves out keep their stored
    values.
  - **New scenarios** (`features/profile/update-profile.feature`, and
    `features/integration/audit-logging.feature`), with new steps in `profile.steps.ts` and
    `integration.steps.ts`:
    1. "A preference patch keeps the preferences it does not send": Alice sets `fr-FR`, `dark`
       and notifications off, then patches only `theme` `light`; locale stays `fr-FR` and
       notifications stay off.
    2. "A profile replacement keeps the preferences it does not send": after the same set-up,
       Alice's PUT sends `preferences` with only `theme`; locale and notifications are kept.
    3. "The profile event lists the fields the update sent": Alice's PATCH sends only `name`;
       `updated_fields` is exactly `["name"]`.

    Total: 39 scenarios. The existing scenarios are unchanged.
  - **Sequence, one implementation branch `fix/poc-cand-05-keep-preferences`:**
    1. tests-first commit: the three scenarios, steps and contract text; run `verify` against
       today's services and record that the polyglot server fails 3 and the Node server passes;
    2. fix commit: the C# model and handler changes;
    3. records commit: backlog, README scenario counts, CHANGELOG, implementation log and
       walkthrough.

## Delivery

| PR | Branch | Contents | Merge |
|---|---|---|---|
| 1 | `docs/poc-cand-05-plan` | this plan, the index row and the backlog candidate | owner authority |
| 2 | `fix/poc-cand-05-keep-preferences` | tests first, then the C# fix, then the records | owner authority |
| 3 | `docs/poc-cand-05-outcome` | merges and main CI in the plan, index and backlog | owner authority |

PR 2 targets `main` and contains PR 1's commit until PR 1 merges, because CI runs only on pull
requests to `main`.

## Verification and rollback

  - **Locally, on Node 24.22.3 and .NET SDK 9, with a scratch Python environment:**
    - before the fix: `verify` fails with 3 of 39 scenarios failing on the polyglot server; the
      Node server passes 39 of 39;
    - after the fix:
      - `npm run build` exits 0, and `dotnet build` reports 0 warnings and 0 errors;
      - `npm run test:unit` passes 7 of 7;
      - `npm run verify` exits 0, reporting 39 of 39 on both servers;
      - `npm run check:api-docs` passes;
      - the probe in Goal and evidence, re-run on the polyglot server, keeps `fr-FR` and
        notifications off.
  - **Not available locally:** Node 20 and 22, and Python 3.12. The CI matrix on each PR covers
    them.
  - **Rollback:** revert PR 2's merge commit, then confirm the probe shows `en-GB` again on the
    polyglot server. History is kept.

## Owner decisions (answered on 2026-12-15)

  - **D1 Scope:** the preference reset on PUT and PATCH, plus `updated_fields`.
  - **D2 What `updated_fields` holds:** the top-level fields sent (`name`, `preferences`), as
    Node does today, with the AsyncAPI example changed to match.
  - **D3 Delivery:** one implementation PR, as above, then a record PR.
  - **D4 Merge authority:** the owner decides each merge separately.

Each is the recommended option.

## Owner authorisation

  - **Decision:** the project owner approved this plan, version 1, on 2026-12-15 at 22:40Z, in
    the working session ("Approve v1").
  - **Scope approved:** D1 to D4 as recorded above.
  - **Reopening:** this approval reopens the project for POC-CAND-05 only.
  - **Not covered:** merge authority. The owner gives it separately for each PR.

## Outcome

- **Implementation, 2026-12-15:** on `fix/poc-cand-05-keep-preferences`, tests first:

  | Commit | What | `verify` |
  |---|---|---|
  | `a40214d` | three scenarios, steps and contract text | Node 39 of 39; polyglot 3 of 39 failed |
  | `4a75645` | C# `PreferencesUpdate` and `updated_fields` from the request body | 39 of 39 on both servers |

  The probe on the polyglot server now keeps `fr-FR` and notifications off. See the [implementation log](../implementation-logs/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md) and [walkthrough](../walkthroughs/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md).
- **Differences from the plan:** none.
- **Still to record (version 1):** the PRs, their CI, the merges and main CI.
- **Merges, 2026-12-16 (version 2):** the owner authorised them ("Merge both"). Each PR
  passed CI on Node 20 and 22 first, and each was merged with `--match-head-commit`, in
  order:

  | PR | Head | Merge commit | Merged (UTC) |
  |---|---|---|---|
  | [PR 28](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/28), plan | `4bdd397` | `0769992` | 06:33:07 |
  | [PR 29](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/29), tests, fix and records | `6caee7b` | `b72ac43` | 06:33:19 |

  Both heads are ancestors of `origin/main`.
- **Main CI:** [run 49735870975](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49735870975) at `b72ac43` passed. On Node 20 and
  22, its log reports "39 of 39 declared BDD scenarios passed" against the Node.js server
  and against the polyglot server, then "VERIFICATION PASSED".
- **Pages:** [run 49735870854](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49735870854) at `b72ac43` deployed the API reference.
- **Remaining:** none for POC-CAND-05. The rest of R-05, POC-CAND-02 and POC-CAND-04, and the
  review's other findings, are not authorised.
