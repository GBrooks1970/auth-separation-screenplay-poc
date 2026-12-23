// Fail-closed negative controls for OpenAPI (Redocly), AsyncAPI, and Gherkin validation gates (POC-CAND-02 / POC-CAND-04).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { validateAsyncApi } from '../validate-asyncapi.mjs';
import { validateGherkin } from '../validate-gherkin.mjs';

async function withTempDir(prefix, fn) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  try {
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('redocly lint exits non-zero on invalid OpenAPI YAML fixture', async () => {
  await withTempDir('redocly-bad-', (dir) => {
    const badSpec = join(dir, 'bad-openapi.yaml');
    writeFileSync(
      badSpec,
      [
        'openapi: 3.1.0',
        'info:',
        '  title: Broken Spec',
        'paths:',
        '  /broken:',
        '    get:',
        '      responses:',
        '        "200":',
        '          $ref: "#/components/responses/DoesNotExist"'
      ].join('\n'),
      'utf8'
    );

    const res = spawnSync(
      process.execPath,
      ['./node_modules/@redocly/cli/bin/cli.js', 'lint', badSpec],
      { encoding: 'utf8' }
    );
    assert.notEqual(res.status, 0, 'Expected redocly lint to fail on invalid OpenAPI fixture');
  });
});

test('validate-asyncapi fails on missing, empty, and malformed AsyncAPI fixtures', async () => {
  await withTempDir('asyncapi-bad-', async (dir) => {
    const missingPath = join(dir, 'does-not-exist.yaml');
    await assert.rejects(() => validateAsyncApi(missingPath, { quiet: true }));
    const missingCli = spawnSync(process.execPath, ['scripts/validate-asyncapi.mjs', missingPath], { encoding: 'utf8' });
    assert.notEqual(missingCli.status, 0, 'Expected CLI to exit non-zero on missing AsyncAPI file');

    const emptyPath = join(dir, 'empty.yaml');
    writeFileSync(emptyPath, '', 'utf8');
    await assert.rejects(() => validateAsyncApi(emptyPath, { quiet: true }));
    const emptyCli = spawnSync(process.execPath, ['scripts/validate-asyncapi.mjs', emptyPath], { encoding: 'utf8' });
    assert.notEqual(emptyCli.status, 0, 'Expected CLI to exit non-zero on empty AsyncAPI file');

    const malformedPath = join(dir, 'malformed.yaml');
    writeFileSync(malformedPath, 'asyncapi: 3.0.0\ninfo:\n  title: [unterminated\n', 'utf8');
    await assert.rejects(() => validateAsyncApi(malformedPath, { quiet: true }));
    const malformedCli = spawnSync(process.execPath, ['scripts/validate-asyncapi.mjs', malformedPath], { encoding: 'utf8' });
    assert.notEqual(malformedCli.status, 0, 'Expected CLI to exit non-zero on malformed AsyncAPI file');
  });
});

test('validate-asyncapi passes on the committed specs/events_v1.yaml contract', async () => {
  const result = await validateAsyncApi('specs/events_v1.yaml', { quiet: true });
  assert.equal(result.version, '3.0.0');
  assert.equal(result.channels, 4);
});

test('validate-gherkin fails on empty directory, dual-Feature file, zero-scenario file, and syntax error', async () => {
  // 1. Empty directory
  await withTempDir('gherkin-empty-', async (dir) => {
    await assert.rejects(() => validateGherkin(dir, { quiet: true, minScenarios: 1 }), /no \.feature files/i);
    const cli = spawnSync(process.execPath, ['scripts/validate-gherkin.mjs', dir], { encoding: 'utf8' });
    assert.notEqual(cli.status, 0, 'Expected CLI to exit non-zero on empty feature directory');
  });

  // 2. Dual Feature: block in a single file
  await withTempDir('gherkin-dual-', async (dir) => {
    writeFileSync(
      join(dir, 'dual.feature'),
      'Feature: One\n  Scenario: First\n    Given something\n\nFeature: Two\n  Scenario: Second\n    Given another\n',
      'utf8'
    );
    await assert.rejects(() => validateGherkin(dir, { quiet: true, minScenarios: 1 }), /Feature/i);
    const cli = spawnSync(process.execPath, ['scripts/validate-gherkin.mjs', dir], { encoding: 'utf8' });
    assert.notEqual(cli.status, 0, 'Expected CLI to exit non-zero on dual-Feature file');
  });

  // 3. Zero scenarios
  await withTempDir('gherkin-zero-', async (dir) => {
    writeFileSync(join(dir, 'empty-feature.feature'), 'Feature: Empty feature\n  No scenarios declared.\n', 'utf8');
    await assert.rejects(() => validateGherkin(dir, { quiet: true, minScenarios: 1 }), /no scenarios/i);
    const cli = spawnSync(process.execPath, ['scripts/validate-gherkin.mjs', dir], { encoding: 'utf8' });
    assert.notEqual(cli.status, 0, 'Expected CLI to exit non-zero on zero-scenario feature file');
  });

  // 4. Gherkin syntax error
  await withTempDir('gherkin-syntax-', async (dir) => {
    writeFileSync(
      join(dir, 'broken.feature'),
      'Feature: Broken syntax\n  Scenario: Bad step\n    Given a valid step\n    NotAValidKeyword this should fail\n',
      'utf8'
    );
    await assert.rejects(() => validateGherkin(dir, { quiet: true, minScenarios: 1 }));
    const cli = spawnSync(process.execPath, ['scripts/validate-gherkin.mjs', dir], { encoding: 'utf8' });
    assert.notEqual(cli.status, 0, 'Expected CLI to exit non-zero on malformed Gherkin file');
  });
});

test('validate-gherkin passes on the canonical features/ suite', async () => {
  const result = await validateGherkin('features', { quiet: true });
  assert.ok(result.files.length >= 9, `Expected at least 9 feature files, found ${result.files.length}`);
  assert.ok(result.totalScenarios >= 44, `Expected at least 44 scenarios, found ${result.totalScenarios}`);
});
