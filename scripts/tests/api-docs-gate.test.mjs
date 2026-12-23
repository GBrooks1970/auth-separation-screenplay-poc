// Fail-closed negative controls for scripts/check-api-docs.mjs (POC-CAND-02 / POC-CAND-04).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { verifyApiDocs } from '../check-api-docs.mjs';
import { buildApiDocsArtefacts } from '../render-api-docs-lib.mjs';

function withTempCopyOfSpecs(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'api-docs-gate-'));
  try {
    cpSync('specs', join(dir, 'specs'), { recursive: true });
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('check-api-docs passes on the committed repository specifications', () => {
  const result = verifyApiDocs({ projectRoot: process.cwd() });
  assert.equal(result.ok, true, `Unexpected problems: ${result.problems.join('; ')}`);
  assert.ok(result.byteLength > 0);
  assert.deepEqual(result.stats, {
    contracts: 4,
    restOperations: 12,
    restPaths: 9,
    eventChannels: 4,
    domainEvents: 9,
    contractSchemas: 32
  });
});

test('check-api-docs fails closed when the stats-bar REST operation count drifts', () => {
  const { indexHtml } = buildApiDocsArtefacts(process.cwd());
  const driftedHtml = indexHtml.replace(
    '<span class="stat-val">12</span> REST Operations',
    '<span class="stat-val">9</span> REST Operations'
  );
  assert.notEqual(driftedHtml, indexHtml, 'Expected rendered HTML to contain 12 REST Operations');
  const result = verifyApiDocs({ projectRoot: process.cwd(), htmlOverride: driftedHtml });
  assert.equal(result.ok, false, 'Expected drifted REST operation count to fail verification');
  assert.ok(
    result.problems.some((p) => p.includes('REST Operations')),
    `Expected REST Operations drift message, got: ${result.problems.join('; ')}`
  );
});

test('render-api-docs falls back to document-level security when operation security is omitted', () => {
  withTempCopyOfSpecs((dir) => {
    const specPath = join(dir, 'specs', 'userinfo-api_v1.yaml');
    writeFileSync(
      specPath,
      [
        'openapi: 3.1.0',
        'info:',
        '  title: User Profile API',
        '  version: 1.0.0',
        'security:',
        '  - bearerAuth: []',
        'paths:',
        '  /profiles/{user_id}:',
        '    get:',
        '      summary: Retrieve user profile',
        '      responses:',
        '        "200":',
        '          description: OK',
        'components:',
        '  securitySchemes:',
        '    bearerAuth:',
        '      type: http',
        '      scheme: bearer',
        '  schemas: {}'
      ].join('\n'),
      'utf8'
    );
    const { indexHtml } = buildApiDocsArtefacts(dir);
    const userinfoSection = indexHtml.slice(indexHtml.indexOf('id="spec-userinfo"'));
    assert.ok(
      userinfoSection.includes('Bearer JWT Required'),
      'Expected operation without explicit op.security to inherit doc.security Bearer JWT Required badge'
    );
  });
});

test('check-api-docs fails closed on a missing or corrupted specification file', () => {
  withTempCopyOfSpecs((dir) => {
    // Missing spec
    rmSync(join(dir, 'specs', 'userinfo-api_v1.yaml'));
    const missingCli = spawnSync(process.execPath, ['scripts/check-api-docs.mjs', '--root', dir], { encoding: 'utf8' });
    assert.notEqual(missingCli.status, 0, 'Expected check-api-docs CLI to fail on missing spec');
  });

  withTempCopyOfSpecs((dir) => {
    // Corrupted YAML spec
    writeFileSync(join(dir, 'specs', 'authn-api_v1.yaml'), 'openapi: 3.1.0\ninfo:\n  title: [broken\n', 'utf8');
    const badCli = spawnSync(process.execPath, ['scripts/check-api-docs.mjs', '--root', dir], { encoding: 'utf8' });
    assert.notEqual(badCli.status, 0, 'Expected check-api-docs CLI to fail on corrupted YAML spec');
  });
});

test('check-api-docs fails closed when an external script tag is injected into rendered HTML', () => {
  const { indexHtml } = buildApiDocsArtefacts(process.cwd());
  const poisonedHtml = indexHtml.replace(
    '</body>',
    '<script src="https://evil.example/x.js"></script>\n</body>'
  );
  const result = verifyApiDocs({ projectRoot: process.cwd(), htmlOverride: poisonedHtml });
  assert.equal(result.ok, false, 'Expected injected external <script> tag to fail verification');
  assert.ok(
    result.problems.some((p) => p.includes('external assets')),
    `Expected external asset violation, got: ${result.problems.join('; ')}`
  );
});

test('check-api-docs fails closed when a runtime fetch() call is injected into rendered HTML', () => {
  const { indexHtml } = buildApiDocsArtefacts(process.cwd());
  const poisonedHtml = indexHtml.replace(
    '</body>',
    '<script>fetch("http://localhost:3001/auth/login");</script>\n</body>'
  );
  const result = verifyApiDocs({ projectRoot: process.cwd(), htmlOverride: poisonedHtml });
  assert.equal(result.ok, false, 'Expected injected fetch() call to fail verification');
  assert.ok(
    result.problems.some((p) => p.includes('runtime network APIs')),
    `Expected runtime network API violation, got: ${result.problems.join('; ')}`
  );
});
