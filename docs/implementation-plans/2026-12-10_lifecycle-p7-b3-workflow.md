---
version: 1
created: 2026-12-09T18:15Z
updated: 2026-12-10T18:43Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: LIFECYCLE-P7-B3
status: in-progress
approved: "2026-12-10"
approved-by: project owner
merge-authority: owner
delivered: in-progress
local-edition-created: 2026-12-10T18:41Z
language: en-GB
---

# Auth Separation Screenplay POC development workflow · v1

**Goal.** A contributor with this checkout alone can identify the current
decision, obtain approval for a change, verify it and leave a usable handover.

## Starting evidence

At `0534cfb` the [backlog](../backlog.md) and existing decisions were
available. The checkout lacked a plan index and a reusable plan template.
All ten roadmap tickets are closed in backlog v6. The project contract requires specification first. Keep the canonical Gherkin and both implementations aligned.

Follow the [contract](../../docs/project-contract.md). Start interface changes in the [OpenAPI and AsyncAPI specifications](../../specs/) and behaviour in the [canonical features](../../features/). Read the [monorepo decision](../../docs/adr/0001-strategy-3-phased-monorepo.md), [provider decision](../../docs/adr/0002-decouple-screenplay-provider.md) and [implementation logs](../../docs/implementation-logs/).

## Design and order

  1. Commit this approved local edition and its [index](_index.md) first
     on `codex/lifecycle-p7-b3`. Keep the design date and record when
     this edition was written. The maintainer holds the original decision.
  2. Add five questions to the [README](../../README.md) under Development
     Workflow. Link local authority, approval, verification and handover
     records. A single entry keeps instructions discoverable in a fresh clone.
  3. Add the [plan template](../templates/implementation-plan.template.md).
     Keep logs as historical evidence. A second decision register would
     split authority. Leave code, dependency pins, tests, CI, licences,
     backlog priorities and releases unchanged.
  4. Verify the exact branch tree and submit a draft. The owner decides
     each merge. After integration repeat acceptance on main and record
     the revision, results, publication where applicable and any gaps
     here and in the index through review. Preserve the existing project state.

## Acceptance

  - Export the Git tree alone. Resolve the workflow links by exact case,
    check anchors, metadata, privacy, unchanged implementation and
    `git diff --check`. Separately remove the heading and break the index
    link. Require both failures and recovery when restored.
  - Rehearse a proposal, reciprocal replacement and broken reverse link.
    Missing, withdrawn or superseded approval must stop new, resumed and
    delegated edits. Identify manual exercises and their limits.
  - Inspect the [CI jobs](../../.github/workflows/ci.yml), evidence and skips.
    Repeat on Node 20 and 22 with Python 3.12 and .NET 9. Run `python -m pip install -r sut-polyglot/python-authz/requirements.txt`, `npm ci`, `npm run build` and `npm run verify`. Check contract validation and 30 scenarios each against Node and the polyglot services. Run `npm run check:api-docs` and `npm run docs:api`. Verify the [Pages build](../../.github/workflows/pages.yml), deployed commit and all three live API references.

## Decisions and authority

On 10 December 2026 the project owner approved version 1 of this design.
This public edition records the decisions by role. Approval is limited to
the documentation above, scoped commits, publication and draft review.

  - **Location.** Use one README route and a local index. Avoid a dependency
    on another checkout or a second list of plans.
  - **Scope.** Document the existing state. Reopening product work needs
    its own decision.
  - **Review.** Keep the merge with the owner. Return for fresh approval
    if the design changes materially.

## Rollback

Withdraw an unmerged draft. After integration propose a reviewed revert,
retain the decision history, repair navigation and repeat affected checks.
Warn the maintainer if a previously recorded adoption becomes invalid.

## Outcome

Approval recorded before guidance changes. The README and template are ready for checks.
Record review evidence against the exact draft and verify the merge before closure.
