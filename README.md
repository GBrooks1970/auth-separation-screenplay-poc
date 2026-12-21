# auth-separation-screenplay-poc

> **Pedagogical multi-stack showcase:** A demonstration of Specification-Driven Development (SDD) integrated with Behaviour-Driven Development (BDD) using the Screenplay design pattern across separated Authentication (AuthN), Authorisation (AuthZ), and User Profile APIs.

## Development Workflow

All ten roadmap tickets are closed in the [backlog](docs/backlog.md). The project contract requires specification
first. Keep the canonical Gherkin and both implementations aligned.

  - **What is authoritative now?** Read the [backlog](docs/backlog.md),
    [plan index](docs/implementation-plans/_index.md) and [local decisions](#local-decisions-and-checks).
    An older worklist or handover grants no new authority.
  - **Does the change need a plan?** Record the reason for routine inspection,
    planning, factual updates, handovers or corrections that preserve meaning.
    Existing checks still apply. For substantive work use the
    [plan template](docs/templates/implementation-plan.template.md), save and
    index the full proposal, present it and wait for explicit approval of that version.
  - **May work start or continue?** Record the owner, date, scope, version and
    merge authority. Commit the approved plan and index first. Recheck before
    starting, resuming, each loop and delegation. Stop on missing, stale,
    conflicting or withdrawn permission. When unattended, record the hold
    and next decision. For material changes preserve the old plan, link both
    versions and seek fresh approval.
  - **What proves delivery?** Run the checks below, including a failing control
    and recovery. Inspect [CI](.github/workflows/ci.yml) on the exact draft
    and integrated revisions. The owner decides each merge. Withdraw a failed
    draft or propose a reviewed revert and repeat affected checks.
  - **What remains?** Append commands, counts, skips, limitations, rollback
    and open decisions to Outcome. Verify integration and any deployment before
    dating delivery. Update the index and link [logs](docs/implementation-logs/)
    and handover evidence. Ask the maintainer for private records when needed.
    Keep public summaries role-based and usable from this checkout.

Track `approved` and `delivered` independently. Use `pending` before each starts,
`in-progress` during review or delivery and a quoted UTC date when achieved.
Stop on `blocked`, `deferred`, `rejected`, `cancelled` or `superseded`. Preserve
earned dates and record why work stopped. Recheck authority before continuing.
See the [workflow decision](docs/implementation-plans/2026-12-10_lifecycle-p7-b3-workflow.md).

### Local decisions and checks

Follow the [contract](docs/project-contract.md). Start interface changes in the [OpenAPI and
AsyncAPI specifications](specs/) and behaviour in the [canonical features](features/). Read
the [monorepo decision](docs/adr/0001-strategy-3-phased-monorepo.md), [provider
decision](docs/adr/0002-decouple-screenplay-provider.md) and [implementation
logs](docs/implementation-logs/).

Repeat on Node 20 and 22 with Python 3.12 and .NET 9. Run `python -m pip install -r
sut-polyglot/python-authz/requirements.txt`, `npm ci`, `npm run build` and `npm run verify`.
Check contract validation and 48 scenarios each against Node and the polyglot services. Run
`npm run check:api-docs`, `npm run docs:api`, and follow the
[dependency audit policy](docs/dependency-audit-policy.md). Verify the [Pages
build](.github/workflows/pages.yml), deployed commit and all four contracts in the live API reference.

## Overview

`auth-separation-screenplay-poc` demonstrates how a modern cloud architecture separates identity, access control, and user data into three distinct services, using a **single source of truth for business specifications and automated acceptance tests in the form of BDD Gherkin feature files (`features/`)**.

## Architecture & Service Separation

- **Authentication API (AuthN):** Establishes **who the user is** (sign-in, identity verification, JWT token issuance & revocation).
- **Authorisation API (AuthZ):** Establishes **what an authenticated user is allowed to do** (RBAC, dynamic policy evaluation, access decisions).
- **User Profile API:** Manages **application-specific user details** (name, contact info, preferences linked by `user_id`).

**How the services enforce the separation:**

- Every protected endpoint (AuthN logout, every `/authz/*` and every `/profiles/*` endpoint) requires a bearer JWT, which is verified by AuthN's `/auth/verify`. A missing, forged, expired or revoked token gets 401.
- AuthZ takes the subject from the token and the role from its own records. A request that claims a different `user_id` or `role` is denied.
- The User Profile API asks AuthZ before every write (PUT, PATCH, DELETE), forwarding the caller's token. A DENIED decision returns 403 and changes nothing. Reads need only a valid token.
- AuthN publishes its real signing key at `/.well-known/jwks.json`.
- **Audit Store:** Records asynchronous domain and audit event streams (`UserAuthenticated`, `AccessDecisionLogged`, `ProfileUpdated`, `AuditRecordLogged` across `authn.events`, `authz.events`, `userinfo.events`, and `audit.events`).

## Contracts & Documentation

- **OpenAPI 3.1 (`specs/`):** Defines synchronous REST HTTP endpoints, JSON request/response bodies, status codes, and Bearer token security schemes.
- **AsyncAPI 3.0 (`specs/`):** Defines asynchronous pub/sub channels, event payloads, and message headers.
- **Swagger UI:** Served interactively at `/docs` or `/swagger` on each service SUT during development.
- **BDD Feature Files (`features/`):** Human-readable Gherkin acceptance criteria executed by Screenplay test suites.

## Validation Gate

The unified verification gate is executed via:

```bash
npm run verify
```

This single command orchestrates the end-to-end verification pipeline (`scripts/verify.mjs`):
0. **Unit and gate negative controls:** Runs the `node:test` suites (`scenario-count`, `stage-reset`, `contract-gates`, `api-docs-gate`, and `dotnet-audit`), proving that every verification gate fails closed on invalid or missing input and that every scenario starts with fresh actors.
1. **OpenAPI 3.1 Contract Specifications (`specs/`):** Lints AuthN, AuthZ, and User Profile OpenAPI 3.1 contracts with `@redocly/cli`.
2. **AsyncAPI 3.0 Event Specifications (`specs/`):** Validates the asynchronous event bus contract via `scripts/validate-asyncapi.mjs` (`@asyncapi/parser`).
3. **BDD Gherkin Feature Suite (`features/`):** Validates structural integrity and single-feature boundaries across 48 canonical scenarios via `scripts/validate-gherkin.mjs` (`@cucumber/gherkin`).
4. **Project Governance Alignment:** Validates synchronisation between `docs/project-contract.md` and `docs/backlog.md`.
5. **Static API Reference Gate:** Runs `scripts/check-api-docs.mjs` to enforce contract coverage, byte-determinism, dynamic stats-bar counts (`12` REST operations across `9` paths), and strict self-containment.
6. **Node.js Reference SUT Execution:** Spawns in-process Node.js services and runs the BDD scenarios via the Cucumber Screenplay harness. The step counts the scenarios Cucumber finished from its message output and fails unless they equal the step 3 count (48 today).
7. **Polyglot Multi-Stack SUT Execution:** Spawns live heterogeneous microservices (Node.js AuthN, Python FastAPI AuthZ, and C# ASP.NET Core User Profile) and re-runs the BDD scenarios verifying contract interchangeability, with the same count check as step 6.

Additional developer quality commands:
- `npm run build`: Static TypeScript checking (`tsc --noEmit`) and C# .NET 9 service compilation (`dotnet build sut-polyglot/dotnet-userinfo`).
- `npm run lint:openapi`: Redocly CLI linting across all OpenAPI specs.
- `npm run check:api-docs`: Static API reference drift, determinism, metric, and self-containment gate.
- `node scripts/check-dotnet-audit.mjs`: Fail-closed `.NET 9` NuGet vulnerability audit (see [Dependency Audit Policy](docs/dependency-audit-policy.md)).
- `npm run test:bdd`: Standalone Screenplay BDD run against Node.js SUT.
- `npm run test:polyglot`: Standalone Screenplay BDD run against Polyglot SUT.
- `npm run test:unit`: All unit and gate negative-control tests on their own.

## Licence

MIT © 2026 Gary Brooks. See [LICENSE](LICENSE) for full details.

The vendored Screenplay provider bundle (`vendor/hand-baked-screenplay-pattern-0.3.0.tgz`, see [ADR-0002](docs/adr/0002-decouple-screenplay-provider.md)) is distributed under the Apache-2.0 Licence.
