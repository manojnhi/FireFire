import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { GameAudioEngine } from './audio';
import {
  ASHEN_CALDERA_LANDMARKS,
  type BackpackInventory,
  type BotArchetype,
  type CombatantVitals,
  type GameMode,
  WEAPONS,
  type WeaponId,
  type ZoneRuntimeState,
  advanceZoneState,
  calculateCombatHit,
  createInitialZoneState,
  evaluateMatchOutcome,
  getBotDifficultyProfile,
  isInsideSafeZone,
  tryAddConsumable,
} from './rules';
import type { GameSettings } from './settings';
import {
  type WorldHandles,
  buildAshenCalderaWorld,
  createCombatantMesh,
  groundHeightAt,
  resolveHorizontalCollision,
} from './world';

export type GameStatePhase = 'title' | 'playing' | 'paused' | 'gameover';

export interface KillFeedEvent {
  id: string;
  killer: string;
  victim: string;
  weaponName: string;
  isPlayerKill: boolean;
  at: number;
}

export interface LootCrateEntity {
  id: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  isSupplyDrop: boolean;
  label: string;
  weaponId?: WeaponId;
  armorTier?: 1 | 2 | 3;
  backpackTier?: 2 | 3;
  consumable?: 'medkit' | 'bandage' | 'frag' | 'smoke';
  mesh: THREE.Group;
  parachute?: THREE.Mesh;
}

export interface ActiveGrenade {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuseSec: number;
  mesh: THREE.Mesh;
  warningRing: THREE.Mesh;
}

export interface CombatActor {
  id: string;
  name: string;
  teamId: string;
  isBot: boolean;
  isAlly: boolean;
  isDummy: boolean;
  archetype: BotArchetype;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  vitals: CombatantVitals;
  downed: boolean;
  downedTimerSec: number;
  koTimerSec: number;
  weaponId: WeaponId;
  ammoInMag: number;
  fireCooldown: number;
  telegraphTimer: number;
  strafeSign: number;
  strafeFlipTimer: number;
  walkPhase: number;
  hitFlashTimer: number;
  rig: ReturnType<typeof createCombatantMesh>;
}

export interface PingMarker {
  id: string;
  x: number;
  z: number;
  label: string;
  ttl: number;
}

export interface HudSnapshot {
  state: GameStatePhase;
  mode: GameMode;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  helmetTier: 0 | 1 | 2 | 3;
  vestTier: 0 | 1 | 2 | 3;
  aliveCount: number;
  totalCount: number;
  eliminations: number;
  damageDealt: number;
  survivalSec: number;
  placement: number;
  victory: boolean;
  activeSlot: 1 | 2 | 3;
  slots: {
    1: { weaponId: WeaponId | null; mag: number; reserve: number };
    2: { weaponId: WeaponId | null; mag: number; reserve: number };
    3: { weaponId: WeaponId; mag: number; reserve: number };
  };
  reloading: boolean;
  reloadProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isOutsideZone: boolean;
  canVault: boolean;
  nearbyLootLabel: string | null;
  nearbyReviveName: string | null;
  hitMarkerTimer: number;
  hitMarkerHeadshot: boolean;
  backpack: BackpackInventory;
  zone: ZoneRuntimeState;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  killFeed: KillFeedEvent[];
  subtitleKey:
    | null
    | 'gunshot'
    | 'footsteps'
    | 'zone'
    | 'supply'
    | 'grenade';
  tutorialStep: 1 | 2 | 3 | 4;
  tutorialTargetKills: number;
  allies: Array<{ id: string; name: string; hp: number; downed: boolean; x: number; z: number }>;
  minimapCrates: Array<{ x: number; z: number; isSupplyDrop: boolean }>;
  minimapPings: PingMarker[];
  minimapEnemies: Array<{ x: number; z: number }>;
  wsStatus: 'offline' | 'connecting' | 'connected' | 'reconnecting' | 'error';
  wsLatencyMs: number;
  isSoftwareGl: boolean;
}

// Pre-allocated scratch math helpers (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: number;
}

