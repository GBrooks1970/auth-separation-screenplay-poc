import { IncomingMessage, ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';

export const MAX_JSON_BODY_BYTES = 65_536;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export class HttpBodyError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly payload: Record<string, unknown>,
    message?: string
  ) {
    super(message ?? `HTTP ${statusCode}`);
    this.name = 'HttpBodyError';
  }
}

export function parseJsonBody(
  req: IncomingMessage,
  maxBytes: number = MAX_JSON_BODY_BYTES
): Promise<Record<string, any>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        req.pause();
        fail(
          new HttpBodyError(413, {
            code: 'PAYLOAD_TOO_LARGE',
            message: `Request body exceeds the ${maxBytes} byte limit`
          })
        );
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(
            new HttpBodyError(400, {
              error: 'Validation failed',
              details: [{ field: 'body', message: 'The request body must be a JSON object' }]
            })
          );
          return;
        }
        resolve(parsed as Record<string, any>);
      } catch {
        reject(
          new HttpBodyError(400, {
            error: 'Validation failed',
            details: [{ field: 'body', message: 'The request body must be valid JSON' }]
          })
        );
      }
    });

    req.on('error', (err) => fail(err));
  });
}

export function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end(body);
}

export function sendCorsPreflight(res: ServerResponse): void {
  res.writeHead(204, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  });
  res.end();
}

export function handleRequestError(res: ServerResponse, error: unknown): void {
  if (res.writableEnded) {
    return;
  }
  if (error instanceof HttpBodyError) {
    sendJson(res, error.statusCode, error.payload);
    return;
  }
  console.error('[SUT] Unhandled request error:', error);
  sendJson(res, 500, { code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred' });
}

export function isValidInternalToken(
  provided: string | string[] | undefined,
  expected: string | undefined
): boolean {
  if (!expected || typeof provided !== 'string' || provided.length === 0) {
    return false;
  }
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return timingSafeEqual(providedBuf, expectedBuf);
}
