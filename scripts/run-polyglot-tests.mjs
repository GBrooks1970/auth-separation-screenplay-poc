import { execFileSync } from 'node:child_process';

process.env.SUT_TARGET = 'polyglot';

console.log('=== Executing BDD Feature Suite against Polyglot SUT (Node AuthN, Python FastAPI AuthZ, C# .NET UserProfile) ===');

try {
  // Pre-build .NET project for instantaneous subprocess execution
  execFileSync('dotnet', ['build', 'sut-polyglot/dotnet-userinfo', '-v', 'q', '-nologo'], {
    stdio: 'ignore'
  });

  execFileSync(process.execPath, ['--import', 'tsx', './node_modules/@cucumber/cucumber/bin/cucumber.js', ...process.argv.slice(2)], {
    stdio: 'inherit',
    env: process.env
  });
  console.log('\n[PASS] Polyglot BDD execution passed; the Cucumber summary above gives the scenario count.');
} catch (error) {
  console.error('\n[FAIL] Polyglot BDD execution failed.');
  process.exit(1);
}
