import { Task, type ActivityActor } from 'hand-baked-screenplay-pattern';
import { CallAnApi } from '../abilities/CallAnApi.js';
import { HoldTokens } from '../abilities/HoldTokens.js';

export class RetrieveProfile extends Task {
  static forUser(userId: string, unauthenticated: boolean = false): RetrieveProfile {
    return new RetrieveProfile(`retrieve profile for user "${userId}"`, userId, unauthenticated);
  }

  constructor(
    description: string,
    private readonly userId: string,
    private readonly unauthenticated: boolean
  ) {
    super(description);
  }

  async performAs(actor: ActivityActor): Promise<void> {
    const api = actor.abilityTo(CallAnApi);
    const tokens = actor.abilityTo(HoldTokens);

    const headers: Record<string, string> = {};
    if (!this.unauthenticated && tokens.token) {
      headers.Authorization = `Bearer ${tokens.token}`;
    }

    await api.sendRequest('GET', `http://localhost:3003/profiles/${encodeURIComponent(this.userId)}`, undefined, headers);
  }
}

export class ReplaceProfile extends Task {
  static withDetails(userId: string, name: string, email: string, theme: 'light' | 'dark' | 'system'): ReplaceProfile {
    return new ReplaceProfile(`replace profile for "${userId}" with name "${name}"`, userId, {
      name,
      email,
      preferences: { theme }
    });
  }

  static withRawPayload(userId: string, payload: any): ReplaceProfile {
    return new ReplaceProfile(`replace profile for "${userId}" with custom payload`, userId, payload);
  }

  constructor(
    description: string,
    private readonly userId: string,
    private readonly payload: any
  ) {
    super(description);
  }

  async performAs(actor: ActivityActor): Promise<void> {
    const api = actor.abilityTo(CallAnApi);
    const tokens = actor.abilityTo(HoldTokens);

    const headers: Record<string, string> = {};
    if (tokens.token) {
      headers.Authorization = `Bearer ${tokens.token}`;
    }

    await api.sendRequest('PUT', `http://localhost:3003/profiles/${encodeURIComponent(this.userId)}`, this.payload, headers);
  }
}

export class PatchProfile extends Task {
  static withPreferences(userId: string, theme: 'light' | 'dark' | 'system', emailNotifications: boolean): PatchProfile {
    return new PatchProfile(`patch profile preferences for "${userId}"`, userId, {
      preferences: { theme, email_notifications: emailNotifications }
    });
  }

  static withRawPayload(userId: string, payload: Record<string, unknown>): PatchProfile {
    return new PatchProfile(`patch profile for "${userId}" with a raw payload`, userId, payload);
  }

  constructor(
    description: string,
    private readonly userId: string,
    private readonly patchPayload: any
  ) {
    super(description);
  }

  async performAs(actor: ActivityActor): Promise<void> {
    const api = actor.abilityTo(CallAnApi);
    const tokens = actor.abilityTo(HoldTokens);

    const headers: Record<string, string> = {};
    if (tokens.token) {
      headers.Authorization = `Bearer ${tokens.token}`;
    }

    await api.sendRequest('PATCH', `http://localhost:3003/profiles/${encodeURIComponent(this.userId)}`, this.patchPayload, headers);
  }
}

export class DeleteProfile extends Task {
  static forUser(userId: string): DeleteProfile {
    return new DeleteProfile(`delete profile for "${userId}"`, userId);
  }

  /** Sends only the given headers, for probing what the service accepts in place of a token. */
  static forUserWithOnlyHeaders(userId: string, headers: Record<string, string>): DeleteProfile {
    return new DeleteProfile(`delete profile for "${userId}" with only custom headers`, userId, headers);
  }

  constructor(
    description: string,
    private readonly userId: string,
    private readonly onlyHeaders?: Record<string, string>
  ) {
    super(description);
  }

  async performAs(actor: ActivityActor): Promise<void> {
    const api = actor.abilityTo(CallAnApi);
    const tokens = actor.abilityTo(HoldTokens);

    const headers: Record<string, string> = { ...(this.onlyHeaders ?? {}) };
    if (!this.onlyHeaders && tokens.token) {
      headers.Authorization = `Bearer ${tokens.token}`;
    }

    await api.sendRequest('DELETE', `http://localhost:3003/profiles/${encodeURIComponent(this.userId)}`, undefined, headers);
  }
}

export class DiscoverKeys extends Task {
  static from(endpoint: string): DiscoverKeys {
    return new DiscoverKeys(`discover JWKS public verification keys from "${endpoint}"`, endpoint);
  }

  static fromJwks(): DiscoverKeys {
    return DiscoverKeys.from('/.well-known/jwks.json');
  }

  constructor(
    description: string,
    private readonly endpoint: string = '/.well-known/jwks.json'
  ) {
    super(description);
  }

  async performAs(actor: ActivityActor): Promise<void> {
    const api = actor.abilityTo(CallAnApi);
    const target = this.endpoint.startsWith('http')
      ? this.endpoint
      : `http://localhost:3001${this.endpoint.startsWith('/') ? '' : '/'}${this.endpoint}`;
    await api.sendRequest('GET', target);
  }
}
