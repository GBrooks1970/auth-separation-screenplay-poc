# Risks and Issues

[<- Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Previous: Executive Summary](01_EXECUTIVE_SUMMARY.md) | [Next: Project Reviews ->](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md)

Reviewer: AI assistant (Antigravity Gemini 4)
**Date:** 2026-12-13T20:43Z

---

## Severity Summary

| Priority | Count | IDs |
|---|---|---|
| HIGH | 4 | R-01, R-02, R-03, R-04 |
| MEDIUM | 5 | R-05, R-06, R-07, R-08, R-09 |
| LOW | 2 | R-10, R-11 |

---

## Detailed Findings (High to Low Priority)

### R-01 [HIGH]: Tautological and No-Op Assertions Mask Unimplemented Cross-Service Authorisation Enforcement

- **Risk Description/Explanation:**
  The primary negative cross-service scenario in [cross-service-flow.feature](features/integration/cross-service-flow.feature) (lines 16-21) -- verifying that Bob is denied by AuthZ and rejected with HTTP 403 by the User Profile API when attempting to update Alice's profile -- is backed by an empty no-op step and a tautological assertion that never invokes the User Profile API. In the same file, the positive persistence assertion is also an empty no-op, and the multi-event audit assertion checks only array length (`>= 3`) without verifying event identities.
- **Evidence Outline:**
  - [integration.steps.ts](src/steps/integration.steps.ts) (lines 109-131):
    ```typescript
    // src/steps/integration.steps.ts (lines 109-131)
    Then('the updated profile details should be persisted', function () {
      // Verified by status 200 and subsequent event
    });

    Then('audit events for authentication, authorisation, and profile update should all be emitted', async function () {
      const actor = stageManager.theActorInTheSpotlight();
      const auditEvents = await actor.answer(TheEmittedEvents.onChannel('audit.events'));
      assert.ok(auditEvents.length >= 3, `Expected at least 3 audit events, got ${auditEvents.length}`);
    });

    When('{word} attempts to update Alice\'s profile {string} without permission', async function (_pronoun: string, aliceUserId: string) {
      const actor = stageManager.theActorInTheSpotlight();
      await actor.attemptsTo(CheckPermission.forActionOnResource('UPDATE', 'UserProfile', aliceUserId));
    });

    Then('the AuthZ evaluation should result in {string}', function (_expectedDecision: string) {
      // Checked in preceding step
    });

    Then('the User Profile API should reject the request with status {int}', async function (expectedStatus: number) {
      // Simulating gateway / service boundary denial where AuthZ decision blocked access
      assert.equal(expectedStatus, 403);
    });
    ```
  - [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 147-152, 167-205) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 53-58, 141-192): Neither Node.js nor C# User Profile service inspects token subject claims or queries AuthZ; Bob can overwrite Alice's profile and receive HTTP 200.
  - **Backlog contradiction:** Directly contradicts [backlog.md](docs/backlog.md) (lines 33, 57, 72) claiming all 30 scenarios verify negative authorisation end-to-end across both stacks.
- **Impact Analysis:**
  The signature cross-service denial test cannot fail even if AuthZ returns `200 PERMITTED` or `500 Internal Server Error`, and never proves that the User Profile service rejects unauthorised cross-user writes. For hiring managers and senior reviewers, a tautological `assert.equal(expectedStatus, 403)` severely damages portfolio credibility.
- **Refactor Recommendation and Strategy:**
  1. In [integration.steps.ts](src/steps/integration.steps.ts), assert `await actor.answer(TheAccessDecision.outcome()) === expectedDecision` inside `Then('the AuthZ evaluation should result in {string}')`.
  2. Implement real Bearer JWT verification and subject/AuthZ authorisation enforcement in [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) so cross-user mutations return HTTP `403`.
  3. Have Bob invoke `ReplaceProfile` against `usr_alice_123` and assert `TheLastResponse.statusCode() === expectedStatus`.
  4. In `Then('the updated profile details should be persisted')`, perform a follow-up `RetrieveProfile` call and assert persisted `name`, `email`, and `preferences.theme`.
  5. Assert that `audit.events` contains explicit entries for `UserAuthenticated`, `AccessDecisionLogged`, and `ProfileUpdated` for `usr_alice_123`.

---

### R-02 [HIGH]: Verification Gate and CI Bypass Real OpenAPI Schema Linting, Allow Silent Zero-Scenario Passes, and Skip PR API-Docs Drift Checks

- **Risk Description/Explanation:**
  The unified verification gate [verify.mjs](scripts/verify.mjs) and PR workflow [ci.yml](.github/workflows/ci.yml) fail to execute actual OpenAPI schema linting (`@redocly/cli`) and static API-docs drift verification (`npm run check:api-docs`). Instead, `verify.mjs` Step 1 performs only a trivial string search for `openapi: 3.1.0`, Step 4 checks two literal substrings in Markdown files, and Steps 5-6 print a hardcoded `30` scenario count regardless of how many scenarios Cucumber actually executed.
