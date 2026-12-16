---
version: 2
created: 2026-12-16T08:19Z
updated: 2026-12-16T17:12Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: POC-CAND-06
status: implemented
approved: "2026-12-16"
approved-by: project owner
merge-authority: owner, given separately for each PR
delivered: "2026-12-16"
delivered-by: Claude Code under owner authority
pull-request: https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/32
merge-commit: baaad1f07e08565b2871c37ffd159fd4823fd269
language: en-GB
---

# POC-CAND-06: give the contract's AuthZ error responses on both servers

Read the [workflow](../../README.md#development-workflow) and [backlog](../backlog.md).

**Recommendation.** Reopen the project for this one candidate. It fixes the AuthZ part of
review finding R-05, where the two servers answer the same bad request differently and neither
follows `specs/authz-api_v1.yaml`:

  - **Python AuthZ** returns the contract's 400 `ValidationError` and 404 `ErrorResponse`
    bodies, instead of FastAPI's 422 and `{"detail": …}`. It also checks the bearer token
    before the request body, as Node does, so an anonymous caller gets 401.
  - **Node AuthZ** refuses an `action` or `role` outside the contract's lists with 400, instead
    of evaluating it. Today it permits the made-up action `PURGE` for a SecurityAdmin.
  - **Five new scenarios** prove both, and fail on today's services first.

The rest of R-05 stays out of this item (see Out of scope).

## Revision history

  - **Version 1**, 08:19Z (commit `76b22e9`): first proposal.
  - **Version 2**, 17:12Z: records the merges and the main CI and Pages runs in the Outcome.

## Goal and evidence

  - **Permission to reopen.** [Backlog v17](../backlog.md) has nothing outstanding. This item
    comes from the [Antigravity Gemini 4 review](../../.review/CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z/02_RISKS_AND_ISSUES.md)
    of 13 December 2026, finding R-05 (MEDIUM), its "Python vs Node error schema drift" part.
    Approving this plan reopens the project for POC-CAND-06 only.
  - **What the contract says.** `POST /authz/check-permission` answers a malformed request with
    400 and a `ValidationError` body (`{error, details: [{field, message}]}`). Its request
    schema requires `action` and `resource`, and limits `action` to `CREATE`, `READ`, `UPDATE`
    and `DELETE`, and `role` to `SecurityAdmin`, `StandardUser`, `Auditor` and `Guest`.
    `GET /authz/roles/{user_id}` answers an unknown user with 404 and an `ErrorResponse` body
    (`{code, message}`). Every `/authz/*` endpoint answers a missing token with 401.
  - **What the servers do.** Observed on 16 December 2026 in worktree `C:\_dev\GitHub\auth-plan`
    at `origin/main` `b07217c`, Node 24.22.3, Python 3.14.10 with FastAPI 0.168.1 and
    Pydantic 2.14.4, with Alice's token unless stated:

    | Request | Node server | Polyglot server (Python AuthZ) |
    |---|---|---|
    | check, no `action` | 400 `ValidationError`, field `action` | **422** `{"detail": [{"type": "missing", "loc": ["body", "action"], …}]}` |
    | check, no `resource` | 400 `ValidationError`, field `resource` | **422** `{"detail": […]}` |
    | check, `action` `PURGE` | **200 PERMITTED**, "SecurityAdmin role has full PURGE grant on UserRole" | **422** `{"detail": [{"type": "enum", …}]}` |
    | check, `role` `Wizard` | **403 DENIED**, "Claimed role Wizard does not match the recorded role SecurityAdmin" | **422** `{"detail": […]}` |
    | check, body not JSON | 400 `ValidationError`, field `action` | **422** `{"detail": [{"type": "json_invalid", …}]}` |
    | check, no token and no `action` | 401 `UNAUTHENTICATED` | **422** `{"detail": […]}` |
    | roles of `usr_nobody_000` | 404 `{"code": "NOT_FOUND", "message": …}` | 404 **`{"detail": "No role assignment found for user ID usr_nobody_000"}`** |
    | unknown `/authz/` path | 404 `{"code": "NOT_FOUND", "message": "Endpoint not found"}` | 404 **`{"detail": "Not Found"}`** |

  - **The causes.**
    - Python (`sut-polyglot/python-authz/app/main.py`): FastAPI validates the typed
      `CheckPermissionRequest` body before the handler runs, so the token check at line 135
      comes too late. There is no handler for `RequestValidationError` or `HTTPException`, so
      FastAPI's defaults reach the caller. Line 202 raises `HTTPException(detail=…)`.
    - Node (`src/sut/authz/AuthZService.ts`): the handler checks only that `action` and
      `resource` are present (line 195). Any other value goes to `evaluatePolicy`, whose
      SecurityAdmin rule grants every verb. A `role` outside the list reaches the
      claimed-role comparison and gets 403.
  - **Why the 39 scenarios miss it.** The AuthZ features send only valid actions and roles,
    and no scenario asks for an unknown user's roles or sends a malformed check.
  - **Required outcomes:**
    - on both servers, a check with a missing or out-of-contract `action`, a missing
      `resource`, an out-of-contract `role` or a body that is not a JSON object gets 400 with a
      `ValidationError` body naming the field;
    - on both servers, a request without a token gets 401 whatever its body;
    - on both servers, an unknown user's roles and an unknown `/authz/` path get 404 with an
      `ErrorResponse` body, code `NOT_FOUND`;
    - recorded must-fail runs show the new scenarios failing on today's services: 2 on the Node
      server and 5 on the polyglot server.
  - **Out of scope:**
    - the rest of R-05:
      - the top-level `theme` field that is not in the contract;
      - PUT creating a profile that does not exist, and not requiring `name` and `email`;
      - the weak email check;
      - the missing 403 on PATCH in `userinfo-api_v1.yaml`;
    - matching the free-text `message` in each detail across servers; the scenarios check the
      status, `error`, `field` and `code`;
    - Node's policy rule that grants a SecurityAdmin every verb on every resource; with the
      enum check in front of it, only the four contract verbs reach it;
    - the other review findings (R-06 to R-11), POC-CAND-02 and POC-CAND-04;
    - the CI workflow files and the shared Screenplay library in `vendor/`.

## Design and sequence

  - **Python AuthZ** (`app/main.py`):
    - `check_permission` takes the raw `Request`, runs `authenticate` first, then reads the
      JSON body and validates it with `CheckPermissionRequest.model_validate`. A body that is
      not a JSON object, or a Pydantic `ValidationError`, becomes 400 with
      `{"error": "Validation failed", "details": [{"field": …, "message": …}]}`; the field is
      the first element of each error's location (`action`, `role`, …), or `body` when the
      body is not a JSON object (D2);
    - an exception handler for Starlette's `HTTPException` returns `{"code", "message"}`: 404
      gives code `NOT_FOUND`, and other statuses keep a code derived from the status. The
      unknown-user branch keeps its message;
    - a `RequestValidationError` handler returns the same 400 body, so no FastAPI 422 can
      reach a caller from the other routes.
  - **Node AuthZ** (`AuthZService.ts`): after the presence check, refuse an `action` outside
    the contract's four verbs, or a `role` outside its four roles, with the same 400 body and
    the field name. The token check already runs first.
  - **Contract:** no change. Both servers move to what `authz-api_v1.yaml` already says.
  - **New scenarios** (`features/authz/permissions.feature` and
    `features/authz/dynamic-policy.feature`), with new steps in `src/steps/authz.steps.ts` and,
    if needed, a raw-payload form of the existing `CheckPermission` task:
    1. "A permission check without an action is refused as invalid": 400, `error`
       "Validation failed", field `action`.
    2. "A permission check for an action outside the contract is refused": action `PURGE`; 400,
       field `action`.
    3. "A permission check claiming a role outside the contract is refused": role `Wizard`;
       400, field `role`.
    4. "An invalid permission check without a bearer token is refused as unauthenticated": no
       token and no `action`; 401, code `UNAUTHENTICATED`.
    5. "Querying the roles of an unknown user is not found": 404, code `NOT_FOUND`.

    Total: 44 scenarios. The existing scenarios are unchanged. Before the fix, scenarios 2 and 3
    fail on the Node server, and all five fail on the polyglot server.
  - **Sequence, one implementation branch `fix/poc-cand-06-authz-error-responses`:**
    1. tests-first commit: the five scenarios and steps; run `verify` against today's services
       and record the failures above;
    2. fix commit: the Python and Node changes;
    3. records commit: backlog, README scenario counts, CHANGELOG, implementation log and
       walkthrough.

## Delivery

| PR | Branch | Contents | Merge |
|---|---|---|---|
| 1 | `docs/poc-cand-06-plan` | this plan, the index row and the backlog candidate | owner authority |
| 2 | `fix/poc-cand-06-authz-error-responses` | tests first, then the fix, then the records | owner authority |
| 3 | `docs/poc-cand-06-outcome` | merges and main CI in the plan, index and backlog | owner authority |

PR 2 targets `main` and contains PR 1's commits until PR 1 merges, because CI runs only on pull
requests to `main`.

## Verification and rollback

  - **Locally, on Node 24.22.3 and .NET SDK 9, with a scratch Python 3.14.10 environment:**
    - before the fix: `verify` fails, with 2 of 44 scenarios failing on the Node server and 5
      of 44 on the polyglot server;
    - after the fix:
      - `npm run build` exits 0, and `dotnet build` reports 0 warnings and 0 errors;
      - `npm run test:unit` passes 7 of 7;
      - `npm run verify` exits 0, reporting 44 of 44 on both servers;
      - `npm run check:api-docs` passes;
      - the probe in Goal and evidence, re-run on both servers, gives the same status and body
        shape on every row: 400 `ValidationError`, 401 `UNAUTHENTICATED` or 404 `NOT_FOUND`.
  - **Not available locally:** Node 20 and 22, and Python 3.12. The CI matrix on each PR covers
    them.
  - **Rollback:** revert PR 2's merge commit, then confirm the probe shows 422 on the polyglot
    server again. History is kept.

## Owner decisions (answered on 2026-12-16)

  - **D1 Scope:** both servers to the contract, as above.
  - **D2 Order and field names:** the token check before body validation on both servers, and
    `field` set to the top-level property (or `body`).
  - **D3 Delivery:** one implementation PR, as above, then a record PR.
  - **D4 Merge authority:** the owner decides each merge separately.

Each is the recommended option.

## Owner authorisation

  - **Decision:** the project owner approved this plan, version 1, on 2026-12-16 at 08:20Z, in
    the working session ("Approve v1").
  - **Scope approved:** D1 to D4 as recorded above.
  - **Reopening:** this approval reopens the project for POC-CAND-06 only.
  - **Not covered:** merge authority. The owner gives it separately for each PR.

## Outcome

- **Implementation, 2026-12-16:** on `fix/poc-cand-06-authz-error-responses`, tests first:

  | Commit | What | Before the fix |
  |---|---|---|
  | `730443f` | five scenarios, steps and `CheckPermission.withRawPayload` | Node 2 of 44 failed; polyglot 5 of 44 failed |
  | `939562f` | Python handlers and body validation; Node enum checks | after: 44 of 44 on both servers |

  The probe now gives the same status and body shape on both servers for every row. See the [implementation log](../implementation-logs/2026-12-16_poc-cand-06-authz-contract-error-responses.md) and [walkthrough](../walkthroughs/2026-12-16_poc-cand-06-authz-contract-error-responses.md).
- **Differences from the plan:**
  - For a body that is not JSON, Node still names the field `action` (it reads the body as
    empty), while Python names `body`. Both return 400 `ValidationError`. No scenario covers
    it, and changing Node's shared body parser is outside this item.
  - Python's `check_permission` now reads the body itself, so its generated `/docs` keeps the
    request schema through `openapi_extra`, with the model's `$defs` inlined.
- **Still to record (version 1):** the PRs, their CI, the merges and main CI.
- **Merges, 2026-12-16 (version 2):** the owner authorised them ("Merge both"). Each PR
  passed CI on Node 20 and 22 first, and each was merged with `--match-head-commit`, in
  order:

  | PR | Head | Merge commit | Merged (UTC) |
  |---|---|---|---|
  | [PR 31](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/31), plan | `0409012` | `a978da3` | 13:57:55 |
  | [PR 32](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/32), tests, fix and records | `f60cee5` | `baaad1f` | 13:58:12 |

  Both heads are ancestors of `origin/main`.
- **Main CI:** [run 49813683951](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813683951) at `baaad1f` passed, as did
  [run 49813627977](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813627977) at `a978da3`. On Node 20 and 22, the
  `baaad1f` log reports "44 of 44 declared BDD scenarios passed" against the Node.js server
  and against the polyglot server, then "VERIFICATION PASSED".
- **Pages:** [run 49813683704](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813683704) at `baaad1f` deployed the API
  reference; [run 49813628022](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49813628022) at `a978da3` also passed.
- **Remaining:** none for POC-CAND-06. The non-JSON body field name still differs (`action`
  on Node, `body` on Python), as recorded above. The rest of R-05, POC-CAND-02 and
  POC-CAND-04, and the review's other findings, are not authorised.
