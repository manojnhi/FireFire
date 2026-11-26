import test from 'node:test';
import assert from 'node:assert/strict';
import { AuthoritativeMatchServer } from './authoritativeMatch';

test('authoritative server issues verifiable expiring tokens and blocks impersonation names', () => {
  const srv = new AuthoritativeMatchServer('dev-test-secret');

  const blocked = srv.createGuestSession('Admin_Official');
  assert.equal(blocked.ok, false);

  const created = srv.createGuestSession('CalderaScout');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const verified = srv.verifyToken(created.session.token);
  assert.ok(verified);
  assert.equal(verified?.displayName, 'CalderaScout');
  assert.equal(srv.verifyToken(`${created.session.token}tamper`), null);
});

test('authoritative server rejects speed/teleport cheats and validates shots', () => {
  const srv = new AuthoritativeMatchServer('dev-test-secret');
  const created = srv.createGuestSession('RangerOne');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const actor = srv.joinOrReconnectActor(created.session);

  // Teleport 80m instantaneously -> rejected
  const cheatMove = srv.validateAndApplyMove(actor.id, 80, 0, 80, 0);
  assert.equal(cheatMove.accepted, false);

  // Normal step -> accepted
  const legitMove = srv.validateAndApplyMove(actor.id, 0, 0, 19, 0.2);
  assert.equal(legitMove.accepted, true);

  // Move within range of bot_strider_1 (-16, -22) incrementally or test range check
  const outOfRangeShot = srv.validateAndApplyShot(actor.id, 'bot_watcher_2', false);
  assert.equal(outOfRangeShot.accepted, true); // Basalt-47 range is 85m

  // Immediate back-to-back shot within cooldown -> rejected
  const rapidFire = srv.validateAndApplyShot(actor.id, 'bot_watcher_2', false);
  assert.equal(rapidFire.accepted, false);
});

test('reconnect preserves player state and reports log safely', () => {
  const srv = new AuthoritativeMatchServer('dev-test-secret');
  const created = srv.createGuestSession('AshRunner');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const actor = srv.joinOrReconnectActor(created.session);
  srv.markDisconnected(actor.id);
  assert.equal(actor.connected, false);

  const reconnected = srv.joinOrReconnectActor(created.session);
  assert.equal(reconnected.connected, true);
  assert.equal(reconnected.id, actor.id);

  const report = srv.submitReport(actor.id, 'bot_strider_1', 'abusive_behavior', 'Test report flow');
  assert.equal(report.status, 'pending');

  const rewards = srv.computeAuthoritativeRewards(created.session, 1, 3);
  assert.equal(rewards.combatAdvantageGranted, false);
  assert.ok(rewards.xpEarned > 0);
});