- **Evidence Outline:**
  - [verify.mjs](scripts/verify.mjs) (lines 18-25):
    ```javascript
    // scripts/verify.mjs (lines 18-25)
    console.log('1. Checking OpenAPI 3.1 Contract Specifications in specs/...');
    for (const specPath of requiredSpecs) {
      const content = readFileSync(specPath, 'utf-8');
      if (!content.includes('openapi: 3.1.0')) {
        throw new Error(`Expected OpenAPI 3.1.0 header in ${specPath}`);
      }
      console.log(`   [PASS] Verified ${specPath} (${content.length} bytes)`);
    }
    ```
  - [verify.mjs](scripts/verify.mjs) (lines 80-104): Step 4 checks only `!contract.includes('npm run verify') || !backlog.includes('auth-separation-screenplay-poc')`; Steps 5 and 6 hardcode `All 30 BDD Scenarios passed 100% green` without checking Cucumber's executed scenario count (already logged as unauthorised candidate `POC-CAND-01` in [backlog.md](docs/backlog.md) (lines 131-139)).
  - [verify.mjs](scripts/verify.mjs) (lines 28-78) re-implements AsyncAPI and Gherkin validation rather than calling [validate-asyncapi.mjs](scripts/validate-asyncapi.mjs) and [validate-gherkin.mjs](scripts/validate-gherkin.mjs), and zero negative-control unit tests prove any script fails on malformed input (logged as `POC-CAND-02` in [backlog.md](docs/backlog.md) (lines 141-149)).
  - [ci.yml](.github/workflows/ci.yml) (lines 50-54): Runs only `npm run build` and `npm run verify`; `npm run lint:openapi` never runs in CI, and `npm run check:api-docs` runs only in [pages.yml](.github/workflows/pages.yml) (lines 7-10, 36-37) after merge to `main`.
  - **Backlog/README contradiction:** [README.md](README.md) (line 81) claims `verify.mjs` "Validates OpenAPI headers and schemas", and [backlog.md](docs/backlog.md) (`POC-P0-01` lines 24-26, `POC-P3-01` line 85) implies Redocly contract linting is gated by `verify` and CI.
- **Impact Analysis:**
  Broken OpenAPI YAML, schema errors, or broken static API reference templates can pass PR CI and merge into `main`, breaking the GitHub Pages deployment post-merge. Likewise, a misconfigured Cucumber path or filter that executes 0 scenarios would still pass `verify.mjs` and print "All 30 BDD Scenarios passed 100% green".
- **Refactor Recommendation and Strategy:**
  1. Replace Step 1 in [verify.mjs](scripts/verify.mjs) with `execFileSync` invoking `redocly lint` (or `npm run lint:openapi`), and delegate Steps 2-3 directly to [validate-asyncapi.mjs](scripts/validate-asyncapi.mjs) and [validate-gherkin.mjs](scripts/validate-gherkin.mjs) to remove duplicated logic.
  2. Add `npm run check:api-docs` to both `verify.mjs` and [ci.yml](.github/workflows/ci.yml) so API documentation drift is blocked before merge.
  3. Capture Cucumber's JSON or NDJSON message formatter output in `verify.mjs` and `run-polyglot-tests.mjs`, fail if `executedScenarios !== declaredScenarios`, and print the real count (`POC-CAND-01`).
  4. Add Node native test runner (`node --test`) negative-control tests proving bad OpenAPI, AsyncAPI, Gherkin, and API-doc inputs exit non-zero (`POC-CAND-02`).

---

### R-03 [HIGH]: Broken Authentication and Security Controls Across All Three Services

- **Risk Description/Explanation:**
  Every service implementation in both the Node.js reference cluster and the polyglot cluster compromises a core security invariant defined by the OpenAPI 3.1 contracts: JWKS serves a fabricated modulus, `/auth/logout` requires no authentication and hardcodes Alice in audit logs, AuthZ ignores Bearer tokens completely, UserProfile accepts arbitrary non-empty `Authorization` strings plus a secret `x-bypass-auth` header, Python AuthZ configures invalid wildcard CORS with credentials, and refresh tokens rely on `Math.random()`.
- **Evidence Outline:**
  - **Fake JWKS modulus:** [AuthNService.ts](src/sut/authn/AuthNService.ts) (lines 142-155):
    ```typescript
    // src/sut/authn/AuthNService.ts (lines 143-153)
    return this.sendJson(res, 200, {
      keys: [{
        kty: 'RSA', use: 'sig', alg: 'RS256', kid: KEY_ID,
        n: Buffer.from('mock_rsa_modulus_2048').toString('base64url'),
        e: 'AQAB'
      }]
    });
    ```
  - **Unauthenticated logout & forged audit actor:** [AuthNService.ts](src/sut/authn/AuthNService.ts) (lines 264-288) never returns `401` when the Bearer token is absent or invalid (violating [authn-api_v1.yaml](specs/authn-api_v1.yaml) (lines 149-169)), and line 279 hardcodes `user_id: 'usr_alice_123'` in `SessionRevoked`.
  - **Weak token entropy:** [AuthNService.ts](src/sut/authn/AuthNService.ts) (lines 188, 252) uses `Math.random().toString(36)` for refresh tokens instead of `crypto.randomBytes()`.
  - **Zero Bearer auth on AuthZ:** Neither [AuthZService.ts](src/sut/authz/AuthZService.ts) (lines 151-225) nor [main.py](sut-polyglot/python-authz/app/main.py) (lines 76-155) inspects `Authorization`, violating [authz-api_v1.yaml](specs/authz-api_v1.yaml) (lines 25-26, 46-51, 66-67, 83-88, 103-104, 112-117). Both also trust caller-supplied `user_id` and `role` in request payloads without verifying identity.
  - **Auth bypass backdoor & unverified tokens on UserProfile:** [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 147-152) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 53-58) check only presence of `Authorization` or an undocumented `x-bypass-auth` header.
  - **Insecure CORS in Python AuthZ:** [main.py](sut-polyglot/python-authz/app/main.py) (lines 29-35) sets `allow_origins=["*"]` with `allow_credentials=True`.
  - **Unauthenticated internal endpoints:** [AuthNService.ts](src/sut/authn/AuthNService.ts) (line 291 `POST /events`), [main.py](sut-polyglot/python-authz/app/main.py) (line 158 `POST /internal/reset`), and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (line 284 `POST /internal/reset`) expose unauthenticated mutation/injection endpoints on the main HTTP ports.
