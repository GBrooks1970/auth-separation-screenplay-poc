import { Given, When, Then } from '@cucumber/cucumber';
import assert from 'node:assert/strict';
import { stageManager } from '../support/stage.js';
import { AuthenticateWith } from '../screenplay/tasks/AuthenticateWith.js';
import { CheckPermission } from '../screenplay/tasks/CheckPermission.js';
import { ReplaceProfile, RetrieveProfile } from '../screenplay/tasks/ManageProfile.js';
import { TheLastResponse } from '../screenplay/questions/TheLastResponse.js';
import { TheAccessDecision } from '../screenplay/questions/TheAccessDecision.js';
import { TheEmittedEvents } from '../screenplay/questions/TheEmittedEvents.js';
import { HoldTokens } from '../screenplay/abilities/HoldTokens.js';
import type { DomainEvent } from '../sut/types.js';

Given('{word} authenticates with valid credentials', async function (actorName: string) {
  const actor = stageManager.actorNamed(actorName);
  const username = actor.abilityTo(HoldTokens).username || 'alice@example.com';
  await actor.attemptsTo(AuthenticateWith.credentials(username, 'Password123!'));
});

When('the AuthN API issues a signed JWT token', function () {
  // Action completed in Given
});

Then('an asynchronous event {string} should be published to {string}', async function (eventName: string, channel: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const event = await actor.answer(TheEmittedEvents.named(eventName, channel as DomainEvent['channel']));
  assert.ok(event, `Expected event "${eventName}" on channel "${channel}"`);
});

Then('the event payload should contain user ID {string} and username {string}', async function (expectedUserId: string, expectedUsername: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const event = await actor.answer(TheEmittedEvents.named('UserAuthenticated', 'authn.events'));
  assert.ok(event, 'Expected UserAuthenticated event');
  assert.equal(event.payload.user_id, expectedUserId);
  assert.equal(event.payload.username, expectedUsername);
});

Given('{word} evaluates an access decision for user {string} with role {string}', function (actorName: string, userId: string, role: string) {
  const actor = stageManager.actorNamed(actorName);
  const token = stageManager.sut.authn.createActiveJwt(userId, `${actorName.toLowerCase()}@example.com`);
  actor.abilityTo(HoldTokens).set({ userId, role: role as any, token });
});

When('the AuthZ API processes the request for action {string} on resource {string}', async function (action: string, resource: string) {
  const actor = stageManager.theActorInTheSpotlight();
  await actor.attemptsTo(CheckPermission.forActionOnResource(action as any, resource as any));
});

Then('the event payload should record decision {string} and user ID {string}', async function (expectedDecision: string, expectedUserId: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const event = await actor.answer(TheEmittedEvents.named('AccessDecisionLogged', 'authz.events'));
  assert.ok(event, 'Expected AccessDecisionLogged event');
  assert.equal(event.payload.decision, expectedDecision);
  assert.equal(event.payload.user_id, expectedUserId);
});

Given('{word} updates her profile attributes', async function (actorName: string) {
  const actor = stageManager.actorNamed(actorName);
  const token = stageManager.sut.authn.createActiveJwt('usr_alice_123', 'alice@example.com');
  actor.abilityTo(HoldTokens).set({ userId: 'usr_alice_123', token });
});

When('the User Profile API persists the changes', async function () {
  const actor = stageManager.theActorInTheSpotlight();
  await actor.attemptsTo(ReplaceProfile.withDetails('usr_alice_123', 'Alice Updated', 'alice.up@example.com', 'dark'));
});

Then('the event payload should record user ID {string} and list updated fields', async function (expectedUserId: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const event = await actor.answer(TheEmittedEvents.named('ProfileUpdated', 'userinfo.events'));
  assert.ok(event, 'Expected ProfileUpdated event');
  assert.equal(event.payload.user_id, expectedUserId);
  assert.ok(Array.isArray(event.payload.updated_fields));
});

// End-to-end multi-service flow
Given('{word} signs in with username {string} and password {string}', async function (actorName: string, username: string, password: string) {
  const actor = stageManager.actorNamed(actorName);
  await actor.attemptsTo(AuthenticateWith.credentials(username, password));
});

When('{word} receives a valid JWT token from AuthN API', function (_pronoun: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const tokens = actor.abilityTo(HoldTokens);
  assert.ok(tokens.token, 'Expected active token on actor');
});

