import type { SupportedLanguage } from './localization';
import type { BotDifficulty, CharacterId, GameMode, PetId, WeaponId } from './rules';

export type GraphicsPreset = 'low' | 'balanced' | 'high';
export type ColorBlindMode = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';

export interface TouchControlSlot {
  xPct: number; // 0..100 from left (or mirrored in left-handed mode)
  yPct: number; // 0..100 from top
  scale: number; // 0.75..1.5
}

export interface GameSettings {
  language: SupportedLanguage;
  graphicsPreset: GraphicsPreset;
  resolutionScale: number; // 0.65..1.0
  targetFps: 30 | 60;
  batterySaver: boolean;
  cameraSensitivity: number; // 0.4..2.0
  adsSensitivity: number; // 0.3..1.5
  showTouchControls: boolean;
  leftHandedLayout: boolean;
  touchSlots: {
    joystick: TouchControlSlot;
    fire: TouchControlSlot;
    ads: TouchControlSlot;
    jump: TouchControlSlot;
    crouch: TouchControlSlot;
    reload: TouchControlSlot;
    interact: TouchControlSlot;
  };
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceVolume: number; // 0..1
  voiceChatEnabled: boolean; // Explicit opt-in before requesting mic
  mutedAll: boolean;
  subtitlesEnabled: boolean;
  colorBlindMode: ColorBlindMode;
  highContrastHud: boolean;
  largeHudText: boolean;
  simplifiedControls: boolean;
  analyticsOptOut: boolean;
  botDifficulty: BotDifficulty;
  selectedOutfitId: string;
  selectedWeaponFinishId: string;
  selectedPrimaryWeaponId: WeaponId;
  selectedSecondaryWeaponId: WeaponId;
  selectedCharacterId: CharacterId;
  selectedPetId: PetId;
  lastMode: GameMode;
}

export interface OfflineProfileProgress {
  matchesPlayed: number;
  wins: number;
  eliminations: number;
  xp: number;
  mmr: number;
  unlockedCosmetics: string[];
  missionsCompleted: string[];
  blockedIds: string[];
  mutedIds: string[];
  reportsSubmitted: number;
}

const SETTINGS_KEY = 'emberfall_settings_v1';
const PROGRESS_KEY = 'emberfall_offline_progress_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  language: 'en',
  graphicsPreset: 'balanced',
  resolutionScale: 1.0,
  targetFps: 60,
  batterySaver: false,
  cameraSensitivity: 1.0,
  adsSensitivity: 0.7,
  showTouchControls: false,
  leftHandedLayout: false,
  touchSlots: {
    joystick: { xPct: 12, yPct: 76, scale: 1.0 },
    fire: { xPct: 86, yPct: 72, scale: 1.15 },
    ads: { xPct: 76, yPct: 60, scale: 0.95 },
    jump: { xPct: 89, yPct: 50, scale: 0.95 },
    crouch: { xPct: 76, yPct: 82, scale: 0.9 },
    reload: { xPct: 66, yPct: 76, scale: 0.9 },
    interact: { xPct: 50, yPct: 66, scale: 1.0 },
  },
  musicVolume: 0.35,
  sfxVolume: 0.75,
  voiceVolume: 0.7,
  voiceChatEnabled: false,
  mutedAll: false,
  subtitlesEnabled: true,
  colorBlindMode: 'none',
  highContrastHud: false,
  largeHudText: false,
  simplifiedControls: false,
  analyticsOptOut: true,
  botDifficulty: 'tactical',
  selectedOutfitId: 'outfit_ember_scout',
  selectedWeaponFinishId: 'finish_basalt_matte',
  selectedPrimaryWeaponId: 'basalt_47',
  selectedSecondaryWeaponId: 'cinder_12',
  selectedCharacterId: 'alira',
  selectedPetId: 'spirit_fox',
  lastMode: 'solo',
};

export const DEFAULT_OFFLINE_PROGRESS: OfflineProfileProgress = {
  matchesPlayed: 0,
  wins: 0,
  eliminations: 0,
  xp: 0,
  mmr: 1000,
  unlockedCosmetics: [
    'outfit_ember_scout',
    'outfit_cobalt_ridge',
    'finish_basalt_matte',
    'finish_cinder_stripe',
  ],
  missionsCompleted: [],
  blockedIds: [],
  mutedIds: [],
  reportsSubmitted: 0,
};

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, v));
}

export function loadGameSettings(): { settings: GameSettings; recoveredFromCorruption: boolean } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { settings: { ...DEFAULT_GAME_SETTINGS }, recoveredFromCorruption: false };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { settings: { ...DEFAULT_GAME_SETTINGS }, recoveredFromCorruption: false };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid settings object');
    }
    const merged: GameSettings = {
      ...DEFAULT_GAME_SETTINGS,
      ...parsed,
      resolutionScale: clampNum(parsed.resolutionScale, 0.65, 1.0, 1.0),
      cameraSensitivity: clampNum(parsed.cameraSensitivity, 0.3, 2.5, 1.0),
      adsSensitivity: clampNum(parsed.adsSensitivity, 0.2, 2.0, 0.7),
      musicVolume: clampNum(parsed.musicVolume, 0, 1, 0.35),
      sfxVolume: clampNum(parsed.sfxVolume, 0, 1, 0.75),
      voiceVolume: clampNum(parsed.voiceVolume, 0, 1, 0.7),
      targetFps: parsed.targetFps === 30 ? 30 : 60,
      selectedPrimaryWeaponId:
        parsed.selectedPrimaryWeaponId &&
        ['basalt_47', 'viper_x4', 'cinder_12', 'obsidian_sr'].includes(parsed.selectedPrimaryWeaponId)
          ? parsed.selectedPrimaryWeaponId
          : 'basalt_47',
      selectedSecondaryWeaponId:
        parsed.selectedSecondaryWeaponId &&
        ['basalt_47', 'viper_x4', 'cinder_12', 'obsidian_sr'].includes(parsed.selectedSecondaryWeaponId)
          ? parsed.selectedSecondaryWeaponId
          : 'cinder_12',
      touchSlots: {
        ...DEFAULT_GAME_SETTINGS.touchSlots,
        ...(parsed.touchSlots ?? {}),
      },
    };
    return { settings: merged, recoveredFromCorruption: false };
  } catch {
    // Graceful recovery from corrupted local storage
    try {
      window.localStorage.removeItem(SETTINGS_KEY);
    } catch {
      // Ignore
    }
    return { settings: { ...DEFAULT_GAME_SETTINGS }, recoveredFromCorruption: true };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or restricted — non-fatal
  }
}

export function loadOfflineProgress(): OfflineProfileProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_OFFLINE_PROGRESS };
  }
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_OFFLINE_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<OfflineProfileProgress>;
    return {
      ...DEFAULT_OFFLINE_PROGRESS,
      ...parsed,
      unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics)
        ? parsed.unlockedCosmetics
        : DEFAULT_OFFLINE_PROGRESS.unlockedCosmetics,
      missionsCompleted: Array.isArray(parsed.missionsCompleted) ? parsed.missionsCompleted : [],
      blockedIds: Array.isArray(parsed.blockedIds) ? parsed.blockedIds : [],
      mutedIds: Array.isArray(parsed.mutedIds) ? parsed.mutedIds : [],
    };
  } catch {
    return { ...DEFAULT_OFFLINE_PROGRESS };
  }
}

export function saveOfflineProgress(progress: OfflineProfileProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Storage full — ignore safely
  }
}