- **Impact Analysis:**
  Because this repository is a security-architecture showcase ("Authentication Separation"), broken JWKS keys, header-presence authentication, and undocumented bypass headers directly invert the architectural principle being taught and cannot interoperate with real JWT clients or gateways.
- **Refactor Recommendation and Strategy:**
  1. Export the real RSA public key JWK via `createPublicKey(publicKey).export({ format: 'jwk' })` in [AuthNService.ts](src/sut/authn/AuthNService.ts) and verify a real RS256 token against the JWKS response in `token-verification.feature`.
  2. Enforce Bearer JWT verification (via AuthN `/auth/verify` or JWKS signature + revocation check) on `/auth/logout`, all `/authz/*` endpoints, and all `/profiles/*` endpoints; remove `x-bypass-auth`.
  3. Extract `user_id` from the verified JWT `sub` claim in `/auth/logout` before emitting `SessionRevoked`.
  4. Replace `Math.random()` with `randomBytes(24).toString('hex')` from `node:crypto`.
  5. Remove `allow_credentials=True` (or restrict `allow_origins` to localhost) in [main.py](sut-polyglot/python-authz/app/main.py), and gate `/internal/reset` and `/events` behind a local test-mode flag or loopback-only secret header.

---

### R-04 [HIGH]: Seven Active `npm audit` Vulnerabilities (1 Critical, 2 High, 4 Moderate) and Undeclared Direct Dependency on Vulnerable `js-yaml`

- **Risk Description/Explanation:**
  Despite [backlog.md](docs/backlog.md) (`POC-P3-02`, lines 88-95) marking vulnerability remediation closed with 0 vulnerabilities, running `npm audit` on `434e1ce` fails with 7 vulnerabilities (1 critical, 2 high, 4 moderate) across development dependencies. In addition, the static API documentation scripts import `js-yaml` directly without declaring it in [package.json](package.json), relying on transitive hoisting of a vulnerable version (`4.3.1`).
