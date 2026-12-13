---
version: 1
created: 2026-12-10T20:02Z
updated: 2026-12-13T21:47Z
project: auth-separation-screenplay-poc
type: implementation-plan
item: AUTH-POC-MAINT-01
status: implemented
approved: "2026-12-13"
approved-by: project owner
merge-authority: owner
delivered: "2026-12-13"
delivered-by: Codex under owner authority
pull-request: https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/18
merge-commit: ee07451ae08e3b288bfdef03c076e8ac3b79b853
language: en-GB
---

# Repair the Auth POC development dependencies

**Recommendation.** Reopen maintenance for one reviewed change. Retain Node
20 and 22. Trial Cucumber 12 with one narrow dependency override. The override
crosses a declared major range and requires an explicit decision below. If it
fails compatibility checks, stop and present a new design.

## Evidence and scope

On 10 December 2026 the [merged workflow](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/13)
at `05727aa` passed both hosted runtimes. Clean local runs passed 30 scenarios
and 135 steps against each implementation on each runtime. The [contract](../project-contract.md)
requires `npm run verify`. The audit is a separate maintenance check.

  - The unchanged lock returned **seven affected entries** in the full npm
    audit (exit 1). Cross-spawn was critical. Brace-expansion and js-yaml
    were high. Cucumber, glob, minimatch and fast-uri were moderate. Parent
    entries can inherit severity. Production returned zero (exit 0).
  - Only the vendored Screenplay provider is a direct runtime dependency.
    Development tools still execute during builds and CI. Keep test inputs
    trusted. The scan alone establishes neither exploitability nor compromise.
  - [Backlog v6](../backlog.md) closes all ten tickets. Preserve the
    [architecture](../adr/0001-strategy-3-phased-monorepo.md), [provider decision](../adr/0002-decouple-screenplay-provider.md),
    [interface specifications](../../specs/) and [canonical features](../../features/).
    No service, authentication policy, test count, runtime matrix or
    deployment change is proposed.

## Why a decision is needed

