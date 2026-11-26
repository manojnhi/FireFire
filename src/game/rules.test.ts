import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COSMETICS,
  WEAPON_CATEGORIES,
  WEAPONS,
  advanceZoneState,
  calculateCombatHit,
  calculateEloDelta,
  createInitialZoneState,
  evaluateMatchOutcome,
  getBackpackSlotCap,
  getRankTierFromMmr,
  isInsideSafeZone,
  tryAddConsumable,
} from './rules';

test('safe zone shrinks sequentially and checks boundary containment accurately', () => {
  let zone = createInitialZoneState(100, 0, 0);
  assert.equal(zone.stage, 'waiting');
  assert.equal(isInsideSafeZone(50, 0, zone), true);
  assert.equal(isInsideSafeZone(120, 0, zone), false);

  zone = advanceZoneState(zone, zone.timerSec + 0.1);
  assert.equal(zone.stage, 'shrinking');

  zone = advanceZoneState(zone, zone.timerSec + 0.1);
  assert.equal(zone.phaseIndex, 1);
  assert.equal(zone.currentRadius, 72);
  assert.equal(isInsideSafeZone(80, 0, zone), false);
});

test('armor and helmet mitigate damage proportionally without going negative', () => {
  const result = calculateCombatHit({
    weapon: WEAPONS.basalt_47,
    distanceMeters: 20,
    isHeadshot: true,
    target: {
      hp: 100,
      maxHp: 100,
      armor: 60,
      maxArmor: 100,
      helmetTier: 2,
      vestTier: 1,
    },
  });

  assert.ok(result.armorAbsorbed > 0);
  assert.ok(result.hpDamage < result.rawDamage);
  assert.equal(result.nextTarget.hp, 100 - result.hpDamage);
  assert.equal(result.nextTarget.armor, 60 - result.armorAbsorbed);
  assert.equal(result.eliminated, false);
});

test('backpack tier enforces consumable weight capacity', () => {
  let inv = {
    backpackTier: 1 as 1 | 2 | 3,
    medkits: 1,
    bandages: 2,
    fragGrenades: 1,
    smokeGrenades: 0,
    glooWalls: 2,
    tokens: 100,
  };
  assert.equal(getBackpackSlotCap(1), 6);
  const blockedMedkit = tryAddConsumable(inv, 'medkit');
  assert.equal(blockedMedkit.ok, false);

  const okSmoke = tryAddConsumable(inv, 'smoke');
  assert.equal(okSmoke.ok, true);

  inv = { ...okSmoke.next, backpackTier: 2 };
  const upgradedOk = tryAddConsumable(inv, 'medkit');
  assert.equal(upgradedOk.ok, true);
});

test('cosmetic items carry zero combat stat modifiers (no pay-to-win)', () => {
  for (const item of COSMETICS) {
    assert.equal(item.combatModifiers, null);
  }
});

test('match win conditions and MMR rank tiers compute deterministically', () => {
  assert.equal(
    evaluateMatchOutcome({
      playerTeamAlive: true,
      enemyTeamsAlive: 0,
      mode: 'solo',
      tutorialCompleted: false,
    }),
    'victory',
  );
  assert.equal(
    evaluateMatchOutcome({
      playerTeamAlive: false,
      enemyTeamsAlive: 4,
      mode: 'solo',
      tutorialCompleted: false,
    }),
    'defeat',
  );
  assert.equal(
    evaluateMatchOutcome({
      playerTeamAlive: true,
      enemyTeamsAlive: 2,
      mode: 'tutorial',
      tutorialCompleted: true,
    }),
    'victory',
  );

  const deltaWin = calculateEloDelta(1000, 1, 17, 5);
  assert.ok(deltaWin > 0);
  assert.equal(getRankTierFromMmr(1000 + deltaWin).tier, 'Bronze');
  assert.equal(getRankTierFromMmr(2250).tier, 'Caldera Apex');
});

test('every weapon maps to a defined weapon category with a shortTag', () => {
  const categoryIds = new Set(WEAPON_CATEGORIES.map((c) => c.id));
  assert.equal(WEAPON_CATEGORIES.length, 5);
  for (const weapon of Object.values(WEAPONS)) {
    assert.ok(categoryIds.has(weapon.category), `Missing category for ${weapon.id}`);
  }
  for (const cat of WEAPON_CATEGORIES) {
    assert.ok(cat.shortTag.length > 0);
    assert.ok(
      Object.values(WEAPONS).some((w) => w.category === cat.id),
      `No weapon found for category ${cat.id}`,
    );
  }
});
