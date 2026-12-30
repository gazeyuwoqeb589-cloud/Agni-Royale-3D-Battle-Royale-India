import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BattleAudio } from './audio';
import { buildIsland, BuiltIsland } from './islandBuilder';
import {
  CharacterRig,
  createAirdropCrate,
  createCharacterModel,
  createDeathCrateMesh,
  createDropPlane,
  createGlooWallMesh,
  createLootMesh,
  createPetModel,
} from './models';
import { type CatalogWeaponDef, VENDING_ITEMS, WEAPON_CATALOG_100 } from './weaponsCatalog';
import {
  CHARACTERS,
  CustomMatchFormat,
  DamagePopup,
  EMOTES,
  EmoteId,
  getLevelFromXp,
  GUN_SKINS,
  HeroKillBanner,
  HudSnapshot,
  KillFeedEntry,
  loadSave,
  LootKind,
  MapVariant,
  MatchPhase,
  MatchSummary,
  ONLINE_MAX_PLAYERS,
  ONLINE_MIN_PLAYERS,
  PersistentSave,
  PETS,
  PlayMode,
  SKINS,
  TOTAL_PLAYERS,
  WeaponId,
  WEAPONS,
  WeaponSlotState,
  writeSave,
} from './types';
import type { OnlinePlayerState } from '../lib/onlineService';

interface LootItem {
  id: number;
  kind: LootKind;
  weaponId?: WeaponId;
  catalogId?: string;
  amount: number;
  x: number;
  y: number;
  z: number;
  active: boolean;
  mesh: THREE.Group;
  phase: number;
}

interface GlooWallEntity {
  id: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  hp: number;
  maxHp: number;
  popT: number;
  mesh: THREE.Group;
}

interface BotEntity {
  id: number;
  name: string;
  alive: boolean;
  inPlane: boolean;
  planeJumpT: number;
  parachuteOpen: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  weaponId: WeaponId;
  rig: CharacterRig;
  flashTimer: number;
  fireCooldown: number;
  aiGoalX: number;
  aiGoalZ: number;
  aiRetargetTimer: number;
  walkPhase: number;
}

interface Tracer {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
}

type ParticleMode = 'spark' | 'smoke' | 'rise' | 'blood';

interface Particle {
  mesh: THREE.Mesh;
  active: boolean;
  mode: ParticleMode;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
}

interface VfxRing {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface AllyEntity {
  name: string;
  alive: boolean;
  inPlane: boolean;
  parachuteOpen: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  armor: number;
  weaponId: WeaponId;
  rig: CharacterRig;
  flashTimer: number;
  muzzleTimer: number;
  fireCooldown: number;
  walkPhase: number;
  status: 'follow' | 'combat' | 'rescue' | 'reviving' | 'down';
  reviveProgress: number;
  placedCoverForKnock: boolean;
  regenTimer: number;
}

interface GunBlip {
  x: number;
  z: number;
  life: number;
}

const BOT_NAMES = [
  'RajuPro', 'BholaOP', 'ChintuFF', 'SunnyBoy', 'VikramX', 'GoluMax',
  'KaranYT', 'NehaAce', 'TituGamer', 'ArjunPro', 'RockyBR', 'ShyamOP',
  'AmanKing', 'KajalFF', 'DeepakX', 'RanchiOP', 'PatnaKing', 'MumbaiX',
  'DelhiDon', 'KolkataFF', 'PunePro', 'JaipurOP', 'SuratKing', 'LucknowX',
  'BhopalFF', 'KochiPro', 'ChennaiOP', 'GoaVibe', 'ShillongX', 'IndoreFF',
  'RaipurPro', 'VizagOP', 'NagpurX', 'NoidaKing', 'GayaFF', 'BokaroOP',
  'DhanbadX', 'Jamshedpur', 'Hazaribagh',
];

export class BooyahEngine {
  private readonly container: HTMLElement;
  private readonly onSnapshot: (snap: HudSnapshot) => void;
  private readonly isSoftwareGl: boolean;
  private readonly isTouchDevice: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly sunLight: THREE.DirectionalLight;
  private island: BuiltIsland;
  private readonly audio: BattleAudio;
  private readonly playerRig: CharacterRig;
  private petGroup: THREE.Group;
  private readonly plane: { group: THREE.Group; propellers: THREE.Object3D[] };

  // Dynamic pools
  private lootItems: LootItem[] = [];
  private glooWallsList: GlooWallEntity[] = [];
  private deathCrates: THREE.Group[] = [];
  private bots: BotEntity[] = [];
  private ally: AllyEntity | null = null;
  private tracers: Tracer[] = [];
  private particles: Particle[] = [];
  private puffs: Particle[] = [];
  private vfxRings: VfxRing[] = [];
  private reviveBeam: THREE.Mesh;
  private gunBlips: GunBlip[] = [];
  private nextLootId = 1;
  private nextGlooId = 1;
  private nextFeedId = 1;
  private nextPopupId = 1;

  // Persistent save & state
  private save: PersistentSave;
  private phase: MatchPhase = 'lobby';
  private mode: PlayMode = 'offline';
  private mapVariant: MapVariant = 'normal';
  private targetMatchPlayers = TOTAL_PLAYERS;
  private unlimitedGloo = false;
  private summary: MatchSummary | null = null;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private fullMapCanvas: HTMLCanvasElement | null = null;
  private onMatchEnd?: (result: { coinsEarned: number; xpEarned: number; newLevel: number; isVictory: boolean; kills: number }) => void;

