export type GameMode = 'tutorial' | 'solo' | 'duo' | 'squad' | 'online_dev';
export type BotDifficulty = 'recruit' | 'tactical' | 'veteran';
export type BotArchetype = 'strider' | 'watcher' | 'bastion';

export type WeaponCategory = 'assault' | 'smg' | 'shotgun' | 'sniper' | 'pistol';

export interface WeaponCategoryInfo {
  id: WeaponCategory;
  label: string;
  shortTag: string;
  description: string;
}

export const WEAPON_CATEGORIES: WeaponCategoryInfo[] = [
  {
    id: 'assault',
    label: 'Assault Rifles',
    shortTag: 'AR',
    description: 'Balanced mid-range automatic rifles for all-terrain engagements.',
  },
  {
    id: 'smg',
    label: 'SMGs',
    shortTag: 'SMG',
    description: 'High fire-rate close-quarters submachine guns with fast handling.',
  },
  {
    id: 'shotgun',
    label: 'Shotguns',
    shortTag: 'SG',
    description: 'Multi-pellet trench breachers built for building & cover fights.',
  },
  {
    id: 'sniper',
    label: 'Sniper Rifles',
    shortTag: 'SR',
    description: 'High-velocity long-range marksman rifles with 2.0x headshot multiplier.',
  },
  {
    id: 'pistol',
    label: 'Pistols',
    shortTag: 'PISTOL',
    description: 'Reliable sidearm carried in Slot [3] for emergency swaps.',
  },
];

export type WeaponId =
  | 'kestrel_9'
  | 'viper_x4'
  | 'basalt_47'
  | 'cinder_12'
  | 'obsidian_sr';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  role: string;
  slotType: 'primary' | 'sidearm';
  damage: number;
  headshotMult: number;
  fireIntervalSec: number;
  magSize: number;
  reloadSec: number;
  rangeMeters: number;
  spreadRad: number;
  adsSpreadMult: number;
  pellets: number;
  adsFov: number;
  ammoType: '9mm' | '762' | '12g' | '308';
  colorHex: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  kestrel_9: {
    id: 'kestrel_9',
    name: 'Kestrel-9',
    category: 'pistol',
    role: 'Sidearm Pistol',
    slotType: 'sidearm',
    damage: 21,
    headshotMult: 1.75,
    fireIntervalSec: 0.24,
    magSize: 15,
    reloadSec: 1.35,
    rangeMeters: 48,
    spreadRad: 0.016,
    adsSpreadMult: 0.4,
    pellets: 1,
    adsFov: 56,
    ammoType: '9mm',
    colorHex: 0x3b82f6,
  },
  viper_x4: {
    id: 'viper_x4',
    name: 'Viper-X4',
    category: 'smg',
    role: 'Tactical SMG',
    slotType: 'primary',
    damage: 16,
    headshotMult: 1.5,
    fireIntervalSec: 0.095,
    magSize: 30,
    reloadSec: 1.65,
    rangeMeters: 42,
    spreadRad: 0.028,
    adsSpreadMult: 0.52,
    pellets: 1,
    adsFov: 54,
    ammoType: '9mm',
    colorHex: 0x10b981,
  },
  basalt_47: {
    id: 'basalt_47',
    name: 'Basalt-47',
    category: 'assault',
    role: 'Assault Carbine',
    slotType: 'primary',
    damage: 27,
    headshotMult: 1.65,
    fireIntervalSec: 0.145,
    magSize: 30,
    reloadSec: 2.0,
    rangeMeters: 85,
    spreadRad: 0.019,
    adsSpreadMult: 0.35,
    pellets: 1,
    adsFov: 46,
    ammoType: '762',
    colorHex: 0xf59e0b,
  },
  cinder_12: {
    id: 'cinder_12',
    name: 'Cinder-12',
    category: 'shotgun',
    role: 'Trench Shotgun',
    slotType: 'primary',
    damage: 13,
    headshotMult: 1.35,
    fireIntervalSec: 0.72,
    magSize: 6,
    reloadSec: 2.25,
    rangeMeters: 24,
    spreadRad: 0.085,
    adsSpreadMult: 0.72,
    pellets: 6,
    adsFov: 58,
    ammoType: '12g',
    colorHex: 0xef4444,
  },
  obsidian_sr: {
    id: 'obsidian_sr',
    name: 'Obsidian-SR',
    category: 'sniper',
    role: 'Marksman Rifle',
    slotType: 'primary',
    damage: 64,
    headshotMult: 2.0,
    fireIntervalSec: 0.95,
    magSize: 5,
    reloadSec: 2.4,
    rangeMeters: 150,
    spreadRad: 0.008,
    adsSpreadMult: 0.12,
    pellets: 1,
    adsFov: 32,
    ammoType: '308',
    colorHex: 0xa855f7,
  },
};

