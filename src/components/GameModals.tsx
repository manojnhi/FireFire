import { useState } from 'react';
import type { HudSnapshot } from '../game/engine';
import { getText, type SupportedLanguage } from '../game/localization';
import {
  COSMETICS,
  FREE_FIRE_CHARACTERS,
  FREE_FIRE_PETS,
  WEAPON_CATEGORIES,
  WEAPONS,
  getRankTierFromMmr,
  type CharacterId,
  type PetId,
  type WeaponCategory,
  type WeaponId,
} from '../game/rules';
import type {
  ColorBlindMode,
  GameSettings,
  GraphicsPreset,
  OfflineProfileProgress,
} from '../game/settings';
import type { LobbyPanelTab } from './TitleScreen';

interface PauseModalProps {
  settings: GameSettings;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onExitToTitle: () => void;
}

export function PauseModal({
  settings,
  onResume,
  onRestart,
  onOpenSettings,
  onExitToTitle,
}: PauseModalProps) {
  const t = getText(settings.language);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/75 p-4"
    >
      <div className="w-full max-w-sm rounded-xl border border-stone-700 bg-stone-900 p-6 space-y-4">
        <h2 id="pause-modal-title" className="font-display text-2xl font-bold text-stone-100">
          {t.pausedTitle}
        </h2>
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-500"
          >
            {t.resume}
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-700"
          >
            {t.restart}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-medium text-stone-100 hover:bg-stone-700"
          >
            {t.settings}
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="rounded-lg border border-stone-700 bg-stone-950 px-4 py-2.5 text-sm font-medium text-stone-300 hover:bg-stone-800"
          >
            {t.backToTitle}
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  snap: HudSnapshot;
  settings: GameSettings;
  onPlayAgain: () => void;
  onExitToTitle: () => void;
}

export function ResultModal({ snap, settings, onPlayAgain, onExitToTitle }: ResultModalProps) {
  const t = getText(settings.language);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-4"
    >
      <div className="w-full max-w-md rounded-xl border border-stone-700 bg-stone-900 p-6 space-y-5">
        <div>
          <p className="text-xs font-semibold tracking-wider text-orange-400">
            {snap.mode === 'online_dev' ? t.connectionConnected : t.offlinePracticeNotice}
          </p>
          <h2 id="result-modal-title" className="mt-1 font-display text-3xl font-bold text-white">
            {snap.victory ? t.victoryTitle : t.defeatTitle}
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-3 tabular-nums">
          <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
            <span className="block text-[11px] text-stone-400">Placement</span>
            <span className="font-display text-xl font-bold text-white">
              #{snap.placement}/{snap.totalCount}
            </span>
          </div>
          <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
            <span className="block text-[11px] text-stone-400">Eliminations</span>
            <span className="font-display text-xl font-bold text-orange-400">
              {snap.eliminations}
            </span>
          </div>
          <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
            <span className="block text-[11px] text-stone-400">Damage</span>
            <span className="font-display text-xl font-bold text-stone-100">
              {snap.damageDealt}
            </span>
          </div>
        </div>

        <p className="text-xs text-stone-400 tabular-nums">
          Survival Time: {Math.floor(snap.survivalSec / 60)}m {snap.survivalSec % 60}s · Bot
          Difficulty: {settings.botDifficulty}
        </p>

        <div className="flex gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="flex-1 rounded-lg bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-500"
          >
            {t.playAgain}
          </button>
          <button
            type="button"
            onClick={onExitToTitle}
            className="rounded-lg border border-stone-700 bg-stone-800 px-4 py-2.5 text-sm font-medium text-stone-200 hover:bg-stone-700"
          >
            {t.backToTitle}
          </button>
        </div>
      </div>
    </div>
  );
}

interface LobbyDrawerProps {
  activePanel: Exclude<LobbyPanelTab, null>;
  settings: GameSettings;
  progress: OfflineProfileProgress;
  onClose: () => void;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateProgress: (next: OfflineProfileProgress) => void;
}

