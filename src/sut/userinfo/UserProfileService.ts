import { createServer, IncomingMessage, Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EventBus, globalEventBus } from '../eventbus/EventBus.js';
import { renderSwaggerUiHtml } from '../swagger/swaggerHtml.js';
import {
  EMAIL_REGEX,
  handleRequestError,
  parseJsonBody,
  sendCorsPreflight,
  sendJson
} from '../httpHelpers.js';
import type { UserProfileRecord } from '../types.js';

export class UserProfileService {
  private server: Server | null = null;
  private profiles = new Map<string, UserProfileRecord>([
    [
      'usr_alice_123',
      {
        user_id: 'usr_alice_123',
        name: 'Alice Smith',
        email: 'alice@example.com',
        avatar_url: 'https://avatars.example.com/alice.png',
        phone_number: '+44 20 7946 0912',
        preferences: {
          locale: 'en-GB',
          theme: 'dark',
          email_notifications: true
        },
        created_at: '2026-01-15T09:00:00Z',
        updated_at: '2026-08-18T10:00:00Z'
      }
    ],
    [
      'usr_bob_456',
      {
        user_id: 'usr_bob_456',
        name: 'Bob Jones',
        email: 'bob@example.com',
        avatar_url: 'https://avatars.example.com/bob.png',
        preferences: {
          locale: 'en-GB',
          theme: 'light',
          email_notifications: true
        },
        created_at: '2026-02-10T11:00:00Z',
        updated_at: '2026-08-18T10:00:00Z'
      }
    ]
  ]);

  constructor(
    private port: number = 3003,
    private eventBus: EventBus = globalEventBus,
    private authnUrl: string = process.env.AUTHN_URL || 'http://localhost:3001',
    private authzUrl: string = process.env.AUTHZ_URL || 'http://127.0.0.1:3002'
  ) {}

