import { Task, type ActivityActor } from 'hand-baked-screenplay-pattern';
import { CallAnApi } from '../abilities/CallAnApi.js';
import { HoldTokens } from '../abilities/HoldTokens.js';
import type { ActionVerb, ResourceName } from '../../sut/types.js';

export class CheckPermission extends Task {
  static forActionOnResource(action: ActionVerb, resource: ResourceName, resourceOwnerId?: string): CheckPermission {
    return new CheckPermission(`check permission for ${action} on ${resource}`, action, resource, resourceOwnerId);
  }

  static queryRoles(userId: string): CheckPermission {
    const task = new CheckPermission(`query assigned roles for user "${userId}"`, 'READ', 'UserRole');
    task.isRolesQuery = true;
    task.targetUserId = userId;
    return task;
  }

  static queryPermissionsCatalog(): CheckPermission {
    const task = new CheckPermission('query the AuthZ permissions catalog', 'READ', 'UserRole');
    task.isCatalogQuery = true;
    return task;
  }

  /** Sends the payload exactly as given, for requests the contract calls malformed. */
  static withRawPayload(payload: Record<string, unknown>): CheckPermission {
    const task = new CheckPermission('check permission with a raw payload', 'READ', 'UserRole');
    task.rawPayload = payload;
    return task;
  }

  private isRolesQuery: boolean = false;
  private isCatalogQuery: boolean = false;
  private targetUserId?: string;
  private rawPayload?: Record<string, unknown>;

  constructor(
    description: string,
    private readonly action: ActionVerb,
    private readonly resource: ResourceName,
    private readonly resourceOwnerId?: string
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

    if (this.isRolesQuery && this.targetUserId) {
      await api.sendRequest('GET', `http://localhost:3002/authz/roles/${encodeURIComponent(this.targetUserId)}`, undefined, headers);
      return;
    }

    if (this.isCatalogQuery) {
      await api.sendRequest('GET', 'http://localhost:3002/authz/permissions', undefined, headers);
      return;
    }

    if (this.rawPayload) {
      await api.sendRequest('POST', 'http://localhost:3002/authz/check-permission', this.rawPayload, headers);
      return;
    }

    // AuthZ takes the caller's identity from the bearer token and its own role records.
    // The actor states a user ID or role only when the scenario gives one, so AuthZ can
    // refuse a claim that does not match.
    const payload: Record<string, any> = {
      action: this.action,
      resource: this.resource
    };
    if (tokens.userId) {
      payload.user_id = tokens.userId;
    }
    if (tokens.role) {
      payload.role = tokens.role;
    }

    if (this.resourceOwnerId) {
      payload.resource_owner_id = this.resourceOwnerId;
    }

    await api.sendRequest('POST', 'http://localhost:3002/authz/check-permission', payload, headers);
  }
}
