import { getText } from '../game/localization';
import type { GameMode } from '../game/rules';
import type { GameSettings } from '../game/settings';

export type LobbyPanelTab = 'loadout' | 'missions' | 'settings' | 'docs' | null;

interface TitleScreenProps {
  settings: GameSettings;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onStartMatch: (mode: GameMode) => void;
  onOpenPanel: (panel: LobbyPanelTab) => void;
  corruptionRecovered: boolean;
}

export function TitleScreen({
  settings,
  selectedMode,
  onSelectMode,
  onStartMatch,
  onOpenPanel,
  corruptionRecovered,
}: TitleScreenProps) {
  const t = getText(settings.language);

  const modes: Array<{ id: GameMode; label: string }> = [
    { id: 'solo', label: t.playSolo },
    { id: 'tutorial', label: t.tutorialRange },
    { id: 'duo', label: t.playDuo },
    { id: 'squad', label: t.playSquad },
    { id: 'online_dev', label: t.onlineDevMatch },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
      {/* Subtle left-side scrim for crisp typography contrast over the live 3D camera tour */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 w-full max-w-2xl bg-gradient-to-r from-stone-950/88 via-stone-950/55 to-transparent"
      />

      {/* Top-Left Title Lockup + Mode Controls (Clean 30-40% negative space) */}
      <div className="relative z-10 max-w-md space-y-6 pointer-events-auto">
        <div className="flex items-center gap-3.5">
          {/* Original EMBERFALL Volcanic Crest SVG Emblem */}
          <svg
            viewBox="0 0 48 48"
            className="h-12 w-12 shrink-0"
            aria-hidden="true"
          >
            <polygon
              points="24,3 44,14 44,34 24,45 4,34 4,14"
              fill="#1c1917"
              stroke="#ea580c"
              strokeWidth="2.5"
            />
            <polygon points="24,10 34,32 14,32" fill="#f97316" />
            <polygon points="24,18 29,32 19,32" fill="#fef3c7" />
          </svg>
          <div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-stone-50 leading-none">
              {t.gameTitle}
            </h1>
            <p className="mt-1 text-xs font-medium tracking-wide text-stone-300">
              {t.codename}
            </p>
          </div>
        </div>

        {corruptionRecovered && (
          <p
            role="status"
            className="rounded-lg border border-amber-500/60 bg-stone-900/90 px-3 py-2 text-xs text-amber-200"
          >
            Corrupted local settings were detected and safely reset to defaults.
          </p>
        )}

        {/* Mode Selector */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Game modes">
            {modes.map((m) => {
              const active = selectedMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    active
                      ? 'bg-stone-100 text-stone-950'
                      : 'bg-stone-900/85 text-stone-200 border border-stone-700/80 hover:bg-stone-800'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartMatch(selectedMode)}
              className="rounded-lg bg-orange-600 px-6 py-3 font-display text-base font-bold tracking-wide text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-300 whitespace-nowrap"
            >
              {modes.find((m) => m.id === selectedMode)?.label ?? t.playSolo}
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('loadout')}
              className="rounded-lg border border-stone-600 bg-stone-900/85 px-4 py-3 text-xs font-semibold text-stone-100 hover:border-orange-500 hover:bg-stone-800 whitespace-nowrap"
            >
              {t.loadout}
            </button>

            <button
              type="button"
              onClick={() => onOpenPanel('settings')}
              className="rounded-lg border border-stone-600 bg-stone-900/85 px-4 py-3 text-xs font-semibold text-stone-100 hover:bg-stone-800 whitespace-nowrap"
            >
              {t.settings}
            </button>
          </div>
        </div>

        {/* Focused Lobby Panels */}
        <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold text-stone-200">
          <button
            type="button"
            onClick={() => onOpenPanel('missions')}
            className="underline-offset-4 hover:text-orange-400 hover:underline whitespace-nowrap"
          >
            {t.missionsRank}
          </button>
          <button
            type="button"
            onClick={() => onOpenPanel('docs')}
            className="underline-offset-4 hover:text-orange-400 hover:underline whitespace-nowrap"
          >
            {t.docsAndApk}
          </button>
        </div>
      </div>

      {/* Flat inline control hint line in safe bottom margin */}
      <p className="relative z-10 text-xs font-medium text-stone-300">
        WASD Move · Mouse Aim/Fire · R Reload · E Loot · Space Jump/Vault · 4 Heal · G Frag · Esc Pause
      </p>
    </div>
  );
}
