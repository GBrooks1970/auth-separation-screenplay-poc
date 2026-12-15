// Count what Cucumber actually ran, from its NDJSON `message` formatter output, so that
// `npm run verify` reports a measured number rather than fixed text (POC-CAND-01).

/**
 * Count the scenarios Cucumber finished, from its message stream.
 * An attempt marked `willBeRetried` is not counted; its final attempt is. A stream without
 * `testRunFinished` is unsuccessful. A line that is not JSON throws instead of being skipped.
 * @param {string} ndjsonText
 * @returns {{ finished: number, success: boolean }}
 */
export function countFinishedScenarios(ndjsonText) {
  let finished = 0;
  let success = false;
  ndjsonText.split(/\r?\n/).forEach((line, index) => {
    if (line.trim() === '') return;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      throw new Error(`Cucumber message line ${index + 1} is not valid JSON`);
    }
    if (message.testCaseFinished && !message.testCaseFinished.willBeRetried) finished++;
    if (message.testRunFinished) success = message.testRunFinished.success === true;
  });
  return { finished, success };
}

/**
 * Compare a run with the scenarios the feature files declare.
 * @param {{ label: string, expected: number, finished: number, success: boolean }} run
 * @returns {string | null} a problem to fail on, or null when the run is complete
 */
export function scenarioCountProblem({ label, expected, finished, success }) {
  if (finished === 0) return `${label}: no scenario ran; the feature files declare ${expected}.`;
  if (finished !== expected) {
    return `${label}: Cucumber finished ${finished} scenario(s); the feature files declare ${expected}.`;
  }
  if (!success) return `${label}: Cucumber reported the run as unsuccessful.`;
  return null;
}