export class EmberfallEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly world: WorldHandles;
  private readonly audio = new GameAudioEngine();
  private readonly isSoftwareGl: boolean;

  private readonly raycaster = new THREE.Raycaster();
  private readonly particlesMesh: THREE.InstancedMesh;
  private readonly particlePool: ParticleSlot[] = [];
  private particleCursor = 0;

  private readonly keys = new Set<string>();
  private readonly justPressed = new Set<string>();
  private pointerLocked = false;
  private mouseFireHeld = false;
  private draggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  private virtualMoveX = 0;
  private virtualMoveY = 0;

  private settings: GameSettings;
  private onSnapshot: (snap: HudSnapshot) => void;

  private state: GameStatePhase = 'title';
  private mode: GameMode = 'solo';
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = performance.now();
  private hudEmitAccum = 0;
  private tourAngle = 0;
  private hitstopTimer = 0;
  private trauma = 0;

  // Player state
  private playerRig: ReturnType<typeof createCombatantMesh>;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 22;
  private playerVy = 0;
  private playerGrounded = true;
  private playerYaw = 0; // 0 looks toward -Z (Signal Relay Tower)
  private playerPitch = -0.12;
  private playerVitals: CombatantVitals = {
    hp: 100,
    maxHp: 100,
    armor: 50,
    maxArmor: 100,
    helmetTier: 1,
    vestTier: 1,
  };
  private isCrouching = false;
  private isAds = false;
  private canVault = false;
  private walkCycle = 0;

  private activeSlot: 1 | 2 | 3 = 1;
  private slotWeapons: { 1: WeaponId | null; 2: WeaponId | null; 3: WeaponId } = {
    1: 'basalt_47',
    2: 'cinder_12',
    3: 'kestrel_9',
  };
  private slotMags = { 1: 30, 2: 6, 3: 15 };
  private ammoReserves = { '9mm': 60, '762': 90, '12g': 24, '308': 15 };
  private fireCooldown = 0;
  private reloadTimer = 0;
  private reloading = false;
  private backpack: BackpackInventory = {
    backpackTier: 1,
    medkits: 1,
    bandages: 2,
    fragGrenades: 1,
    smokeGrenades: 1,
    glooWalls: 3,
    tokens: 150,
  };

  private eliminations = 0;
  private damageDealt = 0;
  private survivalSec = 0;
  private placement = 17;
  private victory = false;
  private hitMarkerTimer = 0;
  private hitMarkerHeadshot = false;
  private subtitleKey: HudSnapshot['subtitleKey'] = null;
  private subtitleTimer = 0;
  private tutorialStep: 1 | 2 | 3 | 4 = 1;
  private tutorialTargetKills = 0;
  private tutorialOpenedCrate = false;
  private tutorialUsedItem = false;

  private zone: ZoneRuntimeState = createInitialZoneState();
  private supplyDropTimer = 28;
  private actors: CombatActor[] = [];
  private crates: LootCrateEntity[] = [];
  private grenades: ActiveGrenade[] = [];
  private tracers: Array<{ line: THREE.Line; ttl: number }> = [];
  private killFeed: KillFeedEvent[] = [];
  private pings: PingMarker[] = [];

  // Optional Online Local Server WebSocket
  private ws: WebSocket | null = null;
  private wsStatus: HudSnapshot['wsStatus'] = 'offline';
  private wsLatencyMs = 0;
  private wsSyncAccum = 0;
  private pingTimerId = 0;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    onSnapshot: (snap: HudSnapshot) => void,
  ) {
    this.container = container;
    this.settings = initialSettings;
    this.onSnapshot = onSnapshot;

    // Software WebGL detection per skill rules
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialSettings.graphicsPreset !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && initialSettings.graphicsPreset === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xcbd9e6);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xcbd9e6, 0.0062);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Atmospheric daytime Sky dome
    const sky = new Sky();
    sky.scale.setScalar(1000);
    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 6;
    skyUniforms['rayleigh'].value = 1.6;
    skyUniforms['mieCoefficient'].value = 0.005;
    skyUniforms['mieDirectionalG'].value = 0.8;
    const sunVec = new THREE.Vector3();
    sunVec.setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(140));
    skyUniforms['sunPosition'].value.copy(sunVec);
    this.scene.add(sky);

    // Warm Key + Cool Hemisphere fill lighting (no flat white AmbientLight alone)
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x44403c, 0.9);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff1db, 2.2);
    sunLight.position.set(42, 68, 36);
    sunLight.castShadow = !this.isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -75;
    sunLight.shadow.camera.right = 75;
    sunLight.shadow.camera.top = 75;
    sunLight.shadow.camera.bottom = -75;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    this.scene.add(sunLight);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(68, width / Math.max(1, height), 0.1, 320);
    this.applyRendererQuality();

    this.world = buildAshenCalderaWorld(this.scene, this.renderer, this.isSoftwareGl);

    // Pre-allocated pooled InstancedMesh particle ring buffer (96 slots)
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particlesMesh = new THREE.InstancedMesh(pGeo, pMat, 96);
    this.particlesMesh.frustumCulled = false;
    for (let i = 0; i < 96; i += 1) {
      this.particlePool.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        color: 0xf97316,
      });
      _mat.makeTranslation(0, -50, 0);
      this.particlesMesh.setMatrixAt(i, _mat);
    }
    this.scene.add(this.particlesMesh);

    this.slotWeapons[1] = this.settings.selectedPrimaryWeaponId;
    this.slotWeapons[2] = this.settings.selectedSecondaryWeaponId;
    this.playerRig = createCombatantMesh({
      primaryHex: '#3f4739',
      accentHex: '#ea580c',
      weaponId: this.settings.selectedPrimaryWeaponId ?? 'basalt_47',
      isAlly: false,
    });
    this.playerRig.group.position.set(0, groundHeightAt(0, 22), 22);
    this.scene.add(this.playerRig.group);

    this.bindInputListeners();
    this.syncAudioSettings();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.setBodyState('title');
    this.emitHudSnapshot();
    this.scheduleNextTick();
  }

  private setBodyState(phase: GameStatePhase): void {
    this.state = phase;
    document.body.dataset.state = phase;
    if (this.world?.zoneBarrierMesh) {
      this.world.zoneBarrierMesh.visible = phase !== 'title';
    }
    if (phase !== 'playing') {
      this.keys.clear();
      this.mouseFireHeld = false;
      this.draggingLook = false;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public updateSettings(next: GameSettings): void {
    const outfitChanged = next.selectedOutfitId !== this.settings.selectedOutfitId;
    const primaryChanged = next.selectedPrimaryWeaponId !== this.settings.selectedPrimaryWeaponId;
    this.settings = next;
    if (this.state === 'title') {
      this.slotWeapons[1] = next.selectedPrimaryWeaponId;
      this.slotWeapons[2] = next.selectedSecondaryWeaponId;
    }
    if ((outfitChanged || primaryChanged) && this.playerRig) {
      this.rebuildPlayerRig();
    }
    this.applyRendererQuality();
    this.syncAudioSettings();
    this.emitHudSnapshot();
  }

  private syncAudioSettings(): void {
    this.audio.setVolumes(this.settings.sfxVolume, this.settings.musicVolume, this.settings.mutedAll);
  }

  private applyRendererQuality(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const scale = this.isSoftwareGl ? 1 : this.settings.resolutionScale;
    const dpr = this.isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, this.settings.graphicsPreset === 'low' ? 1 : 2);
    this.renderer.setPixelRatio(Math.max(0.65, dpr * scale));
    this.renderer.setSize(w, h, false);
    if (this.camera) {
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }
  }

  public handleResize = (): void => {
    this.applyRendererQuality();
  };

  public startMatch(mode: GameMode, customName = 'ScoutPlayer'): void {
    this.audio.unlock();
    this.audio.startAmbientLoop();
    this.mode = mode;
    this.clearDynamicEntities();

    // Reset player at open road vista facing Signal Relay Tower (-Z)
    this.playerX = 0;
    this.playerZ = 22;
    this.playerY = groundHeightAt(this.playerX, this.playerZ);
    this.playerVy = 0;
    this.playerGrounded = true;
    this.playerYaw = 0;
    this.playerPitch = -0.1;
    this.isCrouching = false;
    this.isAds = false;
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;

    this.playerVitals = {
      hp: 100,
      maxHp: 100,
      armor: mode === 'tutorial' ? 100 : 50,
      maxArmor: 100,
      helmetTier: 1,
      vestTier: 1,
    };
    this.activeSlot = 1;
    this.slotWeapons = {
      1: this.settings.selectedPrimaryWeaponId ?? 'basalt_47',
      2: mode === 'tutorial' ? 'obsidian_sr' : (this.settings.selectedSecondaryWeaponId ?? 'cinder_12'),
      3: 'kestrel_9',
    };
    this.slotMags = {
      1: WEAPONS[this.slotWeapons[1]!].magSize,
      2: WEAPONS[this.slotWeapons[2]!].magSize,
      3: WEAPONS.kestrel_9.magSize,
    };
    this.ammoReserves = { '9mm': 90, '762': 90, '12g': 30, '308': 25 };
    this.backpack = {
      backpackTier: 1,
      medkits: 1,
      bandages: 2,
      fragGrenades: 2,
      smokeGrenades: 1,
      glooWalls: 3,
      tokens: 150,
    };
    this.eliminations = 0;
    this.damageDealt = 0;
    this.survivalSec = 0;
    this.victory = false;
    this.killFeed = [];
    this.pings = [];
    this.tutorialStep = 1;
    this.tutorialTargetKills = 0;
    this.tutorialOpenedCrate = false;
    this.tutorialUsedItem = false;
    this.zone = createInitialZoneState(mode === 'tutorial' ? 120 : 98, 2, -16);
    this.supplyDropTimer = 26;

    this.rebuildPlayerRig();
    this.spawnLootCrates();
    this.spawnMatchCombatants();

    if (mode === 'online_dev') {
      this.connectOnlineDevServer(customName);
    } else {
      this.disconnectOnlineDevServer();
    }

    this.setBodyState('playing');
    this.emitHudSnapshot();
  }

  private rebuildPlayerRig(): void {
    this.scene.remove(this.playerRig.group);
    const outfitColors: Record<string, { primary: string; accent: string }> = {
      outfit_ember_scout: { primary: '#3f4739', accent: '#ea580c' },
      outfit_cobalt_ridge: { primary: '#2d3748', accent: '#0ea5e9' },
      outfit_sage_warden: { primary: '#374137', accent: '#10b981' },
    };
    const palette = outfitColors[this.settings.selectedOutfitId] ?? outfitColors.outfit_ember_scout;
    const weaponId = this.slotWeapons[this.activeSlot] ?? 'kestrel_9';
    this.playerRig = createCombatantMesh({
      primaryHex: palette.primary,
      accentHex: palette.accent,
      weaponId,
      isAlly: false,
    });
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.scene.add(this.playerRig.group);
  }

  private clearDynamicEntities(): void {
    for (const a of this.actors) this.scene.remove(a.rig.group);
    for (const c of this.crates) this.scene.remove(c.mesh);
    for (const g of this.grenades) {
      this.scene.remove(g.mesh);
      this.scene.remove(g.warningRing);
    }
    for (const t of this.tracers) this.scene.remove(t.line);
    this.actors = [];
    this.crates = [];
    this.grenades = [];
    this.tracers = [];
  }

  private createCrateMesh(isSupplyDrop: boolean): { group: THREE.Group; parachute?: THREE.Mesh } {
    const group = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.85, 0.9),
      new THREE.MeshStandardMaterial({
        color: isSupplyDrop ? 0xb91c1c : 0x78350f,
        roughness: 0.55,
        metalness: 0.25,
      }),
    );
    base.position.y = 0.425;
    group.add(base);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.16, 0.96),
      new THREE.MeshStandardMaterial({
        color: isSupplyDrop ? 0xfbbf24 : 0x0ea5e9,
        emissive: isSupplyDrop ? 0xd97706 : 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    trim.position.y = 0.72;
    group.add(trim);

    let parachute: THREE.Mesh | undefined;
    if (isSupplyDrop) {
      parachute = new THREE.Mesh(
        new THREE.ConeGeometry(2.2, 1.5, 10, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          side: THREE.DoubleSide,
          roughness: 0.8,
        }),
      );
      parachute.position.y = 3.2;
      group.add(parachute);
    }
    return { group, parachute };
  }

  private spawnLootCrates(): void {
    const crateSpots: Array<{
      x: number;
      z: number;
      label: string;
      weaponId?: WeaponId;
      armorTier?: 1 | 2 | 3;
      backpackTier?: 2 | 3;
      consumable?: 'medkit' | 'bandage' | 'frag' | 'smoke';
    }> = [
      { x: -3.5, z: 12, label: 'Viper-X4 SMG + Armor II', weaponId: 'viper_x4', armorTier: 2 },
      { x: 4.5, z: 8, label: 'Medkit + Backpack II', consumable: 'medkit', backpackTier: 2 },
      { x: -5, z: -14, label: 'Obsidian-SR + Arc Frag', weaponId: 'obsidian_sr', consumable: 'frag' },
      { x: 5, z: -18, label: 'Cinder-12 + Armor III', weaponId: 'cinder_12', armorTier: 3 },
      { x: -54, z: 50, label: 'Basalt Docks Crate', weaponId: 'basalt_47', backpackTier: 2 },
      { x: 52, z: -44, label: 'Quarry Arms Crate', weaponId: 'obsidian_sr', armorTier: 2 },
      { x: -44, z: -34, label: 'Bazaar Medical Crate', consumable: 'medkit', armorTier: 2 },
      { x: 48, z: 44, label: 'Ridge Tactical Crate', weaponId: 'viper_x4', backpackTier: 3 },
      { x: -20, z: 18, label: 'Field Cache (Frag)', consumable: 'frag', armorTier: 1 },
      { x: 22, z: -10, label: 'Field Cache (Medkit)', consumable: 'medkit' },
    ];

    crateSpots.forEach((spot, idx) => {
      const y = groundHeightAt(spot.x, spot.z);
      const { group } = this.createCrateMesh(false);
      group.position.set(spot.x, y, spot.z);
      this.scene.add(group);
      this.crates.push({
        id: `crate_${idx}`,
        x: spot.x,
        y,
        z: spot.z,
        opened: false,
        isSupplyDrop: false,
        label: spot.label,
        weaponId: spot.weaponId,
        armorTier: spot.armorTier,
        backpackTier: spot.backpackTier,
        consumable: spot.consumable,
        mesh: group,
      });
    });
  }

  private spawnSupplyDrop(): void {
    const angle = Math.random() * Math.PI * 2;
    const rad = Math.random() * Math.max(12, this.zone.currentRadius * 0.55);
    const sx = this.zone.currentCenterX + Math.cos(angle) * rad;
    const sz = this.zone.currentCenterZ + Math.sin(angle) * rad;
    const groundY = groundHeightAt(sx, sz);
    const { group, parachute } = this.createCrateMesh(true);
    group.position.set(sx, groundY + 26, sz);
    this.scene.add(group);
    this.crates.push({
      id: `drop_${Date.now()}`,
      x: sx,
      y: groundY + 26,
      z: sz,
      opened: false,
      isSupplyDrop: true,
      label: 'Supply Drop (Obsidian-SR + Tier III Vest)',
      weaponId: 'obsidian_sr',
      armorTier: 3,
      backpackTier: 3,
      consumable: 'medkit',
      mesh: group,
      parachute,
    });
    this.triggerSubtitle('supply');
  }

  private spawnMatchCombatants(): void {
    if (this.mode === 'tutorial') {
      // Spawn 3 static/slow practice dummies at clear range near Signal Relay Tower
      const dummyPos = [
        { x: -6, z: -20, arch: 'strider' as BotArchetype },
        { x: 0, z: -22, arch: 'watcher' as BotArchetype },
        { x: 6, z: -20, arch: 'bastion' as BotArchetype },
      ];
      dummyPos.forEach((d, idx) => {
        const y = groundHeightAt(d.x, d.z);
        const rig = createCombatantMesh({
          primaryHex: '#3f3f46',
          accentHex: '#f59e0b',
          archetype: d.arch,
          weaponId: 'viper_x4',
        });
        rig.group.position.set(d.x, y, d.z);
        this.scene.add(rig.group);
        this.actors.push({
          id: `dummy_${idx}`,
          name: `[BOT] Range Target ${idx + 1}`,
          teamId: `dummy_${idx}`,
          isBot: true,
          isAlly: false,
          isDummy: true,
          archetype: d.arch,
          x: d.x,
          y,
          z: d.z,
          vy: 0,
          yaw: 0,
          vitals: { hp: 80, maxHp: 80, armor: 0, maxArmor: 0, helmetTier: 0, vestTier: 0 },
          downed: false,
          downedTimerSec: 0,
          koTimerSec: 0,
          weaponId: 'viper_x4',
          ammoInMag: 30,
          fireCooldown: 1,
          telegraphTimer: 0,
          strafeSign: 1,
          strafeFlipTimer: 2,
          walkPhase: 0,
          hitFlashTimer: 0,
          rig,
        });
      });
      this.placement = 4;
      return;
    }

    // Add Bot Allies in Duo (1 ally) or Squad (3 allies)
    const allyCount = this.mode === 'duo' ? 1 : this.mode === 'squad' ? 3 : 0;
    for (let a = 0; a < allyCount; a += 1) {
      const ax = (a - (allyCount - 1) / 2) * 3.2;
      const az = 24.5;
      const ay = groundHeightAt(ax, az);
      const rig = createCombatantMesh({
        primaryHex: '#1e293b',
        accentHex: '#38bdf8',
        archetype: 'strider',
        weaponId: 'basalt_47',
        isAlly: true,
      });
      rig.group.position.set(ax, ay, az);
      this.scene.add(rig.group);
      this.actors.push({
        id: `ally_${a}`,
        name: `[BOT] Ally-${a + 1}`,
        teamId: 'player_team',
        isBot: true,
        isAlly: true,
        isDummy: false,
        archetype: 'strider',
        x: ax,
        y: ay,
        z: az,
        vy: 0,
        yaw: 0,
        vitals: { hp: 100, maxHp: 100, armor: 50, maxArmor: 100, helmetTier: 1, vestTier: 1 },
        downed: false,
        downedTimerSec: 0,
        koTimerSec: 0,
        weaponId: 'basalt_47',
        ammoInMag: 30,
        fireCooldown: 0.4,
        telegraphTimer: 0,
        strafeSign: a % 2 === 0 ? 1 : -1,
        strafeFlipTimer: 2.5,
        walkPhase: 0,
        hitFlashTimer: 0,
        rig,
      });
    }

    // Spawn 16 enemy bots distributed across landmarks with 3 distinct archetypes
    const enemyCount = 16;
    const archList: BotArchetype[] = ['strider', 'watcher', 'bastion'];
    const weaponByArch: Record<BotArchetype, WeaponId> = {
      strider: 'viper_x4',
      watcher: 'obsidian_sr',
      bastion: 'cinder_12',
    };
    const colorsByArch: Record<BotArchetype, { primary: string; accent: string }> = {
      strider: { primary: '#27272a', accent: '#10b981' },
      watcher: { primary: '#1e1b4b', accent: '#a855f7' },
      bastion: { primary: '#450a0a', accent: '#ef4444' },
    };

    for (let i = 0; i < enemyCount; i += 1) {
      const lm = ASHEN_CALDERA_LANDMARKS[i % ASHEN_CALDERA_LANDMARKS.length];
      const angle = i * 2.1;
      const dist = 10 + (i % 3) * 7;
      const bx = THREE.MathUtils.clamp(lm.x + Math.cos(angle) * dist, -76, 76);
      const bz = THREE.MathUtils.clamp(lm.z + Math.sin(angle) * dist, -76, 76);
      const by = groundHeightAt(bx, bz);
      const arch = archList[i % 3];
      const weaponId = weaponByArch[arch];
      const pal = colorsByArch[arch];
      const rig = createCombatantMesh({
        primaryHex: pal.primary,
        accentHex: pal.accent,
        archetype: arch,
        weaponId,
      });
      rig.group.position.set(bx, by, bz);
      this.scene.add(rig.group);
      const teamId =
        this.mode === 'duo'
          ? `enemy_duo_${Math.floor(i / 2)}`
          : this.mode === 'squad'
            ? `enemy_squad_${Math.floor(i / 4)}`
            : `enemy_solo_${i}`;

      this.actors.push({
        id: `bot_${i}`,
        name: `[BOT] ${arch.charAt(0).toUpperCase() + arch.slice(1)}-${String(i + 1).padStart(2, '0')}`,
        teamId,
        isBot: true,
        isAlly: false,
        isDummy: false,
        archetype: arch,
        x: bx,
        y: by,
        z: bz,
        vy: 0,
        yaw: angle,
        vitals: {
          hp: arch === 'bastion' ? 120 : 95,
          maxHp: arch === 'bastion' ? 120 : 95,
          armor: arch === 'bastion' ? 75 : 35,
          maxArmor: 100,
          helmetTier: arch === 'bastion' ? 2 : 1,
          vestTier: arch === 'bastion' ? 2 : 1,
        },
        downed: false,
        downedTimerSec: 0,
        koTimerSec: 0,
        weaponId,
        ammoInMag: WEAPONS[weaponId].magSize,
        fireCooldown: 1.5 + (i % 4) * 0.4,
        telegraphTimer: 0,
        strafeSign: i % 2 === 0 ? 1 : -1,
        strafeFlipTimer: 2.2,
        walkPhase: 0,
        hitFlashTimer: 0,
        rig,
      });
    }
    this.placement = 1 + allyCount + enemyCount;
  }

  public pauseMatch(): void {
    if (this.state === 'playing') {
      this.setBodyState('paused');
      this.emitHudSnapshot();
    }
  }

  public resumeMatch(): void {
    if (this.state === 'paused') {
      this.audio.unlock();
      this.setBodyState('playing');
      this.emitHudSnapshot();
    }
  }

  public exitToTitle(): void {
    this.disconnectOnlineDevServer();
    this.setBodyState('title');
    this.emitHudSnapshot();
  }

  public setVirtualJoystick(x: number, y: number): void {
    this.virtualMoveX = Math.max(-1, Math.min(1, x));
    this.virtualMoveY = Math.max(-1, Math.min(1, y));
  }

  public applyVirtualLook(dx: number, dy: number): void {
    if (this.state !== 'playing') return;
    const sens = (this.isAds ? this.settings.adsSensitivity : this.settings.cameraSensitivity) * 0.0045;
    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens, -0.75, 0.55);
  }

  public triggerAction(
    action:
      | 'fire_down'
      | 'fire_up'
      | 'ads_toggle'
      | 'jump'
      | 'crouch'
      | 'reload'
      | 'interact'
      | 'heal'
      | 'grenade'
      | 'gloo'
      | 'ping'
      | 'revive'
      | 'slot_1'
      | 'slot_2'
      | 'slot_3',
  ): void {
    if (this.state !== 'playing') return;
    switch (action) {
      case 'fire_down':
        this.mouseFireHeld = true;
        break;
      case 'fire_up':
        this.mouseFireHeld = false;
        break;
      case 'ads_toggle':
        this.isAds = !this.isAds;
        break;
      case 'jump':
        this.justPressed.add('Space');
        break;
      case 'crouch':
        this.isCrouching = !this.isCrouching;
        break;
      case 'reload':
        this.startReload();
        break;
      case 'interact':
        this.tryInteractCrate();
        break;
      case 'heal':
        this.tryUseHeal();
        break;
      case 'grenade':
        this.tryThrowFrag();
        break;
      case 'gloo':
        this.deployGlooWall();
        break;
      case 'ping':
        this.placePingMarker();
        break;
      case 'revive':
        this.tryReviveAlly();
        break;
      case 'slot_1':
      case 'slot_2':
      case 'slot_3': {
        const slotNum = Number(action.slice(-1)) as 1 | 2 | 3;
        this.switchSlot(slotNum);
        break;
      }
    }
  }

  private deployGlooWall(): void {
    if (this.backpack.glooWalls <= 0) return;
    this.backpack.glooWalls -= 1;
    const dist = 3.5;
    const wx = this.playerX - Math.sin(this.playerYaw) * dist;
    const wz = this.playerZ - Math.cos(this.playerYaw) * dist;
    const wy = groundHeightAt(wx, wz);

    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.2, 0.4),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.4,
        transparent: true,
        opacity: 0.88,
      }),
    );
    mesh.position.y = 1.1;
    group.add(mesh);
    group.position.set(wx, wy, wz);
    this.scene.add(group);
    this.audio.playReload();
    this.emitHudSnapshot();
  }

  private switchSlot(slot: 1 | 2 | 3): void {
    if (!this.slotWeapons[slot] || this.activeSlot === slot) return;
    this.activeSlot = slot;
    this.reloading = false;
    this.reloadTimer = 0;
    this.rebuildPlayerRig();
    this.emitHudSnapshot();
  }

  private startReload(): void {
    const weaponId = this.slotWeapons[this.activeSlot];
    if (!weaponId || this.reloading) return;
    const spec = WEAPONS[weaponId];
    if (this.slotMags[this.activeSlot] >= spec.magSize) return;
    if (this.ammoReserves[spec.ammoType] <= 0) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadSec;
    this.audio.playReload();
  }

  private tryUseHeal(): void {
    if (this.playerVitals.hp >= this.playerVitals.maxHp) return;
    if (this.backpack.medkits > 0) {
      this.backpack.medkits -= 1;
      this.playerVitals.hp = Math.min(this.playerVitals.maxHp, this.playerVitals.hp + 65);
      this.tutorialUsedItem = true;
      this.audio.playPickup();
    } else if (this.backpack.bandages > 0) {
      this.backpack.bandages -= 1;
      this.playerVitals.hp = Math.min(this.playerVitals.maxHp, this.playerVitals.hp + 25);
      this.tutorialUsedItem = true;
      this.audio.playPickup();
    }
  }

  private tryThrowFrag(): void {
    if (this.backpack.fragGrenades <= 0) return;
    this.backpack.fragGrenades -= 1;
    this.tutorialUsedItem = true;
    const dirX = -Math.sin(this.playerYaw);
    const dirZ = -Math.cos(this.playerYaw);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.7 }),
    );
    mesh.position.set(this.playerX, this.playerY + 1.45, this.playerZ);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.4, 4.75, 32),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    this.scene.add(mesh, ring);

    this.grenades.push({
      x: mesh.position.x,
      y: mesh.position.y,
      z: mesh.position.z,
      vx: dirX * 15,
      vy: 6.5,
      vz: dirZ * 15,
      fuseSec: 1.5,
      mesh,
      warningRing: ring,
    });
    this.triggerSubtitle('grenade');
  }

  private placePingMarker(): void {
    const px = this.playerX - Math.sin(this.playerYaw) * 18;
    const pz = this.playerZ - Math.cos(this.playerYaw) * 18;
    this.pings.push({ id: `ping_${Date.now()}`, x: px, z: pz, label: 'Squad Ping', ttl: 12 });
    this.audio.playPickup();
  }

  private tryInteractCrate(): void {
    for (const crate of this.crates) {
      if (crate.opened) continue;
      if (Math.hypot(crate.x - this.playerX, crate.z - this.playerZ) <= 3.6) {
        crate.opened = true;
        crate.mesh.scale.y = 0.6;
        if (crate.parachute) crate.parachute.visible = false;
        this.tutorialOpenedCrate = true;
        this.audio.playPickup();

        if (crate.weaponId) {
          const slot = WEAPONS[crate.weaponId].slotType === 'sidearm' ? 3 : 2;
          this.slotWeapons[slot] = crate.weaponId;
          this.slotMags[slot] = WEAPONS[crate.weaponId].magSize;
          this.ammoReserves[WEAPONS[crate.weaponId].ammoType] += WEAPONS[crate.weaponId].magSize * 2;
          this.activeSlot = slot as 1 | 2 | 3;
          this.rebuildPlayerRig();
        }
        if (crate.armorTier && crate.armorTier > this.playerVitals.vestTier) {
          this.playerVitals.vestTier = crate.armorTier;
          this.playerVitals.helmetTier = crate.armorTier;
          this.playerVitals.armor = this.playerVitals.maxArmor;
        } else {
          this.playerVitals.armor = Math.min(this.playerVitals.maxArmor, this.playerVitals.armor + 35);
        }
        if (crate.backpackTier && crate.backpackTier > this.backpack.backpackTier) {
          this.backpack.backpackTier = crate.backpackTier;
        }
        if (crate.consumable) {
          const added = tryAddConsumable(this.backpack, crate.consumable);
          if (added.ok) this.backpack = added.next;
        }
        break;
      }
    }
  }

  private tryReviveAlly(): void {
    for (const actor of this.actors) {
      if (!actor.isAlly || !actor.downed) continue;
      if (Math.hypot(actor.x - this.playerX, actor.z - this.playerZ) <= 3.5) {
        actor.downed = false;
        actor.vitals.hp = 55;
        actor.rig.group.rotation.z = 0;
        this.audio.playPickup();
        break;
      }
    }
  }

  private triggerSubtitle(key: NonNullable<HudSnapshot['subtitleKey']>): void {
    this.subtitleKey = key;
    this.subtitleTimer = 2.6;
  }

  private spawnParticles(x: number, y: number, z: number, count: number, color: number): void {
    for (let i = 0; i < count; i += 1) {
      const slot = this.particlePool[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particlePool.length;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = (Math.random() - 0.5) * 7;
      slot.vy = Math.random() * 4.5 + 1.2;
      slot.vz = (Math.random() - 0.5) * 7;
      slot.life = 0;
      slot.maxLife = 0.25 + Math.random() * 0.25;
      slot.color = color;
    }
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, colorHex: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(x2, y2, z2),
    ]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, ttl: 0.085 });
  }

  private firePlayerWeapon(): void {
    const weaponId = this.slotWeapons[this.activeSlot];
    if (!weaponId || this.reloading || this.fireCooldown > 0) return;

    if (this.slotMags[this.activeSlot] <= 0) {
      this.startReload();
      return;
    }

    const spec = WEAPONS[weaponId];
    this.slotMags[this.activeSlot] -= 1;
    this.fireCooldown = spec.fireIntervalSec;
    this.trauma = Math.min(0.45, this.trauma + (weaponId === 'obsidian_sr' ? 0.22 : 0.09));
    this.audio.playWeaponFire(weaponId, 1);

    const spread = spec.spreadRad * (this.isAds ? spec.adsSpreadMult : 1);
    const originX = this.playerX;
    const originY = this.playerY + (this.isCrouching ? 1.05 : 1.48);
    const originZ = this.playerZ;

    for (let p = 0; p < spec.pellets; p += 1) {
      const yaw = this.playerYaw + (Math.random() - 0.5) * spread;
      const pitch = this.playerPitch + (Math.random() - 0.5) * spread;
      _rayDir
        .set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
        .normalize();

      // Check closest enemy actor hit along ray first, then world cover
      let hitDist = spec.rangeMeters;
      let hitActor: CombatActor | null = null;
      let isHeadshot = false;

      for (const actor of this.actors) {
        if (actor.isAlly || actor.vitals.hp <= 0) continue;
        _v1.set(actor.x - originX, actor.y + 1.0 - originY, actor.z - originZ);
        const proj = _v1.dot(_rayDir);
        if (proj <= 0 || proj > hitDist) continue;
        _v2.copy(_rayDir).multiplyScalar(proj).add(_v3.set(originX, originY, originZ));
        const perp = Math.hypot(_v2.x - actor.x, _v2.z - actor.z);
        const yDiff = _v2.y - actor.y;
        if (perp <= 0.65 && yDiff >= 0.0 && yDiff <= 2.05) {
          hitDist = proj;
          hitActor = actor;
          isHeadshot = yDiff >= 1.52;
        }
      }

      // Check wall/cover occlusion before actor
      this.raycaster.set(_v3.set(originX, originY, originZ), _rayDir);
      this.raycaster.far = hitDist;
      const wallHits = this.raycaster.intersectObjects(this.world.raycastTargets, true);
      if (wallHits.length > 0 && wallHits[0].distance < hitDist) {
        const pt = wallHits[0].point;
        this.spawnTracer(originX, originY - 0.08, originZ, pt.x, pt.y, pt.z, spec.colorHex);
        this.spawnParticles(pt.x, pt.y, pt.z, 4, 0xd6d3d1);
        continue;
      }

      if (hitActor) {
        const hitX = originX + _rayDir.x * hitDist;
        const hitY = originY + _rayDir.y * hitDist;
        const hitZ = originZ + _rayDir.z * hitDist;
        this.spawnTracer(originX, originY - 0.08, originZ, hitX, hitY, hitZ, spec.colorHex);
        this.spawnParticles(hitX, hitY, hitZ, 7, isHeadshot ? 0xfbbf24 : 0xef4444);

        const res = calculateCombatHit({
          weapon: spec,
          distanceMeters: hitDist,
          isHeadshot,
          target: hitActor.vitals,
        });
        hitActor.vitals = res.nextTarget;
        hitActor.hitFlashTimer = 0.06;
        this.damageDealt += res.hpDamage;
        this.hitMarkerTimer = 0.16;
        this.hitMarkerHeadshot = isHeadshot;
        this.audio.playHitMarker(isHeadshot);

        if (res.eliminated) {
          this.handleActorEliminated(hitActor, 'You', spec.name, true);
        }

        // Notify online dev server if connected
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(
            JSON.stringify({
              type: 'shot',
              targetId: hitActor.id,
              isHeadshot,
            }),
          );
        }
      } else {
        const endX = originX + _rayDir.x * spec.rangeMeters;
        const endY = originY + _rayDir.y * spec.rangeMeters;
        const endZ = originZ + _rayDir.z * spec.rangeMeters;
        this.spawnTracer(originX, originY - 0.08, originZ, endX, endY, endZ, spec.colorHex);
      }
    }

    if (this.slotMags[this.activeSlot] === 0) {
      this.startReload();
    }
  }

  private handleActorEliminated(
    victim: CombatActor,
    killerName: string,
    weaponName: string,
    byPlayer: boolean,
  ): void {
    victim.koTimerSec = 0.42;
    this.hitstopTimer = 0.045;
    this.spawnParticles(victim.x, victim.y + 1.0, victim.z, 18, 0xf97316);
    if (byPlayer) {
      this.eliminations += 1;
      if (victim.isDummy) this.tutorialTargetKills += 1;
    }
    this.killFeed.unshift({
      id: `kf_${Date.now()}_${Math.random()}`,
      killer: killerName,
      victim: victim.name,
      weaponName,
      isPlayerKill: byPlayer,
      at: this.survivalSec,
    });
    if (this.killFeed.length > 5) this.killFeed.length = 5;
  }

  private updateSimulation(rawDt: number): void {
    const dt = Math.min(rawDt, 0.05);

    // Update particles & tracers even during brief hitstop
    for (let i = 0; i < this.particlePool.length; i += 1) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat.makeTranslation(0, -50, 0);
        this.particlesMesh.setMatrixAt(i, _mat);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const sc = 1 - p.life / p.maxLife;
      _v1.set(p.x, p.y, p.z);
      _scale.setScalar(sc);
      _quat.identity();
      _mat.compose(_v1, _quat, _scale);
      this.particlesMesh.setMatrixAt(i, _mat);
    }
    this.particlesMesh.instanceMatrix.needsUpdate = true;

    for (let i = this.tracers.length - 1; i >= 0; i -= 1) {
      this.tracers[i].ttl -= dt;
      if (this.tracers[i].ttl <= 0) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        (this.tracers[i].line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitleKey = null;
    }

    if (this.state === 'title') {
      this.tourAngle += dt * 0.14;
      const camR = 38;
      this.camera.position.set(
        Math.sin(this.tourAngle) * camR,
        14.5 + Math.sin(this.tourAngle * 0.7) * 2.5,
        -12 + Math.cos(this.tourAngle) * camR,
      );
      this.camera.lookAt(0, 7, -24);
      this.world.beaconLightMesh.scale.setScalar(1 + Math.sin(this.tourAngle * 6) * 0.25);
      return;
    }

    if (this.state !== 'playing') return;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    this.survivalSec += dt;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const wId = this.slotWeapons[this.activeSlot]!;
        const spec = WEAPONS[wId];
        const needed = spec.magSize - this.slotMags[this.activeSlot];
        const taken = Math.min(needed, this.ammoReserves[spec.ammoType]);
        this.slotMags[this.activeSlot] += taken;
        this.ammoReserves[spec.ammoType] -= taken;
      }
    }

    // Player Movement + Jump + Vaulting
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;
    moveRight += this.virtualMoveX;
    moveForward += this.virtualMoveY;

    const moveMag = Math.hypot(moveForward, moveRight);
    if (moveMag > 1) {
      moveForward /= moveMag;
      moveRight /= moveMag;
    }

    const sprinting = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) && !this.isCrouching && !this.isAds;
    const speed = this.isCrouching ? 3.5 : this.isAds ? 4.2 : sprinting ? 8.6 : 6.1;

    const sinY = Math.sin(this.playerYaw);
    const cosY = Math.cos(this.playerYaw);
    const worldDx = (-sinY * moveForward + cosY * moveRight) * speed * dt;
    const worldDz = (-cosY * moveForward - sinY * moveRight) * speed * dt;

    const resolved = resolveHorizontalCollision(
      this.playerX + worldDx,
      this.playerY,
      this.playerZ + worldDz,
      0.55,
      this.world.colliders,
    );
    this.playerX = resolved.x;
    this.playerZ = resolved.z;
    this.canVault = resolved.canVault;

    if (this.justPressed.has('Space') && this.playerGrounded) {
      this.playerVy = this.canVault ? 8.4 : 6.8;
      this.playerGrounded = false;
      if (this.canVault) {
        this.playerX -= sinY * 0.9;
        this.playerZ -= cosY * 0.9;
      }
    }
    this.justPressed.clear();

    this.playerVy -= 19.5 * dt;
    this.playerY += this.playerVy * dt;
    const floorY = groundHeightAt(this.playerX, this.playerZ);
    if (this.playerY <= floorY) {
      this.playerY = floorY;
      this.playerVy = 0;
      this.playerGrounded = true;
    }

    // Animate Player Rig gait, upper-body breathing, arm aim & smooth crouch
    const stepDist = Math.hypot(worldDx, worldDz);
    const targetUpperY = this.isCrouching ? 0.68 : 0.86;
    if (stepDist > 0.002) {
      this.walkCycle += stepDist * 2.5;
      const stride = Math.sin(this.walkCycle);
      this.playerRig.leftLeg.rotation.x = stride * 0.58;
      this.playerRig.rightLeg.rotation.x = -stride * 0.58;
      this.playerRig.upperBody.position.y = THREE.MathUtils.damp(
        this.playerRig.upperBody.position.y,
        targetUpperY + Math.abs(stride) * 0.035,
        14,
        dt,
      );
      this.playerRig.upperBody.rotation.z = stride * 0.025;
      this.playerRig.upperBody.rotation.x = THREE.MathUtils.damp(
        this.playerRig.upperBody.rotation.x,
        this.isCrouching ? 0.18 : 0.06,
        12,
        dt,
      );
      this.playerRig.leftArm.rotation.x = -stride * 0.14;
    } else {
      const targetL = this.isCrouching ? -0.32 : 0;
      const targetR = this.isCrouching ? 0.24 : 0;
      this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, targetL, 12, dt);
      this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, targetR, 12, dt);
      const breath = Math.sin(performance.now() * 0.0024) * 0.012;
      this.playerRig.upperBody.position.y = THREE.MathUtils.damp(
        this.playerRig.upperBody.position.y,
        targetUpperY + breath,
        12,
        dt,
      );
      this.playerRig.upperBody.rotation.z *= 0.88;
      this.playerRig.upperBody.rotation.x = THREE.MathUtils.damp(
        this.playerRig.upperBody.rotation.x,
        this.isCrouching ? 0.2 : 0.0,
        12,
        dt,
      );
      this.playerRig.leftArm.rotation.x *= 0.88;
    }
    this.playerRig.rightArm.rotation.x = THREE.MathUtils.clamp(this.playerPitch * 0.65, -0.45, 0.45);
    this.playerRig.group.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.group.rotation.y = this.playerYaw;

    if (this.mouseFireHeld || this.keys.has('KeyJ')) {
      this.firePlayerWeapon();
    }

    // Third-person camera with exponential damping + wall pull-in raycast
    const activeSpec = WEAPONS[this.slotWeapons[this.activeSlot] ?? 'kestrel_9'];
    const targetFov = this.isAds ? activeSpec.adsFov : 66;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
    this.camera.updateProjectionMatrix();

    const shoulderOffset = this.isAds ? 0.58 : 0.72;
    const camBackDist = this.isAds ? 2.15 : 3.65;
    const camHeight = this.isCrouching ? 1.24 : 1.68;
    const anchorX = this.playerX + cosY * shoulderOffset;
    const anchorY = this.playerY + camHeight;
    const anchorZ = this.playerZ - sinY * shoulderOffset;

    const desiredX = anchorX + sinY * camBackDist * Math.cos(this.playerPitch);
    const desiredY = anchorY - Math.sin(this.playerPitch) * camBackDist;
    const desiredZ = anchorZ + cosY * camBackDist * Math.cos(this.playerPitch);

    _v1.set(anchorX, anchorY, anchorZ);
    _v2.set(desiredX - anchorX, desiredY - anchorY, desiredZ - anchorZ);
    const desiredLen = _v2.length();
    _v2.normalize();
    this.raycaster.set(_v1, _v2);
    this.raycaster.far = desiredLen;
    const camObs = this.raycaster.intersectObjects(this.world.raycastTargets, true);
    const clampedDist = camObs.length > 0 ? Math.max(1.1, camObs[0].distance - 0.35) : desiredLen;

    const finalCamX = anchorX + _v2.x * clampedDist;
    const finalCamY = Math.max(groundHeightAt(finalCamX, anchorZ + _v2.z * clampedDist) + 0.55, anchorY + _v2.y * clampedDist);
    const finalCamZ = anchorZ + _v2.z * clampedDist;

    const shake = this.trauma * this.trauma * 0.28;
    this.camera.position.set(
      THREE.MathUtils.damp(this.camera.position.x, finalCamX, 18, dt) + (Math.random() - 0.5) * shake,
      THREE.MathUtils.damp(this.camera.position.y, finalCamY, 18, dt) + (Math.random() - 0.5) * shake,
      THREE.MathUtils.damp(this.camera.position.z, finalCamZ, 18, dt),
    );
    this.camera.lookAt(
      this.playerX - sinY * 18,
      anchorY + Math.sin(this.playerPitch) * 18,
      this.playerZ - cosY * 18,
    );

    // Safe Zone progression & thermal storm damage
    const prevStage = this.zone.stage;
    this.zone = advanceZoneState(this.zone, dt);
    if (prevStage === 'waiting' && this.zone.stage === 'shrinking') {
      this.triggerSubtitle('zone');
    }
    this.world.zoneBarrierMesh.position.set(this.zone.currentCenterX, 14, this.zone.currentCenterZ);
    this.world.zoneBarrierMesh.scale.set(this.zone.currentRadius, 1, this.zone.currentRadius);

    if (this.mode !== 'tutorial' && !isInsideSafeZone(this.playerX, this.playerZ, this.zone)) {
      this.playerVitals.hp = Math.max(0, this.playerVitals.hp - this.zone.damagePerSec * dt);
    }

    // Supply Drop descent
    if (this.mode !== 'tutorial') {
      this.supplyDropTimer -= dt;
      if (this.supplyDropTimer <= 0) {
        this.supplyDropTimer = 34;
        this.spawnSupplyDrop();
      }
    }
    for (const c of this.crates) {
      if (c.isSupplyDrop && !c.opened) {
        const floor = groundHeightAt(c.x, c.z);
        if (c.y > floor) {
          c.y = Math.max(floor, c.y - 4.8 * dt);
          c.mesh.position.y = c.y;
          if (c.y <= floor && c.parachute) c.parachute.visible = false;
        }
      }
    }

    // Update Grenades
    for (let i = this.grenades.length - 1; i >= 0; i -= 1) {
      const g = this.grenades[i];
      g.fuseSec -= dt;
      const gFloor = groundHeightAt(g.x, g.z);
      if (g.y > gFloor + 0.18 || g.vy > 0) {
        g.vy -= 18 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        if (g.y <= gFloor + 0.15) {
          g.y = gFloor + 0.15;
          g.vx *= 0.35;
          g.vz *= 0.35;
          g.vy = 0;
        }
      }
      g.mesh.position.set(g.x, g.y, g.z);
      g.warningRing.visible = g.fuseSec < 0.7;
      g.warningRing.position.set(g.x, gFloor + 0.08, g.z);

      if (g.fuseSec <= 0) {
        this.audio.playExplosion();
        this.trauma = Math.min(0.75, this.trauma + 0.45);
        this.spawnParticles(g.x, g.y + 0.4, g.z, 26, 0xf97316);
        for (const actor of this.actors) {
          if (actor.isAlly || actor.vitals.hp <= 0) continue;
          const d = Math.hypot(actor.x - g.x, actor.z - g.z);
          if (d <= 5.5) {
            const dmg = Math.round(92 * (1 - d / 6.2));
            actor.vitals.hp = Math.max(0, actor.vitals.hp - dmg);
            this.damageDealt += dmg;
            if (actor.vitals.hp <= 0) {
              this.handleActorEliminated(actor, 'You', 'Arc Frag', true);
            }
          }
        }
        this.scene.remove(g.mesh, g.warningRing);
        this.grenades.splice(i, 1);
      }
    }

    // Update Ping TTLs
    for (let i = this.pings.length - 1; i >= 0; i -= 1) {
      this.pings[i].ttl -= dt;
      if (this.pings[i].ttl <= 0) this.pings.splice(i, 1);
    }

    // Update Bot AI (3 distinct movement & combat policies)
    this.updateBots(dt);

    // Tutorial progression checks
    if (this.mode === 'tutorial') {
      if (this.tutorialStep === 1 && this.playerZ < -10) {
        this.tutorialStep = 2;
      } else if (this.tutorialStep === 2 && this.tutorialOpenedCrate && this.tutorialTargetKills >= 2) {
        this.tutorialStep = 3;
      } else if (this.tutorialStep === 3 && this.tutorialUsedItem) {
        this.tutorialStep = 4;
      }
    }

    // Sync online dev server position periodically
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.wsSyncAccum += dt;
      if (this.wsSyncAccum >= 0.1) {
        this.wsSyncAccum = 0;
        this.ws.send(
          JSON.stringify({
            type: 'move',
            x: this.playerX,
            y: this.playerY,
            z: this.playerZ,
            yaw: this.playerYaw,
          }),
        );
      }
    }

    // Check Match Win/Loss
    const enemyTeams = new Set(
      this.actors.filter((a) => !a.isAlly && a.vitals.hp > 0).map((a) => a.teamId),
    );
    const outcome = evaluateMatchOutcome({
      playerTeamAlive: this.playerVitals.hp > 0,
      enemyTeamsAlive: enemyTeams.size,
      mode: this.mode,
      tutorialCompleted: this.tutorialStep === 4,
    });

    if (outcome !== 'ongoing') {
      this.victory = outcome === 'victory';
      this.placement = this.victory ? 1 : 1 + enemyTeams.size;
      if (this.victory) this.audio.playVictory();
      else this.audio.playDefeat();
      this.setBodyState('gameover');
      this.emitHudSnapshot();
      return;
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateBots(dt: number): void {
    const diff = getBotDifficultyProfile(this.settings.botDifficulty);
    let activeAttackers = 0;

    for (let i = this.actors.length - 1; i >= 0; i -= 1) {
      const bot = this.actors[i];
      if (bot.hitFlashTimer > 0) {
        bot.hitFlashTimer -= dt;
      }
      if (bot.vitals.hp <= 0) {
        bot.koTimerSec -= dt;
        bot.rig.group.rotation.x = Math.min(Math.PI / 2, bot.rig.group.rotation.x + dt * 5);
        if (bot.koTimerSec <= 0) {
          this.scene.remove(bot.rig.group);
          this.actors.splice(i, 1);
        }
        continue;
      }

      if (bot.downed) {
        bot.downedTimerSec -= dt;
        bot.rig.group.rotation.z = 0.8;
        if (bot.downedTimerSec <= 0) {
          bot.vitals.hp = 0;
          this.handleActorEliminated(bot, 'Zone', 'Bleedout', false);
        }
        continue;
      }

      if (bot.isDummy) {
        bot.rig.group.position.set(bot.x, bot.y, bot.z);
        continue;
      }

      // Zone damage for enemy bots too
      if (!isInsideSafeZone(bot.x, bot.z, this.zone)) {
        bot.vitals.hp = Math.max(0, bot.vitals.hp - this.zone.damagePerSec * 0.8 * dt);
        if (bot.vitals.hp <= 0) {
          this.handleActorEliminated(bot, 'Caldera Zone', 'Thermal Ring', false);
          continue;
        }
      }

      // Target selection: allies target nearest enemy bot; enemies target player or nearest bot
      let targetX = this.playerX;
      let targetZ = this.playerZ;
      let targetIsPlayer = !bot.isAlly;
      let targetActor: CombatActor | null = null;
      let minDist = bot.isAlly ? Infinity : Math.hypot(this.playerX - bot.x, this.playerZ - bot.z);

      for (const other of this.actors) {
        if (other.id === bot.id || other.teamId === bot.teamId || other.vitals.hp <= 0) continue;
        const d = Math.hypot(other.x - bot.x, other.z - bot.z);
        if (d < minDist) {
          minDist = d;
          targetX = other.x;
          targetZ = other.z;
          targetIsPlayer = false;
          targetActor = other;
        }
      }

      // Allies follow player when no enemy is within 32m
      if (bot.isAlly && minDist > 32) {
        targetX = this.playerX + bot.strafeSign * 3.5;
        targetZ = this.playerZ + 3.0;
        minDist = Math.hypot(targetX - bot.x, targetZ - bot.z);
        targetActor = null;
        targetIsPlayer = false;
      }

      const toTargetX = targetX - bot.x;
      const toTargetZ = targetZ - bot.z;
      const dist = Math.max(0.01, Math.hypot(toTargetX, toTargetZ));
      bot.yaw = Math.atan2(-toTargetX, -toTargetZ);

      // Distinct Movement Policies by Archetype
      bot.strafeFlipTimer -= dt;
      if (bot.strafeFlipTimer <= 0) {
        bot.strafeFlipTimer = 1.6 + Math.random() * 1.4;
        bot.strafeSign *= -1;
      }

      let moveSpeed = 3.8;
      let desiredDirX = 0;
      let desiredDirZ = 0;
      const dirX = toTargetX / dist;
      const dirZ = toTargetZ / dist;
      const perpX = -dirZ * bot.strafeSign;
      const perpZ = dirX * bot.strafeSign;

      if (!isInsideSafeZone(bot.x, bot.z, this.zone)) {
        // Seek safe zone center urgently
        const zx = this.zone.currentCenterX - bot.x;
        const zz = this.zone.currentCenterZ - bot.z;
        const zd = Math.max(1, Math.hypot(zx, zz));
        desiredDirX = zx / zd;
        desiredDirZ = zz / zd;
        moveSpeed = 5.4;
      } else if (bot.archetype === 'strider') {
        // Policy 1: Rusher / Flanker closes inside 12m with lateral weave
        moveSpeed = 5.0;
        if (dist > 11) {
          desiredDirX = dirX * 0.78 + perpX * 0.45;
          desiredDirZ = dirZ * 0.78 + perpZ * 0.45;
        } else {
          desiredDirX = perpX;
          desiredDirZ = perpZ;
        }
      } else if (bot.archetype === 'watcher') {
        // Policy 2: Kiter / Marksman holds 24..38m distance and backs off if approached
        moveSpeed = 3.9;
        if (dist < 18) {
          desiredDirX = -dirX * 0.8 + perpX * 0.45;
          desiredDirZ = -dirZ * 0.8 + perpZ * 0.45;
        } else if (dist > 42) {
          desiredDirX = dirX;
          desiredDirZ = dirZ;
        } else {
          desiredDirX = perpX * 0.35;
          desiredDirZ = perpZ * 0.35;
        }
      } else {
        // Policy 3: Armored Bastion marches forward methodically to close range
        moveSpeed = 3.1;
        if (dist > 9) {
          desiredDirX = dirX;
          desiredDirZ = dirZ;
        }
      }

      const dMag = Math.hypot(desiredDirX, desiredDirZ);
      if (dMag > 0.01) {
        const stepX = (desiredDirX / dMag) * moveSpeed * dt;
        const stepZ = (desiredDirZ / dMag) * moveSpeed * dt;
        const col = resolveHorizontalCollision(bot.x + stepX, bot.y, bot.z + stepZ, 0.55, this.world.colliders);
        bot.x = col.x;
        bot.z = col.z;
        bot.y = groundHeightAt(bot.x, bot.z);
        bot.walkPhase += Math.hypot(stepX, stepZ) * 2.3;
        bot.rig.leftLeg.rotation.x = Math.sin(bot.walkPhase) * 0.55;
        bot.rig.rightLeg.rotation.x = -Math.sin(bot.walkPhase) * 0.55;
      }

      bot.rig.group.position.set(bot.x, bot.y, bot.z);
      bot.rig.group.rotation.y = bot.yaw;

      // Combat Attack + Crowd Token Pool (max 3 simultaneous enemy attackers on player)
      const weapon = WEAPONS[bot.weaponId];
      bot.fireCooldown -= dt;
      if (
        (targetIsPlayer || targetActor !== null) &&
        dist <= weapon.rangeMeters * 0.85 &&
        bot.fireCooldown <= 0 &&
        (!targetIsPlayer || activeAttackers < 3)
      ) {
        if (targetIsPlayer) activeAttackers += 1;

        // Heavy bots (Watcher/Bastion) show explicit 0.45s telegraph ring before firing
        if ((bot.archetype === 'watcher' || bot.archetype === 'bastion') && bot.telegraphTimer <= 0) {
          bot.telegraphTimer = 0.45;
          bot.rig.telegraphRing.visible = true;
          continue;
        }

        if (bot.telegraphTimer > 0) {
          bot.telegraphTimer -= dt;
          if (bot.telegraphTimer > 0) continue;
          bot.rig.telegraphRing.visible = false;
        }

        // Line-of-sight check before bot fires
        _v1.set(bot.x, bot.y + 1.4, bot.z);
        _v2.set(targetX - bot.x, 0, targetZ - bot.z).normalize();
        this.raycaster.set(_v1, _v2);
        this.raycaster.far = dist;
        const blocked = this.raycaster.intersectObjects(this.world.raycastTargets, true).length > 0;
        bot.fireCooldown = weapon.fireIntervalSec + diff.reactionSec + Math.random() * 0.45;
        if (blocked) continue;

        this.spawnTracer(
          bot.x,
          bot.y + 1.35,
          bot.z,
          targetX,
          groundHeightAt(targetX, targetZ) + 1.2,
          targetZ,
          weapon.colorHex,
        );
        if (dist < 42) {
          this.audio.playWeaponFire(bot.weaponId, Math.max(0.15, 1 - dist / 45));
          if (targetIsPlayer) this.triggerSubtitle('gunshot');
        }

        const hitRoll = Math.random() < diff.aimAccuracy * (dist < 18 ? 1.1 : 0.72);
        if (hitRoll) {
          if (targetIsPlayer) {
            const hit = calculateCombatHit({
              weapon: { ...weapon, damage: Math.round(weapon.damage * diff.damageScale) },
              distanceMeters: dist,
              isHeadshot: false,
              target: this.playerVitals,
            });
            this.playerVitals = hit.nextTarget;
            this.trauma = Math.min(0.45, this.trauma + 0.14);
          } else if (targetActor) {
            const hit = calculateCombatHit({
              weapon,
              distanceMeters: dist,
              isHeadshot: false,
              target: targetActor.vitals,
            });
            targetActor.vitals = hit.nextTarget;
            if (hit.eliminated) {
              if (targetActor.isAlly) {
                targetActor.downed = true;
                targetActor.downedTimerSec = 18;
                targetActor.vitals.hp = 1;
              } else {
                this.handleActorEliminated(targetActor, bot.name, weapon.name, false);
              }
            }
          }
        }
      } else {
        bot.rig.telegraphRing.visible = false;
      }
    }
  }

  private connectOnlineDevServer(displayName: string): void {
    this.disconnectOnlineDevServer();
    this.wsStatus = 'connecting';
    void fetch('/api/matchmaking/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName }),
    })
      .then((res) => res.json())
      .then((data: { ok: boolean; session?: { token: string } }) => {
        if (!data.ok || !data.session || this.disposed) {
          this.wsStatus = 'error';
          return;
        }
        const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        this.ws = new WebSocket(`${proto}//${window.location.host}/ws/match?token=${encodeURIComponent(data.session.token)}`);
        this.ws.onopen = () => {
          this.wsStatus = 'connected';
          this.pingTimerId = window.setInterval(() => {
            if (this.ws && this.ws.readyState === WebSocket.OPEN) {
              this.ws.send(JSON.stringify({ type: 'ping', sentAt: Date.now() }));
            }
          }, 2500);
        };
        this.ws.onmessage = (ev) => {
          try {
            const msg = JSON.parse(String(ev.data)) as { type?: string; sentAt?: number };
            if (msg.type === 'pong' && typeof msg.sentAt === 'number') {
              this.wsLatencyMs = Math.max(1, Date.now() - msg.sentAt);
            }
          } catch {
            // ignore
          }
        };
        this.ws.onclose = () => {
          if (this.mode === 'online_dev' && this.state === 'playing') {
            this.wsStatus = 'reconnecting';
          } else {
            this.wsStatus = 'offline';
          }
        };
        this.ws.onerror = () => {
          this.wsStatus = 'error';
        };
      })
      .catch(() => {
        this.wsStatus = 'error';
      });
  }

  private disconnectOnlineDevServer(): void {
    if (this.pingTimerId) {
      window.clearInterval(this.pingTimerId);
      this.pingTimerId = 0;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.wsStatus = 'offline';
    this.wsLatencyMs = 0;
  }

  private emitHudSnapshot(): void {
    let nearbyLootLabel: string | null = null;
    for (const c of this.crates) {
      if (!c.opened && Math.hypot(c.x - this.playerX, c.z - this.playerZ) <= 3.6) {
        nearbyLootLabel = c.label;
        break;
      }
    }
    let nearbyReviveName: string | null = null;
    for (const a of this.actors) {
      if (a.isAlly && a.downed && Math.hypot(a.x - this.playerX, a.z - this.playerZ) <= 3.6) {
        nearbyReviveName = a.name;
        break;
      }
    }

    const enemies = this.actors.filter((a) => !a.isAlly && a.vitals.hp > 0);
    const allies = this.actors
      .filter((a) => a.isAlly && a.vitals.hp > 0)
      .map((a) => ({ id: a.id, name: a.name, hp: a.vitals.hp, downed: a.downed, x: a.x, z: a.z }));

    const w1 = this.slotWeapons[1];
    const w2 = this.slotWeapons[2];
    const w3 = this.slotWeapons[3];

    this.onSnapshot({
      state: this.state,
      mode: this.mode,
      hp: Math.round(this.playerVitals.hp),
      maxHp: this.playerVitals.maxHp,
      armor: Math.round(this.playerVitals.armor),
      maxArmor: this.playerVitals.maxArmor,
      helmetTier: this.playerVitals.helmetTier,
      vestTier: this.playerVitals.vestTier,
      aliveCount: (this.playerVitals.hp > 0 ? 1 : 0) + enemies.length + allies.length,
      totalCount: this.mode === 'tutorial' ? 4 : this.mode === 'squad' ? 20 : this.mode === 'duo' ? 18 : 17,
      eliminations: this.eliminations,
      damageDealt: this.damageDealt,
      survivalSec: Math.floor(this.survivalSec),
      placement: this.placement,
      victory: this.victory,
      activeSlot: this.activeSlot,
      slots: {
        1: { weaponId: w1, mag: this.slotMags[1], reserve: w1 ? this.ammoReserves[WEAPONS[w1].ammoType] : 0 },
        2: { weaponId: w2, mag: this.slotMags[2], reserve: w2 ? this.ammoReserves[WEAPONS[w2].ammoType] : 0 },
        3: { weaponId: w3, mag: this.slotMags[3], reserve: this.ammoReserves[WEAPONS[w3].ammoType] },
      },
      reloading: this.reloading,
      reloadProgress:
        this.reloading && this.slotWeapons[this.activeSlot]
          ? 1 - this.reloadTimer / WEAPONS[this.slotWeapons[this.activeSlot]!].reloadSec
          : 0,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      isOutsideZone: this.mode !== 'tutorial' && !isInsideSafeZone(this.playerX, this.playerZ, this.zone),
      canVault: this.canVault,
      nearbyLootLabel,
      nearbyReviveName,
      hitMarkerTimer: this.hitMarkerTimer,
      hitMarkerHeadshot: this.hitMarkerHeadshot,
      backpack: { ...this.backpack },
      zone: { ...this.zone },
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      killFeed: [...this.killFeed],
      subtitleKey: this.settings.subtitlesEnabled ? this.subtitleKey : null,
      tutorialStep: this.tutorialStep,
      tutorialTargetKills: this.tutorialTargetKills,
      allies,
      minimapCrates: this.crates.filter((c) => !c.opened).map((c) => ({ x: c.x, z: c.z, isSupplyDrop: c.isSupplyDrop })),
      minimapPings: [...this.pings],
      minimapEnemies: enemies.slice(0, 6).map((e) => ({ x: e.x, z: e.z })),
      wsStatus: this.wsStatus,
      wsLatencyMs: this.wsLatencyMs,
      isSoftwareGl: this.isSoftwareGl,
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTimeMs) / 1000);
    this.lastTimeMs = now;

    this.updateSimulation(rawDt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName ?? '')) return;

    if (this.state === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startMatch(this.settings.lastMode);
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.state === 'playing') {
        this.pauseMatch();
      } else if (this.state === 'paused') {
        this.resumeMatch();
      }
      return;
    }

    if (e.code === 'KeyM') {
      this.settings = { ...this.settings, mutedAll: !this.settings.mutedAll };
      this.syncAudioSettings();
      this.emitHudSnapshot();
      return;
    }

    if (this.state !== 'playing') return;

    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keys.add(e.code);

    if (e.code === 'Digit1') this.switchSlot(1);
    else if (e.code === 'Digit2') this.switchSlot(2);
    else if (e.code === 'Digit3') this.switchSlot(3);
    else if (e.code === 'Digit4') this.tryUseHeal();
    else if (e.code === 'Digit5' || e.code === 'KeyG') this.tryThrowFrag();
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyE') this.tryInteractCrate();
    else if (e.code === 'KeyF') this.tryReviveAlly();
    else if (e.code === 'KeyC') this.isCrouching = !this.isCrouching;
    else if (e.code === 'KeyV') this.isAds = !this.isAds;
    else if (e.code === 'KeyQ') this.placePingMarker();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = (): void => {
    this.keys.clear();
    this.mouseFireHeld = false;
    this.draggingLook = false;
  };

  private onCanvasPointerDown = (e: PointerEvent): void => {
    if (this.state !== 'playing') return;
    this.audio.unlock();
    if (e.button === 2) {
      this.isAds = true;
      return;
    }
    if (e.pointerType === 'mouse') {
      this.draggingLook = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.mouseFireHeld = true;
      if (!this.pointerLocked && !this.isSoftwareGl) {
        this.renderer.domElement.requestPointerLock?.();
      }
    }
  };

  private onCanvasPointerMove = (e: PointerEvent): void => {
    if (this.state !== 'playing') return;
    const sens = (this.isAds ? this.settings.adsSensitivity : this.settings.cameraSensitivity) * 0.0024;
    if (this.pointerLocked) {
      this.playerYaw -= e.movementX * sens;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - e.movementY * sens, -0.75, 0.55);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.playerYaw -= dx * sens * 1.5;
      this.playerPitch = THREE.MathUtils.clamp(this.playerPitch - dy * sens * 1.5, -0.75, 0.55);
    }
  };

  private onCanvasPointerUp = (e: PointerEvent): void => {
    if (e.button === 2) {
      this.isAds = false;
      return;
    }
    this.mouseFireHeld = false;
    this.draggingLook = false;
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.state === 'playing') e.preventDefault();
  };

  private bindInputListeners(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.handleResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    dom.addEventListener('pointerdown', this.onCanvasPointerDown);
    window.addEventListener('pointermove', this.onCanvasPointerMove);
    window.addEventListener('pointerup', this.onCanvasPointerUp);
    dom.addEventListener('contextmenu', this.onContextMenu);
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.disconnectOnlineDevServer();
    this.audio.dispose();

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    dom.removeEventListener('pointerdown', this.onCanvasPointerDown);
    window.removeEventListener('pointermove', this.onCanvasPointerMove);
    window.removeEventListener('pointerup', this.onCanvasPointerUp);
    dom.removeEventListener('contextmenu', this.onContextMenu);

    this.clearDynamicEntities();
    this.world.dispose();
    this.particlesMesh.geometry.dispose();
    (this.particlesMesh.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
