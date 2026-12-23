#!/usr/bin/env node
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { countFinishedScenarios, scenarioCountProblem } from './lib/scenario-count.mjs';
import { validateAsyncApi } from './validate-asyncapi.mjs';
import { validateGherkin } from './validate-gherkin.mjs';
import { checkApiDocs } from './check-api-docs.mjs';

console.log('=== Running auth-separation-screenplay-poc Verification Gate ===');

// 0. Run unit tests and fail-closed negative controls for all verification gates
console.log('0. Running unit and negative-control tests (node:test)...');
execFileSync(
  process.execPath,
  [
    '--import',
    'tsx',
    '--test',
    'scripts/tests/scenario-count.test.mjs',
    'scripts/tests/stage-reset.test.mjs',
    'scripts/tests/contract-gates.test.mjs',
    'scripts/tests/api-docs-gate.test.mjs',
    'scripts/tests/dotnet-audit.test.mjs'
  ],
  { stdio: 'inherit' }
);
console.log('   [PASS] All unit and negative-control tests passed.');

// 1. Lint OpenAPI 3.1 Contract Specifications with @redocly/cli (POC-CAND-04)
console.log('1. Linting OpenAPI 3.1 Contract Specifications with @redocly/cli...');
execFileSync(process.execPath, ['./node_modules/@redocly/cli/bin/cli.js', 'lint'], {
  stdio: 'inherit'
});
console.log('   [PASS] All OpenAPI 3.1 contracts passed Redocly linting.');

// 2. Validate AsyncAPI 3.0 Spec via scripts/validate-asyncapi.mjs (POC-CAND-02)
console.log('2. Checking AsyncAPI 3.0 Contract Specification via validate-asyncapi.mjs...');
await validateAsyncApi();

// 3. Validate BDD Gherkin Feature Suite via scripts/validate-gherkin.mjs (POC-CAND-02)
console.log('3. Checking BDD Gherkin Feature Suite via validate-gherkin.mjs...');
const { totalScenarios } = await validateGherkin();

// 4. Verify Project Contract and Backlog alignment
console.log('4. Checking Project Contract & Backlog...');
const contract = readFileSync('docs/project-contract.md', 'utf-8');
const backlog = readFileSync('docs/backlog.md', 'utf-8');

if (
  !contract.includes('npm run verify') ||
  /\bdocker compose\b/i.test(contract) ||
  /\bpytest\b/i.test(contract) ||
  !backlog.includes('auth-separation-screenplay-poc')
) {
  throw new Error('Project contract or backlog validation failed.');
}
console.log('   [PASS] Verified docs/project-contract.md and docs/backlog.md');

// 5. Verify Static API Reference generation (drift, determinism, self-containment) (POC-CAND-04)
console.log('5. Checking Static API Reference generation via check-api-docs.mjs...');
checkApiDocs();

// Steps 6 and 7 write Cucumber's message stream to a temporary file and compare the number of
// finished scenarios with the step 3 count, so a run that executes fewer scenarios, or none,
// fails instead of printing a fixed total (POC-CAND-01).
const messageDir = mkdtempSync(join(tmpdir(), 'auth-poc-verify-'));
function checkScenarioRun(label, messageFile) {
  let stream;
  try {
    stream = readFileSync(messageFile, 'utf-8');
  } catch {
    throw new Error(`${label}: Cucumber wrote no message output to ${messageFile}.`);
  }
  const run = countFinishedScenarios(stream);
  const problem = scenarioCountProblem({ label, expected: totalScenarios, ...run });
  if (problem) throw new Error(problem);
  console.log(`   [PASS] ${run.finished} of ${totalScenarios} declared BDD scenarios passed against ${label}.`);
}

try {
  // 6. Execute Cucumber Screenplay Test Suite against Node.js Reference SUT
  console.log('6. Executing Cucumber Screenplay BDD Test Suite against Node.js Reference SUT...');
  const nodeMessages = join(messageDir, 'nodejs.ndjson');
  execFileSync(
    process.execPath,
    ['--import', 'tsx', './node_modules/@cucumber/cucumber/bin/cucumber.js', '--format', `message:${nodeMessages}`],
    {
      stdio: 'inherit',
      env: { ...process.env, SUT_TARGET: 'nodejs' }
    }
  );
  checkScenarioRun('Node.js SUT', nodeMessages);

  // 7. Execute Cucumber Screenplay Test Suite against Polyglot SUT
  console.log('7. Executing Cucumber Screenplay BDD Test Suite against Polyglot Multi-Stack SUT (Node + Python + C#)...');
  const polyglotMessages = join(messageDir, 'polyglot.ndjson');
  execFileSync(process.execPath, ['scripts/run-polyglot-tests.mjs', '--format', `message:${polyglotMessages}`], {
    stdio: 'inherit',
    env: process.env
  });
  checkScenarioRun('Polyglot SUT', polyglotMessages);
} finally {
  rmSync(messageDir, { recursive: true, force: true });
}

console.log('\n=== VERIFICATION PASSED: All Contract, Specification, API Docs, Node & Polyglot Screenplay Checks Green ===');
