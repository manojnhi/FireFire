import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LobbyDrawer, PauseModal, ResultModal } from './components/GameModals';
import { type LobbyPanelTab, TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { EmberfallEngine, type HudSnapshot } from './game/engine';
import {
  calculateEloDelta,
  createInitialZoneState,
  type GameMode,
} from './game/rules';
import {
  type GameSettings,
  loadGameSettings,
  loadOfflineProgress,
  type OfflineProfileProgress,
  saveGameSettings,
  saveOfflineProgress,
} from './game/settings';

const INITIAL_HUD: HudSnapshot = {
  state: 'title',
  mode: 'solo',
  hp: 100,
  maxHp: 100,
  armor: 50,
  maxArmor: 100,
  helmetTier: 1,
  vestTier: 1,
  aliveCount: 17,
  totalCount: 17,
  eliminations: 0,
  damageDealt: 0,
  survivalSec: 0,
  placement: 17,
  victory: false,
  activeSlot: 1,
  slots: {
    1: { weaponId: 'basalt_47', mag: 30, reserve: 90 },
    2: { weaponId: 'cinder_12', mag: 6, reserve: 24 },
    3: { weaponId: 'kestrel_9', mag: 15, reserve: 60 },
  },
  reloading: false,
  reloadProgress: 0,
  isAds: false,
  isCrouching: false,
  isOutsideZone: false,
  canVault: false,
  nearbyLootLabel: null,
  nearbyReviveName: null,
  hitMarkerTimer: 0,
  hitMarkerHeadshot: false,
  backpack: {
    backpackTier: 1,
    medkits: 1,
    bandages: 2,
    fragGrenades: 2,
    smokeGrenades: 1,
    glooWalls: 3,
    tokens: 150,
  },
  zone: createInitialZoneState(),
  playerX: 0,
  playerZ: 22,
  playerYaw: 0,
  killFeed: [],
  subtitleKey: null,
  tutorialStep: 1,
  tutorialTargetKills: 0,
  allies: [],
  minimapCrates: [],
  minimapPings: [],
  minimapEnemies: [],
  wsStatus: 'offline',
  wsLatencyMs: 0,
  isSoftwareGl: false,
};

export default function App() {
  const [{ settings: loadedSettings, recoveredFromCorruption }] = useState(() => loadGameSettings());
  const [settings, setSettings] = useState<GameSettings>(() => {
    const hasTouchParam =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('touch') === '1';
    const isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || hasTouchParam);
    return isTouchDevice ? { ...loadedSettings, showTouchControls: true } : loadedSettings;
  });
  const [progress, setProgress] = useState<OfflineProfileProgress>(() => loadOfflineProgress());
  const [selectedMode, setSelectedMode] = useState<GameMode>(loadedSettings.lastMode);
  const [activePanel, setActivePanel] = useState<LobbyPanelTab>(null);
  const [snap, setSnap] = useState<HudSnapshot>(INITIAL_HUD);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EmberfallEngine | null>(null);
  const prevStateRef = useRef<HudSnapshot['state']>('title');
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new EmberfallEngine(mount, settings, (nextSnap) => {
      setSnap(nextSnap);

      if (prevStateRef.current === 'playing' && nextSnap.state === 'gameover') {
        const cur = progressRef.current;
        const delta =
          nextSnap.mode === 'tutorial'
            ? 0
            : calculateEloDelta(cur.mmr, nextSnap.placement, nextSnap.totalCount, nextSnap.eliminations);
        const xpGain = nextSnap.victory ? 140 : 45 + nextSnap.eliminations * 20;
        const updated: OfflineProfileProgress = {
          ...cur,
          matchesPlayed: cur.matchesPlayed + 1,
          wins: cur.wins + (nextSnap.victory ? 1 : 0),
          eliminations: cur.eliminations + nextSnap.eliminations,
          xp: cur.xp + xpGain,
          mmr: cur.mmr + delta,
        };
        setProgress(updated);
        saveOfflineProgress(updated);
      }
      prevStateRef.current = nextSnap.state;
    });

    engineRef.current = engine;

    // Support ?autostart=1 for automated E2E / direct launch
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const modeParam = (params.get('mode') as GameMode) || 'solo';
      engine.startMatch(modeParam);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Mount WebGL canvas once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpdateSettings = (next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
    engineRef.current?.updateSettings(next);
  };

  const handleUpdateProgress = (next: OfflineProfileProgress) => {
    setProgress(next);
    saveOfflineProgress(next);
  };

  const handleStartMatch = (mode: GameMode) => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setActivePanel(null);
    setSelectedMode(mode);
    const updated = { ...settings, lastMode: mode };
    handleUpdateSettings(updated);
    engineRef.current?.startMatch(mode);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-stone-950">
      {/* Isolated WebGL mount container */}
      <div
        ref={canvasMountRef}
        data-testid="game-viewport"
        className="h-full w-full"
      />

      {snap.state === 'title' && (
        <TitleScreen
          settings={settings}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          onStartMatch={handleStartMatch}
          onOpenPanel={setActivePanel}
          corruptionRecovered={recoveredFromCorruption}
        />
      )}

      {snap.state === 'playing' && (
        <>
          <GameHud
            snap={snap}
            settings={settings}
            onPause={() => engineRef.current?.pauseMatch()}
            onToggleMute={() =>
              handleUpdateSettings({ ...settings, mutedAll: !settings.mutedAll })
            }
            onPing={() => engineRef.current?.triggerAction('ping')}
            onSwitchSlot={(slot) =>
              engineRef.current?.triggerAction(`slot_${slot}` as 'slot_1' | 'slot_2' | 'slot_3')
            }
            onUseHeal={() => engineRef.current?.triggerAction('heal')}
            onThrowFrag={() => engineRef.current?.triggerAction('grenade')}
            onDeployGlooWall={() => engineRef.current?.triggerAction('gloo')}
            onInteract={() => engineRef.current?.triggerAction('interact')}
            onRevive={() => engineRef.current?.triggerAction('revive')}
          />

          {settings.showTouchControls && (
            <TouchControls
              settings={settings}
              canLoot={Boolean(snap.nearbyLootLabel)}
              canRevive={Boolean(snap.nearbyReviveName)}
              onJoystickMove={(x, y) => engineRef.current?.setVirtualJoystick(x, y)}
              onLookDelta={(dx, dy) => engineRef.current?.applyVirtualLook(dx, dy)}
              onAction={(action) => engineRef.current?.triggerAction(action)}
            />
          )}
        </>
      )}

      {snap.state === 'paused' && (
        <PauseModal
          settings={settings}
          onResume={() => engineRef.current?.resumeMatch()}
          onRestart={() => handleStartMatch(snap.mode)}
          onOpenSettings={() => setActivePanel('settings')}
          onExitToTitle={() => engineRef.current?.exitToTitle()}
        />
      )}

      {snap.state === 'gameover' && (
        <ResultModal
          snap={snap}
          settings={settings}
          onPlayAgain={() => handleStartMatch(snap.mode)}
          onExitToTitle={() => engineRef.current?.exitToTitle()}
        />
      )}

      {activePanel && (
        <LobbyDrawer
          activePanel={activePanel}
          settings={settings}
          progress={progress}
          onClose={() => setActivePanel(null)}
          onUpdateSettings={handleUpdateSettings}
          onUpdateProgress={handleUpdateProgress}
        />
      )}
    </div>
  );
}
