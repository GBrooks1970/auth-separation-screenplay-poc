import { spawn, spawnSync, ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { AuthNService } from '../sut/authn/AuthNService.js';
import { EventBus, globalEventBus } from '../sut/eventbus/EventBus.js';

export interface PolyglotCluster {
  authn: AuthNService;
  eventBus: EventBus;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  reset: () => Promise<void>;
}

const MAX_DIAGNOSTIC_BYTES = 4096;

function appendBounded(buffer: string, chunk: Buffer | string): string {
  const next = buffer + (typeof chunk === 'string' ? chunk : chunk.toString('utf8'));
  if (next.length <= MAX_DIAGNOSTIC_BYTES) {
    return next;
  }
  return next.slice(next.length - MAX_DIAGNOSTIC_BYTES);
}

function attachDiagnosticPipes(proc: ChildProcess): { getLogs: () => string } {
  let stdout = '';
  let stderr = '';
  proc.stdout?.on('data', (chunk) => {
    stdout = appendBounded(stdout, chunk);
  });
  proc.stderr?.on('data', (chunk) => {
    stderr = appendBounded(stderr, chunk);
  });
  return {
    getLogs: () => {
      const parts: string[] = [];
      if (stdout.trim()) parts.push(`stdout:\n${stdout.trim()}`);
      if (stderr.trim()) parts.push(`stderr:\n${stderr.trim()}`);
      return parts.join('\n') || '(no child output captured)';
    }
  };
}

function newestSourceMtimeMs(dir: string): number {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'bin' || entry.name === 'obj') continue;
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      newest = Math.max(newest, newestSourceMtimeMs(fullPath));
    } else if (entry.name.endsWith('.cs') || entry.name.endsWith('.csproj')) {
      newest = Math.max(newest, statSync(fullPath).mtimeMs);
    }
  }
  return newest;
}

function ensureFreshDotnetDll(dotnetCwd: string, dllPath: string): boolean {
  const dllExists = existsSync(dllPath);
  const needsBuild = !dllExists || newestSourceMtimeMs(dotnetCwd) > statSync(dllPath).mtimeMs;
  if (!needsBuild) {
    return true;
  }
  const buildResult = spawnSync('dotnet', ['build', dotnetCwd, '-v', 'q', '-nologo'], {
    encoding: 'utf8',
    stdio: 'pipe'
  });
  if (buildResult.status !== 0) {
    const details = [buildResult.stdout?.trim(), buildResult.stderr?.trim()].filter(Boolean).join('\n');
    throw new Error(`[PolyglotLauncher] dotnet build failed for ${dotnetCwd}:\n${details}`);
  }
  return existsSync(dllPath);
}

async function waitForReady(
  url: string,
  expectedSubstrings: string[] = [],
  timeoutMs: number = 25000
): Promise<{ ok: boolean; lastError: string }> {
  const start = Date.now();
  let lastError = 'timed out before receiving a response';
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3_000) });
      if (res.status === 200) {
        if (expectedSubstrings.length === 0) {
          return { ok: true, lastError: '' };
        }
        const body = await res.text();
        const missing = expectedSubstrings.filter((s) => !body.includes(s));
        if (missing.length === 0) {
          return { ok: true, lastError: '' };
        }
        lastError = `HTTP 200 from ${url} but missing expected content: ${missing.join(', ')}`;
      } else {
        lastError = `HTTP ${res.status} from ${url}`;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return { ok: false, lastError };
}

async function terminateProcess(proc: ChildProcess | null, timeoutMs: number = 5000): Promise<void> {
  if (!proc) return;
  if (proc.exitCode !== null || proc.signalCode !== null) {
    return;
  }
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    proc.once('close', finish);
    proc.once('exit', finish);
    const timer = setTimeout(() => {
      if (proc.exitCode === null && proc.signalCode === null) {
        try {
          proc.kill('SIGKILL');
        } catch {
          // Process may have exited concurrently
        }
      }
      finish();
    }, timeoutMs);
    try {
      proc.kill('SIGTERM');
    } catch {
      finish();
    }
  });
}

