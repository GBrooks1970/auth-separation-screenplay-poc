import { execFileSync, spawnSync } from 'node:child_process';

process.env.SUT_TARGET = 'polyglot';

console.log('=== Executing BDD Feature Suite against Polyglot SUT (Node AuthN, Python FastAPI AuthZ, C# .NET UserProfile) ===');

try {
  // Pre-build .NET project and surface stderr/stdout clearly on failure
  const build = spawnSync('dotnet', ['build', 'sut-polyglot/dotnet-userinfo', '-v', 'q', '-nologo'], {
    encoding: 'utf8',
    stdio: 'pipe'
  });
  if (build.status !== 0) {
    if (build.stdout?.trim()) console.error(build.stdout.trim());
    if (build.stderr?.trim()) console.error(build.stderr.trim());
    throw new Error(`dotnet build failed with exit code ${build.status ?? 'unknown'}`);
  }

  execFileSync(
    process.execPath,
    ['--import', 'tsx', './node_modules/@cucumber/cucumber/bin/cucumber.js', ...process.argv.slice(2)],
    {
      stdio: 'inherit',
      env: process.env
    }
  );
  console.log('\n[PASS] Polyglot BDD execution passed; the Cucumber summary above gives the scenario count.');
} catch (error) {
  console.error('\n[FAIL] Polyglot BDD execution failed.');
  if (error instanceof Error && error.message) {
    console.error(error.message);
  }
  process.exit(1);
}
