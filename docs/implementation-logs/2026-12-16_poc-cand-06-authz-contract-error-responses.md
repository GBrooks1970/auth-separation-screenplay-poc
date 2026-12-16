# Implementation log for giving the contract's AuthZ error responses on both servers

**Date:** 2026-12-16

**Session Goal:** Make both AuthZ services answer malformed, anonymous and not-found requests
with the status codes and bodies `specs/authz-api_v1.yaml` requires, and make Node refuse
actions and roles outside the contract instead of evaluating them.

**Backlog Items:** [POC-CAND-06](../backlog.md#maintenance)

**Git Branches / Commits:**

| Branch | Commit | What |
|---|---|---|
| `docs/poc-cand-06-plan` | `76b22e9` | plan v1, index row, backlog candidate |
| `docs/poc-cand-06-plan` | `0409012` | owner approval recorded |
| `fix/poc-cand-06-authz-error-responses` | `730443f` | tests first |
| `fix/poc-cand-06-authz-error-responses` | `939562f` | Python and Node fix |
| `fix/poc-cand-06-authz-error-responses` | the records commit | backlog, README, CHANGELOG, this log, walkthrough |

## 1. Summary of work done

The owner approved [plan v1](../implementation-plans/2026-12-16_poc-cand-06-authz-contract-error-responses.md)
("Approve v1") at 08:20Z, with D1 to D4 as recommended. The approval was committed as
`0409012` before implementation. The base was `origin/main` `b07217c`.

  - **Python AuthZ (`sut-polyglot/python-authz/app/main.py`):**
    - `check_permission` is now `async`. It runs `authenticate` in the thread pool first, then
      reads the JSON body and validates it with `CheckPermissionRequest.model_validate`, then
      runs the unchanged policy logic (moved to `evaluate_check`) in the thread pool;
    - `validation_failed` builds `{"error": "Validation failed", "details": [{field, message}]}`
      from Pydantic errors, naming the top-level property, or `body` when the body is not a
      JSON object;
    - a `RequestValidationError` handler returns the same 400 body for any other route;
    - a Starlette `HTTPException` handler returns `{"code", "message"}`, with `NOT_FOUND` for
      404 and `METHOD_NOT_ALLOWED` for 405;
    - `openapi_extra` keeps the request schema in the generated `/docs`, with the model's `$defs`
      inlined by `inline_schema`.
  - **Node AuthZ (`src/sut/authz/AuthZService.ts`):** after the presence check, an `action`
    outside `CREATE`, `READ`, `UPDATE`, `DELETE` or a `role` outside `SecurityAdmin`,
    `StandardUser`, `Auditor`, `Guest` gets 400 `ValidationError` naming the field.
  - **Contract:** unchanged.
  - **Tests and Screenplay:**
    - `features/authz/permissions.feature`: four scenarios, for a missing action, the action
      `PURGE`, the role `Wizard`, and an anonymous check without an action;
    - `features/authz/dynamic-policy.feature`: "Querying the roles of an unknown user is not
      found";
    - `src/steps/authz.steps.ts`: three new steps; `CheckPermission.withRawPayload` in
      `src/screenplay/tasks/CheckPermission.ts`.
  - **Differences from the plan:**
    - for a body that is not JSON, Node names the field `action`, because its shared parser reads
      it as an empty object, and Python names `body`; both return 400 `ValidationError`, and no
      scenario covers it;
    - the plan did not mention keeping Python's generated request schema; `openapi_extra` does.

## 2. Validation and verification evidence

Environment:
  - worktree `C:\_dev\GitHub\auth-plan`;
  - Node 24.22.3;
  - .NET SDK 10.0.405 as the default `dotnet`, building target `net9.0`;
  - Python 3.14.10 in a scratch virtual environment with FastAPI 0.168.1, Starlette 1.10.0,
    Pydantic 2.14.4 and uvicorn 0.57.0.

**Baseline at `b07217c`:** main CI run 49749953788 reported 39 of 39 on both servers on Node 20
and 22.

**Probe before the fix** (`authz-error-probe.mjs` in the session scratchpad, Alice's token unless
stated):

| Request | Node | Polyglot |
|---|---|---|
| check, no `action` | 400 `ValidationError` | 422 `{"detail": […]}` |
| check, no `resource` | 400 `ValidationError` | 422 `{"detail": […]}` |
| check, `action` `PURGE` | 200 PERMITTED | 422 `{"detail": […]}` |
| check, `role` `Wizard` | 403 DENIED | 422 `{"detail": […]}` |
| check, body not JSON | 400 `ValidationError` | 422 `{"detail": […]}` |
| check, no token, no `action` | 401 `UNAUTHENTICATED` | 422 `{"detail": […]}` |
| roles of `usr_nobody_000` | 404 `NOT_FOUND` | 404 `{"detail": "No role assignment…"}` |
| unknown `/authz/` path | 404 `NOT_FOUND` | 404 `{"detail": "Not Found"}` |

**Must-fail run, Node** (`npm run verify` after `730443f`): exit 1 at the Node step.

```
AssertionError [ERR_ASSERTION]: Expected status 400 but got 200
AssertionError [ERR_ASSERTION]: Expected status 400 but got 403
44 scenarios (2 failed, 42 passed)
202 steps (2 failed, 4 skipped, 196 passed)
```

**Must-fail run, polyglot** (`npm run test:polyglot` after `730443f`): exit 1.

```
AssertionError [ERR_ASSERTION]: Expected error code "NOT_FOUND" but got "undefined"
AssertionError [ERR_ASSERTION]: Expected status 400 but got 422   (three times)
AssertionError [ERR_ASSERTION]: Expected status 401 but got 422
44 scenarios (5 failed, 39 passed)
202 steps (5 failed, 7 skipped, 190 passed)
```

**After the fix (`939562f`):**

| Check | Result |
|---|---|
| `npm run build` | exit 0; `dotnet build` 0 warnings, 0 errors |
| `npm run test:unit` | 7 tests, 7 passed, 0 failed |
| `npm run verify` | exit 0: "44 of 44 declared BDD scenarios passed" against the Node.js SUT and the Polyglot SUT, 202 steps each, then "VERIFICATION PASSED" |
| `npm run check:api-docs` | PASS, 4 contracts, 75161 bytes |

**Probe after the fix:** both servers give 400 `ValidationError` on the five malformed checks,
with the same `field` except the non-JSON body (Node `action`, Python `body`), 401
`UNAUTHENTICATED` for the anonymous check, and 404 `NOT_FOUND` with an `ErrorResponse` body for
the unknown user and the unknown path. The `message` texts differ: Python's come from Pydantic.

**Not run locally:** Node 20 and 22, Python 3.12. The CI matrix on each PR covers them.

**Clean-up:** every server started for the probes and runs was stopped. No process was left
listening on ports 3001 to 3003.

## 3. Status

Implemented on `fix/poc-cand-06-authz-error-responses`. The PRs, their CI and the merges are
still to come, and each merge needs the owner's authority.

**Update, 2026-12-16 17:12Z:** the owner authorised the merges. PRs 31 and 32 passed CI on
Node 20 and 22 and merged in order at 13:57:55Z and 13:58:12Z; the second merge is `baaad1f`.
On main, CI run 49813683951 reported 44 of 44 on both servers on Node 20 and 22, and Pages run
49813683704 deployed. The [plan's Outcome](../implementation-plans/2026-12-16_poc-cand-06-authz-contract-error-responses.md#outcome)
has the merge table.