export interface CosmeticItem {
  id: string;
  kind: 'outfit' | 'weapon_finish';
  name: string;
  description: string;
  primaryHex: string;
  accentHex: string;
  /** Enforces zero pay-to-win stats: always strictly cosmetic */
  combatModifiers: null;
}

export const COSMETICS: CosmeticItem[] = [
  {
    id: 'outfit_ember_scout',
    kind: 'outfit',
    name: 'Ember Scout',
    description: 'Volcanic ash rig with burnt-ochre trim (Cosmetic only).',
    primaryHex: '#292524',
    accentHex: '#ea580c',
    combatModifiers: null,
  },
  {
    id: 'outfit_cobalt_ridge',
    kind: 'outfit',
    name: 'Cobalt Ridge',
    description: 'Coastal patrol composite jacket (Cosmetic only).',
    primaryHex: '#1e293b',
    accentHex: '#0ea5e9',
    combatModifiers: null,
  },
  {
    id: 'outfit_sage_warden',
    kind: 'outfit',
    name: 'Sage Warden',
    description: 'Highland foliage patrol cloak (Cosmetic only).',
    primaryHex: '#1f2937',
    accentHex: '#10b981',
    combatModifiers: null,
  },
  {
    id: 'finish_basalt_matte',
    kind: 'weapon_finish',
    name: 'Basalt Matte',
    description: 'Standard dark volcanic parkerized coating.',
    primaryHex: '#334155',
    accentHex: '#94a3b8',
    combatModifiers: null,
  },
  {
    id: 'finish_cinder_stripe',
    kind: 'weapon_finish',
    name: 'Cinder Stripe',
    description: 'High-visibility orange range striping.',
    primaryHex: '#1c1917',
    accentHex: '#f97316',
    combatModifiers: null,
  },
];