The installed Cucumber 11.3.0 requires glob 10. The npm suggestion,
[Cucumber 12.9.0](https://registry.npmjs.org/@cucumber%2fcucumber/12.9.0),
accepts Node 20 and 22 but requests glob 13. The
[ignore-pattern advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g)
covers glob through 14.0.5. Even glob 13.0.7 uses minimatch 10, inside
the observed affected range. A successful install alone cannot establish
correct feature discovery.

  - **Preferred trial.** In [package.json](../../package.json) pin
    `@cucumber/cucumber` to `12.9.0`. Scope an npm override to
    `@cucumber/cucumber@12.9.0` for [glob 14.0.9](https://registry.npmjs.org/glob/14.0.9).
    This exceeds the runner's declared range. Inspect the actual glob calls,
    exports and path semantics before using it. Document removal in the
    backlog when an upstream release supports both runtimes and a clean
    native dependency range. Remove it through a separate verified review.
    Check the exact requested and installed versions with `npm explain`.
    Review the override before each future runner upgrade.
  - **Alternative.** Defer the runner change pending upstream support.
    A smaller patch can address the critical and high paths if the owner
    approves a revised partial scope and records remaining findings.
    Cucumber 13.3.0 excludes Node 20. Dropping that runtime needs a fresh decision.
  - **Resolution targets.** Regenerate [package-lock.json](../../package-lock.json)
    with npm 11.19.1. Expect minimatch 11.0.12 and brace-expansion 5.1.4
    under the new glob. Retain the separate minimatch 3 line with
    brace-expansion 1.1.22 where required. Resolve fast-uri 3.1.9 and
    js-yaml 4.3.3. If still reachable, target cross-spawn 7.1.2 and
    brace-expansion 2.1.8 for remaining 2.x consumers. Allow obsolete
    paths to disappear. Preserve the existing fast-uri and uuid rules.
  - The runner brings its own Gherkin and messages versions. Keep the direct
    parser dependencies and vendor tarball intact. Check actual module paths,
    TypeScript type identity and the CLI entry point used by the npm scripts,
    `scripts/verify.mjs` and `scripts/run-polyglot-tests.mjs`. Stop for a
    revision if source edits, another override or a runtime change is required.

A direct npm advisory lookup on 10 December returned no entries for the
listed npm targets. It did not resolve the complete graph. Verify the
actual tree and npm overrides on clean installs before recommending merge.

## Reproducible baseline

  - **Git lock blob** `552b31d51fdf7e582e54670d1f5c89a42c1843d5` in `package-lock.json`.
  - **Full scan.** On 10 December, `npm audit --package-lock-only --json`
    exited 1. The report contained 16 distinct advisory links. Affected
    package counts and advisory counts use different units.
  - **Production scan.** Adding `--omit=dev` returned exit 0 and zero
    findings. Repeat both commands on the same baseline before changing it.

## Ordered work after approval

1. Reconcile the [workflow delivery review](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/14)
   and current main. Carry its evidence forward without overwriting the
   index. Check the contract, specifications, hooks, `cucumber.json` and
   provider checksum. Record approval and commit this plan and index first.
2. Open one maintenance entry in `docs/backlog.md`. Reproduce the full audit
   failure in a clean export. Preserve package paths and advisory IDs.
   Compare the runner migration guidance with the current step imports,
   TypeScript loader, global setup and target switching.
3. Apply the bounded manifest and lock changes in isolation. Compare a
   runner-only resolution with the proposed override. Trace every path
   through glob, minimatch and cross-spawn. Require evidence
   that the override is necessary and compatible with the exercised paths. Review
   peer and engine ranges and every added package. Retain only the tested
   pair. No forced installation, global glob substitution or suppression.
4. Record results in this plan, its index, the backlog and a dated
   `docs/implementation-logs/` entry using the existing template. Keep
   existing decisions and implementation history intact.

## Verification and delivery

  - Repeat on Node 20.20.2 and 22.23.5 with Python 3.12 and .NET 9.
    Install `sut-polyglot/python-authz/requirements.txt` in a clean environment.
    Run `npm ci`, `npm ls --all` and `npm explain glob`. Require full
    and production audits to return valid empty findings and exit 0.
    Run `npm run lint:openapi`, `npm run lint:asyncapi` and `npm run lint:gherkin`.
    Establish their baseline first and report pre-existing warnings.
  - Run `npm run build`, `npm run verify`, `npm run check:api-docs` and
    `npm run docs:api`. Check three OpenAPI documents, AsyncAPI and nine
    feature files. Compare scenario **names** and steps with baseline on
    Node and polyglot targets. Require 30 scenarios and 135 steps per run,
    no omissions or duplicate registration, and shutdown of owned services.
  - In a disposable copy break one known step binding. Require a failing
    scenario or undefined step and a non-zero verification exit. Restore it
    and require green. Exercise feature discovery in a path containing
    braces and spaces, including an excluded fixture. Compare results on
    Windows and Linux against an explicit expected file list.
  - Require both hosted matrix jobs. After owner integration verify the
    [Pages workflow](../../.github/workflows/pages.yml), exact deployed revision,
    index and four linked contracts against the build. Record residual risk
    and the override removal condition before closing the maintenance entry.

## Decisions for the owner

  - **Scope.** Approve one tooling repair, keeping Node 20 and 22 and all ten roadmap tickets closed?
  - **Compatibility.** Authorise the narrow Cucumber 12.9.0 and glob 14.0.9 trial, subject to the discovery checks and removal condition?
  - **Acceptance.** Require both audits at zero, unchanged scenario coverage and verified publication, with a revised proposal for any shortfall?
  - **Publication.** Authorise scoped commits and a draft review after approval, retaining every merge decision?

## Rollback

Withdraw the draft if discovery, service isolation or the dependency tree
fails. After integration propose a reviewed revert of the manifest and lock
together. Reopen the exposure, restrict untrusted inputs, repeat the matrix
and verify the restored API publication. Preserve the decision history.

## Authority and review sequence

  - **Before edits.** Recheck the latest owner decision on start, resume,
    each loop and delegation. Stop if missing, withdrawn or conflicting.
    After explicit approval of this version, record scope, date, owner and
    merge authority. Keep private wording with the maintainer. Publish
    only an authorised role summary. Commit this plan and its
    [index](_index.md) first on `codex/auth-poc-maint-01` from reconciled main.
  - **Audit evidence.** Repeat the original failing checks in disposable
    exports. Capture `npm audit --json` and `npm audit --omit=dev --json`
    for the npm tree. Save commands, tool versions, lock hashes, raw reports and
    exits. Reject empty, malformed or unavailable responses. Compare like
    severity counts and advisory identities. If the feed changes, retain
    the dated baseline and demonstrate rejection with the saved failing
    report. Verify clean installs leave the selected locks unchanged.
  - **Review.** Check exact diffs, links, privacy, metadata and whitespace.
    Publish one scoped draft after verification. The owner decides each
    merge separately. Inspect hosted jobs, artefacts, skips and failures.
    Repeat acceptance on the integrated revision. Date delivery only after
    verification. Append evidence, limitations and the handover here and
    update the index through review.
  - **Changes.** Stop for unresolved findings outside the agreed bounds,
    compatibility losses or material scope changes. Keep the original plan,
    link a replacement both ways and seek fresh approval.

## Owner authorisation

The project owner approved AUTH-POC-MAINT-01 v1 in full on 2026-12-13.
The decision covers the scoped Cucumber and glob trial, both Node runtimes,
the acceptance checks, scoped commits and a draft pull request. The owner
retains each merge decision. The maintainer holds the original decision.

## Outcome

The planning exemption covered read-only evidence, this file and the index.
The approval commit precedes implementation. Main at `434e1ce` includes
the workflow delivery record from PR 14 and the two later backlog candidates.
Both candidates remain outside this repair. The original lock blob and
the vendored provider's SHA-512 match the reviewed baseline.

### Local verification on 13 December 2026

The approval and index were committed in `02ae0a2`. The dependency change
in `08c1020` passed the [local checks and controls](../implementation-logs/2026-12-13_auth-poc-maint-01-development-dependencies.md).

  - **Selection.** With identical transitive updates the native range left
    two moderate findings. The scoped glob 14.0.9 override cleared both.
    npm selected minimatch 11.0.13, one patch above the anticipated version.
    The old cross-spawn path disappeared. The direct parsers and provider
    were unchanged.
  - **Coverage.** Each runtime passed 30 scenarios and 135 steps on each
    implementation. The message reports match by feature, scenario and
    ordered step text. A broken binding failed verification on both runtimes.
    Restoring the original file restored both green runs.
  - **Risk.** The glob override remains outside the runner's declared range.
    The exercised paths matched on Windows and Linux. Review the override
    at every runner upgrade using the [removal criteria](../backlog.md#maintenance).
  - **Handover.** Require both hosted jobs on the reviewed head. The owner
    decides the merge. Repeat acceptance on the integrated commit and
    verify the deployed Pages revision, index and four contracts before
    closing the maintenance entry. The rollback instructions above apply.

### Draft review

[PR 18](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/18)
opened on 13 December. Its [first CI run](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49167219130)
on `1262204` passed all 14 steps in each job with no skips or uploaded
artefacts. Node 20.20.2 and 22.23.5 each reported zero npm findings,
30 passing scenarios and 135 passing steps per target. GitHub warned that
the checkout and setup actions now execute on Node 24. The project test
matrix remains unchanged. Check the latest head before deciding the merge.

### Delivery on 13 December 2026

The project owner authorised marking PR 18 ready, merging it and recording
delivery after verification. The [final draft checks](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49167397786)
passed on `786a7b9`. GitHub merged the PR at 21:44:18 UTC. The
[main revision](https://github.com/GBrooks1970/auth-separation-screenplay-poc/commit/ee07451ae08e3b288bfdef03c076e8ac3b79b853)
has exactly the reviewed file tree.

  - **Hosted verification.** [Main CI](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49167926197)
    passed all 14 steps in each job with no skips. On Node 20.20.2 and
    22.23.5, both the reference and polyglot implementations passed
    30 scenarios and 135 steps per run.
  - **Dependencies.** Clean exports of `ee07451` used npm 11.19.1, Python
    3.12.16 and .NET SDK 9.0.321. On each Node version, `npm ci` preserved
    lock blob `7398a98dffd3ed9c2917f8327527a1d1275e6eb7`.
    `npm ls --all` passed and `npm explain glob` confirmed the scoped
    override. Both `npm audit --json` and `npm audit --omit=dev --json`
    returned zero findings and exit 0, including the repeats with
    `--package-lock-only`. The original full audit had seven affected
    entries. Production stayed at zero.
  - **Local verification.** All three lints, the build, `npm run verify`,
    `npm run check:api-docs` and `npm run docs:api` passed on both runtimes.
    Verification took 12.353 s and 18.543 s respectively. The four
    execution reports matched the baseline by feature, scenario name and
    ordered step text. The service ports were free after each run.
  - **Controls.** On each runtime a broken binding caused exit 1 with three
    undefined scenarios. Restoring the original bytes returned both targets
    to green. Windows and Linux agreed on nine features, six support files
    and two of three fixtures after exclusion. The unfiltered control found
    all three.
  - **Publication.** The [Pages build and deployment](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/49167926139)
    passed all 13 steps. Deployment `8519942593` succeeded at 21:44:47 UTC
    for the merged SHA. The [live index](https://gbrooks1970.github.io/auth-separation-screenplay-poc/)
    (74,538 bytes), three OpenAPI contracts and the AsyncAPI contract all
    returned HTTP 200 and matched a clean Linux build byte for byte. The
    Windows YAML copies differed only in line endings.
  - **Follow-up.** The scoped glob override crosses the runner's declared
    range. Retain the [removal criteria](../backlog.md#maintenance).
    The existing reflect-metadata deprecation and GitHub Actions runtime
    warnings remain outside this repair. The owner decides the separate
    delivery record merge. Neither backlog candidate was started.