- **Evidence Outline:**
  - `npm audit` (exit 1, executed 2026-12-13 on `434e1ce`):
    - `cross-spawn` `7.0.6` (**CRITICAL**): `GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f` (Windows command/argument injection).
    - `brace-expansion` `2.1.4` (**HIGH**): `GHSA-q2hr-2g5m-vwhr`, `GHSA-qhr7-859c-m2p7`, `GHSA-6j4f-fj2g-mc7p` (CPU/stack exhaustion DoS).
    - `js-yaml` `4.3.1` (**HIGH**): `GHSA-2883-xcg3-v3hh` (CPU DoS on empty merge keys).
    - `fast-uri` `3.1.7` (**MODERATE**): `GHSA-hrr3-gc8f-f4qj`, `GHSA-w74x-v6f9-j3xg`, `GHSA-xhq7-xmqj-769h`, `GHSA-wjr9-j795-jxcr`, `GHSA-333x-w4r6-6crp`. Note [package.json](package.json) (line 48) overrides `fast-uri` to `^3.1.7`, which locked inside the vulnerable `3.0.0 - 3.1.8` range.
    - `glob` (`<=14.0.5`) and `minimatch` (`7.0.0 - 11.0.7`) via `@cucumber/cucumber` `11.3.0` (**MODERATE**): `GHSA-3g3m-2fjr-6pw4`, `GHSA-c6wh-w8c3-cv3g`, `GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`.
  - `npm audit --omit=dev` (exit 0): 0 production vulnerabilities.
  - Phantom dependency: [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (line 10) and [check-api-docs.mjs](scripts/check-api-docs.mjs) (line 8) both `import yaml from 'js-yaml'`, yet `js-yaml` is absent from [package.json](package.json) (lines 34-46).
  - Unpinned Python dependencies: [requirements.txt](sut-polyglot/python-authz/requirements.txt) (lines 1-3) declares open lower bounds (`fastapi>=0.115.0`, `uvicorn>=0.30.0`, `pydantic>=2.0.0`) with no lockfile.
  - **Backlog contradiction:** Contradicts [backlog.md](docs/backlog.md) (`POC-P3-02`, line 94) and [CHANGELOG.md](CHANGELOG.md) (line 19); corroborates [2026-12-10_lifecycle-p7-b3-workflow.md](docs/implementation-plans/2026-12-10_lifecycle-p7-b3-workflow.md) (lines 108-110).
- **Impact Analysis:**
  Windows developers and CI workflows run devDependencies with a critical Windows command-injection advisory (`cross-spawn`) and high DoS advisories (`js-yaml`, `brace-expansion`). Any change in transitive dependency hoisting (or moving to strict `pnpm`/Node resolution) breaks `npm run docs:api` and `npm run check:api-docs`.
- **Refactor Recommendation and Strategy:**
  1. Add `js-yaml` explicitly to `devDependencies` at a patched release (`>=4.3.2` / latest 4.x), run `npm audit fix`, and update `overrides.fast-uri` above `3.1.8`.
  2. Evaluate upgrading `@redocly/cli` (`2.51.2` -> `2.91.0`) and `@cucumber/cucumber` (`11.3.0` -> `13.3.0`, resolving `glob`/`minimatch` and Node 24 support) under an approved maintenance plan.
  3. Pin exact versions in [requirements.txt](sut-polyglot/python-authz/requirements.txt) and add a scheduled weekly dependency audit workflow (`npm audit`, `dotnet list package --vulnerable`, and `pip-audit`).

---

### R-05 [MEDIUM]: Contract Drift Between OpenAPI Specifications, Screenplay Tasks, and Node/Python/C# SUT Implementations

- **Risk Description/Explanation:**
  Several request payloads, response envelopes, PATCH semantics, and event payloads diverge from the OpenAPI 3.1 / AsyncAPI 3.0 contracts or behave differently across Node.js, Python, and C# services. These discrepancies remain undetected because no runtime OpenAPI schema validation exists and negative contract cases are untested.
- **Evidence Outline:**
  - **Non-spec top-level `theme` field:** [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml) (lines 269-290) nests `theme` under `preferences.theme`. Yet [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (line 33) sends `{ name, email, theme }` at top level, and both [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 185, 233) and [UserProfile.cs](sut-polyglot/dotnet-userinfo/Models/UserProfile.cs) (lines 58-59) + [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 174, 234) accept an undocumented top-level `theme` property.
  - **C# `PATCH` data-clobbering bug:** In [UserProfile.cs](sut-polyglot/dotnet-userinfo/Models/UserProfile.cs) (lines 5-15), `UserPreferences` has non-nullable default values (`Locale = "en-GB"`, `Theme = "dark"`, `EmailNotifications = true`). Consequently, [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 231-236) resets omitted preference fields to defaults whenever `body.Preferences` is non-null:
    ```csharp
    // sut-polyglot/dotnet-userinfo/Program.cs (lines 231-236)
    Preferences = new()
    {
        Locale = body.Preferences?.Locale ?? existing.Preferences.Locale,
        Theme = body.Preferences?.Theme ?? body.Theme ?? existing.Preferences.Theme,
        EmailNotifications = body.Preferences != null ? body.Preferences.EmailNotifications : existing.Preferences.EmailNotifications
    }
    ```
    Because `Locale` defaults to `"en-GB"` (never `null`) and `EmailNotifications` defaults to `true`, patching only `{ preferences: { theme: "light" } }` silently corrupts any user whose locale was `"fr-FR"` or whose `email_notifications` was `false`.
  - **Python vs Node error schema drift:** [authz-api_v1.yaml](specs/authz-api_v1.yaml) (lines 40-45, 89-94, 260-295) mandates `400 ValidationError` (`{error, details}`) and `404 ErrorResponse` (`{code, message}`). Python [main.py](sut-polyglot/python-authz/app/main.py) (lines 134-137) returns FastAPI's `{"detail": "..."}` on `404` and HTTP `422` on Pydantic validation failure, unlike Node [AuthZService.ts](src/sut/authz/AuthZService.ts) (lines 154-162, 205-208).
  - **Hardcoded C# `updated_fields`:** [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 187, 247) hardcodes `updated_fields` to `["name", "email", "theme"]` on `PUT` and `["preferences"]` on `PATCH`, diverging from Node [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 200, 249) which emits `Object.keys(body)`.
  - **`PUT` upsert & missing required-field validation:** Both [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 167-205) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 141-192) upsert non-existent IDs instead of returning `404` and do not require `name`/`email` per [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml) (lines 108-113, 271-273). Also [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml) (lines 115-162) omits a `403` response on `PATCH` despite declaring `403` on `GET`, `PUT`, and `DELETE`.
  - **Weak email validation & incomplete invalid-email test payload:** Both UserProfile services check only `email.includes('@')` / `Contains('@')`, and [profile.steps.ts](src/steps/profile.steps.ts) (line 106) omits required `name` when testing invalid email.
- **Impact Analysis:**
  Refutes the claim of "100% contract interchangeability" once inputs move beyond the 30 narrow happy-path/seed fixtures.
- **Refactor Recommendation and Strategy:**
  1. Update [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (line 33) to send `{ name, email, preferences: { theme } }` and remove top-level `theme` from both SUTs.
  2. Introduce nullable `PatchUserPreferences` DTO fields (`string? Locale`, `string? Theme`, `bool? EmailNotifications`) in [UserProfile.cs](sut-polyglot/dotnet-userinfo/Models/UserProfile.cs) and compute `updated_fields` from actually supplied fields in [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs).
  3. Register FastAPI `@app.exception_handler(RequestValidationError)` and `@app.exception_handler(HTTPException)` in [main.py](sut-polyglot/python-authz/app/main.py) to return spec-compliant `400 ValidationError` and `404 ErrorResponse` bodies.
  4. Add `403` to `PATCH /profiles/{user_id}` in [userinfo-api_v1.yaml](specs/userinfo-api_v1.yaml) and enforce `404` + required `name`/`email` on `PUT`.

---

### R-06 [MEDIUM]: Broken C# `/docs` Swagger UI Spec Resolution in Polyglot Mode and Unhardened Local Swagger HTML

- **Risk Description/Explanation:**
  When the C# User Profile service runs under `polyglotLauncher.ts`, its working directory is `sut-polyglot/dotnet-userinfo/`, so its `/docs` handler looks for `sut-polyglot/dotnet-userinfo/specs/userinfo-api_v1.yaml` (which does not exist) and silently serves an empty OpenAPI string (`""`). Furthermore, both Node and C# Swagger UI pages pull third-party scripts from `unpkg.com` without Subresource Integrity (SRI) and embed raw JSON strings into `<script>` tags without escaping `</script>`.
- **Evidence Outline:**
  - [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 78-82):
    ```csharp
    // sut-polyglot/dotnet-userinfo/Program.cs (lines 78-82)
    app.MapGet("/docs", () =>
    {
        var specPath = Path.Combine(Directory.GetCurrentDirectory(), "specs", "userinfo-api_v1.yaml");
        var specContent = File.Exists(specPath) ? File.ReadAllText(specPath) : "";
    ```
  - [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 57, 63-64, 72): Spawns `dotnet` with `cwd: join(process.cwd(), 'sut-polyglot', 'dotnet-userinfo')`, yet `waitForPort('http://localhost:3003/docs')` passes solely because HTTP 200 is returned.
  - [swaggerHtml.ts](src/sut/swagger/swaggerHtml.ts) (lines 12-13, 21-22, 25) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 91, 96-97, 100): Load `swagger-ui-dist@5.18.2` and `js-yaml@4.1.0` from `https://unpkg.com` without `integrity` / `crossorigin` attributes, and do not escape `<` as `\u003c` inside `<script>` (or escape `specTitle`).
- **Impact Analysis:**
  Interactive `/docs` on port 3003 is broken during `npm run start:polyglot` despite [backlog.md](docs/backlog.md) (`POC-P2-01`) and [README.md](README.md) (line 69) claiming working Swagger UI across all services; local dev UI also fails offline and lacks SRI hardening.
- **Refactor Recommendation and Strategy:**
  1. Resolve `userinfo-api_v1.yaml` via an explicit `USERINFO_SPEC_PATH` environment variable (passed by `polyglotLauncher.ts`) with a fallback search walking up to the repository root, and return HTTP 500 if the spec file is missing.
  2. Escape `<` as `\u003c` when embedding JSON into `<script>` tags and add `integrity` + `crossorigin="anonymous"` attributes (or serve static offline docs from `render-api-docs-lib.mjs`).

---

### R-07 [MEDIUM]: Test Isolation Leakage Across Scenarios and White-Box Coupling in the Screenplay Layer

- **Risk Description/Explanation:**
  `TestStageManager.reset()` does not clear accumulated Actor state between Cucumber scenarios, allowing tokens, responses, and ad-hoc credentials to bleed across scenario boundaries. Simultaneously, Screenplay Abilities, Tasks, and Steps are tightly coupled to in-process Node.js SUT classes (`AuthNService`, `globalEventBus`, `src/sut/types.ts`) and hardcode localhost ports while ignoring `CallAnApi.baseUrl`.
- **Evidence Outline:**
  - **Token and response leakage:** [stage.ts](src/support/stage.ts) (lines 57-70) calls `HoldTokens.set(...)` (which merges with `...this.state` in [HoldTokens.ts](src/screenplay/abilities/HoldTokens.ts) (lines 21-23)) without calling `clear()`. Previously acquired `token` and `refreshToken` values remain attached to Alice, Bob, and Charlie in subsequent scenarios. `CallAnApi.lastResponse` ([CallAnApi.ts](src/screenplay/abilities/CallAnApi.ts) (line 10)) and `(actor as any).pendingCredentials` ([authn.steps.ts](src/steps/authn.steps.ts) (lines 13, 18)) are also never cleared, and `reset()` leaves `currentActorName` set to `'Charlie'` (line 68).
  - **Dead `CallAnApi.baseUrl`:** [stage.ts](src/support/stage.ts) (line 20) wires `CallAnApi.at('http://localhost:3001')`, yet every Task bypasses `baseUrl` with hardcoded absolute URLs (`http://localhost:3001`, `3002`, `3003`): [AuthenticateWith.ts](src/screenplay/tasks/AuthenticateWith.ts) (line 29), [CheckPermission.ts](src/screenplay/tasks/CheckPermission.ts) (lines 40, 55), [ManageProfile.ts](src/screenplay/tasks/ManageProfile.ts) (lines 27, 57, 85, 110, 125), [TerminateSession.ts](src/screenplay/tasks/TerminateSession.ts) (lines 23, 48), and [VerifyToken.ts](src/screenplay/tasks/VerifyToken.ts) (line 26).
  - **White-box SUT coupling:** [ReceiveEvents.ts](src/screenplay/abilities/ReceiveEvents.ts) (lines 2, 6) imports `globalEventBus` directly; [authn.steps.ts](src/steps/authn.steps.ts) (lines 48-49, 55-56), [authz.steps.ts](src/steps/authz.steps.ts) (lines 13, 19), [integration.steps.ts](src/steps/integration.steps.ts) (line 54), and [profile.steps.ts](src/steps/profile.steps.ts) (lines 11, 18) call `stageManager.sut.authn.createActiveJwt()` / `createExpiredJwt()` directly; five Screenplay/step modules import types from `src/sut/types.ts`.
  - **Hardcoded actor mappings in steps:** [authn.steps.ts](src/steps/authn.steps.ts) (line 103) and [integration.steps.ts](src/steps/integration.steps.ts) (line 13) hardcode `'alice@example.com'` regardless of `{word}` (`actorName`), and [authn.steps.ts](src/steps/authn.steps.ts) (line 83) ignores the `{string}` endpoint parameter.
- **Impact Analysis:**
  Scenarios are vulnerable to hidden order-dependence if reordered or filtered; the Screenplay harness cannot test a remote or non-Node AuthN service without code changes; and `(actor as any).pendingCredentials` breaks Screenplay encapsulation.
- **Refactor Recommendation and Strategy:**
  1. Instantiate a fresh `Stage` inside `Before` (or clear `HoldTokens`, `CallAnApi`, and actor notes explicitly) and avoid mutating untyped properties on `Actor`.
  2. Replace single `baseUrl` with a configured `ServiceEndpoints` map (`AUTHN_URL`, `AUTHZ_URL`, `USERINFO_URL`) held by `CallAnApi` and consumed by all Tasks.
  3. Extract shared contract DTO types into `src/contracts/types.ts` (decoupling `src/screenplay/` from `src/sut/`).
  4. Replace in-process `createActiveJwt()` calls in Given steps with `AuthenticateWith` (keeping a test-control endpoint or fixture key only for expired/tampered JWT generation), and read audit events over an HTTP query endpoint in `ReceiveEvents`.

---

### R-08 [MEDIUM]: Fragile Polyglot Subprocess Lifecycle, Unread Pipes, Silent Reset Failures, and Stale DLL Execution

- **Risk Description/Explanation:**
  `polyglotLauncher.ts`, `run-polyglot-tests.mjs`, and the Node.js HTTP servers contain several lifecycle hazards: child `stdout`/`stderr` pipes are never drained, failed startups leak running processes, `stop()` does not await child exit, `/internal/reset` errors are silently swallowed, stale `.NET` Debug binaries can execute without rebuild, HTTP servers lack `error` handlers and `closeAllConnections()`, and `CallAnApi` has no request timeout.
- **Evidence Outline:**
  - [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 50-67): Spawns `python` and `dotnet` with `stdio: 'pipe'` and never reads `stdout`/`stderr` (risking pipe backpressure deadlock and hiding startup crash diagnostics).
  - [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 75-80): Throws on readiness timeout without stopping `authn`, `pythonProcess`, or `dotnetProcess`.
  - [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 87-99): Calls `kill('SIGTERM')` without awaiting the `'close'` event or escalating to `SIGKILL`.
  - [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 105-108): Swallows reset errors with `.catch(() => {})` and ignores non-2xx HTTP status codes.
  - [polyglotLauncher.ts](src/support/polyglotLauncher.ts) (lines 58-61): Executes `bin/Debug/net9.0/UserProfileService.dll` whenever `existsSync(dllPath)` is true, even if C# source files were modified after the last build (affecting `npm run start:polyglot` and direct `SUT_TARGET=polyglot npm test`).
  - [run-polyglot-tests.mjs](scripts/run-polyglot-tests.mjs) (lines 9-20): Sets `stdio: 'ignore'` on `dotnet build` and prints only `[FAIL] Polyglot BDD execution failed.`, concealing compiler errors.
  - [AuthNService.ts](src/sut/authn/AuthNService.ts) (lines 303, 320), [AuthZService.ts](src/sut/authz/AuthZService.ts) (lines 230, 239), [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 280, 289): `server.listen()` attaches no `'error'` listener (unhandled `EADDRINUSE`) and `stop()` does not call `server.closeAllConnections()`.
  - [CallAnApi.ts](src/screenplay/abilities/CallAnApi.ts) (line 49): `fetch(url, options)` omits `signal: AbortSignal.timeout(...)`.
  - [main.py](sut-polyglot/python-authz/app/main.py) (lines 62-73) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (lines 61-75): Event forwarding hardcodes `http://localhost:3001/events` and silently drops all delivery errors.
- **Impact Analysis:**
  Intermittent port conflicts, leaked background processes on failed runs, silent dirty-state test execution if `/internal/reset` fails, and confusing failures when C# builds break or run stale binaries.
- **Refactor Recommendation and Strategy:**
  1. Pipe child `stdout`/`stderr` into bounded diagnostic buffers and include them in startup failure errors; wrap `start()` in `try/catch` invoking `stop()` on failure.
  2. Await child `'close'` events in `stop()` with a 5s timeout before `SIGKILL`, and fail fast if `/internal/reset` rejects or returns non-2xx.
  3. Propagate `dotnet build` stderr on failure in [run-polyglot-tests.mjs](scripts/run-polyglot-tests.mjs) and pass `--no-build` only when explicitly pre-built.
  4. Attach `server.on('error', reject)` and `server.closeAllConnections?.()` across all three Node.js services, and add a sensible timeout (`AbortSignal.timeout(10_000)`) in [CallAnApi.ts](src/screenplay/abilities/CallAnApi.ts).

---

### R-09 [MEDIUM]: Documentation, Static API Reference Metrics, and Governance Drift Across README, Backlog, Contract, and Changelog

- **Risk Description/Explanation:**
  Several public-facing documentation surfaces -- including the live GitHub Pages API reference -- contain factually incorrect counts, stale references, broken external relative links, or non-existent tooling claims.
- **Evidence Outline:**
  - **Incorrect REST operation count on live GitHub Pages site:** [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (lines 747-754) hardcodes `<span class="stat-val">9</span> REST Operations`, whereas the three OpenAPI contracts define **12 REST operations** across 9 paths (`authn`: 5, `authz`: 3, `userinfo`: 4). None of the six stats-bar numbers are derived from `parsedSpecs`, nor checked by [check-api-docs.mjs](scripts/check-api-docs.mjs).
  - **Stale and conflicting claims in `README.md`:**
    - [README.md](README.md) (line 7) cites `backlog v6`, whereas [backlog.md](docs/backlog.md) (line 3) is `Version 8` (2026-12-13) with two recorded candidates.
    - [README.md](README.md) (line 52) references "all three live API references" (omitting the 4th AsyncAPI contract published on the same page).
    - [README.md](README.md) (line 63) names events `audit.access_decision_logged`, `user.authenticated`, `profile.updated`, contradicting [events_v1.yaml](specs/events_v1.yaml) PascalCase event names (`AccessDecisionLogged`, `UserAuthenticated`, `ProfileUpdated`).
    - [README.md](README.md) (line 81) claims `verify.mjs` validates OpenAPI schemas (false; see R-02).
  - **Non-existent tools in project contract:** [project-contract.md](docs/project-contract.md) (line 11) cites `docker compose` and `pytest`, neither of which exists in the repository.
  - **Broken relative link in backlog:** [backlog.md](docs/backlog.md) (line 7) links to `../../project-specs/potential-project-outlines/auth-separation-screenplay-poc.md`, which escapes the repository root and returns HTTP 404 on GitHub.
  - **Incomplete changelog & implementation logs:** [CHANGELOG.md](CHANGELOG.md) (lines 8-32) omits `POC-P3-05` and `LIFECYCLE-P7-B3` and leaves all Phase 3 work under `[Unreleased]` while [package.json](package.json) (line 3) remains `0.3.0`; [docs/implementation-logs/](docs/implementation-logs/) holds only the initial 2026-08-17 onboarding log across 16 merged PRs.
  - **Minor en-GB house-style drift:** [project-contract.md](docs/project-contract.md) (line 13) requires en-GB spelling throughout, yet US spellings occur in [README.md](README.md) (line 84, `synchronization`), [backlog.md](docs/backlog.md) (line 33, `authorization`), [stage.ts](src/support/stage.ts) (line 61, `initialization`), and [main.py](sut-polyglot/python-authz/app/main.py) (line 63, `centralized`).
- **Impact Analysis:**
  Technical leads inspecting the published GitHub Pages API reference or `README.md` immediately spot concrete inaccuracies (9 vs 12 operations, broken GitHub link, missing `docker compose`/`pytest`), diminishing trust in the SDD discipline.
- **Refactor Recommendation and Strategy:**
  1. Compute all stats-bar counts dynamically from `parsedSpecs` in [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) and verify them in [check-api-docs.mjs](scripts/check-api-docs.mjs) (plus avoid claiming "100% Green BDD Verification" as a static constant decoupled from test output).
  2. Reconcile [README.md](README.md), [project-contract.md](docs/project-contract.md), [backlog.md](docs/backlog.md), and [CHANGELOG.md](CHANGELOG.md) in a single documentation-hygiene PR and cut release `0.4.0`.

---

### R-10 [LOW]: Unexercised Contract Surfaces, Weak Token Assertions, Missing Gherkin Tags, and Zero Unit Tests

- **Risk Description/Explanation:**
  Significant portions of the OpenAPI and AsyncAPI contracts have zero BDD scenario coverage, the feature files declare no tags for selective execution, existing token assertions are shallow, and the repository contains zero unit tests.
- **Evidence Outline:**
  - **Zero Gherkin tags:** None of the 9 files under `features/` contain `@smoke`, `@authn`, `@authz`, `@profile`, `@integration`, or `@negative` tags.
  - **Untested contract surfaces (detailed matrix in [ANNEX/METRICS.md](ANNEX/METRICS.md)):**
    - `GET /authz/permissions` (entire endpoint untested).
    - `Auditor` role policy rules (declared in [authz-api_v1.yaml](specs/authz-api_v1.yaml) (line 146) and permissions catalogue, never evaluated; both Node and Python policy engines default-deny `Auditor`).
    - Error paths: `423` account lockout on `/auth/login`, `401` on `/auth/logout`, `400`/`401` on `/authz/check-permission`, `401`/`404` on `/authz/roles/{user_id}`, `403`/`404` on `PUT`/`PATCH`/`DELETE /profiles/{user_id}`.
    - Six of nine AsyncAPI events (`AuthenticationFailed`, `SessionRevoked`, `RoleAssigned`, `PermissionRevoked`, `ProfileDeleted`, and `AuditRecordLogged` schema fields) have no BDD assertions.
  - **Shallow token assertions:** [authn.steps.ts](src/steps/authn.steps.ts) (lines 30, 137-138) checks only truthiness (`assert.ok(body.token)`, `assert.ok(body.refresh_token)`), never verifying 3-segment JWT format, RS256 signature against JWKS, or refresh token rotation/replay rejection.
  - **Zero unit tests:** No unit test suite covers `evaluatePolicy` (TS or Python), JWT helpers, [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs), or the verification/lint scripts (`POC-CAND-02`).
- **Impact Analysis:**
  Inverted Test Pyramid (0 unit tests, 30 API/integration BDD scenarios) leaves contract edge cases and multi-stack parity gaps undetected (directly enabling R-05).
- **Refactor Recommendation and Strategy:**
  1. Add domain and tier tags (`@smoke`, `@authn`, `@authz`, `@profile`, `@integration`, `@negative`) to `features/` and define named profiles in [cucumber.json](cucumber.json).
  2. Add unit tests (`node --test`, `pytest`, and optionally xUnit) for policy engines, API-doc rendering, and gate negative controls.
  3. Add scenarios for `GET /authz/permissions`, `401`/`400`/`404` AuthZ responses, refresh token replay rejection, and `SessionRevoked`/`ProfileDeleted` events.

---

### R-11 [LOW]: CI/CD Workflow Hardening Gaps, Duplicated Node HTTP Boilerplate, and Minor Renderer/Licence Hygiene

- **Risk Description/Explanation:**
  Both GitHub Actions workflows use floating major tags without SHA pinning and omit standard reliability controls (PR concurrency cancellation, Pages job timeouts, uploaded test artefacts, and Node 24 matrix coverage). Internally, the three Node.js services duplicate HTTP parsing without body-size limits, the API-doc renderer ignores top-level OpenAPI `security` inheritance, and the vendored Apache-2.0 tarball has no third-party notice note.
- **Evidence Outline:**
  - [ci.yml](.github/workflows/ci.yml) (lines 24, 27, 33, 40) and [pages.yml](.github/workflows/pages.yml) (lines 25, 28, 43, 60): Floating `@v4`/`@v5` tags; [ci.yml](.github/workflows/ci.yml) has no `concurrency:` group and uploads no Cucumber JSON/HTML report artefacts; [pages.yml](.github/workflows/pages.yml) (lines 20-60) has no `timeout-minutes`.
  - Node 24 LTS warning: Local execution on Node `v24.18.0` triggers `@cucumber/cucumber@11.3.0`'s untested-runtime warning while [ci.yml](.github/workflows/ci.yml) (line 20) tests only `[20, 22]`.
  - Duplicated HTTP helpers without body-size caps: `parseBody()` and `sendJson()` are copy-pasted in [AuthNService.ts](src/sut/authn/AuthNService.ts) (lines 34-59), [AuthZService.ts](src/sut/authz/AuthZService.ts) (lines 39-64), and [UserProfileService.ts](src/sut/userinfo/UserProfileService.ts) (lines 89-114), and silently coerce malformed JSON into `{}` instead of returning `400`.
  - [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) (line 157): Evaluates `isPublic` solely from `op.security` without consulting document-level `doc.security` (currently benign because every operation explicitly sets `security`, but fragile for future edits).
  - [vendor/hand-baked-screenplay-pattern-0.3.0.tgz](vendor/hand-baked-screenplay-pattern-0.3.0.tgz) (76,438 bytes): Licensed `Apache-2.0` per [package-lock.json](package-lock.json), whereas root [LICENSE](LICENSE) is `MIT`.
- **Impact Analysis:**
  Modest supply-chain exposure in CI, less debuggable CI failures without Cucumber artefacts, and minor maintenance duplication across Node SUT files.
- **Refactor Recommendation and Strategy:**
  1. Pin GitHub Actions to commit SHAs, add `concurrency` to `ci.yml`, add `timeout-minutes: 10` to `pages.yml`, and upload Cucumber JSON/HTML reports on failure (or every run).
  2. Extract a shared `src/sut/httpHelpers.ts` module with a maximum request-body byte limit (e.g. 64 KB) and explicit `400` on invalid JSON.
  3. Pass `doc.security` into `renderOperation()` in [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs), and document the vendored Apache-2.0 package in a brief `THIRD_PARTY_NOTICES.md` or README attribution note.

---

## Dependency, Security, and Licence Pass

| Dimension | Evidence & Status |
|---|---|
| **Lockfile freshness & outdated packages** | `package-lock.json` is committed and synced (`npm ci`-ready), but `npm outdated` reports 8 outdated direct devDependencies: `@cucumber/cucumber` `11.3.0` (latest `13.3.0`), `@cucumber/gherkin` `28.0.0` (`43.1.0`), `@cucumber/messages` `24.1.0` (`35.0.0`), `@redocly/cli` `2.51.2` (`2.91.0`), `@asyncapi/parser` `3.6.3` (`3.6.6`), `@types/node` `22.20.1` (`26.6.12`), `tsx` `4.23.12` (`4.23.16`), `typescript` `5.9.3` (`7.0.2`). Python [requirements.txt](sut-polyglot/python-authz/requirements.txt) has no lockfile and uses unpinned `>=` specifiers. |
| **Node vulnerability audit (`npm audit`)** | **FAIL (exit 1):** 7 vulnerabilities in devDependencies (1 critical: `cross-spawn@7.0.6`; 2 high: `brace-expansion@2.1.4`, `js-yaml@4.3.1`; 4 moderate: `fast-uri@3.1.7`, `glob`, `minimatch`, `@cucumber/cucumber@11.3.0`). **Production audit (`npm audit --omit=dev`):** **PASS (exit 0, 0 vulnerabilities)**. Full GHSA ledger in [ANNEX/METRICS.md](ANNEX/METRICS.md). |
| **.NET vulnerability audit** | `dotnet list sut-polyglot/dotnet-userinfo/UserProfileService.csproj package --vulnerable`: **PASS (exit 0, 0 vulnerable packages)**; `.csproj` has zero third-party NuGet references beyond `Microsoft.NET.Sdk.Web` (`net9.0`). |
| **Python vulnerability audit** | **Not run locally** (`pip-audit` not installed in host Python `3.13.1`). Installed versions verified locally: `fastapi 0.121.2`, `uvicorn 0.38.0`, `pydantic 2.12.4`, `starlette 0.49.3`. |
| **Committed secrets** | Regex scan across all tracked non-lockfile/non-vendor files found **0 committed secrets, API keys, or private key blocks**. Test credentials (`Password123!`, `alice@example.com`, `rfr_alice_valid_001`) are synthetic local fixtures. |
| **Unsafe input / injection surfaces** | 1) Unescaped `<script>` interpolation of YAML JSON in [swaggerHtml.ts](src/sut/swagger/swaggerHtml.ts) (line 25) and [Program.cs](sut-polyglot/dotnet-userinfo/Program.cs) (line 100); 2) Unbounded HTTP body buffering in Node SUT `parseBody()` methods; 3) Undocumented `x-bypass-auth` header and unauthenticated `/events` & `/internal/reset` endpoints; 4) Wildcard CORS with credentials in [main.py](sut-polyglot/python-authz/app/main.py) (lines 29-35). Note: [render-api-docs-lib.mjs](scripts/render-api-docs-lib.mjs) properly HTML-escapes contract strings via `escapeHtml()` and passes self-containment regex checks. |
| **Declared licence** | Root [LICENSE](LICENSE) (MIT, 2026 Gary Brooks) matches [package.json](package.json) (line 33 `"license": "MIT"`), [README.md](README.md) (line 96), and all four `specs/*.yaml` headers. Production vendored bundle [vendor/hand-baked-screenplay-pattern-0.3.0.tgz](vendor/hand-baked-screenplay-pattern-0.3.0.tgz) is `Apache-2.0` (compatible with MIT; recommend explicit third-party attribution notice). |

---

[<- Previous: Executive Summary](01_EXECUTIVE_SUMMARY.md) | [Back to Index](00_CODE_REVIEW_Antigravity_Gemini_4_v1_20261213T2043Z.md) | [Next: Project Reviews ->](03_PROJECT_REVIEWS/PROJECT_001_auth-separation-screenplay-poc.md)