export interface MapLandmark {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export const ASHEN_CALDERA_LANDMARKS: MapLandmark[] = [
  { id: 'relay', name: 'Signal Relay Tower', x: 0, z: -26, radius: 18 },
  { id: 'docks', name: 'Basalt Docks', x: -58, z: 54, radius: 22 },
  { id: 'quarry', name: 'Quarry Outpost', x: 56, z: -48, radius: 20 },
  { id: 'bazaar', name: 'Sunken Bazaar', x: -48, z: -38, radius: 20 },
  { id: 'ridge', name: 'Caldera Ridge', x: 52, z: 48, radius: 22 },
];

export interface ZonePhase {
  phase: number;
  waitSec: number;
  shrinkSec: number;
  targetRadius: number;
  damagePerSec: number;
}

export const SAFE_ZONE_PHASES: ZonePhase[] = [
  { phase: 1, waitSec: 25, shrinkSec: 22, targetRadius: 72, damagePerSec: 2 },
  { phase: 2, waitSec: 20, shrinkSec: 20, targetRadius: 46, damagePerSec: 4 },
  { phase: 3, waitSec: 18, shrinkSec: 18, targetRadius: 24, damagePerSec: 7 },
  { phase: 4, waitSec: 14, shrinkSec: 16, targetRadius: 8, damagePerSec: 12 },
];

export interface ZoneRuntimeState {
  phaseIndex: number; // 0-based
  stage: 'waiting' | 'shrinking' | 'final';
  timerSec: number;
  currentCenterX: number;
  currentCenterZ: number;
  currentRadius: number;
  nextCenterX: number;
  nextCenterZ: number;
  nextRadius: number;
  damagePerSec: number;
}

export function createInitialZoneState(
  startRadius = 104,
  nextCenterX = 4,
  nextCenterZ = -10,
): ZoneRuntimeState {
  const first = SAFE_ZONE_PHASES[0];
  return {
    phaseIndex: 0,
    stage: 'waiting',
    timerSec: first.waitSec,
    currentCenterX: 0,
    currentCenterZ: 0,
    currentRadius: startRadius,
    nextCenterX,
    nextCenterZ,
    nextRadius: first.targetRadius,
    damagePerSec: first.damagePerSec,
  };
}

export function advanceZoneState(state: ZoneRuntimeState, dt: number): ZoneRuntimeState {
  if (state.stage === 'final') return state;

  const phase = SAFE_ZONE_PHASES[state.phaseIndex];
  if (!phase) {
    return { ...state, stage: 'final', timerSec: 0 };
  }

  let next = { ...state };
  next.timerSec -= dt;

  if (next.stage === 'waiting') {
    if (next.timerSec <= 0) {
      next.stage = 'shrinking';
      next.timerSec = phase.shrinkSec;
    }
    return next;
  }

  // Shrinking smoothly toward nextCenter and nextRadius
  const remainingFraction = Math.max(0, next.timerSec / Math.max(0.01, phase.shrinkSec));
  const stepAlpha = Math.min(1, dt / Math.max(dt, next.timerSec + dt));
  next.currentCenterX += (next.nextCenterX - next.currentCenterX) * stepAlpha;
  next.currentCenterZ += (next.nextCenterZ - next.currentCenterZ) * stepAlpha;
  next.currentRadius += (next.nextRadius - next.currentRadius) * stepAlpha;

  if (remainingFraction <= 0 || next.timerSec <= 0) {
    next.currentCenterX = next.nextCenterX;
    next.currentCenterZ = next.nextCenterZ;
    next.currentRadius = next.nextRadius;
    const nextPhaseIndex = next.phaseIndex + 1;
    const upcoming = SAFE_ZONE_PHASES[nextPhaseIndex];
    if (!upcoming) {
      next.stage = 'final';
      next.timerSec = 0;
    } else {
      next.phaseIndex = nextPhaseIndex;
      next.stage = 'waiting';
      next.timerSec = upcoming.waitSec;
      next.nextRadius = upcoming.targetRadius;
      next.damagePerSec = upcoming.damagePerSec;
    }
  }
  return next;
}

export function isInsideSafeZone(x: number, z: number, zone: ZoneRuntimeState): boolean {
  const dx = x - zone.currentCenterX;
  const dz = z - zone.currentCenterZ;
  return dx * dx + dz * dz <= zone.currentRadius * zone.currentRadius;
}

export interface CombatantVitals {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  helmetTier: 0 | 1 | 2 | 3;
  vestTier: 0 | 1 | 2 | 3;
}

export interface HitCalculationInput {
  weapon: WeaponSpec;
  distanceMeters: number;
  isHeadshot: boolean;
  target: CombatantVitals;
}

export interface HitCalculationResult {
  rawDamage: number;
  armorAbsorbed: number;
  hpDamage: number;
  nextTarget: CombatantVitals;
  eliminated: boolean;
}

export function calculateCombatHit(input: HitCalculationInput): HitCalculationResult {
  const falloffStart = input.weapon.rangeMeters * 0.55;
  const falloffFactor =
    input.distanceMeters <= falloffStart
      ? 1
      : Math.max(
          0.42,
          1 -
            ((input.distanceMeters - falloffStart) /
              Math.max(1, input.weapon.rangeMeters - falloffStart)) *
              0.58,
        );

  const headMult = input.isHeadshot ? input.weapon.headshotMult : 1.0;
  const rawDamage = Math.round(input.weapon.damage * headMult * falloffFactor);

  // Armor mitigation: helmet mitigates headshots, vest mitigates body shots
  const tier = input.isHeadshot ? input.target.helmetTier : input.target.vestTier;
  const mitigationPct = tier === 3 ? 0.5 : tier === 2 ? 0.38 : tier === 1 ? 0.25 : 0;

  let armorAbsorbed = 0;
  let nextArmor = input.target.armor;
  if (nextArmor > 0 && mitigationPct > 0) {
    armorAbsorbed = Math.min(nextArmor, Math.round(rawDamage * mitigationPct));
    nextArmor -= armorAbsorbed;
  }

  const hpDamage = Math.max(1, rawDamage - armorAbsorbed);
  const nextHp = Math.max(0, input.target.hp - hpDamage);

  return {
    rawDamage,
    armorAbsorbed,
    hpDamage,
    nextTarget: {
      ...input.target,
      hp: nextHp,
      armor: nextArmor,
    },
    eliminated: nextHp <= 0,
  };
}

export type CharacterId = 'alira' | 'kaelen' | 'andros' | 'chronos';
export interface CharacterSpec {
  id: CharacterId;
  name: string;
  abilityName: string;
  description: string;
  accentHex: string;
}
export const FREE_FIRE_CHARACTERS: CharacterSpec[] = [
  {
    id: 'alira',
    name: 'Alira',
    abilityName: 'Drop Beat (Regen Aura)',
    description: 'Continuous passive health regeneration aura during active combat.',
    accentHex: '#ea580c',
  },
  {
    id: 'kaelen',
    name: 'Kaelen',
    abilityName: 'Extreme Sprint',
    description: '+20% movement speed boost for fast tactical repositioning.',
    accentHex: '#0ea5e9',
  },
  {
    id: 'andros',
    name: 'Andros',
    abilityName: 'Armor Master',
    description: 'Reduces vest armor durability wear by 30% against enemy hits.',
    accentHex: '#10b981',
  },
  {
    id: 'chronos',
    name: 'Chronos',
    abilityName: 'Time Turner Dome',
    description: 'Deployable energy force field dome blocking incoming shots.',
    accentHex: '#a855f7',
  },
];

export type PetId = 'spirit_fox' | 'rockie' | 'mech_falcon';
export interface PetSpec {
  id: PetId;
  name: string;
  passiveName: string;
  description: string;
}
export const FREE_FIRE_PETS: PetSpec[] = [
  {
    id: 'spirit_fox',
    name: 'Spirit Fox',
    passiveName: 'Well Fed',
    description: 'Restores +12 extra HP whenever a medkit or bandage is used.',
  },
  {
    id: 'rockie',
    name: 'Rockie',
    passiveName: 'Stay Chill',
    description: 'Reduces skill recharge cooldowns by 15%.',
  },
  {
    id: 'mech_falcon',
    name: 'Mech Falcon',
    passiveName: 'Skyline Spier',
    description: 'Reveals airdrop supply locations and enemy radar pings on the minimap.',
  },
];

export interface BackpackInventory {
  backpackTier: 1 | 2 | 3;
  medkits: number;
  bandages: number;
  fragGrenades: number;
  smokeGrenades: number;
  glooWalls: number;
  tokens: number;
}

export function getBackpackSlotCap(tier: 1 | 2 | 3): number {
  return tier === 3 ? 14 : tier === 2 ? 10 : 6;
}

export function countConsumables(inv: BackpackInventory): number {
  return inv.medkits * 2 + inv.bandages + inv.fragGrenades + inv.smokeGrenades;
}

export function tryAddConsumable(
  inv: BackpackInventory,
  item: 'medkit' | 'bandage' | 'frag' | 'smoke',
): { ok: boolean; next: BackpackInventory } {
  const weight = item === 'medkit' ? 2 : 1;
  const cap = getBackpackSlotCap(inv.backpackTier);
  if (countConsumables(inv) + weight > cap) {
    return { ok: false, next: inv };
  }
  const next = { ...inv };
  if (item === 'medkit') next.medkits += 1;
  else if (item === 'bandage') next.bandages += 1;
  else if (item === 'frag') next.fragGrenades += 1;
  else next.smokeGrenades += 1;
  return { ok: true, next };
}

export interface RankTierInfo {
  tier: string;
  division: string;
  minMmr: number;
}

export function getRankTierFromMmr(mmr: number): RankTierInfo {
  if (mmr >= 2200) return { tier: 'Caldera Apex', division: 'I', minMmr: 2200 };
  if (mmr >= 1800) return { tier: 'Obsidian', division: mmr >= 2000 ? 'I' : 'II', minMmr: 1800 };
  if (mmr >= 1450) return { tier: 'Gold', division: mmr >= 1620 ? 'I' : 'II', minMmr: 1450 };
  if (mmr >= 1150) return { tier: 'Silver', division: mmr >= 1300 ? 'I' : 'II', minMmr: 1150 };
  return { tier: 'Bronze', division: mmr >= 1000 ? 'I' : 'II', minMmr: 0 };
}

export function calculateEloDelta(
  currentMmr: number,
  placement: number,
  totalParticipants: number,
  eliminations: number,
): number {
  const safeTotal = Math.max(2, totalParticipants);
  const placementRatio = 1 - (placement - 1) / (safeTotal - 1);
  const baseDelta = Math.round((placementRatio - 0.45) * 44);
  const elimBonus = Math.min(24, eliminations * 4);
  const next = Math.max(600, currentMmr + baseDelta + elimBonus);
  return next - currentMmr;
}

export interface MatchOutcomeCheckInput {
  playerTeamAlive: boolean;
  enemyTeamsAlive: number;
  mode: GameMode;
  tutorialCompleted: boolean;
}

export function evaluateMatchOutcome(
  input: MatchOutcomeCheckInput,
): 'ongoing' | 'victory' | 'defeat' {
  if (!input.playerTeamAlive) return 'defeat';
  if (input.mode === 'tutorial') {
    return input.tutorialCompleted ? 'victory' : 'ongoing';
  }
  if (input.enemyTeamsAlive <= 0) return 'victory';
  return 'ongoing';
}

export function getBotDifficultyProfile(difficulty: BotDifficulty): {
  aimAccuracy: number;
  reactionSec: number;
  strafeRate: number;
  damageScale: number;
} {
  switch (difficulty) {
    case 'recruit':
      return { aimAccuracy: 0.42, reactionSec: 0.72, strafeRate: 0.5, damageScale: 0.7 };
    case 'veteran':
      return { aimAccuracy: 0.82, reactionSec: 0.28, strafeRate: 1.25, damageScale: 1.05 };
    default:
      return { aimAccuracy: 0.64, reactionSec: 0.45, strafeRate: 0.9, damageScale: 0.9 };
  }
}
