#!/usr/bin/env node
/**
 * Validates the AsyncAPI event contract using @asyncapi/parser.
 *
 * The events file is the single source of truth for cross-service asynchronous
 * communication, notifications, and audit logging across AuthN, AuthZ, and Profile services.
 * Any structural failure fails the verification gate.
 *
 * Exported for reuse by scripts/verify.mjs and negative-control tests; also runnable directly:
 *   node scripts/validate-asyncapi.mjs [spec-path]
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Parser } from '@asyncapi/parser';

export const DEFAULT_ASYNCAPI_SPEC = 'specs/events_v1.yaml';
const SEVERITY = ['error', 'warning', 'info', 'hint'];

/**
 * Validates an AsyncAPI specification file and throws on missing, empty, or invalid input.
 * @param {string} [specPath]
 * @param {{ quiet?: boolean }} [options]
 * @returns {Promise<{ specPath: string, version: string, channels: number, operations: number, warnings: number }>}
 */
export async function validateAsyncApi(specPath = DEFAULT_ASYNCAPI_SPEC, { quiet = false } = {}) {
  const source = await readFile(specPath, 'utf8');
  if (source.trim().length === 0) {
    throw new Error(`${specPath}: AsyncAPI specification is empty.`);
  }

  const { document, diagnostics } = await new Parser().parse(source);
  const errors = diagnostics ? diagnostics.filter((d) => d.severity === 0) : [];
  const warnings = diagnostics ? diagnostics.filter((d) => d.severity === 1) : [];

  if (!quiet) {
    for (const d of [...errors, ...warnings]) {
      const line = d.range?.start?.line;
      const at = line === undefined ? specPath : `${specPath}:${line + 1}`;
      console.log(`  [${SEVERITY[d.severity]}] ${at} - ${d.message}`);
    }
  }

  if (errors.length > 0 || document === undefined) {
    throw new Error(`${specPath}: AsyncAPI validation failed with ${errors.length} error(s).`);
  }

  const channels = document.channels()?.all()?.length ?? 0;
  const operations = document.operations()?.all()?.length ?? 0;
  const version = document.version();

  if (!quiet) {
    console.log(
      `   [PASS] ${specPath}: valid AsyncAPI ${version} - ` +
        `${channels} channel(s), ${operations} operation(s), ${warnings.length} warning(s).`
    );
  }

  return { specPath, version, channels, operations, warnings: warnings.length };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const targetSpec = process.argv[2] || DEFAULT_ASYNCAPI_SPEC;
  try {
    await validateAsyncApi(targetSpec);
  } catch (err) {
    console.error(`\n${targetSpec}: FAILED - ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
