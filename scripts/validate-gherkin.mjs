#!/usr/bin/env node
/**
 * Parses all canonical BDD Gherkin feature files using @cucumber/gherkin.
 *
 * Enforces:
 * - At least one .feature file in the target directory.
 * - Exactly one Feature: declaration per .feature file.
 * - Clean AST parsing with zero Gherkin syntax errors.
 * - At least one Scenario per feature file.
 * - Minimum expected scenario count across the feature suite.
 *
 * Exported for reuse by scripts/verify.mjs and negative-control tests; also runnable directly:
 *   node scripts/validate-gherkin.mjs [features-dir]
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AstBuilder, GherkinClassicTokenMatcher, Parser } from '@cucumber/gherkin';
import { IdGenerator } from '@cucumber/messages';

export const DEFAULT_FEATURES_DIR = 'features';
export const DEFAULT_MIN_SCENARIOS = 15;

async function getFeatureFiles(dir) {
  let results = [];
  const entries = await readdir(dir);
  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const entryStat = await stat(fullPath);
    if (entryStat.isDirectory()) {
      results = results.concat(await getFeatureFiles(fullPath));
    } else if (extname(entry) === '.feature') {
      results.push(fullPath);
    }
  }
  return results.sort();
}

/**
 * Validates all `.feature` files beneath `dir` and returns file list and scenario total.
 * @param {string} [dir]
 * @param {{ minScenarios?: number, quiet?: boolean }} [options]
 * @returns {Promise<{ files: string[], totalScenarios: number }>}
 */
export async function validateGherkin(
  dir = DEFAULT_FEATURES_DIR,
  { minScenarios = DEFAULT_MIN_SCENARIOS, quiet = false } = {}
) {
  const files = await getFeatureFiles(dir);
  if (files.length === 0) {
    throw new Error(`${dir}/: FAILED - no .feature files found.`);
  }

  const parser = new Parser(new AstBuilder(IdGenerator.uuid()), new GherkinClassicTokenMatcher());
  let totalScenarios = 0;
  const errors = [];

  for (const file of files) {
    const source = await readFile(file, 'utf8');

    const declared = source.split(/\r?\n/).filter((l) => /^\s*Feature:/.test(l)).length;
    if (declared !== 1) {
      errors.push(`${file}: declares ${declared} Feature blocks; exactly one is required.`);
      continue;
    }

    let document;
    try {
      document = parser.parse(source);
    } catch (error) {
      errors.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
      continue;
    }

    const children = document.feature?.children ?? [];
    const count = children.filter((c) => c.scenario).length;
    if (count === 0) {
      errors.push(`${file}: parsed cleanly but declares no scenarios.`);
      continue;
    }

    totalScenarios += count;
    if (!quiet) {
      console.log(`   [PASS] ${file} - "${document.feature.name}" (${count} scenario(s))`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`${dir}/: Gherkin validation failed:\n  - ${errors.join('\n  - ')}`);
  }

  if (totalScenarios < minScenarios) {
    throw new Error(
      `${dir}/: FAILED - expected at least ${minScenarios} scenarios, found ${totalScenarios}.`
    );
  }

  if (!quiet) {
    console.log(
      `   [INFO] Total canonical BDD scenarios: ${totalScenarios} across ${files.length} feature file(s).`
    );
  }

  return { files, totalScenarios };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const targetDir = process.argv[2] || DEFAULT_FEATURES_DIR;
  try {
    const { files, totalScenarios } = await validateGherkin(targetDir);
    console.log(`\n[PASS] ${targetDir}/: valid Gherkin - ${totalScenarios} scenario(s) across ${files.length} file(s).`);
  } catch (err) {
    console.error(`\n${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
