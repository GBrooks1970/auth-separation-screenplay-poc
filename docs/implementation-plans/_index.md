---
version: 23
created: 2026-12-10T18:41Z
updated: 2026-12-23T10:48Z
project: auth-separation-screenplay-poc
type: implementation-plan-index
language: en-GB
---

# Implementation plans

Start in the [README](../../README.md). Record each proposal here before
seeking approval. Keep older versions linked when a design changes.

| Item | Design | Decision | Delivery |
|---|---|---|---|
| AUTH-POC-MAINT-02 | [XPS-01 Tranche 2 residual hardening, fail-closed gates, weekly audit and docs reconciliation v1](2026-12-21_auth-poc-maint-02-xps-01-residual-hardening.md) | Approved by Gary Brooks on 2026-12-21 (M2-D1 to M2-D5 option a; merge authority owner) | Implemented 2026-12-23 in [PR #37](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/37) (`305a393`); `main` CI [`51292128603`](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/51292128603) & Pages [`51292128547`](https://github.com/GBrooks1970/auth-separation-screenplay-poc/actions/runs/51292128547) PASS, live HTTP 200 |
| POC-CAND-07 | [Start every scenario with fresh actors v2](2026-12-17_poc-cand-07-fresh-actors-per-scenario.md) | Approved by the project owner on 2026-12-17 | [PRs 34 and 35](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/35) merged and [verified on main](2026-12-17_poc-cand-07-fresh-actors-per-scenario.md#outcome) on 2026-12-18. [Local checks](../implementation-logs/2026-12-17_poc-cand-07-fresh-actors-per-scenario.md) |
| POC-CAND-06 | [Give the contract's AuthZ error responses on both servers v2](2026-12-16_poc-cand-06-authz-contract-error-responses.md) | Approved by the project owner on 2026-12-16 | [PRs 31 and 32](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/32) merged and [verified on main](2026-12-16_poc-cand-06-authz-contract-error-responses.md#outcome) on 2026-12-16. [Local checks](../implementation-logs/2026-12-16_poc-cand-06-authz-contract-error-responses.md) |
| POC-CAND-05 | [Keep the profile preferences a request does not send v2](2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md) | Approved by the project owner on 2026-12-15 | [PRs 28 and 29](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/29) merged and [verified on main](2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md#outcome) on 2026-12-16. [Local checks](../implementation-logs/2026-12-15_poc-cand-05-keep-unsent-profile-preferences.md) |
| POC-CAND-03 | [Enforce authentication and authorisation in every service v3](2026-12-15_poc-cand-03-enforce-profile-authorisation.md) | Approved by the project owner on 2026-12-15 (v2) | [PRs 23 to 26](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/26) merged and [verified on main](2026-12-15_poc-cand-03-enforce-profile-authorisation.md#outcome) on 2026-12-15. [Local checks](../implementation-logs/2026-12-15_poc-cand-03-enforce-profile-authorisation.md) |
| POC-CAND-01 | [Count the scenarios verify reports as passed v2](2026-12-15_poc-cand-01-count-verified-scenarios.md) | Approved by the project owner on 2026-12-15 | [PR 21](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/21) implemented and [verified on main](2026-12-15_poc-cand-01-count-verified-scenarios.md#outcome) on 2026-12-15. [Local checks](../implementation-logs/2026-12-15_poc-cand-01-count-verified-scenarios.md) |
| AUTH-POC-MAINT-01 | [Auth POC development dependencies v1](2026-12-10_auth-poc-maint-01-development-dependencies.md) | Approved by the project owner on 2026-12-13 | [PR 18](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/18) implemented and [verified on main](2026-12-10_auth-poc-maint-01-development-dependencies.md#delivery-on-13-december-2026) on 2026-12-13. [Local checks](../implementation-logs/2026-12-13_auth-poc-maint-01-development-dependencies.md) |
| LIFECYCLE-P7-B3 | [Development workflow v1](2026-12-10_lifecycle-p7-b3-workflow.md) | Approved by the project owner on 2026-12-10 | Implemented and verified 2026-12-10 in [PR 13](https://github.com/GBrooks1970/auth-separation-screenplay-poc/pull/13). |