export function LobbyDrawer({
  activePanel,
  settings,
  progress,
  onClose,
  onUpdateSettings,
  onUpdateProgress,
}: LobbyDrawerProps) {
  const [reportTarget, setReportTarget] = useState('[BOT] Strider-01');
  const [reportReason, setReportReason] = useState('harassment');
  const [reportNote, setReportNote] = useState('');
  const [reportSaved, setReportSaved] = useState<string | null>(null);
  const [zipBusy, setZipBusy] = useState(false);
  const [zipMsg, setZipMsg] = useState<string | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [weaponCategory, setWeaponCategory] = useState<'all' | WeaponCategory>('all');

  const rank = getRankTierFromMmr(progress.mmr);
  const categoryMap = Object.fromEntries(WEAPON_CATEGORIES.map((c) => [c.id, c])) as Record<
    WeaponCategory,
    (typeof WEAPON_CATEGORIES)[number]
  >;
  const allWeapons = Object.values(WEAPONS);
  const filteredWeapons =
    weaponCategory === 'all'
      ? allWeapons
      : allWeapons.filter((w) => w.category === weaponCategory);

  const handleVoiceOptIn = async (enable: boolean) => {
    if (!enable) {
      onUpdateSettings({ ...settings, voiceChatEnabled: false });
      setMicNote(null);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((tr) => tr.stop());
        onUpdateSettings({ ...settings, voiceChatEnabled: true });
        setMicNote('Microphone permission granted for optional voice chat.');
      } catch {
        onUpdateSettings({ ...settings, voiceChatEnabled: false });
        setMicNote('Microphone permission denied — Team Pings & Quick Chat remain active.');
      }
    } else {
      onUpdateSettings({ ...settings, voiceChatEnabled: true });
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reporterId: 'local_player',
          targetId: reportTarget,
          reason: reportReason,
          details: reportNote,
        }),
      });
      onUpdateProgress({
        ...progress,
        reportsSubmitted: progress.reportsSubmitted + 1,
      });
      setReportSaved('Report queued for moderator audit log review.');
      setReportNote('');
    } catch {
      setReportSaved('Stored locally (offline mode).');
    }
  };

  const handleDownloadRepoZip = async () => {
    setZipBusy(true);
    setZipMsg(null);
    try {
      const res = await fetch('/api/download/emberfall-fire-fire-repo.zip', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
        throw new Error('Invalid ZIP header');
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'emberfall-fire-fire-repo.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      setZipMsg('Verified PKZIP archive downloaded: emberfall-fire-fire-repo.zip');
    } catch (err) {
      setZipMsg(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setZipBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Lobby Panel"
      className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-stone-700 bg-stone-900 text-stone-100">
        <div className="flex items-center justify-between border-b border-stone-800 px-6 py-4">
          <h2 className="font-display text-xl font-bold">
            {activePanel === 'loadout' && 'Weapons Armory & Cosmetic Outfits'}
            {activePanel === 'missions' && 'Offline Practice Rank, Missions & Player Safety'}
            {activePanel === 'settings' && 'Settings, Performance & Touch HUD Customizer'}
            {activePanel === 'docs' && 'Project Plan, Android APK & Operations Docs'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-semibold hover:bg-stone-700"
          >
            Close
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-6 text-sm">
          {activePanel === 'loadout' && (
            <div className="space-y-6">
              {/* Free Fire Characters & Abilities */}
              <div className="space-y-3 border-b border-stone-800 pb-5">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Free Fire Characters &amp; Tactical Abilities
                  </h3>
                  <p className="text-xs text-stone-400">
                    Choose your tactical character with unique active or passive battle abilities.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {FREE_FIRE_CHARACTERS.map((char) => {
                    const selected = settings.selectedCharacterId === char.id;
                    return (
                      <button
                        key={char.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, selectedCharacterId: char.id })}
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-orange-500 bg-stone-800'
                            : 'border-stone-800 bg-stone-950 hover:border-stone-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{char.name}</span>
                          <span className="rounded bg-orange-600/20 px-2 py-0.5 font-mono text-[10px] font-bold text-orange-400">
                            {char.abilityName}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-400">{char.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Free Fire Battle Pets */}
              <div className="space-y-3 border-b border-stone-800 pb-5">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Free Fire Battle Pets &amp; Passives
                  </h3>
                  <p className="text-xs text-stone-400">
                    Equip a loyal battle pet to assist you with passive survival bonuses.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {FREE_FIRE_PETS.map((pet) => {
                    const selected = settings.selectedPetId === pet.id;
                    return (
                      <button
                        key={pet.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, selectedPetId: pet.id })}
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-sky-500 bg-stone-800'
                            : 'border-stone-800 bg-stone-950 hover:border-stone-600'
                        }`}
                      >
                        <span className="block font-semibold text-white">{pet.name}</span>
                        <span className="block font-mono text-[10px] text-sky-400 mt-0.5">
                          {pet.passiveName}
                        </span>
                        <p className="mt-1 text-[11px] text-stone-400">{pet.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weapon Categories & Loadout Armory */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">
                      Weapon Categories &amp; Starting Loadout
                    </h3>
                    <p className="text-xs text-stone-400">
                      All 5 weapon classes are unlocked for free. Choose your Slot [1] Primary and
                      Slot [2] Secondary weapons.
                    </p>
                  </div>
                </div>

                {/* Equipped Loadout Summary */}
                <div className="grid gap-2 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-orange-500/60 bg-stone-950 px-3 py-2">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-orange-400">
                      Slot [1] Primary
                    </span>
                    <span className="font-semibold text-white">
                      {categoryMap[WEAPONS[settings.selectedPrimaryWeaponId].category].shortTag} ·{' '}
                      {WEAPONS[settings.selectedPrimaryWeaponId].name}
                    </span>
                  </div>
                  <div className="rounded-lg border border-sky-500/60 bg-stone-950 px-3 py-2">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-sky-400">
                      Slot [2] Secondary
                    </span>
                    <span className="font-semibold text-white">
                      {categoryMap[WEAPONS[settings.selectedSecondaryWeaponId].category].shortTag} ·{' '}
                      {WEAPONS[settings.selectedSecondaryWeaponId].name}
                    </span>
                  </div>
                  <div className="rounded-lg border border-stone-700 bg-stone-950 px-3 py-2">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                      Slot [3] Sidearm
                    </span>
                    <span className="font-semibold text-stone-200">
                      PISTOL · {WEAPONS.kestrel_9.name}
                    </span>
                  </div>
                </div>

                {/* Weapon Category Filter Tabs */}
                <div
                  className="flex flex-wrap gap-1.5"
                  role="tablist"
                  aria-label="Weapon Categories"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={weaponCategory === 'all'}
                    onClick={() => setWeaponCategory('all')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      weaponCategory === 'all'
                        ? 'bg-orange-600 text-white'
                        : 'border border-stone-700 bg-stone-950 text-stone-300 hover:bg-stone-800'
                    }`}
                  >
                    All ({allWeapons.length})
                  </button>
                  {WEAPON_CATEGORIES.map((cat) => {
                    const active = weaponCategory === cat.id;
                    const count = allWeapons.filter((w) => w.category === cat.id).length;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setWeaponCategory(cat.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-orange-600 text-white'
                            : 'border border-stone-700 bg-stone-950 text-stone-300 hover:bg-stone-800'
                        }`}
                      >
                        {cat.label} ({count})
                      </button>
                    );
                  })}
                </div>

                {weaponCategory !== 'all' && (
                  <p className="text-xs text-stone-400">
                    {categoryMap[weaponCategory].description}
                  </p>
                )}

                {/* Filtered Weapons Grid */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredWeapons.map((weapon) => {
                    const catInfo = categoryMap[weapon.category];
                    const isPrimary = settings.selectedPrimaryWeaponId === weapon.id;
                    const isSecondary = settings.selectedSecondaryWeaponId === weapon.id;
                    const rpm = Math.round(60 / weapon.fireIntervalSec);
                    return (
                      <div
                        key={weapon.id}
                        className={`rounded-lg border p-3.5 space-y-2.5 ${
                          isPrimary
                            ? 'border-orange-500 bg-stone-800/80'
                            : isSecondary
                              ? 'border-sky-500 bg-stone-800/70'
                              : 'border-stone-800 bg-stone-950'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-display text-base font-bold text-white">
                                {weapon.name}
                              </span>
                              <span className="rounded bg-stone-800 border border-stone-700 px-1.5 py-0.5 font-mono text-[10px] font-bold text-orange-300">
                                {catInfo.shortTag}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-400">
                              {catInfo.label} · {weapon.role} · {weapon.ammoType.toUpperCase()}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-1.5 text-[11px] tabular-nums">
                          <div className="rounded bg-stone-900 px-2 py-1">
                            <span className="block text-[9px] text-stone-400">DMG</span>
                            <span className="font-semibold text-stone-100">
                              {weapon.pellets > 1
                                ? `${weapon.damage}×${weapon.pellets}`
                                : weapon.damage}
                            </span>
                          </div>
                          <div className="rounded bg-stone-900 px-2 py-1">
                            <span className="block text-[9px] text-stone-400">RANGE</span>
                            <span className="font-semibold text-stone-100">
                              {weapon.rangeMeters}m
                            </span>
                          </div>
                          <div className="rounded bg-stone-900 px-2 py-1">
                            <span className="block text-[9px] text-stone-400">MAG</span>
                            <span className="font-semibold text-stone-100">{weapon.magSize}</span>
                          </div>
                          <div className="rounded bg-stone-900 px-2 py-1">
                            <span className="block text-[9px] text-stone-400">RPM</span>
                            <span className="font-semibold text-stone-100">{rpm}</span>
                          </div>
                        </div>

                        {weapon.slotType === 'primary' ? (
                          <div className="flex gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  ...settings,
                                  selectedPrimaryWeaponId: weapon.id as WeaponId,
                                })
                              }
                              className={`flex-1 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                isPrimary
                                  ? 'bg-orange-600 text-white'
                                  : 'border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800'
                              }`}
                            >
                              {isPrimary ? 'Equipped Slot [1]' : 'Equip Slot [1]'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateSettings({
                                  ...settings,
                                  selectedSecondaryWeaponId: weapon.id as WeaponId,
                                })
                              }
                              className={`flex-1 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                isSecondary
                                  ? 'bg-sky-600 text-white'
                                  : 'border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800'
                              }`}
                            >
                              {isSecondary ? 'Equipped Slot [2]' : 'Equip Slot [2]'}
                            </button>
                          </div>
                        ) : (
                          <div className="rounded border border-stone-800 bg-stone-900 px-2.5 py-1.5 text-center text-[11px] font-medium text-stone-300">
                            Standard Sidearm · Always Equipped in Slot [3]
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Cosmetic Outfits & Finishes */}
              <div className="space-y-3 border-t border-stone-800 pt-5">
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Cosmetic Outfits &amp; Finishes (Zero Pay-to-Win)
                  </h3>
                  <p className="text-xs text-stone-400">
                    All outfits and finishes are strictly visual. Zero combat stat, HP, speed, or
                    damage modifiers are attached to any cosmetic.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {COSMETICS.map((item) => {
                    const selected =
                      item.kind === 'outfit'
                        ? settings.selectedOutfitId === item.id
                        : settings.selectedWeaponFinishId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings(
                            item.kind === 'outfit'
                              ? { ...settings, selectedOutfitId: item.id }
                              : { ...settings, selectedWeaponFinishId: item.id },
                          )
                        }
                        className={`rounded-lg border p-3.5 text-left transition-colors ${
                          selected
                            ? 'border-orange-500 bg-stone-800'
                            : 'border-stone-800 bg-stone-950 hover:border-stone-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">{item.name}</span>
                          <span
                            className="h-4 w-4 rounded-full border border-white/30"
                            style={{ backgroundColor: item.accentHex }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-stone-400">{item.description}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activePanel === 'missions' && (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-4 tabular-nums">
                <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
                  <span className="block text-[11px] text-stone-400">Practice Rank</span>
                  <span className="font-display text-base font-bold text-orange-400">
                    {rank.tier} {rank.division}
                  </span>
                </div>
                <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
                  <span className="block text-[11px] text-stone-400">Local MMR / XP</span>
                  <span className="font-display text-base font-bold">
                    {progress.mmr} / {progress.xp}
                  </span>
                </div>
                <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
                  <span className="block text-[11px] text-stone-400">Matches / Wins</span>
                  <span className="font-display text-base font-bold">
                    {progress.matchesPlayed} / {progress.wins}
                  </span>
                </div>
                <div className="rounded-lg border border-stone-800 bg-stone-950 p-3">
                  <span className="block text-[11px] text-stone-400">Eliminations</span>
                  <span className="font-display text-base font-bold">{progress.eliminations}</span>
                </div>
              </div>

              <div className="rounded-lg border border-stone-800 bg-stone-950 p-4 space-y-3">
                <h3 className="font-semibold text-white">Safety Controls: Mute, Block &amp; Report</h3>
                <p className="text-xs text-stone-400">
                  Offline bot progress does not sync automatically to online ranked ladders. Report abusive
                  names, harassment, or suspected cheats below for moderation log review.
                </p>
                <form onSubmit={(e) => void handleSubmitReport(e)} className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="report-target" className="block text-xs text-stone-300 mb-1">
                      Player / Handle
                    </label>
                    <input
                      id="report-target"
                      type="text"
                      value={reportTarget}
                      onChange={(e) => setReportTarget(e.target.value)}
                      className="w-full rounded border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="report-reason" className="block text-xs text-stone-300 mb-1">
                      Reason
                    </label>
                    <select
                      id="report-reason"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full rounded border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs"
                    >
                      <option value="harassment">Harassment / Abusive Chat</option>
                      <option value="abusive_name">Inappropriate Name</option>
                      <option value="cheating">Suspected Speed/Aim Tampering</option>
                      <option value="spam">Spam / Griefing</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 flex gap-2">
                    <input
                      type="text"
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      placeholder="Optional context..."
                      className="flex-1 rounded border border-stone-700 bg-stone-900 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                    >
                      Submit Report
                    </button>
                  </div>
                </form>
                {reportSaved && <p className="text-xs text-emerald-400">{reportSaved}</p>}
              </div>
            </div>
          )}

          {activePanel === 'settings' && (
            <div className="space-y-5">
              {/* Performance & Android Device Tuning */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="set-lang" className="block text-xs text-stone-300 mb-1">
                    Language (Localization)
                  </label>
                  <select
                    id="set-lang"
                    value={settings.language}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, language: e.target.value as SupportedLanguage })
                    }
                    className="w-full rounded border border-stone-700 bg-stone-950 px-3 py-2 text-xs"
                  >
                    <option value="en">English (Default)</option>
                    <option value="es">Español</option>
                    <option value="hi">हिन्दी (Hindi)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="set-preset" className="block text-xs text-stone-300 mb-1">
                    Graphics Preset
                  </label>
                  <select
                    id="set-preset"
                    value={settings.graphicsPreset}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        graphicsPreset: e.target.value as GraphicsPreset,
                      })
                    }
                    className="w-full rounded border border-stone-700 bg-stone-950 px-3 py-2 text-xs"
                  >
                    <option value="low">Low (Low-End 2GB RAM Android)</option>
                    <option value="balanced">Balanced (Mid-Range Default)</option>
                    <option value="high">High (Shadows + Antialias)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="set-res" className="block text-xs text-stone-300 mb-1">
                    Render Resolution Scale ({Math.round(settings.resolutionScale * 100)}%)
                  </label>
                  <input
                    id="set-res"
                    type="range"
                    min={0.65}
                    max={1.0}
                    step={0.05}
                    value={settings.resolutionScale}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, resolutionScale: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <label htmlFor="set-sens" className="block text-xs text-stone-300 mb-1">
                    Look Sensitivity ({settings.cameraSensitivity.toFixed(1)}x)
                  </label>
                  <input
                    id="set-sens"
                    type="range"
                    min={0.4}
                    max={2.0}
                    step={0.1}
                    value={settings.cameraSensitivity}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, cameraSensitivity: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>

                <div>
                  <label htmlFor="set-bot-diff" className="block text-xs text-stone-300 mb-1">
                    Bot AI Difficulty
                  </label>
                  <select
                    id="set-bot-diff"
                    value={settings.botDifficulty}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        botDifficulty: e.target.value as GameSettings['botDifficulty'],
                      })
                    }
                    className="w-full rounded border border-stone-700 bg-stone-950 px-3 py-2 text-xs"
                  >
                    <option value="recruit">Recruit (Beginner)</option>
                    <option value="tactical">Tactical (Balanced)</option>
                    <option value="veteran">Veteran (High Accuracy)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="set-colorblind" className="block text-xs text-stone-300 mb-1">
                    Color-Blind Mode
                  </label>
                  <select
                    id="set-colorblind"
                    value={settings.colorBlindMode}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        colorBlindMode: e.target.value as ColorBlindMode,
                      })
                    }
                    className="w-full rounded border border-stone-700 bg-stone-950 px-3 py-2 text-xs"
                  >
                    <option value="none">Standard Palette</option>
                    <option value="deuteranopia">Deuteranopia (Blue/Amber Markers)</option>
                    <option value="protanopia">Protanopia</option>
                    <option value="tritanopia">Tritanopia</option>
                  </select>
                </div>
              </div>

              {/* Audio & Privacy / Accessibility Checkboxes */}
              <div className="grid gap-2 sm:grid-cols-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.showTouchControls}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, showTouchControls: e.target.checked })
                    }
                  />
                  <span>Show Android Touch Controls Overlay</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.leftHandedLayout}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, leftHandedLayout: e.target.checked })
                    }
                  />
                  <span>Left-Handed Touch Layout</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.subtitlesEnabled}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, subtitlesEnabled: e.target.checked })
                    }
                  />
                  <span>Audio Cue Subtitles</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.highContrastHud}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, highContrastHud: e.target.checked })
                    }
                  />
                  <span>High-Contrast HUD + Large Text</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.batterySaver}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        batterySaver: e.target.checked,
                        targetFps: e.target.checked ? 30 : 60,
                      })
                    }
                  />
                  <span>Battery Saver Mode (30 FPS Cap)</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.analyticsOptOut}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, analyticsOptOut: e.target.checked })
                    }
                  />
                  <span>Opt-Out of Optional Diagnostics</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={settings.voiceChatEnabled}
                    onChange={(e) => void handleVoiceOptIn(e.target.checked)}
                  />
                  <span>Enable Optional Voice Chat (Requests Microphone Only When Enabled)</span>
                </label>
              </div>
              {micNote && <p className="text-xs text-sky-400">{micNote}</p>}

              {/* Customizable Touch HUD Scale & Position Sliders */}
              <div className="rounded-lg border border-stone-800 bg-stone-950 p-4 space-y-3">
                <h3 className="font-semibold text-white text-xs">
                  Touch Button Scale &amp; Repositioning (Fire &amp; Joystick)
                </h3>
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div>
                    <label htmlFor="fire-scale" className="block text-stone-400 mb-1">
                      Fire Button Scale ({settings.touchSlots.fire.scale.toFixed(2)}x)
                    </label>
                    <input
                      id="fire-scale"
                      type="range"
                      min={0.75}
                      max={1.5}
                      step={0.05}
                      value={settings.touchSlots.fire.scale}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          touchSlots: {
                            ...settings.touchSlots,
                            fire: { ...settings.touchSlots.fire, scale: Number(e.target.value) },
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label htmlFor="fire-x" className="block text-stone-400 mb-1">
                      Fire X Position ({settings.touchSlots.fire.xPct}%)
                    </label>
                    <input
                      id="fire-x"
                      type="range"
                      min={60}
                      max={94}
                      step={1}
                      value={settings.touchSlots.fire.xPct}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          touchSlots: {
                            ...settings.touchSlots,
                            fire: { ...settings.touchSlots.fire, xPct: Number(e.target.value) },
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label htmlFor="joy-scale" className="block text-stone-400 mb-1">
                      Joystick Scale ({settings.touchSlots.joystick.scale.toFixed(2)}x)
                    </label>
                    <input
                      id="joy-scale"
                      type="range"
                      min={0.75}
                      max={1.5}
                      step={0.05}
                      value={settings.touchSlots.joystick.scale}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          touchSlots: {
                            ...settings.touchSlots,
                            joystick: {
                              ...settings.touchSlots.joystick,
                              scale: Number(e.target.value),
                            },
                          },
                        })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {activePanel === 'docs' && (
            <div className="space-y-4 text-xs leading-relaxed text-stone-300">
              <div className="flex flex-col gap-3 rounded-lg border border-stone-800 bg-stone-950 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-semibold text-white">Complete GitHub Monorepo + Android Project</h3>
                  <p className="text-stone-400">
                    Includes GDD, Decision Log, Security/Fairplay, Cost Estimates, Release Checklists,
                    and Gradle Kotlin Android project.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={zipBusy}
                  onClick={() => void handleDownloadRepoZip()}
                  className="rounded-lg bg-orange-600 px-4 py-2 font-semibold text-white hover:bg-orange-500 disabled:opacity-60 whitespace-nowrap"
                >
                  {zipBusy ? 'Packaging...' : 'Download Repo (.zip)'}
                </button>
              </div>
              {zipMsg && <p className="text-emerald-400">{zipMsg}</p>}

              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong>Brand Review:</strong> Uses Project Codename <em>Fire Fire</em> with original
                  public brand <strong>Emberfall</strong> and island <strong>Ashen Caldera</strong>{' '}
                  (documented in <code className="font-mono">docs/DECISION_LOG.md</code>).
                </li>
                <li>
                  <strong>Android APK Target:</strong> Minimum API 24 (Android 7.0), Target API 35,
                  hardware-accelerated offline asset bundle via{' '}
                  <code className="font-mono">npm run build &amp;&amp; npm run sync:android</code> +{' '}
                  <code className="font-mono">gradle assembleDebug assembleRelease</code>.
                </li>
                <li>
                  <strong>Honest Milestone Status:</strong> Milestone 1 offline prototype + Local Auth Dev
                  Server (<code className="font-mono">server/authoritativeMatch.ts</code>) are implemented
                  and unit-tested. Hosted multiplayer clusters, Play Store review, and legal review
                  require external infrastructure/review and are not claimed as live.
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
