// STUB for the must-fail run: counts messages but, like the gate before POC-CAND-01,
// accepts any count.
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

export function scenarioCountProblem() {
  return null;
}