export function createPolyglotCluster(
  authnPort = 3001,
  authzPort = 3002,
  userinfoPort = 3003,
  eventBus = globalEventBus
): PolyglotCluster {
  const internalControlToken = process.env.INTERNAL_CONTROL_TOKEN || randomBytes(32).toString('hex');
  const authnUrl = `http://localhost:${authnPort}`;
  const authzUrl = `http://127.0.0.1:${authzPort}`;
  const authn = new AuthNService(authnPort, eventBus, internalControlToken);
  let pythonProcess: ChildProcess | null = null;
  let dotnetProcess: ChildProcess | null = null;

  const stop = async (): Promise<void> => {
    const py = pythonProcess;
    const dn = dotnetProcess;
    pythonProcess = null;
    dotnetProcess = null;
    await Promise.allSettled([authn.stop(), terminateProcess(py), terminateProcess(dn)]);
    eventBus.clear();
    console.log(' [SUT-Polyglot] All multi-stack services stopped.');
  };

  return {
    authn,
    eventBus,
    start: async () => {
      try {
        // 1. Start Node.js AuthN service
        await authn.start();

        // 2. Spawn Python FastAPI AuthZ service on port 3002
        const pythonCwd = join(process.cwd(), 'sut-polyglot', 'python-authz');
        pythonProcess = spawn('python', ['-m', 'uvicorn', 'app.main:app', '--port', String(authzPort)], {
          cwd: pythonCwd,
          stdio: 'pipe',
          env: {
            ...process.env,
            PYTHONUNBUFFERED: '1',
            AUTHN_URL: authnUrl,
            INTERNAL_CONTROL_TOKEN: internalControlToken
          }
        });
        const pythonLogs = attachDiagnosticPipes(pythonProcess);

        // 3. Ensure C# Debug DLL is up to date and spawn C# ASP.NET Core User Profile service on port 3003
        const dotnetCwd = join(process.cwd(), 'sut-polyglot', 'dotnet-userinfo');
        const dllPath = join(dotnetCwd, 'bin', 'Debug', 'net9.0', 'UserProfileService.dll');
        const hasFreshDll = ensureFreshDotnetDll(dotnetCwd, dllPath);
        const dotnetArgs = hasFreshDll
          ? [dllPath, '--urls', `http://localhost:${userinfoPort}`]
          : ['run', '--project', dotnetCwd, '--urls', `http://localhost:${userinfoPort}`];

        dotnetProcess = spawn('dotnet', dotnetArgs, {
          cwd: dotnetCwd,
          stdio: 'pipe',
          env: {
            ...process.env,
            ASPNETCORE_ENVIRONMENT: 'Development',
            AUTHN_URL: authnUrl,
            AUTHZ_URL: authzUrl,
            INTERNAL_CONTROL_TOKEN: internalControlToken,
            USERINFO_SPEC_PATH: join(process.cwd(), 'specs', 'userinfo-api_v1.yaml')
          }
        });
        const dotnetLogs = attachDiagnosticPipes(dotnetProcess);

        // 4. Wait for all services to become ready (and verify C# /docs serves the real OpenAPI spec)
        const [authzReady, userinfoReady] = await Promise.all([
          waitForReady(`http://localhost:${authzPort}/docs`),
          waitForReady(`http://localhost:${userinfoPort}/docs`, ['User Profile API', '/profiles/{user_id}'])
        ]);

        if (!authzReady.ok) {
          throw new Error(
            `[PolyglotLauncher] Python FastAPI AuthZ service failed to start on port ${authzPort}: ${authzReady.lastError}\n${pythonLogs.getLogs()}`
          );
        }
        if (!userinfoReady.ok) {
          throw new Error(
            `[PolyglotLauncher] .NET ASP.NET Core User Profile service failed to start on port ${userinfoPort}: ${userinfoReady.lastError}\n${dotnetLogs.getLogs()}`
          );
        }

        console.log(' [SUT-Polyglot] Multi-stack cluster started:');
        console.log(`       - AuthN (Node.js) on port ${authnPort}:       http://localhost:${authnPort} (Swagger UI: /docs)`);
        console.log(`       - AuthZ (Python FastAPI) on port ${authzPort}: http://localhost:${authzPort} (Swagger UI: /docs)`);
        console.log(`       - UserProfile (C# .NET 9) on port ${userinfoPort}: http://localhost:${userinfoPort} (Swagger UI: /docs)`);
      } catch (err) {
        await stop();
        throw err;
      }
    },
    stop,
    reset: async () => {
      eventBus.clear();
      authn.reset();

      // Reset state on Python and .NET microservices via authenticated HTTP /internal/reset (fail fast on error)
      const resetTargets = [
        { name: 'authz-python', url: `http://localhost:${authzPort}/internal/reset` },
        { name: 'userprofile-dotnet', url: `http://localhost:${userinfoPort}/internal/reset` }
      ];

      await Promise.all(
        resetTargets.map(async ({ name, url }) => {
          const response = await fetch(url, {
            method: 'POST',
            headers: { 'X-Internal-Test-Token': internalControlToken },
            signal: AbortSignal.timeout(5_000)
          });
          if (!response.ok) {
            const text = await response.text().catch(() => '');
            throw new Error(
              `[PolyglotLauncher] Reset failed for ${name} (${url}): HTTP ${response.status} ${text}`
            );
          }
        })
      );
    }
  };
}