  /**
   * The User Profile API trusts no header by itself. Every request needs a bearer token that
   * AuthN verifies; every write also needs a PERMITTED decision from AuthZ for the caller on
   * the target profile. Returns null when the request may proceed, or the error to send.
   */
  private async guard(
    req: IncomingMessage,
    method: string,
    profileUserId: string
  ): Promise<{ status: number; error: { code: string; message: string } } | null> {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : '';
    if (!token) {
      return {
        status: 401,
        error: { code: 'UNAUTHENTICATED', message: 'Authentication token is required to access user profile' }
      };
    }

    try {
      const verified = await fetch(`${this.authnUrl}/auth/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
        signal: AbortSignal.timeout(5_000)
      });
      if (verified.status !== 200) {
        return { status: 401, error: { code: 'INVALID_TOKEN', message: 'Invalid, expired or revoked token' } };
      }
    } catch {
      return { status: 503, error: { code: 'AUTHN_UNAVAILABLE', message: 'The AuthN service could not be reached' } };
    }

    if (method === 'GET') {
      return null;
    }

    const action = method === 'DELETE' ? 'DELETE' : 'UPDATE';
    try {
      const decision = await fetch(`${this.authzUrl}/authz/check-permission`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action, resource: 'UserProfile', resource_owner_id: profileUserId }),
        signal: AbortSignal.timeout(5_000)
      });
      const body = (await decision.json().catch(() => ({}))) as { decision?: string; reason?: string };
      if (decision.status === 200 && body.decision === 'PERMITTED') {
        return null;
      }
      if (decision.status === 403) {
        return {
          status: 403,
          error: { code: 'FORBIDDEN', message: body.reason || `AuthZ denied ${action} on profile ${profileUserId}` }
        };
      }
      if (decision.status === 401) {
        return { status: 401, error: { code: 'INVALID_TOKEN', message: 'AuthZ rejected the bearer token' } };
      }
      return { status: 503, error: { code: 'AUTHZ_UNAVAILABLE', message: `AuthZ answered ${decision.status}` } };
    } catch {
      return { status: 503, error: { code: 'AUTHZ_UNAVAILABLE', message: 'The AuthZ service could not be reached' } };
    }
  }

  reset(): void {
    this.profiles = new Map<string, UserProfileRecord>([
      [
        'usr_alice_123',
        {
          user_id: 'usr_alice_123',
          name: 'Alice Smith',
          email: 'alice@example.com',
          avatar_url: 'https://avatars.example.com/alice.png',
          phone_number: '+44 20 7946 0912',
          preferences: {
            locale: 'en-GB',
            theme: 'dark',
            email_notifications: true
          },
          created_at: '2026-01-15T09:00:00Z',
          updated_at: '2026-08-18T10:00:00Z'
        }
      ],
      [
        'usr_bob_456',
        {
          user_id: 'usr_bob_456',
          name: 'Bob Jones',
          email: 'bob@example.com',
          avatar_url: 'https://avatars.example.com/bob.png',
          preferences: {
            locale: 'en-GB',
            theme: 'light',
            email_notifications: true
          },
          created_at: '2026-02-10T11:00:00Z',
          updated_at: '2026-08-18T10:00:00Z'
        }
      ]
    ]);
  }

  async start(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server = createServer(async (req, res) => {
        try {
          const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
          const path = url.pathname;
          const method = req.method || 'GET';

          if (method === 'OPTIONS') {
            return sendCorsPreflight(res);
          }

          // 1. Swagger UI documentation endpoint
          if (path === '/docs' && method === 'GET') {
            const specContent = readFileSync(join(process.cwd(), 'specs', 'userinfo-api_v1.yaml'), 'utf-8');
            const html = renderSwaggerUiHtml('User Profile API', specContent);
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            return res.end(html);
          }

          // 2. Profile endpoints: /profiles/:user_id
          const profileMatch = path.match(/^\/profiles\/([^/]+)$/);
          if (profileMatch) {
            const userId = decodeURIComponent(profileMatch[1]);

            if (['GET', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
              const refusal = await this.guard(req, method, userId);
              if (refusal) {
                return sendJson(res, refusal.status, refusal.error);
              }
            }

            // GET /profiles/:user_id
            if (method === 'GET') {
              const profile = this.profiles.get(userId);
              if (!profile) {
                return sendJson(res, 404, {
                  code: 'PROFILE_NOT_FOUND',
                  message: `The requested profile for user ID ${userId} could not be found`
                });
              }
              return sendJson(res, 200, profile);
            }

            // PUT /profiles/:user_id
            if (method === 'PUT') {
              const body = await parseJsonBody(req);
              if (typeof body.name !== 'string' || body.name.trim().length === 0) {
                return sendJson(res, 400, {
                  error: 'Validation failed',
                  details: [{ field: 'name', message: 'Name is required' }]
                });
              }
              if (typeof body.email !== 'string' || body.email.trim().length === 0) {
                return sendJson(res, 400, {
                  error: 'Validation failed',
                  details: [{ field: 'email', message: 'Email is required' }]
                });
              }
              if (!EMAIL_REGEX.test(body.email.trim())) {
                return sendJson(res, 400, {
                  error: 'Validation failed',
                  details: [{ field: 'email', message: 'Value is not a valid email address' }]
                });
              }

              const existing = this.profiles.get(userId);
              if (!existing) {
                return sendJson(res, 404, {
                  code: 'PROFILE_NOT_FOUND',
                  message: `The requested profile for user ID ${userId} could not be found`
                });
              }

              const updatedProfile: UserProfileRecord = {
                user_id: userId,
                name: body.name,
                email: body.email,
                avatar_url: body.avatar_url ?? existing.avatar_url,
                phone_number: body.phone_number ?? existing.phone_number,
                preferences: {
                  locale: body.preferences?.locale ?? existing.preferences.locale,
                  theme: body.preferences?.theme ?? existing.preferences.theme,
                  email_notifications:
                    body.preferences?.email_notifications !== undefined
                      ? body.preferences.email_notifications
                      : existing.preferences.email_notifications
                },
                created_at: existing.created_at,
                updated_at: new Date().toISOString()
              };

              this.profiles.set(userId, updatedProfile);

              this.eventBus.publish('userinfo.events', 'ProfileUpdated', {
                event_id: `evt_prof_${Date.now()}`,
                user_id: userId,
                updated_fields: Object.keys(body),
                timestamp: updatedProfile.updated_at
              });

              return sendJson(res, 200, updatedProfile);
            }

            // PATCH /profiles/:user_id
            if (method === 'PATCH') {
              const body = await parseJsonBody(req);
              if (body.email !== undefined && (typeof body.email !== 'string' || !EMAIL_REGEX.test(body.email.trim()))) {
                return sendJson(res, 400, {
                  error: 'Validation failed',
                  details: [{ field: 'email', message: 'Value is not a valid email address' }]
                });
              }

              const existing = this.profiles.get(userId);
              if (!existing) {
                return sendJson(res, 404, {
                  code: 'PROFILE_NOT_FOUND',
                  message: `Profile ${userId} not found`
                });
              }

              const patchedProfile: UserProfileRecord = {
                ...existing,
                name: body.name !== undefined ? body.name : existing.name,
                email: body.email !== undefined ? body.email : existing.email,
                avatar_url: body.avatar_url !== undefined ? body.avatar_url : existing.avatar_url,
                phone_number: body.phone_number !== undefined ? body.phone_number : existing.phone_number,
                preferences: {
                  locale: body.preferences?.locale ?? existing.preferences.locale,
                  theme: body.preferences?.theme ?? existing.preferences.theme,
                  email_notifications:
                    body.preferences?.email_notifications !== undefined
                      ? body.preferences.email_notifications
                      : existing.preferences.email_notifications
                },
                updated_at: new Date().toISOString()
              };

              this.profiles.set(userId, patchedProfile);

              this.eventBus.publish('userinfo.events', 'ProfileUpdated', {
                event_id: `evt_prof_${Date.now()}`,
                user_id: userId,
                updated_fields: Object.keys(body),
                timestamp: patchedProfile.updated_at
              });

              return sendJson(res, 200, patchedProfile);
            }

            // DELETE /profiles/:user_id
            if (method === 'DELETE') {
              const existed = this.profiles.delete(userId);
              if (!existed) {
                return sendJson(res, 404, {
                  code: 'PROFILE_NOT_FOUND',
                  message: `Profile ${userId} not found`
                });
              }

              this.eventBus.publish('userinfo.events', 'ProfileDeleted', {
                event_id: `evt_prof_${Date.now()}`,
                user_id: userId,
                timestamp: new Date().toISOString()
              });

              res.writeHead(204);
              return res.end();
            }
          }

          sendJson(res, 404, { code: 'NOT_FOUND', message: 'Endpoint not found' });
        } catch (err) {
          handleRequestError(res, err);
        }
      });

      this.server.on('error', reject);
      this.server.listen(this.port, () => {
        resolve(this.port);
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        const srv = this.server;
        this.server = null;
        srv.close(() => resolve());
        srv.closeAllConnections?.();
      } else {
        resolve();
      }
    });
  }
}