When('{word} receives a valid JWT token for user {string}', function (_pronoun: string, userId: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const tokens = actor.abilityTo(HoldTokens);
  assert.ok(tokens.token, 'Expected active token on actor');
  assert.equal(tokens.userId, userId);
});

When('{word} checks authorisation with AuthZ API to update her profile', async function (_pronoun: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const tokens = actor.abilityTo(HoldTokens);
  await actor.attemptsTo(CheckPermission.forActionOnResource('UPDATE', 'UserProfile', tokens.userId));
});

Then('the AuthZ API should confirm decision {string}', async function (expectedDecision: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const event = await actor.answer(TheEmittedEvents.named('AccessDecisionLogged', 'authz.events'));
  assert.ok(event, 'Expected AccessDecisionLogged event');
  assert.equal(event.payload.decision, expectedDecision);
});

When('{word} submits profile updates to the User Profile API with her bearer token', async function (_pronoun: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const tokens = actor.abilityTo(HoldTokens);
  await actor.attemptsTo(ReplaceProfile.withDetails(tokens.userId || 'usr_alice_123', 'Alice E2E Updated', 'alice.e2e@example.com', 'dark'));
});

Then('the updated profile details should be persisted', async function () {
  const actor = stageManager.theActorInTheSpotlight();
  const tokens = actor.abilityTo(HoldTokens);
  await actor.attemptsTo(RetrieveProfile.forUser(tokens.userId || 'usr_alice_123'));
  const status = await actor.answer(TheLastResponse.statusCode());
  const body = await actor.answer(TheLastResponse.body());
  assert.equal(status, 200, `Expected the profile to read back with status 200, got ${status}`);
  assert.equal(body.name, 'Alice E2E Updated');
  assert.equal(body.email, 'alice.e2e@example.com');
});

Then('audit events for authentication, authorisation, and profile update should all be emitted', async function () {
  const actor = stageManager.theActorInTheSpotlight();
  const auditEvents = await actor.answer(TheEmittedEvents.onChannel('audit.events'));
  for (const sourceEvent of ['UserAuthenticated', 'AccessDecisionLogged', 'ProfileUpdated']) {
    const record = auditEvents.find(
      (event) =>
        event.name === 'AuditRecordLogged' &&
        event.payload.event_name === sourceEvent &&
        event.payload.actor_id === 'usr_alice_123'
    );
    assert.ok(record, `Expected an AuditRecordLogged record for ${sourceEvent} with actor usr_alice_123`);
  }
});

When('{word} attempts to update Alice\'s profile {string} without permission', async function (_pronoun: string, aliceUserId: string) {
  const actor = stageManager.theActorInTheSpotlight();
  await actor.attemptsTo(CheckPermission.forActionOnResource('UPDATE', 'UserProfile', aliceUserId));
});

Then('the AuthZ evaluation should result in {string}', async function (expectedDecision: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const decision = await actor.answer(TheAccessDecision.outcome());
  assert.equal(decision, expectedDecision);
});

When(
  '{word} submits profile updates for {string} to the User Profile API with his bearer token',
  async function (_pronoun: string, profileUserId: string) {
    const actor = stageManager.theActorInTheSpotlight();
    await actor.attemptsTo(ReplaceProfile.withDetails(profileUserId, 'Hacked by Bob', 'bob@example.com', 'light'));
  }
);

Then('the User Profile API should reject the request with status {int}', async function (expectedStatus: number) {
  const actor = stageManager.theActorInTheSpotlight();
  const status = await actor.answer(TheLastResponse.statusCode());
  assert.equal(status, expectedStatus, `Expected the User Profile API to answer ${expectedStatus}, got ${status}`);
});

Then('the profile of {string} should still have name {string}', async function (profileUserId: string, expectedName: string) {
  const actor = stageManager.theActorInTheSpotlight();
  await actor.attemptsTo(RetrieveProfile.forUser(profileUserId));
  const status = await actor.answer(TheLastResponse.statusCode());
  const body = await actor.answer(TheLastResponse.body());
  assert.equal(status, 200, `Expected the profile to read back with status 200, got ${status}`);
  assert.equal(body.name, expectedName);
});

Then("the event's updated fields should be exactly {string}", async function (expected: string) {
  const actor = stageManager.theActorInTheSpotlight();
  const event = await actor.answer(TheEmittedEvents.named('ProfileUpdated', 'userinfo.events'));
  assert.ok(event, 'Expected ProfileUpdated event');
  assert.deepEqual(event.payload.updated_fields, expected.split(',').map((field) => field.trim()));
});
