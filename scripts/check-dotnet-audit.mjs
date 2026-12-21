#!/usr/bin/env node
/**
 * Fail-closed NuGet vulnerability audit gate for sut-polyglot/dotnet-userinfo.
 *
 * `dotnet list <csproj> package --vulnerable --include-transitive` exits 0 even
 * when vulnerable packages are reported, so this script parses `--format json`
 * and exits non-zero on empty output, malformed JSON, missing expected project
 * entries, or any reported vulnerability across top-level or transitive packages.
 *
 * Usage:
 *   node scripts/check-dotnet-audit.mjs [--project <path>] [--input <json-path>] [--report <json-path>]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_PROJECT_PATH = 'sut-polyglot/dotnet-userinfo/UserProfileService.csproj';
export const DEFAULT_EXPECTED_PROJECT = 'UserProfileService';

/**
 * Evaluates raw `dotnet list ... --format json` stdout fail-closed.
 * @param {string} rawText
 * @param {{ expectedProject?: string }} [options]
 * @returns {{
 *   ok: boolean,
 *   errors: string[],
 *   projectCount: number,
 *   projects: string[],
 *   vulnerabilities: Array<{ project: string, framework: string, packageId: string, resolvedVersion: string, severity: string, advisoryUrl: string }>
 * }}
 */
export function evaluateDotnetAuditJson(rawText, { expectedProject = DEFAULT_EXPECTED_PROJECT } = {}) {
  const errors = [];
  const vulnerabilities = [];
  const projects = [];

  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return {
      ok: false,
      errors: ['dotnet audit output was empty; refusing to assume 0 vulnerabilities.'],
      projectCount: 0,
      projects,
      vulnerabilities
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      errors: [`dotnet audit output is not valid JSON: ${err instanceof Error ? err.message : String(err)}`],
      projectCount: 0,
      projects,
      vulnerabilities
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errors: ['dotnet audit JSON root must be an object.'],
      projectCount: 0,
      projects,
      vulnerabilities
    };
  }

  if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
    return {
      ok: false,
      errors: ['dotnet audit JSON is missing a non-empty "projects" array.'],
      projectCount: 0,
      projects,
      vulnerabilities
    };
  }

  let matchedExpected = false;

  for (const project of parsed.projects) {
    if (!project || typeof project !== 'object' || typeof project.path !== 'string' || project.path.trim() === '') {
      errors.push('dotnet audit JSON contains a project entry without a valid "path".');
      continue;
    }

    projects.push(project.path);
    if (project.path.includes(expectedProject)) {
      matchedExpected = true;
    }

    const frameworks = Array.isArray(project.frameworks) ? project.frameworks : [];
    for (const fw of frameworks) {
      const frameworkName = fw?.framework ?? 'unknown';
      const packageGroups = [
        ...(Array.isArray(fw?.topLevelPackages) ? fw.topLevelPackages : []),
        ...(Array.isArray(fw?.transitivePackages) ? fw.transitivePackages : [])
      ];

      for (const pkg of packageGroups) {
        const pkgId = pkg?.id ?? 'unknown-package';
        const resolvedVersion = pkg?.resolvedVersion ?? pkg?.requestedVersion ?? 'unknown-version';
        const pkgVulns = Array.isArray(pkg?.vulnerabilities) ? pkg.vulnerabilities : [];

        if (pkgVulns.length === 0) {
          vulnerabilities.push({
            project: project.path,
            framework: frameworkName,
            packageId: pkgId,
            resolvedVersion,
            severity: 'Unknown',
            advisoryUrl: ''
          });
          continue;
        }

        for (const v of pkgVulns) {
          vulnerabilities.push({
            project: project.path,
            framework: frameworkName,
            packageId: pkgId,
            resolvedVersion,
            severity: v?.severity ?? 'Unknown',
            advisoryUrl: v?.advisoryurl ?? v?.advisoryUrl ?? ''
          });
        }
      }
    }
  }

  if (!matchedExpected) {
    errors.push(`Expected project "${expectedProject}" was not present in dotnet audit projects list (${projects.join(', ') || 'none'}).`);
  }

  if (vulnerabilities.length > 0) {
    for (const v of vulnerabilities) {
      const suffix = v.advisoryUrl ? ` (${v.advisoryUrl})` : '';
      errors.push(
        `Vulnerable NuGet package: ${v.packageId}@${v.resolvedVersion} [${v.severity}] in ${v.framework}${suffix}`
      );
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    projectCount: projects.length,
    projects,
    vulnerabilities
  };
}

function parseCliArgs(argv) {
  const args = {
    project: DEFAULT_PROJECT_PATH,
    expectedProject: DEFAULT_EXPECTED_PROJECT,
    input: null,
    report: null
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--project' && argv[i + 1]) {
      args.project = argv[++i];
    } else if (token === '--expected-project' && argv[i + 1]) {
      args.expectedProject = argv[++i];
    } else if (token === '--input' && argv[i + 1]) {
      args.input = argv[++i];
    } else if (token === '--report' && argv[i + 1]) {
      args.report = argv[++i];
    } else {
      throw new Error(`Unknown or incomplete argument: ${token}`);
    }
  }

  return args;
}

export function runDotnetAuditCli(argv = process.argv.slice(2)) {
  const opts = parseCliArgs(argv);
  let rawOutput;

  if (opts.input) {
    rawOutput = readFileSync(resolve(process.cwd(), opts.input), 'utf8');
  } else {
    rawOutput = execFileSync(
      'dotnet',
      ['list', opts.project, 'package', '--vulnerable', '--include-transitive', '--format', 'json'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }
    );
  }

  const result = evaluateDotnetAuditJson(rawOutput, { expectedProject: opts.expectedProject });

  if (opts.report) {
    const reportPath = resolve(process.cwd(), opts.report);
    mkdirSync(dirname(reportPath), { recursive: true });
    writeFileSync(
      reportPath,
      JSON.stringify(
        {
          tool: 'check-dotnet-audit.mjs',
          project: opts.project,
          expectedProject: opts.expectedProject,
          ok: result.ok,
          projectCount: result.projectCount,
          projects: result.projects,
          vulnerabilityCount: result.vulnerabilities.length,
          vulnerabilities: result.vulnerabilities,
          errors: result.errors
        },
        null,
        2
      ) + '\n',
      'utf8'
    );
  }

  if (!result.ok) {
    console.error('FAIL: .NET NuGet dependency audit failed:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    return 1;
  }

  console.log(
    `OK: 0 vulnerable NuGet packages across ${result.projectCount} project (${opts.expectedProject})`
  );
  return 0;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  try {
    const code = runDotnetAuditCli(process.argv.slice(2));
    process.exit(code);
  } catch (err) {
    console.error(`FAIL: .NET NuGet dependency audit threw an error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
