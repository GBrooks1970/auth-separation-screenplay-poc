// Negative controls for the scenario count that `npm run verify` reports (POC-CAND-01).
import assert from 'node:assert/strict';
import test from 'node:test';
import { countFinishedScenarios, scenarioCountProblem } from '../lib/scenario-count.mjs';

/** Build an NDJSON message stream like Cucumber's `message` formatter writes. */
function messages({ finished = 0, retried = 0, success = true } = {}) {
  const lines = [{ meta: { protocolVersion: 'test' } }, { testRunStarted: { id: 'run' } }];
  for (let i = 0; i < retried; i++) {
    lines.push({ testCaseFinished: { testCaseStartedId: `retry-${i}`, willBeRetried: true } });
  }
  for (let i = 0; i < finished; i++) {
    lines.push({ testCaseFinished: { testCaseStartedId: `case-${i}`, willBeRetried: false } });
  }
  lines.push({ testRunFinished: { testRunStartedId: 'run', success } });
  return lines.map((line) => JSON.stringify(line)).join('\n') + '\n';
}

function problemFor(stream, expected = 30) {
  return scenarioCountProblem({ label: 'Node.js SUT', expected, ...countFinishedScenarios(stream) });
}

test('30 finished scenarios match 30 declared ones', () => {
  assert.deepEqual(countFinishedScenarios(messages({ finished: 30 })), { finished: 30, success: true });
  assert.equal(problemFor(messages({ finished: 30 })), null);
});

test('fewer finished scenarios than declared fail with both numbers', () => {
  assert.equal(
    problemFor(messages({ finished: 4 })),
    'Node.js SUT: Cucumber finished 4 scenario(s); the feature files declare 30.'
  );
});

test('a run in which no scenario finished fails', () => {
  assert.equal(
    problemFor(messages({ finished: 0 })),
    'Node.js SUT: no scenario ran; the feature files declare 30.'
  );
});

test('an attempt that will be retried is not counted as finished', () => {
  assert.deepEqual(countFinishedScenarios(messages({ finished: 30, retried: 2 })), { finished: 30, success: true });
});

test('a run Cucumber reports as unsuccessful fails even when the count matches', () => {
  assert.equal(
    problemFor(messages({ finished: 30, success: false })),
    'Node.js SUT: Cucumber reported the run as unsuccessful.'
  );
});

test('a malformed message line is rejected, not skipped', () => {
  assert.throws(() => countFinishedScenarios('{"meta":{}}\nnot json\n'), /line 2 is not valid JSON/);
});

test('a stream without testRunFinished is treated as unsuccessful', () => {
  assert.deepEqual(countFinishedScenarios('{"meta":{}}\n'), { finished: 0, success: false });
});
