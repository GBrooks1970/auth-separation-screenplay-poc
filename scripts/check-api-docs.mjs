#!/usr/bin/env node
// Drift, determinism, and self-containment gate for the multi-spec API reference.
// Fails (exit 1) if the generated reference drifts from committed contracts,
// is non-deterministic, loads external network assets, or executes runtime calls.
//
// Exported for reuse by scripts/verify.mjs and negative-control tests; also runnable directly:
//   node scripts/check-api-docs.mjs [--root <dir>]
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import { buildApiDocsArtefacts, computeContractStats, SPEC_CONFIGS } from './render-api-docs-lib.mjs';

/**
 * Verifies generated API reference artefacts against committed contracts and security invariants.
 * @param {{ projectRoot?: string, htmlOverride?: string }} [options]
 * @returns {{ ok: boolean, problems: string[], byteLength: number, contractCount: number }}
 */
export function verifyApiDocs({ projectRoot = process.cwd(), htmlOverride } = {}) {
  const problems = [];
  const check = (ok, message) => {
    if (!ok) problems.push(message);
  };

  let first;
  let second;
  try {
    first = buildApiDocsArtefacts(projectRoot);
    second = buildApiDocsArtefacts(projectRoot);
  } catch (err) {
    return {
      ok: false,
      problems: [`Failed to build API reference artefacts: ${err instanceof Error ? err.message : String(err)}`],
      byteLength: 0,
      contractCount: 0
    };
  }

  // 1. Determinism: same source -> identical bytes
  check(first.indexHtml === second.indexHtml, 'index.html is not byte-stable across runs');
  check(first.specFiles.length === 4, `expected 4 spec files, found ${first.specFiles.length}`);

  // 2. Specification verification against disk source
  for (const spec of first.specFiles) {
    const diskSource = readFileSync(resolve(projectRoot, spec.relativePath), 'utf8');
    check(
      spec.content === diskSource,
      `${spec.relativePath} in artefacts does not match disk content verbatim`,
    );
  }

  const html = htmlOverride !== undefined ? htmlOverride : first.indexHtml;

  // 3. Content coverage and dynamic statistics verification for all 4 contracts
  const parsedFromDisk = [];
  for (const cfg of SPEC_CONFIGS) {
    const diskSource = readFileSync(resolve(projectRoot, cfg.relativePath), 'utf8');
    const doc = yaml.load(diskSource);
    if (!doc || typeof doc !== 'object' || !doc.info || !doc.info.title) {
      check(false, `${cfg.relativePath} failed to parse as a valid specification with info.title`);
      continue;
    }
    parsedFromDisk.push({ cfg, doc });

    // Title must appear
    const escapedTitle = doc.info.title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    check(html.includes(escapedTitle), `reference is missing title for ${cfg.title}`);

    // OpenAPI paths, methods, responses, and schemas
    if (cfg.type === 'openapi') {
      for (const [path, item] of Object.entries(doc.paths ?? {})) {
        check(html.includes(path), `reference is missing path ${path} in ${cfg.id}`);
        const methods = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
        for (const method of methods) {
          if (item[method]) {
            check(
              html.includes(method.toUpperCase()),
              `reference is missing method ${method.toUpperCase()} for ${path} in ${cfg.id}`,
            );
            for (const code of Object.keys(item[method].responses ?? {})) {
              check(
                html.includes(`>${code}<`),
                `reference is missing response status ${code} for ${method.toUpperCase()} ${path}`,
              );
            }
          }
        }
      }
      for (const schemaName of Object.keys(doc.components?.schemas ?? {})) {
        check(
          html.includes(schemaName),
          `reference is missing schema ${schemaName} in ${cfg.id}`,
        );
      }
    }

    // AsyncAPI channels, messages, and payload schemas
    if (cfg.type === 'asyncapi') {
      for (const [channelKey, channel] of Object.entries(doc.channels ?? {})) {
        const address = channel.address ?? channelKey;
        check(
          html.includes(address),
          `reference is missing channel ${address} in ${cfg.id}`,
        );
      }
      for (const msgName of Object.keys(doc.components?.messages ?? {})) {
        check(
          html.includes(msgName),
          `reference is missing event message ${msgName} in ${cfg.id}`,
        );
      }
      for (const schemaName of Object.keys(doc.components?.schemas ?? {})) {
        check(
          html.includes(schemaName),
          `reference is missing payload schema ${schemaName} in ${cfg.id}`,
        );
      }
    }

    // Raw contract link must exist
    check(
      html.includes(`href="${cfg.relativePath}"`),
      `reference is missing direct download link to ${cfg.relativePath}`,
    );
  }

  // 3b. Dynamic stats-bar assertions derived directly from committed contracts
  const expectedStats = computeContractStats(parsedFromDisk);
  const expectedStatEntries = [
    [expectedStats.contracts, 'Service Contracts'],
    [expectedStats.restOperations, 'REST Operations'],
    [expectedStats.restPaths, 'REST Paths'],
    [expectedStats.eventChannels, 'Event Channels'],
    [expectedStats.domainEvents, 'Domain Events'],
    [expectedStats.contractSchemas, 'Contract Schemas']
  ];
  for (const [value, label] of expectedStatEntries) {
    const expectedMarkup = `<span class="stat-val">${value}</span> ${label}`;
    check(
      html.includes(expectedMarkup),
      `reference stats bar drifted for "${label}": expected "${expectedMarkup}"`,
    );
  }
  check(
    !html.includes('Green BDD Verification'),
    'reference must not hardcode static BDD verification claims in the stats bar',
  );

  // 4. Self-containment & security constraints
  check(
    !/<(script|link|img)[^>]+src=["']https?:\/\//i.test(html),
    'reference must not load external assets via src="http(s)://"',
  );
  check(
    !/<link[^>]+href=["']https?:\/\//i.test(html),
    'reference must not load external stylesheets via href="http(s)://"',
  );
  check(
    !/<a\s+[^>]*href=["']https?:\/\//i.test(html),
    'reference must not contain external outgoing links (must be local relative or hash links)',
  );
  check(
    !/\bfetch\s*\(|XMLHttpRequest|EventSource|new\s+WebSocket/.test(html),
    'reference must not invoke runtime network APIs (no fetch/XHR/WebSocket)',
  );
  check(
    html.includes('Static API Reference'),
    'reference must display the static disclaimer banner',
  );

  return {
    ok: problems.length === 0,
    problems,
    byteLength: Buffer.byteLength(html, 'utf8'),
    contractCount: SPEC_CONFIGS.length,
    stats: expectedStats
  };
}

/**
 * Runs the API reference gate and throws if any check fails.
 * @param {{ projectRoot?: string, quiet?: boolean }} [options]
 */
export function checkApiDocs({ projectRoot = process.cwd(), quiet = false } = {}) {
  if (!quiet) {
    console.log('Checking static API reference generation...');
  }
  const result = verifyApiDocs({ projectRoot });
  if (!result.ok) {
    throw new Error(`check-api-docs: FAIL\n  - ${result.problems.join('\n  - ')}`);
  }
  if (!quiet) {
    const { stats } = result;
    console.log(
      `   [PASS] check-api-docs: PASS (deterministic, ${result.contractCount} contracts, ` +
        `${stats.restOperations} REST ops across ${stats.restPaths} paths, ` +
        `${stats.eventChannels} channels, ${stats.domainEvents} events, ` +
        `${stats.contractSchemas} schemas, self-contained; ${result.byteLength} bytes)`,
    );
  }
  return result;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  let projectRoot = process.cwd();
  const rootIdx = process.argv.indexOf('--root');
  if (rootIdx !== -1 && process.argv[rootIdx + 1]) {
    projectRoot = resolve(process.cwd(), process.argv[rootIdx + 1]);
  }
  try {
    checkApiDocs({ projectRoot });
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
