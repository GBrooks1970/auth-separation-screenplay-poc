// Negative controls for scenario isolation (POC-CAND-07): reset() must leave no actor state behind.
// Run with `node --import tsx --test`, as `npm run test:unit` and step 0 of `verify` do.
import assert from 'node:assert/strict';
import test from 'node:test';
import { stageManager } from '../../src/support/stage.ts';
import { HoldTokens } from '../../src/screenplay/abilities/HoldTokens.ts';
import { CallAnApi } from '../../src/screenplay/abilities/CallAnApi.ts';

test('reset removes held access and refresh tokens and keeps the default identity', async () => {
  stageManager.actorNamed('Alice').abilityTo(HoldTokens).set({ token: 'stale-access', refreshToken: 'stale-refresh' });

  await stageManager.reset();

  const tokens = stageManager.actorNamed('Alice').abilityTo(HoldTokens);
  assert.equal(tokens.token, undefined);
  assert.equal(tokens.refreshToken, undefined);
  assert.equal(tokens.userId, 'usr_alice_123');
  assert.equal(tokens.username, 'alice@example.com');
  assert.equal(tokens.role, 'SecurityAdmin');
});

test('reset removes the last API response', async () => {
  // No server runs here, so plant the response a request would have recorded.
  stageManager.actorNamed('Bob').abilityTo(CallAnApi).lastResponse = { status: 200, body: {}, headers: {} };

  await stageManager.reset();

  assert.throws(() => stageManager.actorNamed('Bob').abilityTo(CallAnApi).getLastResponse(), /No response recorded/);
});

test('reset removes pending credentials', async () => {
  // src/steps/authn.steps.ts stores the credentials a scenario will log in with on the actor.
  stageManager.actorNamed('Bob').pendingCredentials = { username: 'bob@example.com', password: 'wrong' };

  await stageManager.reset();

  assert.equal(stageManager.actorNamed('Bob').pendingCredentials, undefined);
});

test('reset puts the spotlight back on Alice', async () => {
  stageManager.actorNamed('Bob');

  await stageManager.reset();

  assert.equal(stageManager.theActorInTheSpotlight().name, 'Alice');
});