  // Online multiplayer & Spectate
  private remotePlayers = new Map<string, { state: OnlinePlayerState; rig: CharacterRig; targetX: number; targetY: number; targetZ: number }>();
  private spectatingUserId: string | null = null;
  private spectatingName: string | null = null;
  private lastOnlinePush = 0;
  private onShootOnlinePlayer?: (targetUserId: string, damage: number, weapon: string, headshot: boolean) => void;
  private onGlooWallPlaced?: (x: number, y: number, z: number, rotY: number, skinId: string) => void;
  private readonly muzzleLight: THREE.PointLight;
  private readonly sharedTracerGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 6);
  private readonly sharedRingGeo = new THREE.RingGeometry(0.45, 0.72, 22);
  private readonly sharedPuffGeo = new THREE.SphereGeometry(0.24, 6, 5);
  private onLocalStatePush?: (state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    hp: number;
    alive: boolean;
    phase: MatchPhase;
    skinId: string;
    gunSkinId: string;
    weaponId: WeaponId;
    parachuteOpen: boolean;
    characterId: string;
    petId: string;
    kills: number;
    emoteId: EmoteId;
    crouching: boolean;
    downed?: boolean;
    reviveTarget?: string;
  }) => void;

  // Supply Airdrop & Warmup
  private airdrop: { root: THREE.Group; chute: THREE.Group; x: number; y: number; z: number; landed: boolean; active: boolean } | null = null;
  private airdropTimer = 12;
  private warmupTimer = 0;

  // Plane trajectory
  private planeStart = new THREE.Vector3();
  private planeEnd = new THREE.Vector3();
  private planeProgress = 0;

  // Player state
  private px = 0;
  private py = 1.0;
  private pz = 10;
  private pvy = 0;
  private grounded = true;
  private parachuteOpen = false;
  private yaw = Math.PI;
  private pitch = 0.22;
  private hp = 100;
  private readonly maxHp = 100;
  private armor = 0;
  private readonly maxArmor = 100;
  private helmetLevel = 1;
  private vestLevel = 1;
  private ffTokens = 150;
  private medkits = 2;
  private glooWalls = 4;
  private maxGlooWalls = 10;
  private downed = false;
  private downedTimer = 0;
  private nearbyVendingName: string | null = null;
  private nearbyReviveName: string | null = null;
  private nearbyReviveUid: string | null = null;
  private hasDownedTeammate = false;
  private healingTimer = 0;
  private readonly healDuration = 2.0;

  // Active Character Skill state
  private skillCooldown = 0;
  private skillActiveTimer = 0;
  private skillHealAccum = 0;
  private footDustTimer = 0;
  private skillOrbTimer = 0;
  private healOrbTimer = 0;
  private wasGrounded = true;
  private playerInvulnTimer = 0;
  private lastShadowX = 9999;
  private lastShadowZ = 9999;

  private kills = 0;
  private headshots = 0;
  private killStreak = 0;
  private bestStreak = 0;
  private lastKillTime = -999;
  private allyKills = 0;
  private damageDealt = 0;
  private survivalSec = 0;
  private walkPhase = 0;
  private victoryOrbitAngle = 0;
  private victoryFireworkTimer = 0;

  private slots: (WeaponSlotState | null)[] = [null, null, null];
  private activeSlot = 0;
  private fireCooldown = 0;
  private reloadTimer = 0;
  private ads = false;
  private playerFlashTimer = 0;
  private muzzleFlashTimer = 0;
  private shake = 0;
  private damagedFlash = 0;
  private hitMarker: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private hitMarkerTimer = 0;
  private nearbyLootLabel: string | null = null;
  private pointerLocked = false;
  private mouseDown = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragRotating = false;

  // Touch & movement toggle inputs
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchFiring = false;
  private sprintToggle = false;
  private crouching = false;

  // Emote state
  private activeEmote: EmoteId = 'none';
  private emoteTimer = 0;

  // Safe Zone state
  private zoneCenterX = 0;
  private zoneCenterZ = 0;
  private zoneRadius = 120;
  private targetZoneX = 0;
  private targetZoneZ = 0;
  private targetZoneRadius = 64;
  private zoneStage = 1;
  private zoneTimer = 28;
  private zoneShrinking = false;
  private zoneTickAccum = 0;

  // UI lists
  private killFeed: KillFeedEntry[] = [];
  private damagePopups: DamagePopup[] = [];
  private bannerText: string | null = null;
  private bannerTimer = 0;
  private heroBanner: HeroKillBanner | null = null;
  private heroBannerTimer = 0;
  private nextHeroBannerId = 1;

  // Loop & helpers
  private readonly keys = new Set<string>();
  private frameId = 0;
  private disposed = false;
  private lastFrameTime = 0;
  private elapsed = 0;
  private lastHudPush = 0;
  private lastMiniDraw = 0;
  private resizeObserver: ResizeObserver;
  private readonly _rayOrigin = new THREE.Vector3();
  private readonly _rayDir = new THREE.Vector3();
  private readonly _tmpV = new THREE.Vector3();
  private readonly _v1 = new THREE.Vector3();
  private readonly _v2 = new THREE.Vector3();
  private readonly _muzzleWorld = new THREE.Vector3();
  private readonly _projV = new THREE.Vector3();
  private readonly _camTarget = new THREE.Vector3();
  private readonly _camPos = new THREE.Vector3();

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.save = loadSave();
    this.isTouchDevice =
      typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    this.audio = new BattleAudio();
    this.audio.setMuted(this.save.muted);

    this.isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.save.graphicsQuality === 'ultra' ? 0.95 : this.save.graphicsQuality === 'high' ? 0.92 : 0.9;
    this.renderer.setPixelRatio(this.getOptimalPixelRatio());
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.save.graphicsQuality !== 'smooth';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyHex = 0x4b7cb0;
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(skyHex, this.save.graphicsQuality === 'ultra' ? 0.0018 : 0.0026);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.35, 620);

    // Balanced Outdoor Golden-Hour 3-Point Rig (crisp deep colors, readable shadows, ZERO white washout!)
    const hemi = new THREE.HemisphereLight(0x8bc4f5, 0x24421b, 0.56);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffcf94, 1.85);
    this.sunLight.position.set(70, 86, 52);
    this.sunLight.castShadow = !this.isSoftwareGl && this.save.graphicsQuality !== 'smooth';
    const smSize = !this.isTouchDevice && this.save.graphicsQuality === 'ultra' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(smSize, smSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.camera.left = -56;
    this.sunLight.shadow.camera.right = 56;
    this.sunLight.shadow.camera.top = 56;
    this.sunLight.shadow.camera.bottom = -56;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rim = new THREE.DirectionalLight(0x3b82f6, 0.52);
    rim.position.set(-58, 30, -56);
    this.scene.add(rim);

    // Reusable dynamic muzzle flash light (zero GC per shot)
    this.sharedTracerGeo.rotateX(Math.PI / 2);
    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 14);
    this.scene.add(this.muzzleLight);

    // Build initial Normal Map
    this.island = buildIsland(this.mapVariant);
    this.scene.add(this.island.root);

    // Drop Plane
    this.plane = createDropPlane();
    this.plane.group.visible = false;
    this.scene.add(this.plane.group);

    // Player Hero Rig + Companion Pet
    this.playerRig = createCharacterModel(this.save.activeSkin, true);
    this.playerRig.setGunSkin(this.save.activeGunSkin);
    this.scene.add(this.playerRig.root);

    this.petGroup = createPetModel(this.save.activePet);
    this.scene.add(this.petGroup);

    // Reusable pooled tracers (zero GC per bullet!)
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const m = new THREE.Mesh(this.sharedTracerGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.tracers.push({ mesh: m, active: false, life: 0, maxLife: 0.085 });
    }

    // Pooled sparks & blood splatter
    const pGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    for (let i = 0; i < 96; i++) {
      const m = new THREE.Mesh(pGeo, new THREE.MeshBasicMaterial({ color: 0xffd166 }));
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, active: false, mode: 'spark', vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.4, startScale: 1 });
    }

    // Pooled soft puffs (footstep dust, gun smoke, skill orbs, heal orbs)
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(
        this.sharedPuffGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, depthWrite: false })
      );
      m.visible = false;
      this.scene.add(m);
      this.puffs.push({ mesh: m, active: false, mode: 'smoke', vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.55, startScale: 1 });
    }

    // Pooled additive shockwave rings (headshots, eliminations, skill bursts, landing dust, gloo deploy, revive)
    for (let i = 0; i < 20; i++) {
      const m = new THREE.Mesh(
        this.sharedRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      m.visible = false;
      this.scene.add(m);
      this.vfxRings.push({ mesh: m, active: false, life: 0, maxLife: 0.45, startScale: 0.4, endScale: 2.8 });
    }

    // Revive energy beam connecting AI teammate to knocked player
    this.reviveBeam = new THREE.Mesh(
      this.sharedTracerGeo,
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.reviveBeam.visible = false;
    this.scene.add(this.reviveBeam);

    this.setupLobbyPose();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('contextmenu', this.handleContextMenu);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('visibilitychange', this.handleBlur);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.pushSnapshot(true);
    this.lastFrameTime = performance.now();
    this.tick();
  }

  private getOptimalPixelRatio(): number {
    if (this.isSoftwareGl || this.save.graphicsQuality === 'smooth') return 1;
    const dpr = window.devicePixelRatio || 1;
    if (this.isTouchDevice) {
      return this.save.graphicsQuality === 'ultra' ? Math.min(dpr, 1.75) : Math.min(dpr, 1.45);
    }
    return this.save.graphicsQuality === 'ultra' ? Math.min(dpr, 2.0) : Math.min(dpr, 1.65);
  }

  private getActiveCharDef() {
    return CHARACTERS.find((c) => c.id === this.save.activeCharacter) ?? CHARACTERS[0];
  }

  private getActiveGunSkinDef() {
    return GUN_SKINS.find((g) => g.id === this.save.activeGunSkin) ?? GUN_SKINS[0];
  }

  private getCatalogDef(catalogId?: string): CatalogWeaponDef | undefined {
    if (!catalogId) return undefined;
    return WEAPON_CATALOG_100.find((w) => w.id === catalogId);
  }

  private getSlotStats(slot: WeaponSlotState | null) {
    if (!slot) {
      const base = WEAPONS.pistol;
      return { ...base, displayName: base.name };
    }
    const cat = this.getCatalogDef(slot.catalogId);
    const base = WEAPONS[slot.id];
    if (!cat) {
      return { ...base, displayName: slot.displayName || base.name };
    }
    return {
      ...base,
      name: cat.name,
      shortName: cat.shortName,
      displayName: cat.name,
      damage: cat.damage,
      fireRate: cat.fireRate,
      magSize: cat.magSize,
      reloadTime: cat.reloadTime,
      range: cat.range,
      spread: cat.spread,
      pellets: cat.pellets,
      color: cat.color,
    };
  }

  private getEffectiveMagSize(weaponId: WeaponId, catalogId?: string): number {
    const cat = this.getCatalogDef(catalogId);
    const baseMag = cat ? cat.magSize : WEAPONS[weaponId].magSize;
    return baseMag + this.getActiveGunSkinDef().magBonus;
  }

  public setAimMode(mode: 'default' | 'full_control'): void {
    this.save.aimMode = mode;
    writeSave(this.save);
    this.pushSnapshot(true);
  }

  private groundY(x: number, z: number): number {
    return this.island.layout.groundHeightAt(x, z);
  }

  private walkableY(x: number, z: number, currentY: number): number {
    let best = this.groundY(x, z);
    const stepUpMax = currentY + 1.15;
    const { ramps, floors } = this.island.layout;

    // Exterior climbable staircases / ramps (rising from local +Z to -Z!)
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      const cos = Math.cos(-r.rotY);
      const sin = Math.sin(-r.rotY);
      const rx = x - r.x;
      const rz = z - r.z;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;
      if (Math.abs(lx) <= r.hw + 0.35 && Math.abs(lz) <= r.hd + 0.35) {
        const t = THREE.MathUtils.clamp((r.hd - lz) / (r.hd * 2), 0, 1);
        const ry = THREE.MathUtils.lerp(r.yLow, r.yHigh, t);
        if (ry <= stepUpMax && ry > best) best = ry;
      }
    }

    // Flat walkable rooftop decks & landing bridges
    for (let i = 0; i < floors.length; i++) {
      const f = floors[i];
      const cos = Math.cos(-f.rotY);
      const sin = Math.sin(-f.rotY);
      const rx = x - f.x;
      const rz = z - f.z;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;
      if (Math.abs(lx) <= f.hw + 0.2 && Math.abs(lz) <= f.hd + 0.2) {
        if (f.y <= stepUpMax && f.y > best) best = f.y;
      }
    }

    return best;
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public setFullMapCanvas(canvas: HTMLCanvasElement | null): void {
    this.fullMapCanvas = canvas;
    if (canvas) {
      this.drawMapToCanvas(canvas, true);
    }
  }

  public setOnMatchEnd(
    cb?: (result: { coinsEarned: number; xpEarned: number; newLevel: number; isVictory: boolean; kills: number }) => void
  ): void {
    this.onMatchEnd = cb;
  }

  public setMode(mode: PlayMode): void {
    this.mode = mode;
    if (mode === 'offline') {
      this.clearRemotePlayers();
      this.stopSpectating();
      if (this.mapVariant !== 'normal') this.setMapVariant('normal');
    }
    this.pushSnapshot(true);
  }

  public setMapVariant(variant: MapVariant): void {
    if (this.mapVariant === variant) return;
    this.mapVariant = variant;
    this.scene.remove(this.island.root);
    this.island = buildIsland(variant);
    this.scene.add(this.island.root);
    this.scene.fog = new THREE.FogExp2(0x4b7cb0, variant === 'india' ? 0.0018 : 0.0026);
    if (this.phase === 'lobby') {
      this.setupLobbyPose();
    }
    this.pushSnapshot(true);
  }

  public setSensitivity(val: number): void {
    this.save.sensitivity = Math.max(0.4, Math.min(2.2, val));
    writeSave(this.save);
    this.pushSnapshot(true);
  }

  public setGraphicsQuality(q: 'ultra' | 'high' | 'smooth'): void {
    this.save.graphicsQuality = q;
    writeSave(this.save);
    const shadowsOn = !this.isSoftwareGl && q !== 'smooth';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;
    const smSize = !this.isTouchDevice && q === 'ultra' ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.x !== smSize) {
      this.sunLight.shadow.mapSize.set(smSize, smSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.renderer.toneMappingExposure = q === 'ultra' ? 0.95 : q === 'high' ? 0.92 : 0.9;
    this.renderer.setPixelRatio(this.getOptimalPixelRatio());
    this.pushSnapshot(true);
  }

  public setOnlineHandlers(
    onPush?: typeof this.onLocalStatePush,
    onShoot?: typeof this.onShootOnlinePlayer,
    onGloo?: typeof this.onGlooWallPlaced
  ): void {
    this.onLocalStatePush = onPush;
    this.onShootOnlinePlayer = onShoot;
    this.onGlooWallPlaced = onGloo;
  }

  public spawnRemoteGlooWall(x: number, y: number, z: number, rotY: number, skinId = 'ice'): void {
    if (this.phase !== 'playing') return;
    const mesh = createGlooWallMesh(skinId);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.scale.set(0.85, 0.72, 0.85);
    this.scene.add(mesh);
    this.glooWallsList.push({
      id: this.nextGlooId++,
      x,
      y,
      z,
      rotY,
      hp: 260,
      maxHp: 260,
      popT: 0,
      mesh,
    });
    if (this.glooWallsList.length > 44) {
      const old = this.glooWallsList.shift()!;
      this.scene.remove(old.mesh);
    }
    this.spawnImpactSparks(x, y + 1.4, z, 0x38bdf8, 6);
  }

  public spectatePlayer(userId: string, displayName: string): void {
    if (this.mode !== 'online') return;
    this.spectatingUserId = userId;
    this.spectatingName = displayName;
    this.phase = 'spectating';
    this.showBanner(`SPECTATING ${displayName}`);
    this.pushSnapshot(true);
  }

  public stopSpectating(): void {
    if (this.phase === 'spectating') {
      this.spectatingUserId = null;
      this.spectatingName = null;
      this.phase = 'lobby';
      this.setupLobbyPose();
      this.pushSnapshot(true);
    }
  }

  private clearRemotePlayers(): void {
    this.remotePlayers.forEach((entry) => this.scene.remove(entry.rig.root));
    this.remotePlayers.clear();
  }

  public syncOnlinePlayers(players: OnlinePlayerState[], myUid: string | null): void {
    if (this.mode !== 'online') return;
    const seen = new Set<string>();
    for (const p of players) {
      if (myUid && p.userId === myUid) continue;
      seen.add(p.userId);
      let entry = this.remotePlayers.get(p.userId);
      if (!entry) {
        const rig = createCharacterModel(p.skinId, false);
        rig.setGunSkin(p.gunSkinId);
        rig.setWeapon(p.weaponId);
        rig.setNameTag(p.displayName, true);
        rig.root.position.set(p.x, p.y, p.z);
        this.scene.add(rig.root);
        entry = { state: p, rig, targetX: p.x, targetY: p.y, targetZ: p.z };
        this.remotePlayers.set(p.userId, entry);
      } else {
        if (entry.state.skinId !== p.skinId) entry.rig.setSkin(p.skinId);
        if (entry.state.gunSkinId !== p.gunSkinId) entry.rig.setGunSkin(p.gunSkinId);
        if (entry.state.weaponId !== p.weaponId) entry.rig.setWeapon(p.weaponId);
        if (entry.state.displayName !== p.displayName) entry.rig.setNameTag(p.displayName, true);
        entry.state = p;
        entry.targetX = p.x;
        entry.targetY = p.y;
        entry.targetZ = p.z;
      }
      entry.rig.parachuteGroup.visible = p.parachuteOpen;
      entry.rig.root.visible = p.alive && p.phase !== 'lobby' && p.phase !== 'plane';

      // If teammate revived us (nearby or via Vending Machine Revive Card), stand back up!
      if (myUid && p.reviveTarget === myUid && this.downed) {
        this.downed = false;
        this.downedTimer = 0;
        this.hp = 60;
        this.crouching = false;
        this.audio.playHeal();
        this.showBanner(`REVIVED BY ${p.displayName}!`);
        this.pushSnapshot(true);
      }
    }
    this.remotePlayers.forEach((entry, uid) => {
      if (!seen.has(uid)) {
        this.scene.remove(entry.rig.root);
        this.remotePlayers.delete(uid);
      }
    });
  }

  public applyIncomingOnlineHit(damage: number, fromName: string, weapon: string, headshot: boolean): void {
    if (this.phase !== 'playing') return;
    // Block incoming online shot 100% if a solid Gloo Wall stands between shooter and player!
    if (this.glooWallsList.length > 0) {
      let shooterPos: { x: number; y: number; z: number } | null = null;
      this.remotePlayers.forEach((entry) => {
        if (entry.state.displayName === fromName || entry.state.userId === fromName) {
          shooterPos = { x: entry.rig.root.position.x, y: entry.rig.root.position.y + 1.4, z: entry.rig.root.position.z };
        }
      });
      if (shooterPos) {
        const sp = shooterPos as { x: number; y: number; z: number };
        const dx = this.px - sp.x;
        const dy = this.py + 1.25 - sp.y;
        const dz = this.pz - sp.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 0.2) {
          this._v1.set(sp.x, sp.y, sp.z);
          this._v2.set(dx / dist, dy / dist, dz / dist);
          const gwBlock = this.rayHitsGlooWall(this._v1, this._v2, dist);
          if (gwBlock) {
            this.damageGlooWall(gwBlock.gw, damage * 0.7);
            this.spawnImpactSparks(gwBlock.pt.x, gwBlock.pt.y, gwBlock.pt.z, 0x38bdf8, 6);
            return;
          }
        }
      }
    }
    this.spawnDamagePopup(
      this.px,
      this.py + 2.1,
      this.pz,
      headshot ? `HEAD -${Math.round(damage)}` : `-${Math.round(damage)}`,
      headshot ? '#facc15' : '#ef4444',
      headshot
    );
    this.damagePlayer(damage, fromName, weapon, headshot);
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveX = x;
    this.touchMoveY = y;
  }

  public addTouchLook(dx: number, dy: number): void {
    const sens = 0.0068 * this.save.sensitivity;
    const cdx = THREE.MathUtils.clamp(dx, -90, 90);
    const cdy = THREE.MathUtils.clamp(dy, -90, 90);
    this.yaw -= cdx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch + cdy * sens, -0.35, 0.95);
  }

  public setTouchFiring(firing: boolean): void {
    this.audio.unlock();
    this.touchFiring = firing;
  }

  public toggleAds(): void {
    this.ads = !this.ads;
    this.pushSnapshot(true);
  }

  public triggerJump(): void {
    this.audio.unlock();
    if (this.phase === 'plane') {
      this.ejectFromPlane();
      return;
    }
    if (this.phase === 'skydive' && !this.parachuteOpen) {
      this.parachuteOpen = true;
      this.playerRig.parachuteGroup.visible = true;
      this.audio.playChuteOpen();
      this.showBanner('PARACHUTE OPEN!');
      return;
    }
    if ((this.phase === 'playing' || this.phase === 'warmup') && this.grounded) {
      this.pvy = 8.4;
      this.grounded = false;
      this.wasGrounded = false;
      this.spawnRing(this.px, this.py + 0.09, this.pz, 0xe2e8f0, 0.55, 1.85, 0.28, true);
      this.spawnPuff(this.px, this.py + 0.16, this.pz, 0xd6d3d1, 3, 'smoke', 0.9);
    }
  }

  public triggerReload(): void {
    this.audio.unlock();
    if ((this.phase !== 'playing' && this.phase !== 'warmup') || this.downed) return;
    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const maxMag = this.getEffectiveMagSize(slot.id, slot.catalogId);
    if (this.reloadTimer > 0 || slot.mag >= maxMag || slot.reserve <= 0) return;
    const stats = this.getSlotStats(slot);
    const char = this.getActiveCharDef();
    const nikitaReload = char.id === 'nikita_fast' && this.skillActiveTimer > 0 ? 0.65 : 1.0;
    this.reloadTimer = stats.reloadTime * this.getActiveGunSkinDef().reloadMult * nikitaReload;
    this.audio.playReload();
  }

  public triggerHeal(): void {
    this.audio.unlock();
    if (this.phase !== 'playing' && this.phase !== 'warmup') return;
    if (this.medkits <= 0 || this.hp >= this.maxHp || this.healingTimer > 0) return;
    this.healingTimer = this.healDuration;
    this.audio.playHeal();
    this.showBanner('HEALING...');
  }

  public toggleSprint(): void {
    this.audio.unlock();
    this.sprintToggle = !this.sprintToggle;
    if (this.sprintToggle) {
      this.crouching = false;
      this.activeEmote = 'none';
      this.emoteTimer = 0;
    }
    this.pushSnapshot(true);
  }

  public toggleCrouch(): void {
    this.audio.unlock();
    this.crouching = !this.crouching;
    if (this.crouching) {
      this.sprintToggle = false;
      this.activeEmote = 'none';
      this.emoteTimer = 0;
    }
    this.pushSnapshot(true);
  }

  public triggerEmote(emoteId: Exclude<EmoteId, 'none'>): void {
    this.audio.unlock();
    if (this.phase !== 'playing' && this.phase !== 'warmup' && this.phase !== 'lobby') return;
    const def = EMOTES.find((e) => e.id === emoteId);
    if (!def) return;
    this.activeEmote = emoteId;
    this.emoteTimer = def.durationSec;
    this.crouching = false;
    this.sprintToggle = false;
    this.healingTimer = 0;
    this.spawnImpactSparks(this.px, this.py + 1.8, this.pz, new THREE.Color(def.colorHex).getHex(), 14);
    this.audio.playLootPickup();
    this.pushSnapshot(true);
  }

  // Ultra-fast Free Fire-style instant Solid Opaque Gloo Wall Placement (zero delay, tight pack distance!)
  public triggerGlooWall(): void {
    this.audio.unlock();
    if ((this.phase !== 'playing' && this.phase !== 'warmup') || this.downed) return;
    if (!this.unlimitedGloo && this.glooWalls <= 0) {
      this.showBanner('NO GLOO WALLS!');
      return;
    }
    if (!this.unlimitedGloo) this.glooWalls--;
    // Cancel healing/reload/emote instantly just like Free Fire
    this.healingTimer = 0;
    this.activeEmote = 'none';
    this.emoteTimer = 0;

    // Close Free Fire-style spawn distance so 3-4 taps pack player tightly inside!
    const spawnDist = 2.35;
    const wx = this.px + Math.sin(this.yaw) * spawnDist;
    const wz = this.pz + Math.cos(this.yaw) * spawnDist;
    const wy = this.groundY(wx, wz);
    const mesh = createGlooWallMesh('ice');
    mesh.position.set(wx, wy, wz);
    mesh.rotation.y = this.yaw;
    mesh.scale.set(0.8, 0.65, 0.8);
    this.scene.add(mesh);
    this.glooWallsList.push({
      id: this.nextGlooId++,
      x: wx,
      y: wy,
      z: wz,
      rotY: this.yaw,
      hp: 260,
      maxHp: 260,
      popT: 0,
      mesh,
    });
    if (this.glooWallsList.length > 36) {
      const old = this.glooWallsList.shift()!;
      this.scene.remove(old.mesh);
    }
    // Immediately push player cleanly outside the new wall so they can never clip inside it!
    const pushed = this.resolveCircleAndBoxCollisions(this.px, this.pz, 0.58, this.py);
    this.px = pushed.x;
    this.pz = pushed.z;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.spawnImpactSparks(wx, wy + 1.4, wz, 0x38bdf8, 10);
    this.spawnRing(wx, wy + 0.16, wz, 0x38bdf8, 0.65, 3.6, 0.32, true);
    this.audio.playLootPickup();
    if (this.mode === 'online' && this.onGlooWallPlaced) {
      this.onGlooWallPlaced(wx, wy, wz, this.yaw, 'ice');
    }
    this.pushSnapshot(true);
  }

  // Buy items from nearby Vending Machine using in-match FF Tokens
  public buyFromVending(itemId: string): boolean {
    if (this.phase !== 'playing' || this.downed) return false;
    const item = VENDING_ITEMS.find((v) => v.id === itemId);
    if (!item) return false;
    if (this.ffTokens < item.cost) {
      this.showBanner(`NEED ${item.cost} TOKENS!`);
      return false;
    }

    this.ffTokens -= item.cost;
    if (item.id === 'vm_revive') {
      if (this.onLocalStatePush && this.mode === 'online') {
        const downedEntry = Array.from(this.remotePlayers.entries()).find(([, e]) => e.state.downed || !e.state.alive);
        if (downedEntry) {
          this.onLocalStatePush({
            x: this.px,
            y: this.py,
            z: this.pz,
            yaw: this.yaw,
            hp: this.hp,
            alive: true,
            phase: this.phase,
            skinId: this.save.activeSkin,
            gunSkinId: this.save.activeGunSkin,
            weaponId: this.slots[this.activeSlot]?.id ?? 'pistol',
            parachuteOpen: this.parachuteOpen,
            characterId: this.save.activeCharacter,
            petId: this.save.activePet,
            kills: this.kills,
            emoteId: this.activeEmote,
            crouching: this.crouching,
            downed: false,
            reviveTarget: downedEntry[0],
          });
        }
      }
      if (this.mode === 'offline' && this.ally) {
        this.ally.alive = true;
        this.ally.hp = this.ally.maxHp;
        this.ally.armor = 75;
        this.ally.inPlane = false;
        this.ally.parachuteOpen = false;
        this.ally.status = 'follow';
        this.ally.reviveProgress = 0;
        this.ally.x = this.px + 2.1;
        this.ally.z = this.pz + 1.2;
        this.ally.y = this.groundY(this.ally.x, this.ally.z);
        this.ally.rig.root.position.set(this.ally.x, this.ally.y, this.ally.z);
        this.ally.rig.root.visible = true;
        this.ally.rig.parachuteGroup.visible = false;
        this.ally.rig.setAura(true, '#22c55e');
        this.spawnRing(this.ally.x, this.ally.y + 0.2, this.ally.z, 0x4ade80, 0.5, 4.4, 0.5, true);
        this.showBanner('ROHAN REVIVED!');
      } else {
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.showBanner('REVIVE CARD SENT!');
      }
    } else if (item.id === 'vm_ammo' || item.id === 'vm_ammo300') {
      const amt = item.id === 'vm_ammo300' ? 300 : 150;
      let refilled = 0;
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i]) {
          this.slots[i]!.reserve += amt;
          refilled++;
        }
      }
      this.showBanner(refilled > 0 ? `+${amt} AMMO ALL GUNS!` : 'AMMO PACK READY!');
    } else if (item.id === 'vm_gloo4' || item.id === 'vm_gloo8') {
      const add = item.id === 'vm_gloo8' ? 8 : 4;
      this.maxGlooWalls = Math.max(this.maxGlooWalls, item.id === 'vm_gloo8' ? 14 : this.maxGlooWalls);
      this.glooWalls = this.unlimitedGloo ? 999 : Math.min(this.maxGlooWalls, this.glooWalls + add);
      this.showBanner(`+${add} GLOO WALLS!`);
    } else if (item.id === 'vm_med2') {
      this.medkits = Math.min(8, this.medkits + 2);
      this.showBanner('+2 MEDKITS!');
    } else if (item.id === 'vm_fullkit') {
      this.hp = this.maxHp;
      this.vestLevel = 3;
      this.helmetLevel = 3;
      this.armor = this.maxArmor;
      this.playerRig.armorVest.visible = true;
      this.spawnRing(this.px, this.py + 0.18, this.pz, 0x4ade80, 0.55, 3.8, 0.45, true);
      this.showBanner('FULL HP + LV.3 ARMOR!');
    } else if (item.id === 'vm_speed') {
      this.hp = Math.min(this.maxHp, this.hp + 45);
      this.skillActiveTimer = Math.max(this.skillActiveTimer, 10);
      this.playerRig.setAura(true, '#facc15');
      this.spawnRing(this.px, this.py + 0.18, this.pz, 0xfacc15, 0.55, 4.0, 0.45, true);
      this.showBanner('SPEED BOOST ACTIVATED!');
    } else if (item.id === 'vm_vest3') {
      this.vestLevel = 3;
      this.armor = this.maxArmor;
      this.playerRig.armorVest.visible = true;
      this.showBanner('LV.3 VEST EQUIPPED!');
    } else if (item.id === 'vm_helm3') {
      this.helmetLevel = 3;
      this.showBanner('LV.3 HELMET EQUIPPED!');
    } else if (item.weaponCatalogId) {
      const cat = this.getCatalogDef(item.weaponCatalogId);
      if (cat) {
        const mag = this.getEffectiveMagSize(cat.baseType, cat.id);
        const newSlot: WeaponSlotState = {
          id: cat.baseType,
          catalogId: cat.id,
          displayName: cat.name,
          mag,
          reserve: mag * 4,
        };
        const emptyIdx = this.slots.findIndex((s) => s === null);
        const targetIdx = emptyIdx !== -1 ? emptyIdx : this.activeSlot;
        this.slots[targetIdx] = newSlot;
        this.activeSlot = targetIdx;
        this.playerRig.setWeapon(cat.baseType);
        this.showBanner(`BOUGHT ${cat.name}!`);
      }
    }
    this.audio.playVictory();
    this.pushSnapshot(true);
    return true;
  }

  public reviveNearbyTeammate(): void {
    if (this.phase !== 'playing' || this.downed || !this.nearbyReviveUid) return;
    if (this.onLocalStatePush && this.mode === 'online') {
      this.onLocalStatePush({
        x: this.px,
        y: this.py,
        z: this.pz,
        yaw: this.yaw,
        hp: this.hp,
        alive: true,
        phase: this.phase,
        skinId: this.save.activeSkin,
        gunSkinId: this.save.activeGunSkin,
        weaponId: this.slots[this.activeSlot]?.id ?? 'pistol',
        parachuteOpen: this.parachuteOpen,
        characterId: this.save.activeCharacter,
        petId: this.save.activePet,
        kills: this.kills,
        emoteId: this.activeEmote,
        crouching: this.crouching,
        downed: false,
        reviveTarget: this.nearbyReviveUid,
      });
    }
    this.showBanner(`REVIVED ${this.nearbyReviveName || 'SQUADMATE'}!`);
    this.audio.playHeal();
    this.pushSnapshot(true);
  }

  // Free Fire-style Active Character Skill (Male + Female Characters!)
  public triggerActiveSkill(): void {
    this.audio.unlock();
    if ((this.phase !== 'playing' && this.phase !== 'warmup') || this.downed) return;
    if (this.skillCooldown > 0) return;
    const char = this.getActiveCharDef();
    this.skillCooldown = char.cooldownSec;
    this.skillActiveTimer = char.durationSec;
    this.skillHealAccum = 0;

    if (char.id === 'dj_beat') {
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('DROP THE BEAT! +HP +SPEED');
    } else if (char.id === 'chrono_x') {
      this.armor = Math.min(this.maxArmor, this.armor + 55);
      this.playerRig.armorVest.visible = true;
      this.playerRig.setShieldDome(true);
      this.showBanner('FORCE DOME! +55 ARMOR');
    } else if (char.id === 'blaze') {
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('OVERDRIVE! +DAMAGE +RoF');
    } else if (char.id === 'medic_k') {
      this.hp = Math.min(this.maxHp, this.hp + 45);
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('NANO PULSE! +45 HP');
    } else if (char.id === 'kelly_dash') {
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('DASH RUN! +28% SPEED +DMG');
    } else if (char.id === 'moco_eye') {
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('ENIGMA EYE! ENEMIES MARKED');
    } else if (char.id === 'kapella_song') {
      this.hp = Math.min(this.maxHp, this.hp + 40);
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('HEALING SONG! +40 HP');
    } else if (char.id === 'steffie_wall') {
      this.glooWalls = this.unlimitedGloo ? 999 : Math.min(this.maxGlooWalls, this.glooWalls + 2);
      this.armor = Math.min(this.maxArmor, this.armor + 35);
      this.playerRig.armorVest.visible = true;
      this.playerRig.setShieldDome(true);
      this.showBanner('PAINTED REFUGE! +2 GLOO +35 ARMOR');
    } else if (char.id === 'nikita_fast') {
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('FAST HANDS! +35% RELOAD +RoF');
    } else {
      this.playerRig.setAura(true, char.auraHex);
      this.showBanner('SPRINT DASH!');
    }
    const auraHexNum = new THREE.Color(char.auraHex).getHex();
    this.spawnRing(this.px, this.py + 0.18, this.pz, auraHexNum, 0.8, 6.2, 0.52, true);
    this.spawnPuff(this.px, this.py + 0.6, this.pz, auraHexNum, 8, 'rise', 1.4);
    this.spawnImpactSparks(this.px, this.py + 1.2, this.pz, auraHexNum, 10);
    this.audio.playHeal();
    this.pushSnapshot(true);
  }

  public selectSlot(idx: number): void {
    if (idx < 0 || idx > 2 || !this.slots[idx]) return;
    if (this.activeSlot === idx) return;
    this.activeSlot = idx;
    this.reloadTimer = 0;
    this.playerRig.setWeapon(this.slots[idx]!.id);
    this.pushSnapshot(true);
  }

  public setActiveSkinVisual(skinId: string): void {
    const def = SKINS.find((s) => s.id === skinId);
    if (!def) return;
    this.save.activeSkin = skinId;
    writeSave(this.save);
    this.playerRig.setSkin(skinId);
    this.audio.playLootPickup();
    this.pushSnapshot(true);
  }

  public setActiveGunSkinVisual(gunSkinId: string): void {
    const def = GUN_SKINS.find((g) => g.id === gunSkinId);
    if (!def) return;
    this.save.activeGunSkin = gunSkinId;
    writeSave(this.save);
    this.playerRig.setGunSkin(gunSkinId);
    this.audio.playLootPickup();
    this.pushSnapshot(true);
  }

  public setActiveCharacterVisual(charId: string): void {
    const def = CHARACTERS.find((c) => c.id === charId);
    if (!def) return;
    this.save.activeCharacter = charId;
    writeSave(this.save);
    this.playerRig.setSkin(def.defaultSkinId);
    this.save.activeSkin = def.defaultSkinId;
    this.audio.playLootPickup();
    this.pushSnapshot(true);
  }

  public setActivePetVisual(petId: string): void {
    const def = PETS.find((p) => p.id === petId);
    if (!def) return;
    this.save.activePet = petId;
    writeSave(this.save);
    this.scene.remove(this.petGroup);
    this.petGroup = createPetModel(petId);
    this.scene.add(this.petGroup);
    this.audio.playLootPickup();
    this.pushSnapshot(true);
  }

  public syncStatsFromCloud(
    coins: number,
    wins: number,
    bestKills: number,
    unlockedSkins: string[],
    activeSkin: string,
    unlockedGunSkins?: string[],
    activeGunSkin?: string,
    extra?: {
      xp?: number;
      unlockedCharacters?: string[];
      activeCharacter?: string;
      unlockedPets?: string[];
      activePet?: string;
    }
  ): void {
    this.save.coins = Math.max(0, Math.floor(coins));
    this.save.wins = Math.max(0, Math.floor(wins));
    this.save.bestKills = Math.max(0, Math.floor(bestKills));
    this.save.unlockedSkins = Array.from(new Set(['ranger', ...unlockedSkins]));
    if (SKINS.some((s) => s.id === activeSkin)) {
      this.save.activeSkin = activeSkin;
      this.playerRig.setSkin(activeSkin);
    }
    if (Array.isArray(unlockedGunSkins)) {
      this.save.unlockedGunSkins = Array.from(new Set(['default', ...unlockedGunSkins]));
    }
    if (activeGunSkin && GUN_SKINS.some((g) => g.id === activeGunSkin)) {
      this.save.activeGunSkin = activeGunSkin;
      this.playerRig.setGunSkin(activeGunSkin);
    }
    if (extra) {
      if (typeof extra.xp === 'number') {
        this.save.xp = Math.max(0, Math.floor(extra.xp));
        this.save.level = getLevelFromXp(this.save.xp).level;
      }
      if (Array.isArray(extra.unlockedCharacters)) {
        this.save.unlockedCharacters = Array.from(new Set(['recruit', ...extra.unlockedCharacters]));
      }
      if (extra.activeCharacter && CHARACTERS.some((c) => c.id === extra.activeCharacter)) {
        this.save.activeCharacter = extra.activeCharacter;
      }
      if (Array.isArray(extra.unlockedPets)) {
        this.save.unlockedPets = Array.from(new Set(['none', ...extra.unlockedPets]));
      }
      if (extra.activePet && PETS.some((p) => p.id === extra.activePet) && extra.activePet !== this.save.activePet) {
        this.save.activePet = extra.activePet;
        this.scene.remove(this.petGroup);
        this.petGroup = createPetModel(extra.activePet);
        this.scene.add(this.petGroup);
      }
    }
    writeSave(this.save);
    this.pushSnapshot(true);
  }

  public selectOrBuySkin(skinId: string): void {
    this.audio.unlock();
    const def = SKINS.find((s) => s.id === skinId);
    if (!def) return;
    if (this.save.unlockedSkins.includes(skinId)) {
      this.setActiveSkinVisual(skinId);
      return;
    }
    if (def.currency === 'diamonds') return;
    if (this.save.coins >= def.cost) {
      this.save.coins -= def.cost;
      this.save.unlockedSkins.push(skinId);
      this.setActiveSkinVisual(skinId);
      this.audio.playVictory();
    }
  }

  public selectOrBuyGunSkin(gunSkinId: string): void {
    this.audio.unlock();
    const def = GUN_SKINS.find((g) => g.id === gunSkinId);
    if (!def) return;
    if (this.save.unlockedGunSkins.includes(gunSkinId)) {
      this.setActiveGunSkinVisual(gunSkinId);
      return;
    }
    if (def.currency === 'diamonds') return;
    if (this.save.coins >= def.cost) {
      this.save.coins -= def.cost;
      this.save.unlockedGunSkins.push(gunSkinId);
      this.setActiveGunSkinVisual(gunSkinId);
      this.audio.playVictory();
    }
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.save.muted = !this.save.muted;
    this.audio.setMuted(this.save.muted);
    writeSave(this.save);
    this.pushSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing' || this.phase === 'plane' || this.phase === 'skydive') {
      this.phase = 'paused';
      if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
      this.pushSnapshot(true);
    } else if (this.phase === 'paused') {
      this.phase = this.parachuteOpen || (!this.grounded && this.py > this.groundY(this.px, this.pz) + 6) ? 'skydive' : 'playing';
      this.pushSnapshot(true);
    }
  }

  public returnToLobby(): void {
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    this.clearEntities();
    this.plane.group.visible = false;
    this.audio.updatePlaneHum(false);
    this.spectatingUserId = null;
    this.spectatingName = null;
    this.phase = 'lobby';
    this.summary = null;
    this.setupLobbyPose();
    this.pushSnapshot(true);
  }

  private setupLobbyPose(): void {
    this.px = 0;
    this.pz = this.mapVariant === 'india' ? -18 : 10;
    if (this.mapVariant === 'india') this.px = 42; // Spawn lobby showcase right in green Jharkhand!
    this.py = this.groundY(this.px, this.pz);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.set(0, 0, 0);
    this.playerRig.root.visible = true;
    this.playerRig.parachuteGroup.visible = false;
    this.playerRig.setShieldDome(false);
    const char = this.getActiveCharDef();
    this.playerRig.setAura(char.id === 'dj_beat', char.auraHex);
    this.playerRig.setWeapon('ar');
    this.petGroup.visible = this.save.activePet !== 'none';
    this.island.zoneWall.visible = false;
    this.island.nextZoneRing.visible = false;
  }

  private clearEntities(): void {
    this.lootItems.forEach((l) => this.scene.remove(l.mesh));
    this.lootItems = [];
    this.glooWallsList.forEach((gw) => this.scene.remove(gw.mesh));
    this.glooWallsList = [];
    this.deathCrates.forEach((dc) => this.scene.remove(dc));
    this.deathCrates = [];
    this.bots.forEach((b) => this.scene.remove(b.rig.root));
    this.bots = [];
    if (this.ally) {
      this.scene.remove(this.ally.rig.root);
      this.ally = null;
    }
    this.reviveBeam.visible = false;
    for (let i = 0; i < this.tracers.length; i++) {
      this.tracers[i].active = false;
      this.tracers[i].mesh.visible = false;
    }
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
      this.particles[i].mesh.visible = false;
    }
    for (let i = 0; i < this.puffs.length; i++) {
      this.puffs[i].active = false;
      this.puffs[i].mesh.visible = false;
    }
    for (let i = 0; i < this.vfxRings.length; i++) {
      this.vfxRings[i].active = false;
      this.vfxRings[i].mesh.visible = false;
    }
    this.gunBlips = [];
    this.killFeed = [];
    this.damagePopups = [];
    this.heroBanner = null;
    this.heroBannerTimer = 0;
    if (this.airdrop) {
      this.scene.remove(this.airdrop.root);
      this.airdrop = null;
    }
  }

  public startMatch(opts?: {
    desiredPlayers?: number;
    mapVariant?: MapVariant;
    unlimitedGloo?: boolean;
    matchFormat?: CustomMatchFormat;
  }): void {
    this.audio.unlock();
    this.clearEntities();

    this.unlimitedGloo = Boolean(opts?.unlimitedGloo);
    const matchFormat: CustomMatchFormat = opts?.matchFormat ?? 'br';
    const isVersusArena = matchFormat === '1v1' || matchFormat === '2v2' || matchFormat === '4v4';

    // Dynamic Map Sizing rule:
    // Custom 1v1/2v2/4v4 => 2 / 4 / 8 players in fast landmark arena
    // Offline BR => classic Normal island (16 players)
    // Online BR => 10..24 players => Normal Map, 25..40 players => India 28-State Mega Map!
    let targetCount = TOTAL_PLAYERS;
    let nextMap: MapVariant = 'normal';
    if (isVersusArena) {
      nextMap = opts?.mapVariant ?? 'india';
      targetCount = matchFormat === '1v1' ? 2 : matchFormat === '2v2' ? 4 : 8;
    } else if (opts?.mapVariant) {
      nextMap = opts.mapVariant;
      targetCount = opts.desiredPlayers ?? (nextMap === 'india' ? 32 : 16);
    } else if (this.mode === 'online') {
      const liveTotal = Math.max(ONLINE_MIN_PLAYERS, this.remotePlayers.size + 1);
      targetCount = Math.min(ONLINE_MAX_PLAYERS, Math.max(ONLINE_MIN_PLAYERS, opts?.desiredPlayers ?? liveTotal));
      nextMap = targetCount >= 25 ? 'india' : 'normal';
    }
    this.targetMatchPlayers = Math.max(2, Math.min(ONLINE_MAX_PLAYERS, targetCount));

    if (this.mapVariant !== nextMap) {
      this.scene.remove(this.island.root);
      this.mapVariant = nextMap;
      this.island = buildIsland(nextMap);
      this.scene.add(this.island.root);
      this.scene.fog = new THREE.FogExp2(0x4b7cb0, nextMap === 'india' ? 0.0018 : 0.0026);
    }

    const { radius, pois } = this.island.layout;

    // Reset player
    this.hp = this.maxHp;
    this.armor = 25;
    this.helmetLevel = 1;
    this.vestLevel = 1;
    this.ffTokens = 150;
    this.downed = false;
    this.downedTimer = 0;
    this.nearbyVendingName = null;
    this.nearbyReviveName = null;
    this.nearbyReviveUid = null;
    this.hasDownedTeammate = false;
    this.medkits = 2;
    this.maxGlooWalls = this.unlimitedGloo ? 999 : this.save.activePet === 'panda_ff' ? 12 : 10;
    this.glooWalls = this.unlimitedGloo ? 999 : this.save.activePet === 'panda_ff' ? 5 : 4;
    this.healingTimer = 0;
    this.skillCooldown = 0;
    this.skillActiveTimer = 0;
    this.playerRig.setAura(false);
    this.playerRig.setShieldDome(false);
    this.kills = 0;
    this.headshots = 0;
    this.killStreak = 0;
    this.bestStreak = 0;
    this.lastKillTime = -999;
    this.allyKills = 0;
    this.victoryOrbitAngle = 0;
    this.victoryFireworkTimer = 0;
    this.damageDealt = 0;
    this.survivalSec = 0;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.ads = false;
    this.parachuteOpen = false;
    this.summary = null;
    this.damagedFlash = 0;
    this.hitMarker = 'none';
    this.nearbyLootLabel = null;
    this.touchFiring = false;
    this.mouseDown = false;
    this.airdropTimer = 12;
    const pMag = this.getEffectiveMagSize('pistol');
    this.slots = [{ id: 'pistol', mag: pMag, reserve: Math.max(72, pMag * 6) }, null, null];
    this.activeSlot = 0;
    this.playerRig.setWeapon('pistol');
    this.playerRig.parachuteGroup.visible = false;
    this.playerRig.armorVest.visible = false;
    this.playerRig.root.visible = false;
    this.petGroup.visible = false;

    // Setup smooth plane path over full map!
    const ang = Math.random() * Math.PI * 2;
    const dist = radius * 1.15;
    const offset = (Math.random() - 0.5) * 32;
    const perpX = -Math.sin(ang) * offset;
    const perpZ = Math.cos(ang) * offset;
    this.planeStart.set(Math.cos(ang) * dist + perpX, this.mapVariant === 'india' ? 76 : 62, Math.sin(ang) * dist + perpZ);
    this.planeEnd.set(-Math.cos(ang) * dist + perpX, this.mapVariant === 'india' ? 76 : 62, -Math.sin(ang) * dist + perpZ);
    this.planeProgress = 0.08;
    this.plane.group.visible = true;
    this.plane.group.position.copy(this.planeStart);
    this.plane.group.lookAt(this.planeEnd);
    this.yaw = Math.atan2(this.planeEnd.x - this.planeStart.x, this.planeEnd.z - this.planeStart.z);
    this.pitch = 0.55;

    // Safe Zone
    this.zoneCenterX = 0;
    this.zoneCenterZ = 0;
    this.zoneRadius = radius * 1.08;
    const poi = pois[Math.floor(Math.random() * pois.length)];
    this.targetZoneX = poi.x * 0.5;
    this.targetZoneZ = poi.z * 0.5;
    this.targetZoneRadius = radius * 0.56;
    this.zoneStage = 1;
    this.zoneTimer = 28;
    this.zoneShrinking = false;
    this.island.zoneWall.visible = true;
    this.island.nextZoneRing.visible = true;
    this.updateZoneVisuals();

    // Spawn Abundant Loot (including Gloo Walls, FF Tokens & 100-Gun Catalog weapons!)
    this.island.layout.loot.forEach((sp) => {
      this.spawnLoot(sp.x, sp.z, sp.kind, sp.weaponId, sp.amount ?? 30, sp.catalogId);
    });

    if (isVersusArena) {
      // Fast Free Fire-style 1v1 / 2v2 / 4v4 Clash Arena right beside Mumbai Tower or Clock Tower!
      const arenaPoi =
        this.mapVariant === 'india'
          ? pois.find((p) => p.name === 'MAHARASHTRA') ?? pois.find((p) => p.name === 'JHARKHAND') ?? pois[0]
          : pois[0];
      const ax = arenaPoi.x;
      const az = arenaPoi.z;

      this.px = ax - 16;
      this.pz = az + 14;
      this.py = this.groundY(this.px, this.pz);
      this.pvy = 0;
      this.grounded = true;
      this.yaw = Math.atan2(ax + 16 - this.px, az - 14 - this.pz);
      this.pitch = 0.14;
      this.armor = 75;
      this.medkits = 2;
      this.glooWalls = this.unlimitedGloo ? 999 : 6;
      const m4Mag = this.getEffectiveMagSize('m4');
      const sgMag = this.getEffectiveMagSize('shotgun');
      this.slots = [
        { id: 'm4', mag: m4Mag, reserve: m4Mag * 6 },
        { id: 'shotgun', mag: sgMag, reserve: sgMag * 7 },
        { id: 'pistol', mag: pMag, reserve: Math.max(72, pMag * 6) },
      ];
      this.activeSlot = 0;
      this.playerRig.setWeapon('m4');
      this.playerRig.armorVest.visible = true;
      this.playerRig.root.visible = true;
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.petGroup.visible = this.save.activePet !== 'none';
      this.plane.group.visible = false;

      // Tight Arena Safe Zone centered on the landmark
      this.zoneCenterX = ax;
      this.zoneCenterZ = az;
      this.zoneRadius = 40;
      this.targetZoneX = ax;
      this.targetZoneZ = az;
      this.targetZoneRadius = 18;
      this.zoneTimer = 35;
      this.zoneShrinking = false;
      this.updateZoneVisuals();

      // Spawn close rival bots (1 for 1v1, 3 for 2v2, 7 for 4v4)
      const oppCount = Math.max(1, this.targetMatchPlayers - 1);
      for (let i = 0; i < oppCount; i++) {
        const skin = SKINS[(i + 2) % SKINS.length];
        const rig = createCharacterModel(skin.id, false);
        const spread = (i - (oppCount - 1) * 0.5) * 4.5;
        const bx = ax + 16 + (Math.random() - 0.5) * 4;
        const bz = az - 14 + spread;
        const by = this.groundY(bx, bz);
        rig.root.position.set(bx, by, bz);
        rig.root.visible = true;
        this.scene.add(rig.root);
        this.bots.push({
          id: i + 1,
          name: BOT_NAMES[i % BOT_NAMES.length],
          alive: true,
          inPlane: false,
          planeJumpT: 0,
          parachuteOpen: false,
          x: bx,
          y: by,
          z: bz,
          vx: 0,
          vz: 0,
          yaw: Math.atan2(this.px - bx, this.pz - bz),
          hp: 100,
          maxHp: 100,
          armor: 50,
          weaponId: i % 2 === 0 ? 'm4' : 'shotgun',
          rig,
          flashTimer: 0,
          fireCooldown: 0.7 + Math.random() * 0.4,
          aiGoalX: ax + (Math.random() - 0.5) * 14,
          aiGoalZ: az + (Math.random() - 0.5) * 14,
          aiRetargetTimer: 1.5,
          walkPhase: Math.random() * 6,
        });
      }

      if (this.mode === 'offline') {
        this.spawnOfflineAlly(this.px + 2.4, this.pz + 1.2, false);
      }

      this.phase = 'playing';
      this.showBanner(`${matchFormat.toUpperCase()} CUSTOM · ${arenaPoi.landmarkLabel || arenaPoi.name}`);
      this.pushSnapshot(true);
      return;
    }

    // Spawn AI bots to fill BR match slot count cleanly (10..40!)
    const realOthers = this.mode === 'online' ? this.remotePlayers.size : 0;
    const botCount = Math.max(4, this.targetMatchPlayers - 1 - realOthers);
    for (let i = 0; i < botCount; i++) {
      const skin = SKINS[(i + 1) % SKINS.length];
      const rig = createCharacterModel(skin.id, false);
      rig.root.visible = false;
      this.scene.add(rig.root);
      const jumpT = 0.14 + Math.random() * 0.7;
      const goalPoi = pois[i % pois.length];
      this.bots.push({
        id: i + 1,
        name: BOT_NAMES[i % BOT_NAMES.length],
        alive: true,
        inPlane: true,
        planeJumpT: jumpT,
        parachuteOpen: false,
        x: 0,
        y: this.planeStart.y,
        z: 0,
        vx: 0,
        vz: 0,
        yaw: 0,
        hp: 100,
        maxHp: 100,
        armor: Math.random() > 0.65 ? 40 : 0,
        weaponId: Math.random() > 0.35 ? 'ar' : Math.random() > 0.5 ? 'smg' : 'shotgun',
        rig,
        flashTimer: 0,
        fireCooldown: 0.4 + Math.random() * 0.6,
        aiGoalX: goalPoi.x + (Math.random() - 0.5) * 18,
        aiGoalZ: goalPoi.z + (Math.random() - 0.5) * 18,
        aiRetargetTimer: 2 + Math.random() * 3,
        walkPhase: Math.random() * 6,
      });
    }

    // Start in 10-second Pre-Match Spawn Island WARMUP Fight before Airplane!
    const spawnX = this.mapVariant === 'india' ? 42 : 0;
    const spawnZ = this.mapVariant === 'india' ? -18 : 10;
    this.px = spawnX;
    this.pz = spawnZ;
    this.py = this.groundY(spawnX, spawnZ);
    this.pvy = 0;
    this.grounded = true;
    this.yaw = 0;
    this.pitch = 0.14;
    this.warmupTimer = 10;
    this.glooWalls = this.unlimitedGloo ? 999 : 6;
    const smgMag = this.getEffectiveMagSize('smg', 'smg_1');
    const sgMag = this.getEffectiveMagSize('shotgun', 'shotgun_1');
    this.slots = [
      { id: 'smg', catalogId: 'smg_1', displayName: 'MP5', mag: smgMag, reserve: smgMag * 6 },
      { id: 'shotgun', catalogId: 'shotgun_1', displayName: 'M1887', mag: sgMag, reserve: sgMag * 8 },
      { id: 'pistol', mag: pMag, reserve: Math.max(72, pMag * 6) },
    ];
    this.activeSlot = 0;
    this.playerRig.setWeapon('smg');
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.petGroup.visible = this.save.activePet !== 'none';
    this.plane.group.visible = false;

    // Make first 8 rival bots run around Spawn Island courtyard during warmup!
    for (let i = 0; i < Math.min(8, this.bots.length); i++) {
      const b = this.bots[i];
      const ang = (i / Math.min(8, this.bots.length)) * Math.PI * 2;
      const dist = 10 + (i % 2) * 5;
      b.inPlane = false;
      b.parachuteOpen = false;
      b.x = spawnX + Math.cos(ang) * dist;
      b.z = spawnZ + Math.sin(ang) * dist;
      b.y = this.groundY(b.x, b.z);
      b.aiGoalX = spawnX + (Math.random() - 0.5) * 18;
      b.aiGoalZ = spawnZ + (Math.random() - 0.5) * 18;
      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.visible = true;
      b.rig.parachuteGroup.visible = false;
    }

    if (this.mode === 'offline') {
      this.spawnOfflineAlly(spawnX + 2.5, spawnZ + 1.3, false);
    }

    this.phase = 'warmup';
    this.showBanner('WARMUP FIGHT · 10s! ROHAN (ALLY) TUMHARE SAATH HAI!');
    this.pushSnapshot(true);
  }

  public skipWarmup(): void {
    if (this.phase === 'warmup') {
      this.endWarmupToPlane();
    }
  }

  private endWarmupToPlane(): void {
    // Clear warmup gloo walls & tracers, then launch the Airplane cleanly!
    this.glooWallsList.forEach((gw) => this.scene.remove(gw.mesh));
    this.glooWallsList = [];
    for (let i = 0; i < this.tracers.length; i++) {
      this.tracers[i].active = false;
      this.tracers[i].mesh.visible = false;
    }
    this.reviveBeam.visible = false;
    this.hp = this.maxHp;
    this.armor = 25;
    this.medkits = 2;
    this.glooWalls = this.unlimitedGloo ? 999 : this.save.activePet === 'panda_ff' ? 5 : 4;
    this.reloadTimer = 0;
    this.healingTimer = 0;
    this.fireCooldown = 0;
    this.ads = false;
    this.downed = false;
    this.touchFiring = false;
    this.mouseDown = false;
    this.crouching = false;
    const pMag = this.getEffectiveMagSize('pistol');
    this.slots = [{ id: 'pistol', mag: pMag, reserve: Math.max(72, pMag * 6) }, null, null];
    this.activeSlot = 0;
    this.playerRig.setWeapon('pistol');
    this.playerRig.root.visible = false;
    this.playerRig.parachuteGroup.visible = false;
    this.petGroup.visible = false;

    if (this.ally) {
      this.ally.alive = true;
      this.ally.hp = this.ally.maxHp;
      this.ally.armor = 60;
      this.ally.inPlane = true;
      this.ally.parachuteOpen = false;
      this.ally.status = 'follow';
      this.ally.reviveProgress = 0;
      this.ally.placedCoverForKnock = false;
      this.ally.rig.root.visible = false;
      this.ally.rig.parachuteGroup.visible = false;
      this.ally.rig.setAura(true, '#22c55e');
    }

    const pois = this.island.layout.pois;
    this.bots.forEach((b, i) => {
      b.alive = true;
      b.hp = b.maxHp;
      b.armor = Math.random() > 0.65 ? 40 : 0;
      b.inPlane = true;
      b.parachuteOpen = false;
      b.planeJumpT = 0.14 + Math.random() * 0.7;
      b.x = 0;
      b.y = this.planeStart.y;
      b.z = 0;
      const goalPoi = pois[i % pois.length];
      b.aiGoalX = goalPoi.x + (Math.random() - 0.5) * 18;
      b.aiGoalZ = goalPoi.z + (Math.random() - 0.5) * 18;
      b.rig.root.visible = false;
      b.rig.parachuteGroup.visible = false;
    });

    this.planeProgress = 0.08;
    this.plane.group.visible = true;
    this.plane.group.position.copy(this.planeStart);
    this.plane.group.lookAt(this.planeEnd);
    this.yaw = Math.atan2(this.planeEnd.x - this.planeStart.x, this.planeEnd.z - this.planeStart.z);
    this.pitch = 0.55;
    this.zoneTimer = 28;
    this.zoneShrinking = false;
    this.airdropTimer = 12;
    this.warmupTimer = 0;
    this.phase = 'plane';
    this.showBanner(
      this.mapVariant === 'india'
        ? `INDIA 28 STATES · ${this.targetMatchPlayers} PLAYERS`
        : `JUMP ANYTIME [F / SPACE] · ${this.targetMatchPlayers}P`
    );
    this.pushSnapshot(true);
  }

  private spawnLoot(x: number, z: number, kind: LootKind, weaponId?: WeaponId, amount = 30, catalogId?: string): void {
    const gy = this.groundY(x, z);
    const mesh = createLootMesh(kind, weaponId);
    mesh.position.set(x, gy, z);
    this.scene.add(mesh);
    this.lootItems.push({
      id: this.nextLootId++,
      kind,
      weaponId,
      catalogId,
      amount,
      x,
      y: gy,
      z,
      active: true,
      mesh,
      phase: Math.random() * Math.PI * 2,
    });
  }

  public ejectFromPlane(): void {
    if (this.phase !== 'plane') return;
    this.px = this.plane.group.position.x;
    this.py = this.plane.group.position.y - 2.0;
    this.pz = this.plane.group.position.z;
    this.pvy = -6;
    this.grounded = false;
    this.wasGrounded = false;
    this.parachuteOpen = false;
    this.playerRig.root.visible = true;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    if (this.ally && this.ally.alive && this.ally.inPlane) {
      this.ally.inPlane = false;
      this.ally.x = this.px + 2.8;
      this.ally.y = this.py - 0.3;
      this.ally.z = this.pz + 1.8;
      this.ally.parachuteOpen = true;
      this.ally.rig.root.visible = true;
      this.ally.rig.parachuteGroup.visible = true;
      this.ally.rig.root.position.set(this.ally.x, this.ally.y, this.ally.z);
    }
    this.pitch = 0.48;
    this.phase = 'skydive';
    this.audio.playChuteOpen();
    this.showBanner('LAND & GRAB LOOT!');
    this.pushSnapshot(true);
  }

  private showBanner(text: string): void {
    this.bannerText = text;
    this.bannerTimer = 2.2;
    this.pushSnapshot(true);
  }

  private triggerHeroBanner(
    title: string,
    subtitle: string,
    killer: string,
    victim: string,
    weapon: string,
    kind: HeroKillBanner['kind'],
    streak = 0,
    duration = 2.6
  ): void {
    this.heroBanner = {
      id: this.nextHeroBannerId++,
      title,
      subtitle,
      killer,
      victim,
      weapon,
      kind,
      streak,
    };
    this.heroBannerTimer = duration;
    this.pushSnapshot(true);
  }

  private addKillFeed(killer: string, victim: string, weapon: string, isPlayerKiller: boolean, isPlayerVictim: boolean): void {
    this.killFeed.unshift({ id: this.nextFeedId++, killer, victim, weapon, isPlayerKiller, isPlayerVictim });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private spawnDamagePopup(wx: number, wy: number, wz: number, text: string, color: string, headshot = false): void {
    this._projV.set(wx, wy, wz).project(this.camera);
    if (this._projV.z > 1) return;
    const x = (this._projV.x * 0.5 + 0.5) * 100;
    const y = (-this._projV.y * 0.5 + 0.5) * 100;
    if (x < 4 || x > 96 || y < 4 || y > 96) return;
    const id = this.nextPopupId++;
    this.damagePopups.push({ id, text, x, y, color, headshot });
    if (this.damagePopups.length > 8) this.damagePopups.shift();
    window.setTimeout(() => {
      this.damagePopups = this.damagePopups.filter((p) => p.id !== id);
    }, 740);
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number): void {
    const dist = start.distanceTo(end);
    if (dist < 0.2) return;
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (tr.active) continue;
      tr.active = true;
      tr.life = 0;
      tr.maxLife = 0.09;
      const mat = tr.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 0.96;
      tr.mesh.position.copy(start).lerp(end, 0.5);
      tr.mesh.lookAt(end);
      tr.mesh.scale.set(1.05, 1.05, dist);
      tr.mesh.visible = true;
      return;
    }
  }

  private spawnImpactSparks(x: number, y: number, z: number, colorHex: number, count = 6, mode: ParticleMode = 'spark'): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.mode = mode;
      p.life = 0;
      p.maxLife = mode === 'blood' ? 0.34 + Math.random() * 0.2 : 0.24 + Math.random() * 0.2;
      p.startScale = mode === 'blood' ? 1.15 : 0.95;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(p.startScale);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      p.mesh.visible = true;
      const spd = mode === 'blood' ? 8.5 : 7.5;
      p.vx = (Math.random() - 0.5) * spd;
      p.vy = (mode === 'blood' ? 2.5 : 2.0) + Math.random() * 4.8;
      p.vz = (Math.random() - 0.5) * spd;
      spawned++;
    }
  }

  private spawnPuff(x: number, y: number, z: number, colorHex: number, count = 2, mode: ParticleMode = 'smoke', scale = 1.0): void {
    let spawned = 0;
    for (let i = 0; i < this.puffs.length && spawned < count; i++) {
      const p = this.puffs[i];
      if (p.active) continue;
      p.active = true;
      p.mode = mode;
      p.life = 0;
      p.maxLife = mode === 'rise' ? 0.68 + Math.random() * 0.35 : 0.42 + Math.random() * 0.28;
      p.startScale = scale * (0.75 + Math.random() * 0.5);
      p.mesh.position.set(
        x + (Math.random() - 0.5) * (mode === 'rise' ? 1.1 : 0.35),
        y + (Math.random() - 0.5) * 0.2,
        z + (Math.random() - 0.5) * (mode === 'rise' ? 1.1 : 0.35)
      );
      p.mesh.scale.setScalar(p.startScale);
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = mode === 'rise' ? 0.88 : 0.52;
      p.mesh.visible = true;
      p.vx = (Math.random() - 0.5) * (mode === 'rise' ? 0.9 : 2.2);
      p.vy = mode === 'rise' ? 2.4 + Math.random() * 2.1 : 0.7 + Math.random() * 1.1;
      p.vz = (Math.random() - 0.5) * (mode === 'rise' ? 0.9 : 2.2);
      spawned++;
    }
  }

  private spawnRing(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    startScale = 0.5,
    endScale = 2.8,
    maxLife = 0.42,
    flatGround = true
  ): void {
    for (let i = 0; i < this.vfxRings.length; i++) {
      const r = this.vfxRings[i];
      if (r.active) continue;
      r.active = true;
      r.life = 0;
      r.maxLife = maxLife;
      r.startScale = startScale;
      r.endScale = endScale;
      r.mesh.position.set(x, y, z);
      if (flatGround) {
        r.mesh.rotation.set(-Math.PI / 2, 0, 0);
      } else {
        r.mesh.lookAt(this.camera.position);
      }
      r.mesh.scale.setScalar(startScale);
      const mat = r.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 0.9;
      r.mesh.visible = true;
      return;
    }
  }

  private spawnOfflineAlly(x: number, z: number, inPlane: boolean): void {
    if (this.ally) {
      this.scene.remove(this.ally.rig.root);
    }
    const rig = createCharacterModel('ocean', false);
    rig.setGunSkin('royal_emerald');
    rig.setWeapon('m4');
    rig.setNameTag('ROHAN ★ ALLY', false, true);
    rig.setAura(true, '#22c55e');
    const y = inPlane ? this.planeStart.y : this.groundY(x, z);
    rig.root.position.set(x, y, z);
    rig.root.visible = !inPlane;
    rig.armorVest.visible = true;
    this.scene.add(rig.root);
    this.ally = {
      name: 'ROHAN',
      alive: true,
      inPlane,
      parachuteOpen: false,
      x,
      y,
      z,
      yaw: 0,
      hp: 150,
      maxHp: 150,
      armor: 60,
      weaponId: 'm4',
      rig,
      flashTimer: 0,
      muzzleTimer: 0,
      fireCooldown: 0.4,
      walkPhase: 0,
      status: 'follow',
      reviveProgress: 0,
      placedCoverForKnock: false,
      regenTimer: 0,
    };
  }

  private spawnGlooWallAt(wx: number, wz: number, rotY: number, skinId = 'ice'): void {
    const wy = this.groundY(wx, wz);
    const mesh = createGlooWallMesh(skinId);
    mesh.position.set(wx, wy, wz);
    mesh.rotation.y = rotY;
    mesh.scale.set(0.8, 0.65, 0.8);
    this.scene.add(mesh);
    this.glooWallsList.push({
      id: this.nextGlooId++,
      x: wx,
      y: wy,
      z: wz,
      rotY,
      hp: 260,
      maxHp: 260,
      popT: 0,
      mesh,
    });
    if (this.glooWallsList.length > 38) {
      const old = this.glooWallsList.shift()!;
      this.scene.remove(old.mesh);
    }
    this.spawnImpactSparks(wx, wy + 1.4, wz, 0x38bdf8, 10);
    this.spawnRing(wx, wy + 0.16, wz, 0x38bdf8, 0.65, 3.6, 0.32, true);
    this.audio.playLootPickup();
  }

  private getEnemyAliveCount(): number {
    let enemies = 0;
    for (let i = 0; i < this.bots.length; i++) if (this.bots[i].alive) enemies++;
    if (this.mode === 'online') {
      this.remotePlayers.forEach((entry) => {
        if (entry.state.alive && entry.state.phase !== 'lobby') enemies++;
      });
    }
    return enemies;
  }

  private getAliveCount(): number {
    let alive = this.phase === 'eliminated' ? 0 : 1;
    if (this.ally?.alive) alive++;
    alive += this.getEnemyAliveCount();
    return alive;
  }

  private finishMatch(isVictory: boolean): void {
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
    const rank = isVictory ? 1 : this.getAliveCount() + 1;
    const coinsEarned = Math.min(450, this.kills * 25 + (isVictory ? 150 : Math.max(10, (this.targetMatchPlayers - rank) * 6)));
    const xpEarned = this.kills * 40 + (isVictory ? 180 : Math.round(this.survivalSec * 0.8) + 25);

    this.save.coins += coinsEarned;
    this.save.xp += xpEarned;
    const lvlInfo = getLevelFromXp(this.save.xp);
    this.save.level = lvlInfo.level;
    this.save.matches += 1;
    this.save.totalKills += this.kills;
    if (this.kills > this.save.bestKills) this.save.bestKills = this.kills;
    if (isVictory) this.save.wins += 1;
    writeSave(this.save);

    this.summary = {
      rank,
      totalPlayers: this.targetMatchPlayers,
      kills: this.kills,
      damage: Math.round(this.damageDealt),
      headshots: this.headshots,
      bestStreak: this.bestStreak,
      allyName: this.ally ? this.ally.name : null,
      allyKills: this.allyKills,
      coinsEarned,
      xpEarned,
      newLevel: this.save.level,
      isVictory,
      survivalSec: Math.round(this.survivalSec),
      mode: this.mode,
      mapVariant: this.mapVariant,
    };
    this.onMatchEnd?.({ coinsEarned, xpEarned, newLevel: this.save.level, isVictory, kills: this.kills });
    this.phase = isVictory ? 'victory' : 'eliminated';
    this.audio.updatePlaneHum(false);
    if (isVictory) {
      this.victoryOrbitAngle = 0;
      this.victoryFireworkTimer = 0;
      this.playerRig.setAura(true, '#facc15');
      this.triggerHeroBanner(
        'BOOYAH!',
        this.kills > 0 ? `MVP · ${this.kills} KILLS` : 'VICTORY ROYALE',
        'YOU',
        this.ally ? `+ ${this.ally.name}` : 'LAST STANDING',
        'CHAMPION',
        'booyah',
        this.bestStreak,
        3.6
      );
      this.audio.playVictory();
    } else {
      this.audio.playDamageTaken();
    }
    this.pushSnapshot(true);
  }

  private damagePlayer(amount: number, attackerName: string, weaponName: string, isHeadshot = false): void {
    if (this.phase === 'warmup') {
      this.damagedFlash = Math.min(0.35, this.damagedFlash + 0.18);
      return;
    }
    if (this.phase !== 'playing' || this.playerInvulnTimer > 0) return;
    if (this.downed) {
      // Knocked player takes slowed bleed damage while waiting for teammate revive
      this.downedTimer = Math.max(0.5, this.downedTimer - amount * 0.16);
      this.damagedFlash = Math.min(0.85, this.damagedFlash + 0.25);
      return;
    }
    let rem = amount;
    // Helmet headshot mitigation
    if (isHeadshot) {
      const headRed = this.helmetLevel >= 3 ? 0.45 : this.helmetLevel === 2 ? 0.28 : 0.12;
      rem *= 1 - headRed;
    }
    // Vest mitigation
    if (this.armor > 0) {
      const vestRatio = this.vestLevel >= 3 ? 0.65 : this.vestLevel === 2 ? 0.56 : 0.48;
      const absorbed = Math.min(this.armor, rem * vestRatio);
      this.armor = Math.max(0, this.armor - absorbed);
      rem -= absorbed;
    }
    this.hp = Math.max(0, this.hp - rem);
    this.damagedFlash = Math.min(1, this.damagedFlash + 0.55);
    this.shake = Math.max(this.shake, 0.25);
    this.playerFlashTimer = 0.1;
    this.playerRig.setFlash(true);
    this.playerRig.armorVest.visible = this.armor > 0;
    this.spawnImpactSparks(this.px, this.py + 1.25, this.pz, 0xef4444, 5, 'blood');
    this.audio.playDamageTaken();

    if (this.hp <= 0) {
      // Offline AI Teammate OR Online Squadmate Downed State!
      const hasOfflineAlly = this.mode === 'offline' && Boolean(this.ally && this.ally.alive);
      const hasOnlineTeammate =
        this.mode === 'online' &&
        Array.from(this.remotePlayers.values()).some((e) => e.state.alive && e.state.phase === 'playing' && !e.state.downed);
      if ((hasOfflineAlly || hasOnlineTeammate) && !this.downed) {
        this.downed = true;
        this.downedTimer = 26;
        this.hp = 1;
        this.crouching = true;
        if (this.ally) {
          this.ally.placedCoverForKnock = false;
          this.ally.reviveProgress = 0;
          this.ally.status = 'rescue';
        }
        this.spawnRing(this.px, this.py + 0.2, this.pz, 0xef4444, 0.6, 3.2, 0.45, true);
        this.showBanner(
          hasOfflineAlly
            ? 'KNOCKED! ROHAN GLOO LAGAKE REVIVE DENE AA RAHA HAI!'
            : 'KNOCKED! WAIT FOR REVIVE'
        );
        this.pushSnapshot(true);
        return;
      }
      this.downed = false;
      this.addKillFeed(attackerName, 'YOU', weaponName, false, true);
      this.finishMatch(false);
    }
  }

  private damageBot(bot: BotEntity, amount: number, isHeadshot: boolean, killerName: string, weaponName: string, fromPlayer: boolean): void {
    if (!bot.alive) return;
    let rem = amount;
    if (bot.armor > 0) {
      const absorbed = Math.min(bot.armor, rem * 0.45);
      bot.armor = Math.max(0, bot.armor - absorbed);
      rem -= absorbed;
    }
    bot.hp -= rem;
    bot.flashTimer = 0.11;
    bot.rig.setFlash(true);

    if (fromPlayer) {
      this.damageDealt += amount;
      this.spawnDamagePopup(bot.x, bot.y + (isHeadshot ? 2.6 : 1.9), bot.z, `${Math.round(amount)}`, isHeadshot ? '#facc15' : '#ffffff', isHeadshot);
      this.hitMarker = isHeadshot ? 'headshot' : 'hit';
      this.hitMarkerTimer = 0.18;
      this.audio.playHitMarker(isHeadshot);
    }

    if (bot.hp <= 0) {
      bot.alive = false;
      bot.rig.root.visible = false;
      this.spawnImpactSparks(bot.x, bot.y + 1.25, bot.z, 0xffb703, 14, 'spark');
      this.spawnImpactSparks(bot.x, bot.y + 1.15, bot.z, 0xef4444, 10, 'blood');
      this.spawnPuff(bot.x, bot.y + 1.3, bot.z, 0x475569, 4, 'smoke', 1.45);
      this.spawnRing(bot.x, bot.y + 0.18, bot.z, 0xf97316, 0.55, 4.4, 0.48, true);

      // Free Fire-style Enemy Death Crate + Rich Loot Drop!
      const crateMesh = createDeathCrateMesh();
      crateMesh.position.set(bot.x, this.groundY(bot.x, bot.z), bot.z);
      this.scene.add(crateMesh);
      this.deathCrates.push(crateMesh);
      if (this.deathCrates.length > 20) {
        const old = this.deathCrates.shift()!;
        this.scene.remove(old);
      }

      const dropCat = WEAPON_CATALOG_100[Math.floor(Math.random() * WEAPON_CATALOG_100.length)];
      this.spawnLoot(bot.x + 0.85, bot.z, 'weapon', dropCat.baseType, 30, dropCat.id);
      this.spawnLoot(bot.x - 0.85, bot.z + 0.4, 'gloowall', undefined, 3);
      this.spawnLoot(bot.x + 0.55, bot.z + 0.72, 'ammo', undefined, 90);
      this.spawnLoot(bot.x, bot.z + 0.9, 'tokens', undefined, 250);
      this.spawnLoot(bot.x + 0.2, bot.z - 0.85, 'medkit', undefined, 1);
      this.spawnLoot(bot.x - 0.4, bot.z - 0.65, 'armor', undefined, 75);
      this.addKillFeed(killerName, bot.name, weaponName, fromPlayer || killerName.includes('ALLY'), false);

      if (fromPlayer) {
        this.kills++;
        if (isHeadshot) this.headshots++;
        if (this.elapsed - this.lastKillTime <= 10.0) {
          this.killStreak++;
        } else {
          this.killStreak = 1;
        }
        this.lastKillTime = this.elapsed;
        if (this.killStreak > this.bestStreak) this.bestStreak = this.killStreak;

        if (this.save.activePet === 'panda_ff') {
          this.hp = Math.min(this.maxHp, this.hp + 10);
        }
        this.hitMarker = 'kill';
        this.hitMarkerTimer = 0.34;
        this.audio.playKill();

        if (this.phase === 'playing') {
          if (this.killStreak >= 5) {
            this.triggerHeroBanner('RAMPAGE!', `${this.killStreak}× STREAK`, 'YOU', bot.name, weaponName, 'streak', this.killStreak, 2.8);
          } else if (this.killStreak === 4) {
            this.triggerHeroBanner('QUADRA KILL!', 'UNSTOPPABLE', 'YOU', bot.name, weaponName, 'streak', 4, 2.7);
          } else if (this.killStreak === 3) {
            this.triggerHeroBanner('TRIPLE KILL!', 'DOMINATING', 'YOU', bot.name, weaponName, 'streak', 3, 2.6);
          } else if (this.killStreak === 2) {
            this.triggerHeroBanner('DOUBLE KILL!', isHeadshot ? 'HEADSHOT FINISH' : 'HOT STREAK', 'YOU', bot.name, weaponName, 'streak', 2, 2.5);
          } else if (isHeadshot) {
            this.triggerHeroBanner('HEADSHOT!', 'ONE-TAP ELIMINATION', 'YOU', bot.name, weaponName, 'headshot', 1, 2.4);
          } else {
            this.triggerHeroBanner('ELIMINATED', '+ DEATH CRATE LOOT', 'YOU', bot.name, weaponName, 'kill', 1, 2.1);
          }
        } else {
          this.showBanner(`ELIMINATED ${bot.name}! (+DEATH CRATE)`);
        }
      } else if (killerName.includes('ALLY') && this.phase === 'playing') {
        this.allyKills++;
        this.triggerHeroBanner('SQUAD KILL!', 'ROHAN ★ ALLY', killerName, bot.name, weaponName, 'ally', this.allyKills, 2.2);
      }

      if (this.phase === 'warmup') {
        // Respawn warmup bots immediately so Spawn Island stays lively!
        const spawnX = this.mapVariant === 'india' ? 42 : 0;
        const spawnZ = this.mapVariant === 'india' ? -18 : 10;
        bot.alive = true;
        bot.hp = bot.maxHp;
        bot.x = spawnX + (Math.random() - 0.5) * 24;
        bot.z = spawnZ + (Math.random() - 0.5) * 24;
        bot.y = this.groundY(bot.x, bot.z);
        bot.rig.root.position.set(bot.x, bot.y, bot.z);
        bot.rig.root.visible = true;
        if (fromPlayer) {
          this.hitMarker = 'kill';
          this.hitMarkerTimer = 0.25;
          this.audio.playKill();
        }
        return;
      }

      if (this.getEnemyAliveCount() === 0 && this.phase === 'playing') {
        this.finishMatch(true);
      }
    }
  }

  // Exact 3-panel oriented slab collision matching createGlooWallMesh (blocks 100% of bullets!)
  // Note: In Three.js right-handed rotation.y = θ:
  //   local -> world: wx =  lx * cos + lz * sin,  wz = -lx * sin + lz * cos
  //   world -> local: lx =  rx * cos - rz * sin,  lz =  rx * sin + rz * cos
  private static readonly GLOO_PANELS = [
    { ox: 0, oz: 0, dRot: 0, hw: 1.48, hd: 0.34, maxY: 3.68 },
    { ox: -1.82, oz: -0.45, dRot: 0.58, hw: 0.92, hd: 0.32, maxY: 3.48 },
    { ox: 1.82, oz: -0.45, dRot: -0.58, hw: 0.92, hd: 0.32, maxY: 3.48 },
  ];

  private rayHitsGlooWall(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): { gw: GlooWallEntity; dist: number; pt: THREE.Vector3 } | null {
    let best: { gw: GlooWallEntity; dist: number; pt: THREE.Vector3 } | null = null;
    const minY = -0.35;

    for (let i = 0; i < this.glooWallsList.length; i++) {
      const gw = this.glooWallsList[i];
      const wCos = Math.cos(gw.rotY);
      const wSin = Math.sin(gw.rotY);
      const oy = origin.y - gw.y;

      for (let p = 0; p < BooyahEngine.GLOO_PANELS.length; p++) {
        const pan = BooyahEngine.GLOO_PANELS[p];
        const px = gw.x + pan.ox * wCos + pan.oz * wSin;
        const pz = gw.z - pan.ox * wSin + pan.oz * wCos;
        const pAngle = gw.rotY + pan.dRot;
        const cos = Math.cos(pAngle);
        const sin = Math.sin(pAngle);

        const ox = origin.x - px;
        const oz = origin.z - pz;
        const lox = ox * cos - oz * sin;
        const loz = ox * sin + oz * cos;
        const ldx = dir.x * cos - dir.z * sin;
        const ldz = dir.x * sin + dir.z * cos;

        let tMin = 0.001;
        let tMax = best ? best.dist : maxDist;

        if (Math.abs(ldx) < 1e-6) {
          if (lox < -pan.hw || lox > pan.hw) continue;
        } else {
          const tx1 = (-pan.hw - lox) / ldx;
          const tx2 = (pan.hw - lox) / ldx;
          tMin = Math.max(tMin, Math.min(tx1, tx2));
          tMax = Math.min(tMax, Math.max(tx1, tx2));
          if (tMin > tMax) continue;
        }

        if (Math.abs(dir.y) < 1e-6) {
          if (oy < minY || oy > pan.maxY) continue;
        } else {
          const ty1 = (minY - oy) / dir.y;
          const ty2 = (pan.maxY - oy) / dir.y;
          tMin = Math.max(tMin, Math.min(ty1, ty2));
          tMax = Math.min(tMax, Math.max(ty1, ty2));
          if (tMin > tMax) continue;
        }

        if (Math.abs(ldz) < 1e-6) {
          if (loz < -pan.hd || loz > pan.hd) continue;
        } else {
          const tz1 = (-pan.hd - loz) / ldz;
          const tz2 = (pan.hd - loz) / ldz;
          tMin = Math.max(tMin, Math.min(tz1, tz2));
          tMax = Math.min(tMax, Math.max(tz1, tz2));
          if (tMin > tMax) continue;
        }

        if (tMin >= 0.001 && tMin < (best ? best.dist : maxDist)) {
          const pt = origin.clone().addScaledVector(dir, tMin);
          best = { gw, dist: tMin, pt };
        }
      }
    }
    return best;
  }

  // Raycast vs solid house walls, sandbags, crates, containers & landmarks (prevents shooting through cover!)
  private rayHitsBoxCollider(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): { dist: number; pt: THREE.Vector3 } | null {
    let bestDist = maxDist;
    let hit = false;
    const boxes = this.island.layout.boxes;

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const cos = Math.cos(b.rotY);
      const sin = Math.sin(b.rotY);
      const baseY = b.yBase ?? this.groundY(b.x, b.z);
      const ox = origin.x - b.x;
      const oy = origin.y - baseY;
      const oz = origin.z - b.z;
      const lox = ox * cos - oz * sin;
      const loz = ox * sin + oz * cos;
      const ldx = dir.x * cos - dir.z * sin;
      const ldz = dir.x * sin + dir.z * cos;

      let tMin = 0.05;
      let tMax = bestDist;

      if (Math.abs(ldx) < 1e-6) {
        if (lox < -b.hw || lox > b.hw) continue;
      } else {
        const tx1 = (-b.hw - lox) / ldx;
        const tx2 = (b.hw - lox) / ldx;
        tMin = Math.max(tMin, Math.min(tx1, tx2));
        tMax = Math.min(tMax, Math.max(tx1, tx2));
        if (tMin > tMax) continue;
      }

      if (Math.abs(dir.y) < 1e-6) {
        if (oy < 0 || oy > b.h) continue;
      } else {
        const ty1 = (0 - oy) / dir.y;
        const ty2 = (b.h - oy) / dir.y;
        tMin = Math.max(tMin, Math.min(ty1, ty2));
        tMax = Math.min(tMax, Math.max(ty1, ty2));
        if (tMin > tMax) continue;
      }

      if (Math.abs(ldz) < 1e-6) {
        if (loz < -b.hd || loz > b.hd) continue;
      } else {
        const tz1 = (-b.hd - loz) / ldz;
        const tz2 = (b.hd - loz) / ldz;
        tMin = Math.max(tMin, Math.min(tz1, tz2));
        tMax = Math.min(tMax, Math.max(tz1, tz2));
        if (tMin > tMax) continue;
      }

      if (tMin > 0.05 && tMin < bestDist) {
        bestDist = tMin;
        hit = true;
      }
    }

    if (!hit) return null;
    return { dist: bestDist, pt: origin.clone().addScaledVector(dir, bestDist) };
  }

  private damageGlooWall(gw: GlooWallEntity, dmg: number): void {
    gw.hp -= dmg;
    this.spawnImpactSparks(gw.x, gw.y + 1.6, gw.z, 0x38bdf8, 5);
    if (gw.hp <= 0) {
      this.scene.remove(gw.mesh);
      this.glooWallsList = this.glooWallsList.filter((w) => w.id !== gw.id);
      this.spawnImpactSparks(gw.x, gw.y + 1.5, gw.z, 0xe0f2fe, 14);
    }
  }

  private playerShoot(): void {
    const slot = this.slots[this.activeSlot];
    if (!slot || this.reloadTimer > 0 || this.fireCooldown > 0) return;
    if (slot.mag <= 0) {
      this.triggerReload();
      return;
    }

    const def = this.getSlotStats(slot);
    const gunSkin = this.getActiveGunSkinDef();
    const char = this.getActiveCharDef();
    const skillDmg =
      this.skillActiveTimer > 0
        ? char.id === 'blaze'
          ? 1.15
          : char.id === 'moco_eye'
          ? 1.18
          : char.id === 'kelly_dash'
          ? 1.12
          : 1.0
        : 1.0;
    const skillRof =
      this.skillActiveTimer > 0
        ? char.id === 'blaze'
          ? 1.25
          : char.id === 'nikita_fast'
          ? 1.15
          : 1.0
        : 1.0;

    slot.mag--;
    this.fireCooldown = 1 / (def.fireRate * gunSkin.fireRateMult * skillRof);
    this.muzzleFlashTimer = 0.06;
    this.playerRig.setFlash(false);
    this.playerRig.muzzleFlash.visible = true;
    this.shake = Math.max(this.shake, def.id === 'sniper' ? 0.3 : def.id === 'shotgun' ? 0.26 : 0.08);
    this.audio.playGunshot(def.id, 1.0);
    this.gunBlips.push({ x: this.px, z: this.pz, life: 1.5 });
    if (this.healingTimer > 0) this.healingTimer = 0;

    this.camera.getWorldPosition(this._rayOrigin);
    this.camera.getWorldDirection(this._rayDir);
    this.playerRig.muzzleFlash.getWorldPosition(this._muzzleWorld);
    this.muzzleLight.position.copy(this._muzzleWorld);
    this.muzzleLight.intensity = 5.2;
    this.spawnPuff(this._muzzleWorld.x, this._muzzleWorld.y, this._muzzleWorld.z, 0xe2e8f0, 1, 'smoke', 0.65);

    for (let p = 0; p < def.pellets; p++) {
      const spreadScale = this.ads ? 0.36 : 1.0;
      const sx = (Math.random() - 0.5) * def.spread * spreadScale;
      const sy = (Math.random() - 0.5) * def.spread * spreadScale;
      const dir = this._v1.copy(this._rayDir).set(this._rayDir.x + sx, this._rayDir.y + sy, this._rayDir.z + sx * 0.5).normalize();

      let bestDist = def.range;
      let hitBot: BotEntity | null = null;
      let hitGloo: GlooWallEntity | null = null;
      let hitWall = false;
      let hitRemoteId: string | null = null;
      let isHeadshot = false;
      const hitPt = this._v2.copy(this._rayOrigin).addScaledVector(dir, bestDist);

      // Gloo Wall solid blocker test (stops bullets completely!)
      const gwHit = this.rayHitsGlooWall(this._rayOrigin, dir, bestDist);
      if (gwHit) {
        bestDist = gwHit.dist;
        hitGloo = gwHit.gw;
        hitPt.copy(gwHit.pt);
      }

      // Solid house wall / sandbag cover blocker test!
      const wallHit = this.rayHitsBoxCollider(this._rayOrigin, dir, bestDist);
      if (wallHit) {
        bestDist = wallHit.dist;
        hitGloo = null;
        hitWall = true;
        hitPt.copy(wallHit.pt);
      }

      // Ray vs Bots (only if closer than gloo wall!)
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (!b.alive || b.inPlane) continue;
        const hx = b.x - this._rayOrigin.x;
        const hy = b.y + 1.98 - this._rayOrigin.y;
        const hz = b.z - this._rayOrigin.z;
        const ht = hx * dir.x + hy * dir.y + hz * dir.z;
        if (ht > 2 && ht < bestDist) {
          const dx = this._rayOrigin.x + dir.x * ht - b.x;
          const dy = this._rayOrigin.y + dir.y * ht - (b.y + 1.98);
          const dz = this._rayOrigin.z + dir.z * ht - b.z;
          if (dx * dx + dy * dy + dz * dz < 0.48 * 0.48) {
            bestDist = ht;
            hitBot = b;
            hitGloo = null;
            hitWall = false;
            isHeadshot = true;
            hitPt.set(b.x, b.y + 1.98, b.z);
            continue;
          }
        }
        const bx = b.x - this._rayOrigin.x;
        const by = b.y + 1.15 - this._rayOrigin.y;
        const bz = b.z - this._rayOrigin.z;
        const bt = bx * dir.x + by * dir.y + bz * dir.z;
        if (bt > 2 && bt < bestDist) {
          const dx = this._rayOrigin.x + dir.x * bt - b.x;
          const dy = this._rayOrigin.y + dir.y * bt - (b.y + 1.15);
          const dz = this._rayOrigin.z + dir.z * bt - b.z;
          if (dx * dx + dz * dz < 0.68 * 0.68 && Math.abs(dy) < 0.92) {
            bestDist = bt;
            hitBot = b;
            hitGloo = null;
            hitWall = false;
            isHeadshot = false;
            hitPt.set(b.x, b.y + 1.2, b.z);
          }
        }
      }

      // Ray vs Online Players (only if closer than gloo wall!)
      if (this.mode === 'online') {
        this.remotePlayers.forEach((entry, uid) => {
          if (!entry.state.alive || entry.state.phase !== 'playing') return;
          const rx = entry.rig.root.position.x;
          const ry = entry.rig.root.position.y;
          const rz = entry.rig.root.position.z;
          const bt = (rx - this._rayOrigin.x) * dir.x + (ry + 1.2 - this._rayOrigin.y) * dir.y + (rz - this._rayOrigin.z) * dir.z;
          if (bt > 2 && bt < bestDist) {
            const dx = this._rayOrigin.x + dir.x * bt - rx;
            const dy = this._rayOrigin.y + dir.y * bt - (ry + 1.2);
            const dz = this._rayOrigin.z + dir.z * bt - rz;
            if (dx * dx + dz * dz < 0.72 * 0.72 && Math.abs(dy) < 1.15) {
              bestDist = bt;
              hitBot = null;
              hitGloo = null;
              hitWall = false;
              hitRemoteId = uid;
              isHeadshot = dy > 0.55;
              hitPt.set(rx, ry + (isHeadshot ? 1.98 : 1.2), rz);
            }
          }
        });
      }

      const tracerColor = gunSkin.id !== 'default' ? gunSkin.tracerHex : def.id === 'sniper' ? 0xc084fc : 0xffe066;
      this.spawnTracer(this._muzzleWorld, hitPt, tracerColor);

      const finalDmg = def.damage * gunSkin.damageMult * skillDmg * (isHeadshot ? def.headshotMult : 1);
      if (hitGloo) {
        this.spawnImpactSparks(hitPt.x, hitPt.y, hitPt.z, 0x7dd3fc, 6, 'spark');
        this.damageGlooWall(hitGloo, finalDmg);
      } else if (hitRemoteId) {
        this.damageDealt += finalDmg;
        this.spawnImpactSparks(hitPt.x, hitPt.y, hitPt.z, isHeadshot ? 0xfacc15 : 0xef4444, isHeadshot ? 11 : 7, 'blood');
        if (isHeadshot) this.spawnRing(hitPt.x, hitPt.y, hitPt.z, 0xfacc15, 0.35, 1.9, 0.28, false);
        this.spawnDamagePopup(hitPt.x, hitPt.y + 0.6, hitPt.z, `${Math.round(finalDmg)}`, isHeadshot ? '#facc15' : '#38bdf8', isHeadshot);
        this.hitMarker = isHeadshot ? 'headshot' : 'hit';
        this.hitMarkerTimer = 0.2;
        this.audio.playHitMarker(isHeadshot);
        this.onShootOnlinePlayer?.(hitRemoteId, finalDmg, def.shortName, isHeadshot);
      } else if (hitBot) {
        this.spawnImpactSparks(hitPt.x, hitPt.y, hitPt.z, 0xef4444, isHeadshot ? 10 : 6, 'blood');
        this.spawnImpactSparks(hitPt.x, hitPt.y, hitPt.z, isHeadshot ? 0xfacc15 : 0xffb703, isHeadshot ? 7 : 4, 'spark');
        if (isHeadshot) this.spawnRing(hitPt.x, hitPt.y, hitPt.z, 0xfacc15, 0.35, 2.0, 0.3, false);
        this.damageBot(hitBot, finalDmg, isHeadshot, 'YOU', def.shortName, true);
      } else if (hitWall) {
        this.spawnImpactSparks(hitPt.x, hitPt.y, hitPt.z, 0xd6d3d1, 4, 'spark');
        this.spawnPuff(hitPt.x, hitPt.y, hitPt.z, 0xd6d3d1, 1, 'smoke', 0.75);
      }
    }

    if (slot.mag === 0 && slot.reserve > 0) this.triggerReload();
  }

  private resolveCircleAndBoxCollisions(x: number, z: number, radius: number, currentY = 0): { x: number; z: number } {
    let nx = x;
    let nz = z;
    const { radius: mapR, circles, boxes } = this.island.layout;

    const dist = Math.hypot(nx, nz);
    const maxR = mapR - 4;
    if (dist > maxR) {
      nx = (nx / dist) * maxR;
      nz = (nz / dist) * maxR;
    }

    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const dx = nx - c.x;
      const dz = nz - c.z;
      const minD = c.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        nx = c.x + (dx / d) * minD;
        nz = c.z + (dz / d) * minD;
      }
    }

    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      // Height-aware: allow walking cleanly on 2nd-floor rooftops above ground-floor walls!
      if (b.yBase !== undefined && currentY > b.yBase + b.h - 0.55) continue;
      const cos = Math.cos(b.rotY);
      const sin = Math.sin(b.rotY);
      const rx = nx - b.x;
      const rz = nz - b.z;
      const lx = rx * cos - rz * sin;
      const lz = rx * sin + rz * cos;
      const cx = THREE.MathUtils.clamp(lx, -b.hw, b.hw);
      const cz = THREE.MathUtils.clamp(lz, -b.hd, b.hd);
      const dx = lx - cx;
      const dz = lz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        let pdx = dx;
        let pdz = dz;
        let pen = 0;
        if (dSq < 1e-6) {
          if (b.hw - Math.abs(lx) < b.hd - Math.abs(lz)) {
            pdx = lx >= 0 ? 1 : -1;
            pdz = 0;
            pen = b.hw - Math.abs(lx) + radius;
          } else {
            pdx = 0;
            pdz = lz >= 0 ? 1 : -1;
            pen = b.hd - Math.abs(lz) + radius;
          }
        } else {
          const d = Math.sqrt(dSq);
          pdx = dx / d;
          pdz = dz / d;
          pen = radius - d;
        }
        nx += (pdx * cos + pdz * sin) * pen;
        nz += (-pdx * sin + pdz * cos) * pen;
      }
    }

    // SOLID 3-Panel Curved Gloo Wall collision (100% impassable from ANY angle!)
    for (let i = 0; i < this.glooWallsList.length; i++) {
      const gw = this.glooWallsList[i];
      if (currentY > gw.y + 3.55) continue;
      const wCos = Math.cos(gw.rotY);
      const wSin = Math.sin(gw.rotY);
      for (let p = 0; p < BooyahEngine.GLOO_PANELS.length; p++) {
        const pan = BooyahEngine.GLOO_PANELS[p];
        const px = gw.x + pan.ox * wCos + pan.oz * wSin;
        const pz = gw.z - pan.ox * wSin + pan.oz * wCos;
        const pAngle = gw.rotY + pan.dRot;
        const cos = Math.cos(pAngle);
        const sin = Math.sin(pAngle);
        const rx = nx - px;
        const rz = nz - pz;
        const lx = rx * cos - rz * sin;
        const lz = rx * sin + rz * cos;
        const cx = THREE.MathUtils.clamp(lx, -pan.hw, pan.hw);
        const cz = THREE.MathUtils.clamp(lz, -pan.hd, pan.hd);
        const dx = lx - cx;
        const dz = lz - cz;
        const dSq = dx * dx + dz * dz;
        if (dSq < radius * radius) {
          let pdx = dx;
          let pdz = dz;
          let pen = 0;
          if (dSq < 1e-6) {
            pdx = 0;
            pdz = lz >= 0 ? 1 : -1;
            pen = pan.hd - Math.abs(lz) + radius;
          } else {
            const d = Math.sqrt(dSq);
            pdx = dx / d;
            pdz = dz / d;
            pen = radius - d;
          }
          nx += (pdx * cos + pdz * sin) * pen;
          nz += (-pdx * sin + pdz * cos) * pen;
        }
      }
    }

    return { x: nx, z: nz };
  }

  private updateZoneVisuals(): void {
    this.island.zoneWall.position.set(this.zoneCenterX, 32, this.zoneCenterZ);
    this.island.zoneWall.scale.set(this.zoneRadius, 1, this.zoneRadius);
    this.island.nextZoneRing.position.set(this.targetZoneX, 2.0, this.targetZoneZ);
    this.island.nextZoneRing.scale.set(this.targetZoneRadius, this.targetZoneRadius, 1);
  }

  private stepPetFollow(dt: number, anchorX: number, anchorY: number, anchorZ: number, anchorYaw: number): void {
    if (this.save.activePet === 'none') {
      this.petGroup.visible = false;
      return;
    }
    this.petGroup.visible = this.phase === 'lobby' || this.phase === 'playing' || this.phase === 'warmup';
    const tx = anchorX - Math.cos(anchorYaw) * 1.65;
    const tz = anchorZ + Math.sin(anchorYaw) * 1.65;
    const ty = anchorY + 1.15 + Math.sin(this.elapsed * 3.5) * 0.22;
    this.petGroup.position.lerp(this._tmpV.set(tx, ty, tz), 1 - Math.exp(-8 * dt));
    this.petGroup.rotation.y = anchorYaw + Math.sin(this.elapsed * 1.8) * 0.25;
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;
    this.island.clouds.rotation.y = this.elapsed * 0.006;
    this.island.ocean.position.y = -0.35 + Math.sin(this.elapsed * 1.1) * 0.08;
    const oMat = this.island.ocean.material as THREE.MeshPhysicalMaterial;
    if (oMat.map) {
      oMat.map.offset.x = (this.elapsed * 0.015) % 1;
      oMat.map.offset.y = (this.elapsed * 0.009) % 1;
    }

    // Show festive Winter / Christmas lobby decor ONLY in Lobby!
    this.island.lobbyDecor.visible = this.phase === 'lobby';

    // Lobby showcase Hero facing camera + Christmas Tree + Snowman + Falling Snow!
    if (this.phase === 'lobby') {
      const snowAttr = this.island.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowAttr.count; i++) {
        let sy = snowAttr.getY(i) - dt * (1.25 + (i % 5) * 0.22);
        let sx = snowAttr.getX(i) + Math.sin(this.elapsed * 0.9 + i) * dt * 0.35;
        if (sy < 0.2) {
          sy = 14.2;
          sx = (Math.random() - 0.5) * 28;
        }
        snowAttr.setY(i, sy);
        snowAttr.setX(i, sx);
      }
      snowAttr.needsUpdate = true;

      const a = Math.sin(this.elapsed * 0.32) * 0.48;
      this.playerRig.auraRing.rotation.z = this.elapsed * 0.8;
      if (this.activeEmote !== 'none' && this.emoteTimer > 0) {
        this.emoteTimer -= dt;
        this.applyEmotePose(this.playerRig, this.activeEmote, this.elapsed);
        if (this.emoteTimer <= 0) {
          this.activeEmote = 'none';
          this.resetRigPose(this.playerRig);
          this.pushSnapshot(true);
        }
      } else {
        this.playerRig.root.rotation.y = Math.sin(this.elapsed * 0.55) * 0.2;
        this.resetRigPose(this.playerRig);
      }
      this.stepPetFollow(dt, this.px, this.py, this.pz, this.playerRig.root.rotation.y);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 5, dt);
      this.camera.updateProjectionMatrix();
      this.camera.position.set(this.px + Math.sin(a) * 5.8, this.py + 2.25, this.pz + Math.cos(a) * 5.8);
      this.camera.lookAt(this.px, this.py + 1.55, this.pz);
      return;
    }

    // Live Spectate Mode following an online player!
    if (this.phase === 'spectating') {
      const target = this.spectatingUserId ? this.remotePlayers.get(this.spectatingUserId) : null;
      if (!target) {
        this.stopSpectating();
        return;
      }
      target.rig.root.position.lerp(this._tmpV.set(target.targetX, target.targetY, target.targetZ), 1 - Math.exp(-10 * dt));
      target.rig.root.rotation.y = target.state.yaw;
      const fx = Math.sin(target.state.yaw);
      const fz = Math.cos(target.state.yaw);
      const tx = target.rig.root.position.x;
      const ty = target.rig.root.position.y;
      const tz = target.rig.root.position.z;
      this.camera.position.lerp(this._camPos.set(tx - fx * 7.5, ty + 3.4, tz - fz * 7.5), 1 - Math.exp(-7 * dt));
      this.camera.lookAt(tx + fx * 6, ty + 1.5, tz + fz * 6);
      return;
    }

    if (this.phase === 'victory') {
      this.audio.updatePlaneHum(false);
      // 3D Hero Victory Orbit Camera + Celebratory Golden Shockwave Rings & Sparks!
      this.victoryOrbitAngle += dt * 0.52;
      const dist = 6.2;
      const camX = this.px + Math.sin(this.victoryOrbitAngle) * dist;
      const camZ = this.pz + Math.cos(this.victoryOrbitAngle) * dist;
      this.camera.position.lerp(this._camPos.set(camX, this.py + 2.35, camZ), 1 - Math.exp(-6 * dt));
      this.camera.lookAt(this.px, this.py + 1.45, this.pz);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 4, dt);
      this.camera.updateProjectionMatrix();
      this.applyEmotePose(this.playerRig, 'booyah', this.elapsed);
      this.playerRig.auraRing.rotation.z = this.elapsed * 2.2;
      this.victoryFireworkTimer -= dt;
      if (this.victoryFireworkTimer <= 0) {
        this.victoryFireworkTimer = 0.65;
        const fx = this.px + (Math.random() - 0.5) * 4.5;
        const fz = this.pz + (Math.random() - 0.5) * 4.5;
        this.spawnRing(fx, this.py + 0.25, fz, 0xfacc15, 0.5, 4.8, 0.8, true);
        this.spawnImpactSparks(fx, this.py + 2.6 + Math.random() * 1.4, fz, Math.random() > 0.4 ? 0xfacc15 : 0x38bdf8, 12, 'spark');
      }
      this.stepVfx(dt);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'eliminated') {
      this.audio.updatePlaneHum(false);
      return;
    }

    const isWarmup = this.phase === 'warmup';
    if (isWarmup) {
      this.warmupTimer -= dt;
      this.stepPlayingPlayer(dt);
      if (this.warmupTimer <= 0) {
        this.endWarmupToPlane();
        return;
      }
    } else {
      this.survivalSec += dt;

      // Plane cruise
      if (this.phase === 'plane' || this.bots.some((b) => b.alive && b.inPlane)) {
        this.planeProgress += dt * 0.025;
        this.plane.group.position.lerpVectors(this.planeStart, this.planeEnd, Math.min(1.2, this.planeProgress));
        this.plane.propellers.forEach((p) => (p.rotation.z += dt * 28));
        this.bots.forEach((b) => {
          if (b.alive && b.inPlane && this.planeProgress >= b.planeJumpT) {
            b.inPlane = false;
            b.x = this.plane.group.position.x + (Math.random() - 0.5) * 4;
            b.y = this.plane.group.position.y - 2;
            b.z = this.plane.group.position.z + (Math.random() - 0.5) * 4;
            b.parachuteOpen = true;
            b.rig.root.visible = true;
            b.rig.parachuteGroup.visible = true;
          }
        });
        if (this.phase === 'plane' && this.planeProgress >= 0.88) this.ejectFromPlane();
        if (this.planeProgress >= 1.25) this.plane.group.visible = false;
      }

      this.audio.updatePlaneHum(this.phase === 'plane' || this.phase === 'skydive', this.phase === 'plane' ? 0.45 : 0.25);

      // Zone shrink
      this.zoneTimer -= dt;
      if (this.zoneTimer <= 0) {
        if (!this.zoneShrinking) {
          this.zoneShrinking = true;
          this.zoneTimer = 24;
          this.showBanner(`ZONE ${this.zoneStage} SHRINKING!`);
        } else {
          this.zoneShrinking = false;
          this.zoneStage++;
          this.zoneTimer = 22;
          this.targetZoneRadius = Math.max(10, this.zoneRadius * (this.zoneStage >= 4 ? 0.28 : 0.56));
          this.targetZoneX = this.zoneCenterX + (Math.random() - 0.5) * (this.zoneRadius - this.targetZoneRadius) * 0.45;
          this.targetZoneZ = this.zoneCenterZ + (Math.random() - 0.5) * (this.zoneRadius - this.targetZoneRadius) * 0.45;
        }
      }
      if (this.zoneShrinking) {
        const rate = 0.07 * dt;
        this.zoneRadius = THREE.MathUtils.lerp(this.zoneRadius, this.targetZoneRadius, rate);
        this.zoneCenterX = THREE.MathUtils.lerp(this.zoneCenterX, this.targetZoneX, rate);
        this.zoneCenterZ = THREE.MathUtils.lerp(this.zoneCenterZ, this.targetZoneZ, rate);
      }
      this.updateZoneVisuals();
    }

    // Update Player phase
    if (this.phase === 'plane') {
      const pPos = this.plane.group.position;
      const fwd = this._tmpV.subVectors(this.planeEnd, this.planeStart).normalize();
      this.camera.position.set(pPos.x - fwd.x * 24 + 9, pPos.y + 14, pPos.z - fwd.z * 24 + 9);
      this.camera.lookAt(pPos.x, pPos.y - 4, pPos.z);
    } else if (this.phase === 'skydive') {
      const moveX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.touchMoveX;
      const moveZ = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + this.touchMoveY;
      const hSpeed = this.parachuteOpen ? 16 : 22;
      this.px += (Math.sin(this.yaw) * moveZ - Math.cos(this.yaw) * moveX) * hSpeed * dt;
      this.pz += (Math.cos(this.yaw) * moveZ + Math.sin(this.yaw) * moveX) * hSpeed * dt;
      const maxR = this.island.layout.radius - 4;
      const dist = Math.hypot(this.px, this.pz);
      if (dist > maxR) {
        this.px = (this.px / dist) * maxR;
        this.pz = (this.pz / dist) * maxR;
      }
      const gy = this.groundY(this.px, this.pz);
      this.py -= (this.parachuteOpen ? 4.2 : 9.8) * dt;
      if (!this.parachuteOpen && this.py - gy < 26) {
        this.parachuteOpen = true;
        this.playerRig.parachuteGroup.visible = true;
        this.audio.playChuteOpen();
        this.showBanner('PARACHUTE OPEN — STEER TO LOOT!');
      }
      if (this.parachuteOpen) {
        this.playerRig.parachuteGroup.rotation.z = Math.sin(this.elapsed * 2.2) * 0.12;
      }
      if (this.py <= gy) {
        this.py = gy;
        this.grounded = true;
        this.parachuteOpen = false;
        this.playerRig.parachuteGroup.visible = false;
        this.playerRig.parachuteGroup.rotation.set(0, 0, 0);
        this.phase = 'playing';
        this.pitch = 0.16;
        this.showBanner(this.island.layout.getRegionName(this.px, this.pz));
      }
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.yaw;
      this.updateThirdPersonCamera(dt, this.parachuteOpen ? 11.4 : 9.6);
    } else if (this.phase === 'playing') {
      this.stepPlayingPlayer(dt);
    }

    // Rich Repeating Supply Airdrop (drops early at 12s & bursts out full loot!)
    if (this.phase === 'playing') {
      this.airdropTimer -= dt;
      if (this.airdropTimer <= 0 && !this.airdrop) {
        const ax = this.targetZoneX + (Math.random() - 0.5) * 20;
        const az = this.targetZoneZ + (Math.random() - 0.5) * 20;
        const crate = createAirdropCrate();
        crate.root.position.set(ax, 60, az);
        this.scene.add(crate.root);
        this.airdrop = { root: crate.root, chute: crate.chute, x: ax, y: 60, z: az, landed: false, active: true };
        this.showBanner('AIRDROP INCOMING! CHECK MAP!');
      }
      if (this.airdrop?.active) {
        const agy = this.groundY(this.airdrop.x, this.airdrop.z);
        if (!this.airdrop.landed) {
          this.airdrop.y -= 5.8 * dt;
          if (this.airdrop.y <= agy) {
            this.airdrop.y = agy;
            this.airdrop.landed = true;
            this.airdrop.chute.visible = false;
          }
          this.airdrop.root.position.set(this.airdrop.x, this.airdrop.y, this.airdrop.z);
        } else if (Math.hypot(this.px - this.airdrop.x, this.pz - this.airdrop.z) < 3.2) {
          const lx = this.airdrop.x;
          const lz = this.airdrop.z;
          this.airdrop.active = false;
          this.scene.remove(this.airdrop.root);
          this.airdrop = null;
          this.airdropTimer = 28;
          // Burst rich ground loot around opened crate!
          this.spawnLoot(lx + 1.4, lz, 'weapon', 'sniper', 20, 'sniper_1');
          this.spawnLoot(lx - 1.4, lz, 'weapon', 'ar', 60, 'ar_4');
          this.spawnLoot(lx, lz + 1.4, 'weapon', 'shotgun', 16, 'shotgun_1');
          this.spawnLoot(lx + 1.1, lz + 1.1, 'ammo', undefined, 120);
          this.spawnLoot(lx - 1.1, lz + 1.1, 'gloowall', undefined, 3);
          this.spawnLoot(lx + 1.1, lz - 1.1, 'armor', undefined, 100);
          this.spawnLoot(lx - 1.1, lz - 1.1, 'medkit', undefined, 2);
          this.spawnLoot(lx, lz - 1.5, 'tokens', undefined, 300);
          this.armor = this.maxArmor;
          this.vestLevel = 3;
          this.helmetLevel = 3;
          this.medkits = Math.min(8, this.medkits + 2);
          this.glooWalls = this.unlimitedGloo ? 999 : Math.min(this.maxGlooWalls, this.glooWalls + 3);
          this.ffTokens += 300;
          this.playerRig.armorVest.visible = true;
          this.audio.playVictory();
          this.showBanner('AIRDROP LOOTED! AWM + SHOTGUN + AMMO + GLOO!');
          this.pushSnapshot(true);
        }
      }
    }

    // Online interpolation & throttled publish
    if (this.mode === 'online') {
      this.remotePlayers.forEach((entry) => {
        entry.rig.root.position.x = THREE.MathUtils.lerp(entry.rig.root.position.x, entry.targetX, 1 - Math.exp(-10 * dt));
        entry.rig.root.position.y = THREE.MathUtils.lerp(entry.rig.root.position.y, entry.targetY, 1 - Math.exp(-10 * dt));
        entry.rig.root.position.z = THREE.MathUtils.lerp(entry.rig.root.position.z, entry.targetZ, 1 - Math.exp(-10 * dt));
        entry.rig.root.rotation.y = entry.state.yaw;
        if (entry.state.emoteId && entry.state.emoteId !== 'none') {
          this.applyEmotePose(entry.rig, entry.state.emoteId as EmoteId, this.elapsed);
        } else {
          entry.rig.bodyPivot.position.y = THREE.MathUtils.damp(
            entry.rig.bodyPivot.position.y,
            entry.state.crouching ? -0.45 : 0,
            12,
            dt
          );
          entry.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
            entry.rig.bodyPivot.rotation.x,
            entry.state.crouching ? 0.22 : 0,
            12,
            dt
          );
        }
        entry.rig.hpBarGroup.lookAt(this.camera.position);
      });
      const nowMs = performance.now();
      if (this.onLocalStatePush && nowMs - this.lastOnlinePush > 220) {
        this.lastOnlinePush = nowMs;
        const curSlot = this.slots[this.activeSlot];
        this.onLocalStatePush({
          x: this.px,
          y: this.py,
          z: this.pz,
          yaw: this.yaw,
          hp: this.hp,
          alive: true,
          phase: this.phase,
          skinId: this.save.activeSkin,
          gunSkinId: this.save.activeGunSkin,
          weaponId: curSlot ? curSlot.id : 'pistol',
          parachuteOpen: this.parachuteOpen,
          characterId: this.save.activeCharacter,
          petId: this.save.activePet,
          kills: this.kills,
          emoteId: this.activeEmote,
          crouching: this.crouching,
          downed: this.downed,
        });
      }
    }

    this.stepAlly(dt);
    this.stepBots(dt);

    for (let i = 0; i < this.lootItems.length; i++) {
      const l = this.lootItems[i];
      if (l.active) l.mesh.rotation.y = this.elapsed * 1.8 + l.phase;
    }

    // Storm damage tick
    this.zoneTickAccum += dt;
    if (this.zoneTickAccum >= 1.0) {
      this.zoneTickAccum = 0;
      const dmg = 5 + this.zoneStage * 3;
      if (this.phase === 'playing' && Math.hypot(this.px - this.zoneCenterX, this.pz - this.zoneCenterZ) > this.zoneRadius) {
        this.damagePlayer(dmg, 'SAFE ZONE', 'STORM');
      }
      this.bots.forEach((b) => {
        if (!b.alive || b.inPlane) return;
        if (Math.hypot(b.x - this.zoneCenterX, b.z - this.zoneCenterZ) > this.zoneRadius) {
          this.damageBot(b, dmg, false, 'SAFE ZONE', 'STORM', false);
        }
      });
    }

    this.stepVfx(dt);
    for (let i = this.gunBlips.length - 1; i >= 0; i--) {
      this.gunBlips[i].life -= dt;
      if (this.gunBlips[i].life <= 0) this.gunBlips.splice(i, 1);
    }

    if (this.hitMarkerTimer > 0) {
      this.hitMarkerTimer -= dt;
      if (this.hitMarkerTimer <= 0) this.hitMarker = 'none';
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = null;
    }
    if (this.heroBannerTimer > 0) {
      this.heroBannerTimer -= dt;
      if (this.heroBannerTimer <= 0) this.heroBanner = null;
    }
    if (this.damagedFlash > 0) this.damagedFlash = Math.max(0, this.damagedFlash - dt * 2.4);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.2);
  }

  private stepVfx(dt: number): void {
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      if (!tr.active) continue;
      tr.life += dt;
      if (tr.life >= tr.maxLife) {
        tr.active = false;
        tr.mesh.visible = false;
      } else {
        (tr.mesh.material as THREE.MeshBasicMaterial).opacity = 0.96 * (1 - tr.life / tr.maxLife);
      }
    }
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 15 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(p.startScale * (1 - p.life / p.maxLife));
    }
    for (let i = 0; i < this.puffs.length; i++) {
      const p = this.puffs[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const prog = p.life / p.maxLife;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mode === 'smoke') {
        p.vx *= 1 - 2.2 * dt;
        p.vz *= 1 - 2.2 * dt;
        p.mesh.scale.setScalar(p.startScale * (0.85 + prog * 1.15));
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.52 * (1 - prog);
      } else {
        p.mesh.scale.setScalar(p.startScale * (1 - prog * 0.65));
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.88 * (1 - prog);
      }
    }
    for (let i = 0; i < this.vfxRings.length; i++) {
      const r = this.vfxRings[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const prog = r.life / r.maxLife;
      const eased = 1 - (1 - prog) * (1 - prog);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, eased));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92 * (1 - prog);
    }
  }

  private stepPlayingPlayer(dt: number): void {
    const slot = this.slots[this.activeSlot];
    const gunDef = slot ? WEAPONS[slot.id] : WEAPONS.pistol;
    const char = this.getActiveCharDef();

    if (this.playerInvulnTimer > 0) this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);

    // Skill cooldown, pulsing ground aura & rising character energy orbs!
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.skillActiveTimer > 0) {
      this.skillActiveTimer = Math.max(0, this.skillActiveTimer - dt);
      this.playerRig.auraRing.rotation.z = this.elapsed * 1.9;
      const pulse = 1 + Math.sin(this.elapsed * 8) * 0.08;
      this.playerRig.auraRing.scale.set(pulse, pulse, 1);
      this.skillOrbTimer -= dt;
      if (this.skillOrbTimer <= 0) {
        this.skillOrbTimer = 0.16;
        this.spawnPuff(this.px, this.py + 0.35, this.pz, new THREE.Color(char.auraHex).getHex(), 2, 'rise', 0.58);
      }
      if (char.id === 'dj_beat') {
        this.skillHealAccum += dt;
        if (this.skillHealAccum >= 1.0) {
          this.skillHealAccum = 0;
          this.hp = Math.min(this.maxHp, this.hp + 5);
        }
      }
      if (this.skillActiveTimer <= 0) {
        this.playerRig.auraRing.scale.set(1, 1, 1);
        this.playerRig.setAura(false);
        this.playerRig.setShieldDome(false);
      }
    }

    // Downed bleed-out countdown
    if (this.downed) {
      this.downedTimer -= dt;
      this.mouseDown = false;
      this.touchFiring = false;
      if (this.downedTimer <= 0) {
        this.downed = false;
        this.addKillFeed('BLEED OUT', 'YOU', 'DOWNED', false, true);
        this.finishMatch(false);
        return;
      }
    }

    const skillSpeedMult =
      this.skillActiveTimer > 0
        ? char.id === 'kelly_dash'
          ? 1.28
          : char.id === 'dj_beat' || char.id === 'chrono_x' || char.id === 'recruit'
          ? 1.22
          : 1.0
        : 1.0;

    const moveRight = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) + this.touchMoveX;
    const moveFwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) + this.touchMoveY;
    const len = Math.hypot(moveRight, moveFwd);
    const nx = len > 1 ? moveRight / len : moveRight;
    const nz = len > 1 ? moveFwd / len : moveFwd;

    const sprinting = !this.downed && !this.crouching && (this.sprintToggle || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const crouchMult = this.downed ? 0.3 : this.crouching ? 0.56 : 1.0;
    const baseSpeed = (this.ads ? 5.6 : sprinting ? 11.4 : 8.5) * crouchMult * (this.healingTimer > 0 ? 0.55 : 1.0) * gunDef.moveSpeedMult * skillSpeedMult;

    if (len > 0.25 && this.activeEmote !== 'none') {
      this.activeEmote = 'none';
      this.emoteTimer = 0;
      this.resetRigPose(this.playerRig);
    }

    const moveDX = (Math.sin(this.yaw) * nz - Math.cos(this.yaw) * nx) * baseSpeed * dt;
    const moveDZ = (Math.cos(this.yaw) * nz + Math.sin(this.yaw) * nx) * baseSpeed * dt;
    const moveDist = Math.hypot(moveDX, moveDZ);
    const subSteps = Math.max(1, Math.min(4, Math.ceil(moveDist / 0.25)));
    let curX = this.px;
    let curZ = this.pz;
    for (let s = 0; s < subSteps; s++) {
      const resolved = this.resolveCircleAndBoxCollisions(curX + moveDX / subSteps, curZ + moveDZ / subSteps, 0.56, this.py);
      curX = resolved.x;
      curZ = resolved.z;
    }
    this.px = curX;
    this.pz = curZ;

    const gy = this.walkableY(this.px, this.pz, this.py);
    this.pvy -= 22 * dt;
    this.py += this.pvy * dt;
    if (this.py <= gy) {
      if (!this.wasGrounded && this.pvy < -3.2) {
        this.spawnRing(this.px, gy + 0.1, this.pz, 0xd6d3d1, 0.55, 2.2, 0.3, true);
        this.spawnPuff(this.px, gy + 0.18, this.pz, 0xd6d3d1, 3, 'smoke', 0.95);
      }
      this.py = gy;
      this.pvy = 0;
      this.grounded = true;
      this.wasGrounded = true;
    }

    // Footstep dust puffs when moving/sprinting on ground!
    if (len > 0.25 && this.grounded && !this.downed) {
      this.footDustTimer -= dt;
      if (this.footDustTimer <= 0) {
        this.footDustTimer = sprinting ? 0.11 : 0.2;
        this.spawnPuff(
          this.px - Math.sin(this.yaw) * 0.25,
          this.py + 0.12,
          this.pz - Math.cos(this.yaw) * 0.25,
          sprinting ? 0xfef3c7 : 0xd6d3d1,
          1,
          'smoke',
          sprinting ? 0.78 : 0.55
        );
      }
    }

    // Animate snappy Gloo Wall pop-in!
    for (let i = 0; i < this.glooWallsList.length; i++) {
      const gw = this.glooWallsList[i];
      if (gw.popT < 1) {
        gw.popT = Math.min(1, gw.popT + dt * 11);
        const s = 0.8 + 0.2 * gw.popT;
        gw.mesh.scale.set(s, 0.65 + 0.35 * gw.popT, s);
      }
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.yaw;
    this.stepPetFollow(dt, this.px, this.py, this.pz, this.yaw);

    if (this.activeEmote !== 'none' && this.emoteTimer > 0) {
      this.emoteTimer -= dt;
      this.applyEmotePose(this.playerRig, this.activeEmote, this.elapsed);
      if (this.emoteTimer <= 0) {
        this.activeEmote = 'none';
        this.resetRigPose(this.playerRig);
      }
    } else {
      const targetBodyY = this.downed ? -0.78 : this.crouching ? -0.45 : 0;
      const targetLeanX = this.downed ? 0.52 : this.crouching ? 0.24 : sprinting && len > 0.15 ? 0.1 : 0;
      this.playerRig.bodyPivot.position.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.position.y, targetBodyY, 14, dt);
      this.playerRig.bodyPivot.rotation.x = THREE.MathUtils.damp(this.playerRig.bodyPivot.rotation.x, targetLeanX, 14, dt);
      this.playerRig.bodyPivot.rotation.y = THREE.MathUtils.damp(this.playerRig.bodyPivot.rotation.y, 0, 14, dt);
      this.playerRig.bodyPivot.rotation.z = THREE.MathUtils.damp(this.playerRig.bodyPivot.rotation.z, 0, 14, dt);
      if (len > 0.15 && this.grounded) {
        this.walkPhase += dt * (sprinting ? 14 : this.crouching ? 6.8 : 9.5);
        const swing = Math.sin(this.walkPhase) * (this.crouching ? 0.35 : 0.58);
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.48;
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 12, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 12, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 12, dt);
      }
      this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, -Math.PI * 0.46, 12, dt);
      this.playerRig.rightArm.rotation.z = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.z, 0, 12, dt);
      this.playerRig.leftArm.rotation.z = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.z, 0, 12, dt);
    }

    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer -= dt;
      if (this.muzzleFlashTimer <= 0) this.playerRig.muzzleFlash.visible = false;
    }
    if (this.muzzleLight.intensity > 0.05) {
      this.muzzleLight.intensity *= Math.exp(-26 * dt);
    } else {
      this.muzzleLight.intensity = 0;
    }
    if (this.playerFlashTimer > 0) {
      this.playerFlashTimer -= dt;
      if (this.playerFlashTimer <= 0) this.playerRig.setFlash(false);
    }
    if (this.reloadTimer > 0 && slot) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const needed = this.getEffectiveMagSize(slot.id, slot.catalogId) - slot.mag;
        const take = Math.min(needed, slot.reserve);
        slot.mag += take;
        slot.reserve -= take;
        this.reloadTimer = 0;
      }
    }
    if (this.healingTimer > 0) {
      this.healingTimer -= dt;
      this.healOrbTimer -= dt;
      if (this.healOrbTimer <= 0) {
        this.healOrbTimer = 0.16;
        this.spawnPuff(this.px, this.py + 0.35, this.pz, 0x4ade80, 2, 'rise', 0.55);
      }
      if (this.healingTimer <= 0 && this.medkits > 0) {
        this.medkits--;
        const healAmt = this.save.activePet === 'phoenix_pet' ? 75 : 65;
        this.hp = Math.min(this.maxHp, this.hp + healAmt);
        this.healingTimer = 0;
        this.spawnRing(this.px, this.py + 0.16, this.pz, 0x4ade80, 0.55, 3.4, 0.42, true);
        this.spawnPuff(this.px, this.py + 0.8, this.pz, 0x86efac, 6, 'rise', 0.7);
        this.showBanner(`+${healAmt} HP!`);
      }
    }

    // Default Sticky Aim Assist (Free Fire Default Aim Mode!)
    if (!this.downed && this.save.aimMode === 'default' && (this.mouseDown || this.touchFiring || this.ads)) {
      const slotStats = this.getSlotStats(slot);
      const maxRange = slotStats.range;
      let bestTarget: { x: number; y: number; z: number; angleDiff: number } | null = null;
      const tryTarget = (tx: number, ty: number, tz: number) => {
        const d = Math.hypot(tx - this.px, tz - this.pz);
        if (d < 1.8 || d > maxRange) return;
        const desiredYaw = Math.atan2(tx - this.px, tz - this.pz);
        let diff = desiredYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const absDiff = Math.abs(diff);
        if (absDiff < 0.22 && (!bestTarget || absDiff < bestTarget.angleDiff)) {
          bestTarget = { x: tx, y: ty, z: tz, angleDiff: absDiff };
        }
      };
      for (let i = 0; i < this.bots.length; i++) {
        const b = this.bots[i];
        if (b.alive && !b.inPlane && !b.parachuteOpen) tryTarget(b.x, b.y + 1.35, b.z);
      }
      if (this.mode === 'online') {
        this.remotePlayers.forEach((e) => {
          if (e.state.alive && e.state.phase === 'playing' && !e.state.downed) {
            tryTarget(e.rig.root.position.x, e.rig.root.position.y + 1.35, e.rig.root.position.z);
          }
        });
      }
      if (bestTarget) {
        const bt = bestTarget as { x: number; y: number; z: number };
        const tYaw = Math.atan2(bt.x - this.px, bt.z - this.pz);
        let dYaw = tYaw - this.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        this.yaw += dYaw * Math.min(1, dt * 8.5);
        const hDist = Math.max(1, Math.hypot(bt.x - this.px, bt.z - this.pz));
        const tPitch = THREE.MathUtils.clamp(Math.atan2(this.py + 1.6 - bt.y, hDist), -0.35, 0.9);
        this.pitch = THREE.MathUtils.damp(this.pitch, tPitch, 6.5, dt);
      }
    }

    if (!this.downed && (this.mouseDown || this.touchFiring)) this.playerShoot();

    // Check nearby Vending Machine
    let vName: string | null = null;
    for (let i = 0; i < this.island.layout.vendingMachines.length; i++) {
      const vm = this.island.layout.vendingMachines[i];
      if (Math.hypot(this.px - vm.x, this.pz - vm.z) < 5.4) {
        vName = vm.name;
        break;
      }
    }
    this.nearbyVendingName = vName;

    // Check nearby downed squadmate & overall downed teammate flag
    let rName: string | null = null;
    let rUid: string | null = null;
    let anyDowned = false;
    if (this.mode === 'online') {
      this.remotePlayers.forEach((e, uid) => {
        if (e.state.downed || (!e.state.alive && e.state.phase === 'playing')) anyDowned = true;
        if (e.state.downed && Math.hypot(this.px - e.rig.root.position.x, this.pz - e.rig.root.position.z) < 5.0) {
          rName = e.state.displayName;
          rUid = uid;
        }
      });
    }
    this.nearbyReviveName = rName;
    this.nearbyReviveUid = rUid;
    this.hasDownedTeammate = anyDowned;

    let label: string | null = null;
    for (let i = 0; i < this.lootItems.length; i++) {
      const l = this.lootItems[i];
      if (!l.active) continue;
      const d = Math.hypot(this.px - l.x, this.pz - l.z);
      if (!this.downed && d < 3.0) this.pickupLoot(l);
      else if (d < 4.5 && !label) {
        const cat = this.getCatalogDef(l.catalogId);
        label = l.kind === 'weapon' && l.weaponId ? (cat?.name || WEAPONS[l.weaponId].name) : l.kind.toUpperCase();
      }
    }
    this.nearbyLootLabel = label;

    this.updateThirdPersonCamera(dt, this.ads ? 3.4 : 6.4);
  }

  private pickupLoot(l: LootItem): void {
    let took = false;
    if (l.kind === 'tokens') {
      this.ffTokens += l.amount;
      took = true;
      this.spawnDamagePopup(l.x, l.y + 1.5, l.z, `+${l.amount} TOKENS`, '#facc15');
    } else if (l.kind === 'gloowall' && (this.unlimitedGloo || this.glooWalls < this.maxGlooWalls)) {
      if (!this.unlimitedGloo) this.glooWalls = Math.min(this.maxGlooWalls, this.glooWalls + l.amount);
      took = true;
      this.spawnDamagePopup(l.x, l.y + 1.5, l.z, `+${l.amount} GLOO`, '#38bdf8');
    } else if (l.kind === 'medkit' && this.medkits < 8) {
      this.medkits++;
      took = true;
      this.spawnDamagePopup(l.x, l.y + 1.5, l.z, '+1 MEDKIT', '#4ade80');
    } else if (l.kind === 'armor' && this.armor < this.maxArmor) {
      const bonus = this.save.activePet === 'robo_pup' ? 1.2 : 1.0;
      const gain = Math.round(l.amount * bonus);
      this.armor = Math.min(this.maxArmor, this.armor + gain);
      if (this.armor >= 90) this.vestLevel = 3;
      else if (this.armor >= 50 && this.vestLevel < 2) this.vestLevel = 2;
      this.playerRig.armorVest.visible = true;
      took = true;
      this.spawnDamagePopup(l.x, l.y + 1.5, l.z, `+${gain} ARMOR`, '#38bdf8');
    } else if (l.kind === 'ammo') {
      let refilled = false;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (!s) continue;
        s.reserve += i === this.activeSlot ? l.amount : Math.round(l.amount * 0.75);
        refilled = true;
      }
      if (refilled) {
        took = true;
        this.spawnDamagePopup(l.x, l.y + 1.5, l.z, `+${l.amount} AMMO`, '#fde047');
      }
    } else if (l.kind === 'weapon' && l.weaponId) {
      const cat = this.getCatalogDef(l.catalogId);
      const maxMag = this.getEffectiveMagSize(l.weaponId, l.catalogId);
      const existingIdx = this.slots.findIndex((s) => s && s.id === l.weaponId && s.catalogId === l.catalogId);
      if (existingIdx !== -1) {
        this.slots[existingIdx]!.reserve += maxMag * 3;
        took = true;
      } else {
        const emptyIdx = this.slots.findIndex((s) => s === null);
        if (emptyIdx !== -1) {
          this.slots[emptyIdx] = {
            id: l.weaponId,
            catalogId: l.catalogId,
            displayName: cat?.name,
            mag: maxMag,
            reserve: maxMag * 5,
          };
          this.activeSlot = emptyIdx;
          this.playerRig.setWeapon(l.weaponId);
          took = true;
        } else if (this.slots[this.activeSlot]?.id === 'pistol' && l.weaponId !== 'pistol') {
          this.slots[this.activeSlot] = {
            id: l.weaponId,
            catalogId: l.catalogId,
            displayName: cat?.name,
            mag: maxMag,
            reserve: maxMag * 5,
          };
          this.playerRig.setWeapon(l.weaponId);
          took = true;
        }
      }
      if (took) {
        this.spawnDamagePopup(
          l.x,
          l.y + 1.7,
          l.z,
          cat?.shortName || WEAPONS[l.weaponId].shortName,
          cat?.color || WEAPONS[l.weaponId].color
        );
      }
    }

    if (took) {
      l.active = false;
      this.scene.remove(l.mesh);
      this.audio.playLootPickup();
      this.pushSnapshot(true);
    }
  }

  private stepAlly(dt: number): void {
    const a = this.ally;
    if (!a || !a.alive) {
      this.reviveBeam.visible = false;
      return;
    }

    if (a.flashTimer > 0) {
      a.flashTimer -= dt;
      if (a.flashTimer <= 0) a.rig.setFlash(false);
    }
    if (a.muzzleTimer > 0) {
      a.muzzleTimer -= dt;
      if (a.muzzleTimer <= 0) a.rig.muzzleFlash.visible = false;
    }

    // Wait in plane until player ejects, then parachute down beside player!
    if (a.inPlane) {
      a.rig.root.visible = false;
      this.reviveBeam.visible = false;
      return;
    }
    if (a.parachuteOpen) {
      const gy = this.groundY(a.x, a.z);
      a.y -= 4.8 * dt;
      const dx = this.px + 2.8 - a.x;
      const dz = this.pz + 1.8 - a.z;
      const d = Math.max(0.5, Math.hypot(dx, dz));
      if (d > 1.5) {
        a.x += (dx / d) * 14 * dt;
        a.z += (dz / d) * 14 * dt;
      }
      if (a.y <= gy) {
        a.y = gy;
        a.parachuteOpen = false;
        a.rig.parachuteGroup.visible = false;
      }
      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = Math.atan2(dx, dz);
      a.rig.auraRing.rotation.z = this.elapsed * 1.1;
      return;
    }

    // Light out-of-combat regen so ally remains a reliable partner
    if (a.hp < a.maxHp) {
      a.regenTimer += dt;
      if (a.regenTimer >= 1.2) {
        a.regenTimer = 0;
        a.hp = Math.min(a.maxHp, a.hp + 4);
      }
    }

    const dToPlayer = Math.hypot(this.px - a.x, this.pz - a.z);
    let nearestBot: BotEntity | null = null;
    let nearestBotDist = 48;
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.inPlane || b.parachuteOpen) continue;
      const db = Math.hypot(b.x - a.x, b.z - a.z);
      if (db < nearestBotDist) {
        nearestBotDist = db;
        nearestBot = b;
      }
    }

    // PRIORITY 1: PLAYER IS KNOCKED -> RUSH, DROP 2 GLOO WALLS FOR COVER & REVIVE!
    if (this.downed && this.phase === 'playing') {
      a.status = dToPlayer < 3.1 ? 'reviving' : 'rescue';
      const dx = this.px - a.x;
      const dz = this.pz - a.z;
      const dist = Math.max(0.01, Math.hypot(dx, dz));
      a.yaw = Math.atan2(dx, dz);

      if (dist > 2.3) {
        const rescueSpeed = 12.6;
        const resolved = this.resolveCircleAndBoxCollisions(
          a.x + (dx / dist) * rescueSpeed * dt,
          a.z + (dz / dist) * rescueSpeed * dt,
          0.55,
          a.y
        );
        a.x = resolved.x;
        a.z = resolved.z;
        a.y = this.walkableY(a.x, a.z, a.y);
        a.walkPhase += dt * 13;
        const sw = Math.sin(a.walkPhase) * 0.55;
        a.rig.leftLeg.rotation.x = sw;
        a.rig.rightLeg.rotation.x = -sw;
      }

      // Drop 2 protective solid Gloo Walls right toward the threat!
      if (!a.placedCoverForKnock && dist < 5.8) {
        a.placedCoverForKnock = true;
        const threatYaw = nearestBot
          ? Math.atan2(nearestBot.x - this.px, nearestBot.z - this.pz)
          : this.yaw + Math.PI;
        this.spawnGlooWallAt(this.px + Math.sin(threatYaw) * 2.75, this.pz + Math.cos(threatYaw) * 2.75, threatYaw, 'ice');
        const sideYaw = threatYaw + 0.85;
        this.spawnGlooWallAt(this.px + Math.sin(sideYaw) * 2.95, this.pz + Math.cos(sideYaw) * 2.95, sideYaw, 'ice');
        this.showBanner('ROHAN NE GLOO WALL LAGA DIYA! REVIVING...');
      }

      // Crouch and channel green revive beam!
      if (dist < 3.4) {
        a.status = 'reviving';
        a.rig.bodyPivot.position.y = THREE.MathUtils.damp(a.rig.bodyPivot.position.y, -0.45, 12, dt);
        a.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(a.rig.bodyPivot.rotation.x, 0.25, 12, dt);
        a.reviveProgress = Math.min(1, a.reviveProgress + dt / 2.6);

        // Glowing revive beam connecting ally to player
        this._v1.set(a.x, a.y + 1.0, a.z);
        this._v2.set(this.px, this.py + 0.9, this.pz);
        const beamDist = this._v1.distanceTo(this._v2);
        this.reviveBeam.position.copy(this._v1).lerp(this._v2, 0.5);
        this.reviveBeam.lookAt(this._v2);
        this.reviveBeam.scale.set(2.2, 2.2, Math.max(0.2, beamDist));
        this.reviveBeam.visible = true;

        this.healOrbTimer -= dt;
        if (this.healOrbTimer <= 0) {
          this.healOrbTimer = 0.14;
          this.spawnPuff(this.px, this.py + 0.3, this.pz, 0x4ade80, 2, 'rise', 0.62);
        }

        if (a.reviveProgress >= 1) {
          this.downed = false;
          this.downedTimer = 0;
          this.hp = 65;
          this.crouching = false;
          this.playerInvulnTimer = 1.6;
          a.reviveProgress = 0;
          a.placedCoverForKnock = false;
          a.status = 'follow';
          this.reviveBeam.visible = false;
          this.spawnRing(this.px, this.py + 0.2, this.pz, 0x4ade80, 0.6, 4.8, 0.5, true);
          this.spawnPuff(this.px, this.py + 0.8, this.pz, 0x86efac, 8, 'rise', 0.85);
          this.audio.playHeal();
          this.showBanner('REVIVED BY ROHAN! +65 HP');
          this.pushSnapshot(true);
        }
      } else {
        this.reviveBeam.visible = false;
      }

      a.rig.root.position.set(a.x, a.y, a.z);
      a.rig.root.rotation.y = a.yaw;
      a.rig.auraRing.rotation.z = this.elapsed * 2.2;
      a.rig.setHpBar(a.hp / a.maxHp, a.hp < a.maxHp);
      a.rig.hpBarGroup.lookAt(this.camera.position);
      return;
    }

    // Normal mode (follow player & fight enemies!)
    this.reviveBeam.visible = false;
    a.rig.bodyPivot.position.y = THREE.MathUtils.damp(a.rig.bodyPivot.position.y, 0, 12, dt);
    a.rig.bodyPivot.rotation.x = THREE.MathUtils.damp(a.rig.bodyPivot.rotation.x, 0, 12, dt);

    const followX = this.px - Math.cos(this.yaw) * 3.8;
    const followZ = this.pz + Math.sin(this.yaw) * 3.8;
    const fdx = followX - a.x;
    const fdz = followZ - a.z;
    const fDist = Math.hypot(fdx, fdz);

    if (fDist > 42) {
      // Soft catch-up if player flew/ran very far away
      a.x = followX;
      a.z = followZ;
      a.y = this.walkableY(a.x, a.z, this.py);
    } else if (fDist > 3.6) {
      const spd = fDist > 12 ? 10.2 : 7.6;
      const resolved = this.resolveCircleAndBoxCollisions(a.x + (fdx / fDist) * spd * dt, a.z + (fdz / fDist) * spd * dt, 0.55, a.y);
      a.x = resolved.x;
      a.z = resolved.z;
      a.y = this.walkableY(a.x, a.z, a.y);
      a.walkPhase += dt * (fDist > 12 ? 12 : 9);
      const sw = Math.sin(a.walkPhase) * 0.5;
      a.rig.leftLeg.rotation.x = sw;
      a.rig.rightLeg.rotation.x = -sw;
    } else {
      a.rig.leftLeg.rotation.x = THREE.MathUtils.damp(a.rig.leftLeg.rotation.x, 0, 10, dt);
      a.rig.rightLeg.rotation.x = THREE.MathUtils.damp(a.rig.rightLeg.rotation.x, 0, 10, dt);
    }

    if (nearestBot && (this.phase === 'playing' || this.phase === 'warmup')) {
      a.status = 'combat';
      a.yaw = Math.atan2(nearestBot.x - a.x, nearestBot.z - a.z);
      a.fireCooldown -= dt;
      if (a.fireCooldown <= 0 && nearestBotDist < 44) {
        a.fireCooldown = 0.28 + Math.random() * 0.22;
        a.muzzleTimer = 0.06;
        a.rig.muzzleFlash.visible = true;
        this._v1.set(a.x, a.y + 1.4, a.z);
        this._v2.set(nearestBot.x - a.x, nearestBot.y + 1.25 - (a.y + 1.4), nearestBot.z - a.z).normalize();
        const gwBlock = this.rayHitsGlooWall(this._v1, this._v2, nearestBotDist);
        const wallBlock = this.rayHitsBoxCollider(this._v1, this._v2, gwBlock ? gwBlock.dist : nearestBotDist);
        if (wallBlock) {
          this.spawnTracer(this._v1, wallBlock.pt, 0x4ade80);
          this.spawnPuff(wallBlock.pt.x, wallBlock.pt.y, wallBlock.pt.z, 0xd6d3d1, 1, 'smoke', 0.6);
        } else if (gwBlock) {
          this.spawnTracer(this._v1, gwBlock.pt, 0x4ade80);
        } else {
          const targetPt = this._v2.set(nearestBot.x, nearestBot.y + 1.25, nearestBot.z);
          this.spawnTracer(this._v1, targetPt, 0x4ade80);
          const distVol = Math.max(0.08, 1 - dToPlayer / 55);
          this.audio.playGunshot('m4', distVol * 0.42);
          if (Math.random() < 0.66) {
            const crit = Math.random() < 0.16;
            const dmg = crit ? 34 : 21;
            this.spawnImpactSparks(targetPt.x, targetPt.y, targetPt.z, 0xef4444, 4, 'blood');
            if (crit) this.spawnRing(targetPt.x, targetPt.y, targetPt.z, 0x4ade80, 0.3, 1.5, 0.25, false);
            this.damageBot(nearestBot, dmg, crit, 'ROHAN (ALLY)', 'M4-TOON', false);
          }
        }
      }
    } else {
      a.status = 'follow';
      if (fDist > 1.2) a.yaw = Math.atan2(fdx, fdz);
    }

    a.rig.root.position.set(a.x, a.y, a.z);
    a.rig.root.rotation.y = a.yaw;
    a.rig.auraRing.rotation.z = this.elapsed * 1.1;
    a.rig.setHpBar(a.hp / a.maxHp, a.hp < a.maxHp);
    a.rig.hpBarGroup.lookAt(this.camera.position);
  }

  private stepBots(dt: number): void {
    for (let i = 0; i < this.bots.length; i++) {
      const b = this.bots[i];
      if (!b.alive || b.inPlane) continue;

      if (b.flashTimer > 0) {
        b.flashTimer -= dt;
        if (b.flashTimer <= 0) b.rig.setFlash(false);
      }

      const gy = this.groundY(b.x, b.z);
      if (b.parachuteOpen) {
        b.y -= 4.8 * dt;
        const dx = b.aiGoalX - b.x;
        const dz = b.aiGoalZ - b.z;
        const d = Math.max(1, Math.hypot(dx, dz));
        b.x += (dx / d) * 11 * dt;
        b.z += (dz / d) * 11 * dt;
        if (b.y <= gy) {
          b.y = gy;
          b.parachuteOpen = false;
          b.rig.parachuteGroup.visible = false;
        }
        b.rig.root.position.set(b.x, b.y, b.z);
        continue;
      }

      b.y = this.walkableY(b.x, b.z, b.y);

      let targetX = 0;
      let targetY = 0;
      let targetZ = 0;
      let targetDist = 42;
      let targetIsPlayer = false;
      let targetIsAlly = false;
      let targetBot: BotEntity | null = null;

      if (this.phase === 'playing' || this.phase === 'warmup') {
        const dp = Math.hypot(this.px - b.x, this.pz - b.z);
        if (dp < targetDist) {
          targetDist = dp;
          targetX = this.px;
          targetY = this.py + 1.2;
          targetZ = this.pz;
          targetIsPlayer = true;
        }
        if (this.ally && this.ally.alive && !this.ally.inPlane && !this.ally.parachuteOpen) {
          const da = Math.hypot(this.ally.x - b.x, this.ally.z - b.z);
          if (da < targetDist * 0.94) {
            targetDist = da;
            targetX = this.ally.x;
            targetY = this.ally.y + 1.2;
            targetZ = this.ally.z;
            targetIsPlayer = false;
            targetIsAlly = true;
          }
        }
      }

      for (let j = 0; j < this.bots.length; j++) {
        if (i === j) continue;
        const o = this.bots[j];
        if (!o.alive || o.inPlane || o.parachuteOpen) continue;
        const db = Math.hypot(o.x - b.x, o.z - b.z);
        if (db < targetDist * 0.92) {
          targetDist = db;
          targetX = o.x;
          targetY = o.y + 1.2;
          targetZ = o.z;
          targetIsPlayer = false;
          targetBot = o;
        }
      }

      const distToZone = Math.hypot(b.x - this.targetZoneX, b.z - this.targetZoneZ);
      b.aiRetargetTimer -= dt;
      if (b.aiRetargetTimer <= 0 || distToZone > this.targetZoneRadius * 0.9) {
        b.aiRetargetTimer = 2.5 + Math.random() * 2.5;
        const ang = Math.random() * Math.PI * 2;
        const r = Math.random() * Math.max(6, this.targetZoneRadius * 0.72);
        b.aiGoalX = this.targetZoneX + Math.cos(ang) * r;
        b.aiGoalZ = this.targetZoneZ + Math.sin(ang) * r;
      }

      let gx = b.aiGoalX;
      let gz = b.aiGoalZ;
      if (targetIsPlayer || targetIsAlly || targetBot) {
        b.yaw = Math.atan2(targetX - b.x, targetZ - b.z);
        if (targetDist > 16) {
          gx = targetX;
          gz = targetZ;
        }
        b.fireCooldown -= dt;
        if (b.fireCooldown <= 0 && targetDist < 42) {
          const def = WEAPONS[b.weaponId];
          const isEasyOffline = this.mode === 'offline';
          b.fireCooldown = Math.max(isEasyOffline ? 0.55 : 0.3, (1 / def.fireRate) * (isEasyOffline ? 2.85 : 1.9)) + Math.random() * 0.3;
          this.gunBlips.push({ x: b.x, z: b.z, life: 1.4 });
          const distVol = Math.max(0.1, 1 - Math.hypot(b.x - this.px, b.z - this.pz) / 72);
          if (this.phase === 'playing') this.audio.playGunshot(b.weaponId, distVol * 0.5);

          this._v1.set(b.x, b.y + 1.4, b.z);
          const rayDist = Math.hypot(targetX - b.x, targetY - (b.y + 1.4), targetZ - b.z);
          this._v2.set(targetX - b.x, targetY - (b.y + 1.4), targetZ - b.z).normalize();
          const gwBlock = this.rayHitsGlooWall(this._v1, this._v2, rayDist);
          const wallBlock = this.rayHitsBoxCollider(this._v1, this._v2, gwBlock ? gwBlock.dist : rayDist);
          if (wallBlock) {
            this.spawnTracer(this._v1, wallBlock.pt, 0xfb7185);
            this.spawnPuff(wallBlock.pt.x, wallBlock.pt.y, wallBlock.pt.z, 0xd6d3d1, 1, 'smoke', 0.55);
          } else if (gwBlock) {
            this.spawnTracer(this._v1, gwBlock.pt, 0xfb7185);
            this.spawnImpactSparks(gwBlock.pt.x, gwBlock.pt.y, gwBlock.pt.z, 0x38bdf8, 5);
            this.damageGlooWall(gwBlock.gw, def.damage * (isEasyOffline ? 0.45 : 0.65));
          } else {
            this._v2.set(targetX, targetY, targetZ);
            this.spawnTracer(this._v1, this._v2, 0xfb7185);
            const hitChance = isEasyOffline
              ? Math.max(0.16, 0.44 - targetDist / 90)
              : Math.max(0.28, 0.68 - targetDist / 90);
            if (Math.random() < hitChance) {
              const isCrit = Math.random() < (isEasyOffline ? 0.06 : 0.14);
              const dmgMult = isEasyOffline ? (isCrit ? 0.55 : 0.4) : isCrit ? 0.92 : 0.68;
              if (targetIsPlayer) {
                this.damagePlayer(def.damage * dmgMult, b.name, def.shortName, isCrit);
              } else if (targetIsAlly && this.ally && this.ally.alive && this.phase === 'playing') {
                this.ally.hp -= def.damage * dmgMult * 0.42;
                this.ally.flashTimer = 0.09;
                this.ally.rig.setFlash(true);
                this.spawnImpactSparks(this.ally.x, this.ally.y + 1.2, this.ally.z, 0xef4444, 3, 'blood');
                if (this.ally.hp <= 0) {
                  this.ally.alive = false;
                  this.ally.status = 'down';
                  this.ally.rig.root.visible = false;
                  this.addKillFeed(b.name, 'ROHAN (ALLY)', def.shortName, false, true);
                  this.showBanner('ROHAN KNOCKED OUT!');
                }
              } else if (targetBot) {
                this.spawnImpactSparks(targetX, targetY, targetZ, 0xef4444, 3, 'blood');
                this.damageBot(targetBot, def.damage * 0.62, isCrit, b.name, def.shortName, false);
              }
            }
          }
        }
      } else {
        b.yaw = Math.atan2(gx - b.x, gz - b.z);
      }

      const mdx = gx - b.x;
      const mdz = gz - b.z;
      const md = Math.hypot(mdx, mdz);
      if (md > 1.2) {
        const botSpd = 5.4;
        const resolved = this.resolveCircleAndBoxCollisions(b.x + (mdx / md) * botSpd * dt, b.z + (mdz / md) * botSpd * dt, 0.55, b.y);
        b.x = resolved.x;
        b.z = resolved.z;
        b.y = this.walkableY(b.x, b.z, b.y);
        b.walkPhase += dt * 8.5;
        const sw = Math.sin(b.walkPhase) * 0.5;
        b.rig.leftLeg.rotation.x = sw;
        b.rig.rightLeg.rotation.x = -sw;
      }

      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.y = b.yaw;
      b.rig.setHpBar(b.hp / b.maxHp, b.hp < b.maxHp && Math.hypot(b.x - this.px, b.z - this.pz) < 42);
      b.rig.hpBarGroup.lookAt(this.camera.position);
    }
  }

  private updateThirdPersonCamera(dt: number, dist: number): void {
    const slot = this.slots[this.activeSlot];
    const targetFov = this.ads && slot ? WEAPONS[slot.id].adsZoom : 58;
    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 11, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.04) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    const shoulderOffset = this.ads ? 0.95 : 1.15;
    const rX = -Math.cos(this.yaw);
    const rZ = Math.sin(this.yaw);
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);

    const sx = (Math.random() - 0.5) * this.shake;
    const sy = (Math.random() - 0.5) * this.shake * 0.8;

    const horizDist = Math.cos(this.pitch) * dist;
    const vertDist = Math.sin(this.pitch) * dist;

    const eyeLift = this.crouching ? 1.32 : 1.85;
    this._camTarget.set(this.px + rX * shoulderOffset * 0.55, this.py + eyeLift, this.pz + rZ * shoulderOffset * 0.55);
    this._camPos.set(
      this._camTarget.x - fwdX * horizDist + rX * shoulderOffset * 0.45 + sx,
      Math.max(this.groundY(this.px - fwdX * horizDist, this.pz - fwdZ * horizDist) + 1.1, this._camTarget.y + vertDist + sy),
      this._camTarget.z - fwdZ * horizDist + rZ * shoulderOffset * 0.45
    );

    this.camera.position.lerp(this._camPos, 1 - Math.exp(-16 * dt));
    this.camera.lookAt(
      this._camTarget.x + fwdX * 14,
      this._camTarget.y - Math.sin(this.pitch) * 14,
      this._camTarget.z + fwdZ * 14
    );
  }

  private renderMinimap(): void {
    if (this.minimapCanvas) {
      this.drawMapToCanvas(this.minimapCanvas, false);
    }
    if (this.fullMapCanvas) {
      this.drawMapToCanvas(this.fullMapCanvas, true);
    }
  }

  private drawMapToCanvas(canvas: HTMLCanvasElement, isFull: boolean): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const mapSize = this.island.layout.mapSize;
    const s = w / mapSize;

    ctx.drawImage(this.island.minimapBaseCanvas, 0, 0, w, h);

    if (isFull) {
      // Crisp full-screen landmark/state name overlay
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      this.island.layout.pois.forEach((p) => {
        const mx = (p.x + mapSize * 0.5) * s;
        const my = (p.z + mapSize * 0.5) * s;
        if (p.landmark) {
          ctx.beginPath();
          ctx.arc(mx, my - 10, p.name === 'MAHARASHTRA' || p.name === 'JHARKHAND' ? 6 : 4.5, 0, Math.PI * 2);
          ctx.fillStyle = p.name === 'MAHARASHTRA' ? '#38bdf8' : '#facc15';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.font = p.landmark ? '900 11px sans-serif' : '700 9px sans-serif';
        ctx.strokeStyle = 'rgba(15,23,42,0.95)';
        ctx.lineWidth = 3;
        const lbl = p.landmarkLabel || p.name;
        ctx.strokeText(lbl, mx, my + 2);
        ctx.fillStyle = p.name === 'JHARKHAND' ? '#fef08a' : p.name === 'MAHARASHTRA' ? '#7dd3fc' : '#ffffff';
        ctx.fillText(lbl, mx, my + 2);
      });
      ctx.restore();
    }

    ctx.save();
    // Shrinking blue storm circle
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = isFull ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc((this.zoneCenterX + mapSize * 0.5) * s, (this.zoneCenterZ + mapSize * 0.5) * s, this.zoneRadius * s, 0, Math.PI * 2);
    ctx.stroke();

    // Next white safe zone
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = isFull ? 2.5 : 1.6;
    ctx.beginPath();
    ctx.arc((this.targetZoneX + mapSize * 0.5) * s, (this.targetZoneZ + mapSize * 0.5) * s, this.targetZoneRadius * s, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Gun blips
    this.gunBlips.forEach((bl) => {
      if (Math.hypot(bl.x - this.px, bl.z - this.pz) < 1.2) return;
      ctx.fillStyle = `rgba(239,68,68,${Math.min(1, bl.life)})`;
      ctx.beginPath();
      ctx.arc((bl.x + mapSize * 0.5) * s, (bl.z + mapSize * 0.5) * s, isFull ? 5 : 3.0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Moco Enigma Eye enemy reveal on map!
    if (this.save.activeCharacter === 'moco_eye' && this.skillActiveTimer > 0) {
      ctx.fillStyle = '#22d3ee';
      this.bots.forEach((b) => {
        if (!b.alive || b.inPlane) return;
        ctx.beginPath();
        ctx.arc((b.x + mapSize * 0.5) * s, (b.z + mapSize * 0.5) * s, isFull ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Active Supply Airdrop crate pulsing marker
    if (this.airdrop?.active) {
      const amx = (this.airdrop.x + mapSize * 0.5) * s;
      const amy = (this.airdrop.z + mapSize * 0.5) * s;
      ctx.fillStyle = Math.sin(this.elapsed * 8) > 0 ? '#ef4444' : '#facc15';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      const boxS = isFull ? 10 : 6;
      ctx.fillRect(amx - boxS * 0.5, amy - boxS * 0.5, boxS, boxS);
      ctx.strokeRect(amx - boxS * 0.5, amy - boxS * 0.5, boxS, boxS);
    }

    // Plane icon
    if (this.plane.group.visible) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc((this.plane.group.position.x + mapSize * 0.5) * s, (this.plane.group.position.z + mapSize * 0.5) * s, isFull ? 7 : 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Offline AI Teammate emerald dot on map!
    if (this.ally?.alive) {
      ctx.fillStyle = '#22c55e';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isFull ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc((this.ally.x + mapSize * 0.5) * s, (this.ally.z + mapSize * 0.5) * s, isFull ? 6 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Player arrow
    const arrowScale = isFull ? 1.55 : 1;
    ctx.translate((this.px + mapSize * 0.5) * s, (this.pz + mapSize * 0.5) * s);
    ctx.rotate(-this.yaw);
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 6 * arrowScale);
    ctx.lineTo(-4.5 * arrowScale, -4 * arrowScale);
    ctx.lineTo(0, -1.8 * arrowScale);
    ctx.lineTo(4.5 * arrowScale, -4 * arrowScale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private pushSnapshot(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 75) return;
    this.lastHudPush = now;

    const slot = this.slots[this.activeSlot];
    const gunDef = slot ? WEAPONS[slot.id] : WEAPONS.pistol;
    const gunSkin = this.getActiveGunSkinDef();
    const char = this.getActiveCharDef();

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      mapVariant: this.mapVariant,
      regionName: this.island.layout.getRegionName(this.px, this.pz),
      onlineCount: this.mode === 'online' ? this.remotePlayers.size + 1 : 0,
      aliveCount: this.getAliveCount(),
      totalPlayers: this.targetMatchPlayers,
      kills: this.kills,
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      armor: Math.round(this.armor),
      maxArmor: this.maxArmor,
      medkits: this.medkits,
      glooWalls: this.glooWalls,
      maxGlooWalls: this.maxGlooWalls,
      unlimitedGloo: this.unlimitedGloo,
      healingProgress: this.healingTimer > 0 ? 1 - this.healingTimer / this.healDuration : 0,
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: char.cooldownSec,
      skillActiveTimer: this.skillActiveTimer,
      activeCharacter: this.save.activeCharacter,
      activePet: this.save.activePet,
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      activeSlot: this.activeSlot,
      reloadingProgress: this.reloadTimer > 0 ? 1 - this.reloadTimer / (gunDef.reloadTime * gunSkin.reloadMult) : 0,
      ads: this.ads,
      inZone: Math.hypot(this.px - this.zoneCenterX, this.pz - this.zoneCenterZ) <= this.zoneRadius,
      zoneShrinking: this.zoneShrinking,
      zoneTimer: Math.max(0, Math.ceil(this.zoneTimer)),
      zoneStage: this.zoneStage,
      altitude: Math.max(0, Math.round(this.py - this.groundY(this.px, this.pz))),
      parachuteOpen: this.parachuteOpen,
      canJumpFromPlane: this.phase === 'plane' && this.planeProgress > 0.08 && this.planeProgress < 0.88,
      nearbyLootLabel: this.nearbyLootLabel,
      killFeed: [...this.killFeed],
      damagePopups: [...this.damagePopups],
      bannerText: this.bannerText,
      hitMarker: this.hitMarker,
      damagedFlash: this.damagedFlash,
      pointerLocked: this.pointerLocked,
      muted: this.save.muted,
      sensitivity: this.save.sensitivity,
      graphicsQuality: this.save.graphicsQuality,
      aimMode: this.save.aimMode,
      coins: this.save.coins,
      ffTokens: this.ffTokens,
      helmetLevel: this.helmetLevel,
      vestLevel: this.vestLevel,
      downed: this.downed,
      downedTimer: Math.max(0, Math.ceil(this.downedTimer)),
      nearbyVendingName: this.nearbyVendingName,
      nearbyReviveName: this.nearbyReviveName,
      hasDownedTeammate: this.hasDownedTeammate,
      xp: this.save.xp,
      level: this.save.level,
      wins: this.save.wins,
      bestKills: this.save.bestKills,
      unlockedSkins: [...this.save.unlockedSkins],
      activeSkin: this.save.activeSkin,
      unlockedGunSkins: [...this.save.unlockedGunSkins],
      activeGunSkin: this.save.activeGunSkin,
      unlockedCharacters: [...this.save.unlockedCharacters],
      unlockedPets: [...this.save.unlockedPets],
      summary: this.summary,
      isTouchDevice: this.isTouchDevice,
      airdropActive: Boolean(this.airdrop?.active),
      warmupTimer: Math.max(0, Math.ceil(this.warmupTimer)),
      spectatingName: this.spectatingName,
      crouching: this.crouching,
      sprinting: this.sprintToggle || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      activeEmote: this.activeEmote,
      allyName: this.ally ? this.ally.name : null,
      allyAlive: Boolean(this.ally?.alive),
      allyHp: this.ally ? Math.max(0, Math.round(this.ally.hp)) : 0,
      allyMaxHp: this.ally ? this.ally.maxHp : 150,
      allyStatus: this.ally ? this.ally.status : null,
      allyReviveProgress: this.ally ? this.ally.reviveProgress : 0,
      allyKills: this.allyKills,
      heroBanner: this.heroBanner,
    });
  }

  private resetRigPose(rig: CharacterRig): void {
    rig.bodyPivot.position.y = 0;
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(-Math.PI * 0.46, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
  }

  private applyEmotePose(rig: CharacterRig, emote: EmoteId, t: number): void {
    if (emote === 'bhangra') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 9.5)) * 0.45;
      rig.bodyPivot.rotation.z = Math.sin(t * 4.8) * 0.16;
      rig.leftArm.rotation.x = -2.2 + Math.sin(t * 9.5) * 0.5;
      rig.rightArm.rotation.x = -2.2 - Math.sin(t * 9.5) * 0.5;
      rig.leftArm.rotation.z = 0.55;
      rig.rightArm.rotation.z = -0.55;
      rig.leftLeg.rotation.x = Math.sin(t * 9.5) * 0.65;
      rig.rightLeg.rotation.x = -Math.sin(t * 9.5) * 0.65;
    } else if (emote === 'booyah') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 6.5)) * 0.85;
      rig.bodyPivot.rotation.y = t * 5.2;
      rig.leftArm.rotation.x = -2.6;
      rig.rightArm.rotation.x = -2.6;
      rig.leftLeg.rotation.x = Math.sin(t * 10) * 0.4;
      rig.rightLeg.rotation.x = -Math.sin(t * 10) * 0.4;
    } else if (emote === 'dj_drop') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 12)) * 0.28;
      rig.bodyPivot.rotation.x = Math.sin(t * 6) * 0.14;
      rig.leftArm.rotation.x = -1.6 + Math.sin(t * 12) * 0.55;
      rig.rightArm.rotation.x = -1.2 + Math.cos(t * 12) * 0.55;
      rig.leftArm.rotation.z = 0.4;
      rig.rightArm.rotation.z = -0.4;
    } else if (emote === 'salute') {
      rig.bodyPivot.position.y = 0;
      rig.bodyPivot.rotation.set(0, 0, 0);
      rig.rightArm.rotation.x = -2.1;
      rig.rightArm.rotation.z = -0.35;
      rig.leftArm.rotation.x = 0;
      rig.leftArm.rotation.z = 0;
    } else if (emote === 'laugh') {
      rig.bodyPivot.position.y = Math.abs(Math.sin(t * 11)) * 0.22;
      rig.bodyPivot.rotation.x = -0.18 + Math.sin(t * 11) * 0.12;
      rig.leftArm.rotation.x = -1.1 + Math.sin(t * 14) * 0.3;
      rig.rightArm.rotation.x = -1.1 - Math.sin(t * 14) * 0.3;
    } else if (emote === 'throne') {
      rig.bodyPivot.position.y = 0.18 + Math.sin(t * 3.5) * 0.1;
      rig.bodyPivot.rotation.y = Math.sin(t * 2.2) * 0.4;
      rig.leftArm.rotation.z = 0.72;
      rig.rightArm.rotation.z = -0.72;
      rig.leftArm.rotation.x = -0.8;
      rig.rightArm.rotation.x = -0.8;
    }
  }

  private isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.isEditableTarget(e.target)) return;
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    this.keys.add(code);
    if (e.repeat) return;
    this.audio.unlock();

    if (code === 'KeyN') { this.toggleMute(); return; }
    if (code === 'Escape' || code === 'KeyP') { this.togglePause(); return; }
    if (code === 'KeyF' && this.phase === 'plane') { this.ejectFromPlane(); return; }
    if (code === 'Space') { this.triggerJump(); return; }
    if (code === 'KeyC' || code === 'ControlLeft') { this.toggleCrouch(); return; }
    if (code === 'KeyG') { this.triggerGlooWall(); return; }
    if (code === 'KeyE') { this.triggerActiveSkill(); return; }
    if (code === 'KeyB') { this.triggerEmote('bhangra'); return; }
    if (code === 'KeyR') this.triggerReload();
    if (code === 'KeyH' || code === 'KeyQ') this.triggerHeal();
    if (code === 'Digit1') this.selectSlot(0);
    if (code === 'Digit2') this.selectSlot(1);
    if (code === 'Digit3') this.selectSlot(2);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (this.isEditableTarget(e.target)) return;
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.dragRotating = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.isTouchDevice) return;
    if (this.phase !== 'playing' && this.phase !== 'warmup' && this.phase !== 'skydive') return;
    const sens = 0.0038 * this.save.sensitivity;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * sens, -0.35, 0.95);
    } else if (this.dragRotating) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.yaw -= dx * sens * 1.4;
      this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sens * 1.4, -0.35, 0.95);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.isTouchDevice) return;
    if (this.phase !== 'playing' && this.phase !== 'warmup' && this.phase !== 'skydive') return;
    if (this.isEditableTarget(e.target)) return;
    if ((e.target as HTMLElement)?.closest('button')) return;
    this.audio.unlock();
    if (e.button === 0) {
      this.mouseDown = true;
      this.dragRotating = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (!this.pointerLocked && (this.phase === 'playing' || this.phase === 'warmup') && this.renderer.domElement.requestPointerLock) {
        try { this.renderer.domElement.requestPointerLock(); } catch { /* safe fallback */ }
      }
    } else if (e.button === 2) {
      this.ads = true;
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) { this.mouseDown = false; this.dragRotating = false; }
    else if (e.button === 2) this.ads = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing' || this.phase === 'warmup' || this.phase === 'skydive') e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushSnapshot(true);
  };

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.getOptimalPixelRatio());
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) { if (sync) gl.deleteSync(sync); return; }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else { if (sync) gl.deleteSync(sync); this.frameId = window.setTimeout(cb, 80); }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastFrameTime) / 1000, 0.045);
    this.lastFrameTime = now;

    // Keep shadow frustum crisp and centered, updating matrix only when moved > 0.35m (butter-smooth FPS!)
    if (
      this.sunLight.castShadow &&
      (this.phase === 'playing' || this.phase === 'warmup' || this.phase === 'lobby') &&
      Math.hypot(this.px - this.lastShadowX, this.pz - this.lastShadowZ) > 0.35
    ) {
      this.lastShadowX = this.px;
      this.lastShadowZ = this.pz;
      this.sunLight.position.set(this.px + 52, 74, this.pz + 38);
      this.sunLight.target.position.set(this.px, 0, this.pz);
      this.sunLight.target.updateMatrixWorld();
    }

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if ((this.minimapCanvas || this.fullMapCanvas) && (this.phase === 'playing' || this.phase === 'warmup' || this.phase === 'plane' || this.phase === 'skydive' || this.phase === 'spectating') && now - this.lastMiniDraw > 110) {
      this.lastMiniDraw = now;
      this.renderMinimap();
    }

    this.pushSnapshot(false);
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('contextmenu', this.handleContextMenu);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('visibilitychange', this.handleBlur);
    this.resizeObserver.disconnect();
    this.audio.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) this.container.removeChild(this.renderer.domElement);
  }
}
