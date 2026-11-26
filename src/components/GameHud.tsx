import { useEffect, useRef, useState } from 'react';
import type { HudSnapshot } from '../game/engine';
import { getText } from '../game/localization';
import { WEAPON_CATEGORIES, WEAPONS, type WeaponCategory } from '../game/rules';
import type { GameSettings } from '../game/settings';
import { MinimapCanvas } from './MinimapCanvas';

interface GameHudProps {
  snap: HudSnapshot;
  settings: GameSettings;
  onPause: () => void;
  onToggleMute: () => void;
  onPing: () => void;
  onSwitchSlot: (slot: 1 | 2 | 3) => void;
  onUseHeal: () => void;
  onThrowFrag: () => void;
  onDeployGlooWall: () => void;
  onInteract: () => void;
  onRevive: () => void;
}

function getCompassCardinal(yawRad: number): string {
  // yaw=0 faces -Z (North)
  const deg = (((-yawRad * 180) / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(deg / 45) % 8;
  return `${dirs[idx]} ${Math.round(deg)}°`;
}

export function GameHud({
  snap,
  settings,
  onPause,
  onToggleMute,
  onPing,
  onSwitchSlot,
  onUseHeal,
  onThrowFrag,
  onDeployGlooWall,
  onInteract,
  onRevive,
}: GameHudProps) {
  const t = getText(settings.language);
  const [ghostHp, setGhostHp] = useState(snap.hp);
  const lastHpRef = useRef(snap.hp);

  useEffect(() => {
    if (snap.hp < lastHpRef.current) {
      const id = window.setTimeout(() => setGhostHp(snap.hp), 320);
      lastHpRef.current = snap.hp;
      return () => window.clearTimeout(id);
    }
    setGhostHp(snap.hp);
    lastHpRef.current = snap.hp;
  }, [snap.hp]);

  const activeWeaponId = snap.slots[snap.activeSlot].weaponId;
  const activeSpec = activeWeaponId ? WEAPONS[activeWeaponId] : null;
  const textScale = settings.largeHudText ? 'text-sm' : 'text-xs';

  const zoneAccent =
    settings.colorBlindMode === 'deuteranopia' || settings.colorBlindMode === 'protanopia'
      ? '#38bdf8'
      : '#f97316';

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-10 select-none ${
        settings.highContrastHud ? 'high-contrast-mode' : ''
      }`}
    >
      {/* Low HP / Outside Zone Peripheral Vignette */}
      {(snap.isOutsideZone || snap.hp <= 28) && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            boxShadow: `inset 0 0 85px ${
              snap.isOutsideZone ? 'rgba(234, 88, 12, 0.42)' : 'rgba(220, 38, 38, 0.45)'
            }`,
          }}
        />
      )}

      {/* Exact Center Crosshair & Hit Marker */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        <svg viewBox="0 0 40 40" className={snap.isAds ? 'h-8 w-8' : 'h-10 w-10'}>
          <line x1="20" y1="6" x2="20" y2="14" stroke="#fafaf9" strokeWidth="2" />
          <line x1="20" y1="26" x2="20" y2="34" stroke="#fafaf9" strokeWidth="2" />
          <line x1="6" y1="20" x2="14" y2="20" stroke="#fafaf9" strokeWidth="2" />
          <line x1="26" y1="20" x2="34" y2="20" stroke="#fafaf9" strokeWidth="2" />
          <circle cx="20" cy="20" r="1.6" fill="#f97316" />
          {snap.hitMarkerTimer > 0 && (
            <g stroke={snap.hitMarkerHeadshot ? '#facc15' : '#ef4444'} strokeWidth="2.5">
              <line x1="12" y1="12" x2="17" y2="17" />
              <line x1="28" y1="12" x2="23" y2="17" />
              <line x1="12" y1="28" x2="17" y2="23" />
              <line x1="28" y1="28" x2="23" y2="23" />
            </g>
          )}
        </svg>
      </div>

      {/* TOP HUD BAR: Non-overlapping responsive left / center / right layout */}
      <div className="fixed inset-x-2 top-2 sm:inset-x-3 sm:top-3 flex items-start justify-between gap-2">
        {/* TOP-LEFT: Minimap + Alive/Elims + Zone Timer */}
        <div className="flex items-start gap-2 sm:gap-3 shrink-0">
          <MinimapCanvas snap={snap} highContrast={settings.highContrastHud} />

          <div
            data-hud="alive"
            className={`rounded-lg border border-stone-700/80 px-2.5 py-1.5 sm:px-3 sm:py-2 text-stone-100 ${textScale}`}
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.86)' }}
          >
            <div className="flex items-baseline gap-2.5 sm:gap-3 tabular-nums">
              <div>
                <span className="block text-[9px] sm:text-[10px] font-semibold tracking-wider text-stone-400">
                  {t.aliveLabel}
                </span>
                <span className="font-display text-lg sm:text-xl font-bold text-white">
                  {snap.aliveCount}
                </span>
              </div>
              <div>
                <span className="block text-[9px] sm:text-[10px] font-semibold tracking-wider text-stone-400">
                  {t.elimsLabel}
                </span>
                <span className="font-display text-lg sm:text-xl font-bold text-orange-400">
                  {snap.eliminations}
                </span>
              </div>
            </div>

            {snap.mode !== 'tutorial' && (
              <div className="mt-1 border-t border-stone-700/70 pt-1 tabular-nums">
                <span className="block text-[9px] sm:text-[10px] font-semibold text-stone-400">
                  {snap.zone.stage === 'shrinking' ? t.zoneShrinking : t.zoneHolding} · P
                  {snap.zone.phaseIndex + 1}
                </span>
                <span
                  className="font-mono text-xs sm:text-sm font-bold"
                  style={{ color: snap.zone.stage === 'shrinking' ? zoneAccent : '#e7e5e4' }}
                >
                  {Math.max(0, Math.ceil(snap.zone.timerSec))}s
                </span>
              </div>
            )}
          </div>
        </div>

        {/* TOP-CENTER (Desktop / Tablet): Compass, Objective / Tutorial Step & Audio Subtitles */}
        <div className="hidden md:flex flex-col items-center gap-1.5 max-w-md px-2">
          <div
            className="rounded-md border border-stone-700/80 px-3 py-1 font-mono text-xs font-semibold text-stone-100 tabular-nums whitespace-nowrap"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.85)' }}
          >
            {getCompassCardinal(snap.playerYaw)} ·{' '}
            {snap.mode === 'online_dev'
              ? `${t.connectionConnected} (${snap.wsLatencyMs}ms)`
              : t.offlinePracticeNotice}
          </div>

          {snap.isOutsideZone && (
            <div
              role="alert"
              className="rounded-md border border-orange-500 px-3 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: 'rgba(154, 52, 18, 0.92)' }}
            >
              {t.outsideZoneWarning}
            </div>
          )}

          {snap.mode === 'tutorial' && (
            <div
              className="rounded-md border border-sky-500/70 px-3 py-1.5 text-center text-xs font-medium text-sky-100"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
            >
              {snap.tutorialStep === 1 && t.tutorialStep1}
              {snap.tutorialStep === 2 &&
                `${t.tutorialStep2} (${snap.tutorialTargetKills}/2)`}
              {snap.tutorialStep === 3 && t.tutorialStep3}
              {snap.tutorialStep === 4 && t.tutorialComplete}
            </div>
          )}

          {snap.subtitleKey && (
            <div
              className="rounded px-2.5 py-0.5 text-[11px] font-medium text-amber-200"
              style={{ backgroundColor: 'rgba(12, 10, 9, 0.85)' }}
            >
              {snap.subtitleKey === 'gunshot' && t.subtitleGunshot}
              {snap.subtitleKey === 'footsteps' && t.subtitleFootsteps}
              {snap.subtitleKey === 'zone' && t.subtitleZoneAlarm}
              {snap.subtitleKey === 'supply' && t.subtitleSupplyDrop}
              {snap.subtitleKey === 'grenade' && t.subtitleGrenade}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Utility Buttons (Mute, Ping, Pause) + Kill Feed */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label={`${t.pingLabel} [Q]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onPing();
              }}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 text-stone-100 hover:bg-stone-800"
              style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L19 21L12 17L5 21L12 2Z" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={`${t.muteLabel} [M]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 text-stone-100 hover:bg-stone-800"
              style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                {settings.mutedAll ? (
                  <line x1="22" y1="9" x2="16" y2="15" />
                ) : (
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={`${t.pauseLabel} [Esc]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 text-stone-100 hover:bg-stone-800"
              style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>

          {/* Kill Feed */}
          <div className="space-y-1 text-right hidden sm:block">
            {snap.killFeed.map((ev) => (
              <div
                key={ev.id}
                className="rounded px-2.5 py-1 text-[11px] font-medium text-stone-100"
                style={{ backgroundColor: 'rgba(24, 22, 20, 0.8)' }}
              >
                <span className={ev.isPlayerKill ? 'text-orange-400 font-bold' : 'text-stone-200'}>
                  {ev.killer}
                </span>{' '}
                <span className="text-stone-400">[{ev.weaponName}]</span>{' '}
                <span className="text-stone-200">{ev.victim}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* MOBILE / COMPACT COMPASS + ALERTS ROW (Always positioned cleanly below top bar) */}
      <div className="md:hidden fixed inset-x-2 top-[104px] flex flex-col items-center gap-1 pointer-events-none">
        <div
          className="rounded-md border border-stone-700/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-stone-100 tabular-nums"
          style={{ backgroundColor: 'rgba(24, 22, 20, 0.85)' }}
        >
          {getCompassCardinal(snap.playerYaw)} ·{' '}
          {snap.mode === 'online_dev'
            ? `${t.connectionConnected} (${snap.wsLatencyMs}ms)`
            : t.offlinePracticeNotice}
        </div>
        {snap.isOutsideZone && (
          <div
            role="alert"
            className="rounded-md border border-orange-500 px-2.5 py-0.5 text-[11px] font-bold text-white"
            style={{ backgroundColor: 'rgba(154, 52, 18, 0.92)' }}
          >
            {t.outsideZoneWarning}
          </div>
        )}
        {snap.mode === 'tutorial' && (
          <div
            className="rounded-md border border-sky-500/70 px-2.5 py-1 text-center text-[11px] font-medium text-sky-100"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
          >
            {snap.tutorialStep === 1 && t.tutorialStep1}
            {snap.tutorialStep === 2 && `${t.tutorialStep2} (${snap.tutorialTargetKills}/2)`}
            {snap.tutorialStep === 3 && t.tutorialStep3}
            {snap.tutorialStep === 4 && t.tutorialComplete}
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT: Duo / Squad Allied Bots */}
      {snap.allies.length > 0 && (
        <div className="fixed bottom-28 sm:bottom-4 left-3 space-y-1.5">
          {snap.allies.map((ally) => (
            <div
              key={ally.id}
              className="w-40 sm:w-44 rounded-lg border border-stone-700/80 px-2.5 py-1.5 text-xs"
              style={{ backgroundColor: 'rgba(24, 22, 20, 0.85)' }}
            >
              <div className="flex items-center justify-between text-stone-100">
                <span className="font-semibold truncate">{ally.name}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {ally.downed ? 'DOWNED' : `${Math.round(ally.hp)} HP`}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                <div
                  className={`h-full ${ally.downed ? 'bg-amber-500' : 'bg-sky-400'}`}
                  style={{ width: `${Math.max(0, Math.min(100, ally.hp))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Contextual Interact / Vault / Revive Prompt */}
      {(snap.nearbyLootLabel || snap.nearbyReviveName || snap.canVault) && (
        <div className="pointer-events-auto fixed bottom-32 left-1/2 -translate-x-1/2 flex gap-2">
          {snap.nearbyReviveName && (
            <button
              type="button"
              onClick={onRevive}
              className="rounded-lg border border-amber-400 px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: 'rgba(217, 119, 6, 0.92)' }}
            >
              {t.reviveTeammate} ({snap.nearbyReviveName})
            </button>
          )}
          {snap.nearbyLootLabel && (
            <button
              type="button"
              onClick={onInteract}
              className="rounded-lg border border-sky-400 px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)' }}
            >
              [E] {snap.nearbyLootLabel}
            </button>
          )}
          {snap.canVault && (
            <span
              className="rounded-lg border border-stone-500 px-3 py-1.5 text-xs font-semibold text-stone-100"
              style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
            >
              [Space] Vault Cover
            </span>
          )}
        </div>
      )}

      {/* BOTTOM-CENTER: Vitals (Armor + Health) + Weapon Slots + Consumables */}
      <div className="fixed bottom-2 sm:bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 sm:gap-2 w-full max-w-lg px-2 sm:px-3">
        {snap.reloading && (
          <div
            className="w-44 sm:w-48 rounded-md border border-stone-600 px-2.5 py-1 text-center text-[11px] font-semibold text-amber-300"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.9)' }}
          >
            Reloading ({Math.round(snap.reloadProgress * 100)}%)
          </div>
        )}

        {/* Health & Armor Bars */}
        <div
          className="w-full rounded-lg border border-stone-700/85 px-2.5 py-1.5 sm:px-3 sm:py-2"
          style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
        >
          <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-semibold text-stone-300 mb-1 tabular-nums">
            <span>
              ARMOR {snap.armor} · HELM T{snap.helmetTier} · VEST T{snap.vestTier}
            </span>
            <span>
              HP {snap.hp}/{snap.maxHp} · BAG T{snap.backpack.backpackTier}
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-800 mb-1">
            <div
              className="h-full bg-sky-400 transition-all duration-150"
              style={{ width: `${(snap.armor / snap.maxArmor) * 100}%` }}
            />
          </div>

          <div className="relative h-2 sm:h-2.5 w-full overflow-hidden rounded-full bg-stone-800">
            <div
              className="absolute inset-y-0 left-0 bg-amber-300/60 transition-all duration-300"
              style={{ width: `${(ghostHp / snap.maxHp) * 100}%` }}
            />
            <div
              className={`relative h-full transition-all duration-100 ${
                snap.hp <= 28 ? 'bg-red-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${(snap.hp / snap.maxHp) * 100}%` }}
            />
          </div>
        </div>

        {/* Weapon & Consumable Strip */}
        <div className="pointer-events-auto flex w-full sm:w-auto items-stretch justify-between sm:justify-center gap-1 sm:gap-1.5">
          {([1, 2, 3] as const).map((slotNum) => {
            const slot = snap.slots[slotNum];
            const spec = slot.weaponId ? WEAPONS[slot.weaponId] : null;
            const catTag = spec
              ? WEAPON_CATEGORIES.find((c) => c.id === (spec.category as WeaponCategory))?.shortTag
              : null;
            const active = snap.activeSlot === slotNum;
            return (
              <button
                key={slotNum}
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSwitchSlot(slotNum);
                }}
                className={`min-w-0 flex-1 sm:flex-initial rounded-lg border px-1.5 py-1 sm:px-3 sm:py-1.5 text-left transition-colors tabular-nums ${
                  active
                    ? 'border-orange-500 text-white'
                    : 'border-stone-700 text-stone-300 hover:border-stone-500'
                }`}
                style={{
                  backgroundColor: active ? 'rgba(154, 52, 18, 0.85)' : 'rgba(24, 22, 20, 0.88)',
                }}
              >
                <span className="block truncate text-[8.5px] sm:text-[10px] tracking-tight sm:tracking-normal text-stone-300">
                  [{slotNum}] {spec ? `${catTag ? `${catTag} · ` : ''}${spec.name}` : 'Empty'}
                </span>
                <span className="font-mono text-[11px] sm:text-xs font-bold">
                  {spec ? `${slot.mag}/${slot.reserve}` : '—'}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onUseHeal();
            }}
            className="rounded-lg border border-stone-700 px-2 py-1 sm:px-3 sm:py-1.5 text-left text-stone-200 hover:border-emerald-500 tabular-nums shrink-0"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
          >
            <span className="block text-[8.5px] sm:text-[10px] text-stone-400">[4] Med</span>
            <span className="font-mono text-[11px] sm:text-xs font-bold text-emerald-400">
              {snap.backpack.medkits}/{snap.backpack.bandages}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onThrowFrag();
            }}
            className="rounded-lg border border-stone-700 px-2 py-1 sm:px-3 sm:py-1.5 text-left text-stone-200 hover:border-red-500 tabular-nums shrink-0"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
          >
            <span className="block text-[8.5px] sm:text-[10px] text-stone-400">[G] Frag</span>
            <span className="font-mono text-[11px] sm:text-xs font-bold text-orange-400">
              {snap.backpack.fragGrenades}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onDeployGlooWall();
            }}
            className="rounded-lg border border-sky-600 px-2 py-1 sm:px-3 sm:py-1.5 text-left text-stone-200 hover:border-sky-400 tabular-nums shrink-0"
            style={{ backgroundColor: 'rgba(24, 22, 20, 0.88)' }}
          >
            <span className="block text-[8.5px] sm:text-[10px] text-sky-400">[5] Gloo</span>
            <span className="font-mono text-[11px] sm:text-xs font-bold text-sky-300">
              {snap.backpack.glooWalls}
            </span>
          </button>
        </div>

        {activeSpec && snap.slots[snap.activeSlot].mag === 0 && (
          <span className="text-[11px] font-semibold text-amber-300 hud-text-stroke">
            {t.reloadHint}
          </span>
        )}
      </div>
    </div>
  );
}
