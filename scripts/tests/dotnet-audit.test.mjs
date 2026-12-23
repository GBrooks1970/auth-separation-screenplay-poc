// Fail-closed negative controls for scripts/check-dotnet-audit.mjs (AUTH-POC-MAINT-02).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { evaluateDotnetAuditJson } from '../check-dotnet-audit.mjs';

function runCliWithFixture(content, extraArgs = []) {
  const dir = mkdtempSync(join(tmpdir(), 'dotnet-audit-test-'));
  try {
    const fixturePath = join(dir, 'audit.json');
    writeFileSync(fixturePath, content, 'utf8');
    const result = spawnSync(
      process.execPath,
      ['scripts/check-dotnet-audit.mjs', '--input', fixturePath, ...extraArgs],
      { encoding: 'utf8' }
    );
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const CLEAN_JSON = JSON.stringify({
  version: 1,
  parameters: '--vulnerable --include-transitive',
  projects: [
    {
      path: '/repo/sut-polyglot/dotnet-userinfo/UserProfileService.csproj'
    }
  ]
});

test('clean dotnet audit JSON passes and writes a report file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dotnet-audit-report-'));
  try {
    const fixturePath = join(dir, 'clean.json');
    const reportPath = join(dir, 'out', 'nuget-audit.json');
    writeFileSync(fixturePath, CLEAN_JSON, 'utf8');

    const res = spawnSync(
      process.execPath,
      ['scripts/check-dotnet-audit.mjs', '--input', fixturePath, '--report', reportPath],
      { encoding: 'utf8' }
    );
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /OK: 0 vulnerable NuGet packages across 1 project \(UserProfileService\)/);

    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    assert.equal(report.ok, true);
    assert.equal(report.vulnerabilityCount, 0);
    assert.equal(report.projectCount, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('empty stdout fails closed with non-zero exit', () => {
  const evaluated = evaluateDotnetAuditJson('   \n');
  assert.equal(evaluated.ok, false);
  const res = runCliWithFixture('');
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /empty/i);
});

test('malformed JSON fails closed with non-zero exit', () => {
  const res = runCliWithFixture('{ not valid json');
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /not valid JSON/i);
});

test('missing projects array fails closed with non-zero exit', () => {
  const res = runCliWithFixture(JSON.stringify({ version: 1 }));
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /projects/i);
});

test('missing UserProfileService project entry fails closed with non-zero exit', () => {
  const res = runCliWithFixture(
    JSON.stringify({
      version: 1,
      projects: [{ path: '/repo/OtherService.csproj' }]
    })
  );
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /UserProfileService/);
});

test('synthetic vulnerable top-level or transitive NuGet package fails closed with non-zero exit', () => {
  const vulnerableJson = JSON.stringify({
    version: 1,
    parameters: '--vulnerable --include-transitive',
    projects: [
      {
        path: '/repo/sut-polyglot/dotnet-userinfo/UserProfileService.csproj',
        frameworks: [
          {
            framework: 'net9.0',
            topLevelPackages: [],
            transitivePackages: [
              {
                id: 'System.Text.Json',
                resolvedVersion: '8.0.0',
                vulnerabilities: [
                  {
                    severity: 'High',
                    advisoryurl: 'https://github.com/advisories/GHSA-example-1234'
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  });

  const res = runCliWithFixture(vulnerableJson);
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /System\.Text\.Json@8\.0\.0/);
  assert.match(res.stderr, /High/);
});
