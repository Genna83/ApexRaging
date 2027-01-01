import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AudioEngine } from './audio';
import {
  ActiveMissile,
  clearCombatEntitiesFromScene,
  createMissileEntity,
  disposeMissileMesh as disposeSceneMissileMesh,
  ExplosionParticle,
  spawnExplosionParticles,
  stepExplosionParticles,
} from './combat';
import { FixedTimestepAccumulator } from './fixedStep';
import {
  createGhostCar,
  disposeCar,
  disposeObjectResources,
  distanceToSegment,
  wrapAround,
} from './geometry';
import { QualityMonitor, QualityTier } from './qualityMonitor';
import {
  AI_DRIVER_NAMES,
  computeRaceGaps,
  computeRacePosition,
  computeRaceStandings,
  computeUpcomingSharpTurn,
  computeVehicleGear,
  formatRaceTime,
} from './raceTelemetry';
import { makeRoadHazard, makeRoadPowerUp } from './hazards';
import {
  applyGlobalLightingBlend,
  BIOME_LIGHTING,
  createGlobalLightingRig,
  GlobalLightingRig,
  updateLightingAnimations,
  updatePooledAccentLights,
} from './lighting';
import {
  buildCircuitWorld,
  CircuitData,
  circuitPointAt,
  circuitTerrainHeight,
  getCircuit,
  projectOntoCircuit,
} from './circuits';
import {
  ColliderGrid,
  findCameraClearCeilingY,
  findCameraClearFraction,
  resolveCircleAgainstGrid,
} from './colliders';
import {
  carGroundHeight,
  createPbrBlendMaterial,
  distanceOutsideRoad,
  FORK_ENTRY_Z,
  FORK_MAX_SPREAD,
  forkBranchHeading,
  forkBranchPoint,
  forkIslandHalfWidth,
  forkSpread,
  roadCenterX,
  roadElevation,
  roadHeading,
  roadPoint,
  roadSlopePitch,
  setActiveRoadCircuit,
  setActiveRoadLevelIndex,
} from './road';
import {
  loadTimeRecord,
  loadUserSettings,
  saveTimeRecord,
  saveUserSettings,
} from './storage';
import {
  clearPbrOnLoadCallback,
  getAtmosphereTexture,
  preloadAllPbrTextures,
  setMaxTextureAnisotropy,
} from './textures';
import {
  AI_CAR_COUNT,
  AI_COLORS,
  AI_LANES,
  AmbientSoundAnchor,
  AmbientSoundKind,
  AtmosphereEffect,
  AtmosphereKind,
  CameraMode,
  CAR_MODELS,
  clamp,
  COCKPIT_DEFAULT_PITCH,
  COCKPIT_RETURN_DELAY,
  GameMode,
  getNextBiomeIndex,
  HudState,
  LANDSCAPE_TRANSITION_DISTANCE,
  lerpAngle,
  LEVELS,
  LevelTheme,
  MinimapState,
  MUSIC_TRACKS,
  MusicTrackId,
  Particle,
  PowerUpType,
  RaceCar,
  RaceDifficulty,
  RaceStandingEntry,
  ROAD_END_Z,
  ROAD_HALF_WIDTH,
  ROAD_START_Z,
  RoadHazard,
  RoadHazardType,
  RoadPowerUp,
  StartOptions,
  TRANSITION_ZONE_END,
  VirtualControl,
  yAxis,
} from './types';
import { createDetailedCar } from './vehicles';
import { updateEarthBiomeAnimations } from './earthBiomes';
import { updateExoticBiomeAnimations } from './exoticBiomes';
import { updateMarsAnimations } from './marsBiome';
import { buildBiomeWorld, buildTransitionZone } from './worldBuilder';
import { updateWorldPropAnimations } from './worldProps';
import { VrLaserTargetSystem } from './vrLaserTargets';
import { VrMenuAction, VrMenuState, VrMenuSystem, VrOverlayState } from './vrUi';

const CIRCUIT_START_OFFSET_METERS = 12;
const RACE_AI_COUNT = 7;
const DEFAULT_RACE_LAPS = 3;
export { AI_DRIVER_NAMES };

export class RacingGame {
  private mount: HTMLElement;
  private onHud: (hud: HudState) => void;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private lightingRig: GlobalLightingRig;
  private tunnelDarkness = 0;
  private camObstructionScale = 1;
  private camCeilingOffset = 0;
  private camAppliedOffset = new THREE.Vector3();
  private vrRig = new THREE.Group();
  private vrMenu!: VrMenuSystem;
  private vrLaserSystem!: VrLaserTargetSystem;
  private vrSupported = false;
  private vrActive = false;
  private vrSession: XRSession | null = null;
  private vrHeadOffset = new THREE.Vector3();
  private prevVrFirePressed = false;
  private prevVrLaserFirePressed = false;
  private prevVrRecenterPressed = false;
  private prevVrPausePressed = false;
  private vrLaserRecoil = 0;
  private vrLaserFlashTimer = 0;
  private readonly vrRayOrigin = new THREE.Vector3();
  private readonly vrRayDir = new THREE.Vector3();
  private vrRaceLaps = 3;
  private vrRaceDifficulty: RaceDifficulty = 'normal';
  private vrRaceFormat: 'single' | 'champ8' = 'single';
  private vrCanAdvanceRace = false;
  private onVrMenuAction: ((action: VrMenuAction) => void) | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private controls: OrbitControls;
  private player!: RaceCar;
  private aiCars: RaceCar[] = [];
  private ghostMesh: THREE.Group | null = null;
  private ghostSamples: [number, number, number, number][] = [];
  private activeGhostTrack: [number, number, number, number][] = [];
  private activeCircuit: CircuitData | null = null;
  private prevCircuitS = 0;
  private playerSectorMask = 0;
  private aiCircuitS: number[] = [];
  private aiCircuitLap: number[] = [];
  private aiTargetLane: number[] = [];
  private aiTurboTimers: number[] = [];
  private aiGhostTimers: number[] = [];
  private aiGhostVisuals: boolean[] = [];
  private aiLapElapsedMs: number[] = [];
  private aiBestLapMs: (number | null)[] = [];
  private aiFinishTimeMs: (number | null)[] = [];
  private playerBestLapMs: number | null = null;
  private fastestLapMs: number | null = null;
  private fastestLapHolder: string | null = null;
  private frozenRunTimeMs: number | null = null;
  private simRunMs = 0;
  private simLapMs = 0;
  private simGateMs = 0;
  private evolutionGatesInLap = 0;
  private _mdLocalVec = new THREE.Vector3();
  private _skidPos = new THREE.Vector3();
  private _skidQuat = new THREE.Quaternion();
  private _skidScale = new THREE.Vector3(1, 1, 1);
  private _hazardCurrVec = new THREE.Vector3();
  private _hazardPrevVec = new THREE.Vector3();
  private _puLocalVec = new THREE.Vector3();
  private _fwdVec = new THREE.Vector3();
  private _camTargetVec = new THREE.Vector3();
  private _camDeltaVec = new THREE.Vector3();
  private _camOffsetVec = new THREE.Vector3();
  private _camUnobstructedVec = new THREE.Vector3();
  private _camSpherical = new THREE.Spherical();
  private _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private _camQuat = new THREE.Quaternion();
  private _camDirVec = new THREE.Vector3();
  private _camUpVec = new THREE.Vector3();
  private _camEyeVec = new THREE.Vector3();
  private _camLookVec = new THREE.Vector3();
  private raceTotalLaps = DEFAULT_RACE_LAPS;
  private raceDifficulty: RaceDifficulty = 'normal';
  private isChampionship = false;
  private championshipStage = 0;
  private championshipTotalStages = 0;
  private raceStandingsCache: RaceStandingEntry[] = [];
  private proximityTempVec = new THREE.Vector3();
  private raceCountdown = 0;
  private lastStartLightStep = 0;
  private racePosition = 1;
  private opponentGhost: { name: string; bestMs: number; levelIndex: number; track: [number, number, number, number][] } | null = null;
  private ghostRecordTimer = 0;
  private bestTimeMs: number | null = null;
  private started = false;
  private paused = false;
  private preferredCameraMode: CameraMode = 'chase';
  private gameMode: GameMode = 'evolution';
  private startLevel = 0;
  private startCar = 0;
  private keys: Record<string, boolean> = {};
  private virtualControls: Record<VirtualControl, boolean> = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
    boost: false,
    fire: false,
  };
  private mode: CameraMode = 'chase';
  private clock = new THREE.Clock();
  private particles: Particle[] = [];
  private atmosphereEffects: AtmosphereEffect[] = [];
  private roadHazards: RoadHazard[] = [];
  private roadPowerUps: RoadPowerUp[] = [];
  private turboTimer = 0;
  private ghostPowerTimer = 0;
  private ghostVisualApplied = false;
  private missileAmmo = 0;
  private missileHits = 0;
  private nearMissCount = 0;
  private customCarColor: number | null = null;
  private customCarNumber = 7;
  private appliedCarColor: number | null = null;
  private appliedCarNumber = 7;
  private runId = 0;
  private isCoarsePointer =
    typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  private onNewBestGhost:
    | ((info: {
        levelIndex: number;
        carModelIndex: number;
        bestTimeMs: number;
        ghost: [number, number, number, number][];
      }) => void)
    | null = null;
  private activeMissiles: ActiveMissile[] = [];
  private explosionParticles: ExplosionParticle[] = [];
  private collisionTimer = 0;
  private lap = 1;
  private lastGateTime = '00:00.000';
  private lapTimes: string[] = [];
  private timeRemaining = 45;
  private gateReward = 45;
  private carModelIndex = 0;
  private aiModelIndex = -1;
  private playerMaxSpeed = CAR_MODELS[0].maxSpeed;
  private gameOver = false;
  private finished = false;
  private notice = '';
  private noticeTimer = 0;
  private fireworkTimer = 0;
  private fireworkCount = 0;
  private previousPlayerZ = 720;
  private previousPlayerPosition = new THREE.Vector3(0, 0.05, 720);
  private puddleContact = false;
  private iceContact = false;
  private oilContact: RoadHazard | null = null;
  private rampContact: RoadHazard | null = null;
  private rampStuntRoll = 0;
  private massDriverLaunchCooldown = 0;
  private earthWarpTimer = 0;
  private earthWarpDuration = 3.4;
  private earthWarpTargetLevel = 0;
  private earthWarpStartPos = new THREE.Vector3();
  private earthWarpEndPos = new THREE.Vector3();
  private boostCharge = 0;
  private boostActive = false;
  private slipstreamActive = false;
  private abilityActive = false;
  private lastThrottleActive = false;
  private lastUrgentSecond = 11;
  private gamepadConnected = false;
  private prevPadButtons: boolean[] = [];
  private padCameraX = 0;
  private padCameraY = 0;
  private worldTime = 0;
  private hudTimer = 0;
  private dashboardTimer = 0;
  private cameraShake = 0;
  private fovPunch = 0;
  private miniTurboTimer = 0;
  private driftHoldTime = 0;
  private edgeFlash: 'cyan' | 'gold' | 'red' | null = null;
  private edgeFlashId = 0;
  private edgeFlashTimer = 0;
  private comboCount = 0;
  private comboTimer = 0;
  private readonly comboMaxTime = 4.5;
  private comboLabel = '';
  private comboSlipTick = 0;
  private comboDriftTick = 0;
  private autoAccel = false;
  private qualityTier: QualityTier = 'high';
  private qualityMonitor = new QualityMonitor();
  private physicsStep = new FixedTimestepAccumulator(60, 4);
  private skidMarkMesh!: THREE.InstancedMesh;
  private skidMarkMatrices: THREE.Matrix4[] = [];
  private skidMarkCount = 0;
  private skidMarkCursor = 0;
  private skidMarkTimer = 0;
  private smokeTimer = 0;
  private fxTimer = 0;
  private sharedSmokeGeometry = new THREE.SphereGeometry(0.18, 6, 5);
  private cockpitYaw = 0;
  private cockpitPitch = COCKPIT_DEFAULT_PITCH;
  private cockpitLookOffset = false;
  private cockpitReturnTimer = 0;
  private dragging = false;
  private lastMouse = { x: 0, y: 0 };
  private disposed = false;
  private audio = new AudioEngine();
  private levelIndex = 0;
  private environment = new THREE.Group();
  private transitionActive = false;
  private transitionProgress = 0;
  private transitionStartZ = 0;
  private outgoingEnvironment: THREE.Group | null = null;
  private incomingEnvironment: THREE.Group | null = null;
  private transitionZone: THREE.Group | null = null;
  private transitionFromTheme: LevelTheme | null = null;
  private transitionToTheme: LevelTheme | null = null;
  private preloadedLevelIndex: number | null = null;
  private preloadedEnvironment: THREE.Group | null = null;
  private preloadedTransitionZone: THREE.Group | null = null;
  private preloadedRightLevelIndex: number | null = null;
  private preloadedRightEnvironment: THREE.Group | null = null;
  private preloadedRightTransitionZone: THREE.Group | null = null;
  private preloadTimer: number | null = null;
  private preloadRightTimer: number | null = null;
  private preloadCleanupTimer: number | null = null;
  private preloadScheduled = false;

  constructor(mount: HTMLElement, onHud: (hud: HudState) => void) {
    this.mount = mount;
    this.onHud = onHud;
    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;
    this.scene.background = new THREE.Color(0x8bc6e8);
    // Fog smoothly blends the far horizon before the road visual edge so the road never cuts off abruptly.
    this.scene.fog = new THREE.Fog(0xb9d9e8, 220, 480);
    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    setMaxTextureAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    preloadAllPbrTextures((tex) => {
      if (!this.disposed) this.renderer.initTexture(tex);
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local');
    this.scene.add(this.vrRig);
    this.vrMenu = new VrMenuSystem(this.renderer, this.vrRig, (action) => this.handleVrMenuAction(action));
    this.vrLaserSystem = new VrLaserTargetSystem(this.scene);
    this.renderer.domElement.className = 'game-canvas-element';
    mount.appendChild(this.renderer.domElement);

    if (typeof navigator !== 'undefined' && 'xr' in navigator && navigator.xr) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => {
          this.vrSupported = supported;
          if (!this.disposed) this.emitHud(true);
        })
        .catch(() => {
          this.vrSupported = false;
        });
    }

    // Single permanent global lighting rig + atmospheric sky (ZERO shader recompiles on biome swap!)
    this.lightingRig = createGlobalLightingRig(this.scene, LEVELS[0]);

    // Post-processing pipeline with HALF-RESOLUTION selective HDR UnrealBloomPass (75% less GPU fill!) + OutputPass
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
      0.18,
      0.42,
      1.26,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnvironment = new RoomEnvironment();
    this.envRenderTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.55;
    roomEnvironment.dispose();
    pmremGenerator.dispose();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.enablePan = false;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 48;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI / 2.05;
    this.controls.target.set(0, 1, 0);

    const savedSettings = loadUserSettings();
    if (savedSettings.musicTrack) this.audio.setMusicTrack(savedSettings.musicTrack);
    if (savedSettings.sound === false) this.audio.soundOn = false;
    if (savedSettings.cameraMode) this.preferredCameraMode = savedSettings.cameraMode;

    this.createWorld(0, this.environment);
    this.createCars();
    this.applyBiomeLighting(LEVELS[0]);
    this.initSkidMarks();
    this.ghostMesh = createGhostCar();
    this.scene.add(this.ghostMesh);
    this.bindEvents();
    this.resetCamera('orbit');
    // Pre-compile the PBR dual-blend transition shader once at startup to eliminate gate-crossing hitches.
    {
      const dummyTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
      dummyTex.needsUpdate = true;
      const blendMat = createPbrBlendMaterial({
        fromMap: dummyTex,
        fromNormalMap: dummyTex,
        fromRoughnessMap: dummyTex,
        fromTint: 0xffffff,
        toMap: dummyTex,
        toNormalMap: dummyTex,
        toRoughnessMap: dummyTex,
        toTint: 0xffffff,
        roughness: 0.9,
        metalness: 0.04,
        normalScale: 0.8,
      });
      const dummyGeo = new THREE.PlaneGeometry(1, 1);
      const col = new Float32Array(16).fill(1);
      dummyGeo.setAttribute('color', new THREE.BufferAttribute(col, 4));
      const dummyMesh = new THREE.Mesh(dummyGeo, blendMat);
      dummyMesh.position.set(0, -500, 0);
      this.scene.add(dummyMesh);
      this.renderer.compile(this.scene, this.camera);
      this.scene.remove(dummyMesh);
      dummyGeo.dispose();
      blendMat.dispose();
      dummyTex.dispose();
    }
    this.emitHud(true);
    this.renderer.setAnimationLoop(() => this.animate());
    this.schedulePreload();
  }

  setAutoAccel(enabled: boolean) {
    this.autoAccel = enabled;
  }

  setOnNewBestGhost(
    cb:
      | ((info: {
          levelIndex: number;
          carModelIndex: number;
          bestTimeMs: number;
          ghost: [number, number, number, number][];
        }) => void)
      | null,
  ) {
    this.onNewBestGhost = cb;
  }

  setMenuPreview(carIndex: number, levelIndex: number, previewMode?: GameMode) {
    if (this.started || this.disposed) return;
    const nextCarIdx = clamp(Math.round(carIndex), 0, CAR_MODELS.length - 1);
    const nextLevelIdx = clamp(Math.round(levelIndex), 0, LEVELS.length - 1);
    const nextMode = previewMode ?? this.gameMode;
    const prevWasCircuit = this.activeCircuit !== null;
    this.gameMode = nextMode;
    const wantsCircuit = this.isCircuitMode();
    let worldChanged = false;

    if (nextLevelIdx !== this.levelIndex || wantsCircuit !== prevWasCircuit) {
      this.clearPreloadedTransition();
      this.levelIndex = nextLevelIdx;
      setActiveRoadLevelIndex(nextLevelIdx);
      this.disposeEnvironment(this.environment);
      this.environment = new THREE.Group();
      this.createWorld(nextLevelIdx, this.environment);
      worldChanged = true;
    }

    if (nextCarIdx !== this.carModelIndex || worldChanged) {
      this.carModelIndex = nextCarIdx;
      this.playerMaxSpeed = CAR_MODELS[nextCarIdx].maxSpeed;
      let startPos: THREE.Vector3;
      let startHeading: number;
      if (this.activeCircuit) {
        const pt = circuitPointAt(this.activeCircuit, CIRCUIT_START_OFFSET_METERS, 0);
        startPos = pt.pos;
        startHeading = pt.heading;
      } else {
        startPos = roadPoint(720);
        startHeading = roadHeading(720);
      }
      if (this.player) {
        this.scene.remove(this.player.group);
        disposeCar(this.player);
      }
      this.player = createDetailedCar(
        this.customCarColor ?? CAR_MODELS[nextCarIdx].color,
        false,
        this.customCarNumber,
        nextCarIdx,
      );
      this.appliedCarColor = this.customCarColor;
      this.appliedCarNumber = this.customCarNumber;
      this.player.group.position.copy(startPos);
      this.player.heading = startHeading;
      this.player.group.rotation.y = startHeading;
      this.scene.add(this.player.group);
      this.applyBiomeLighting(LEVELS[this.levelIndex]);
      this.refreshAiCars(true);
      this.emitHud(true);
    }
  }

  setOpponentGhost(
    opponent: { name: string; bestMs: number; levelIndex: number; track?: [number, number, number, number][] | null } | null,
  ) {
    if (!opponent) {
      this.opponentGhost = null;
      return;
    }
    const track =
      opponent.track && opponent.track.length >= 2
        ? opponent.track
        : this.synthesizePaceGhost(opponent.bestMs, opponent.levelIndex);
    this.opponentGhost = {
      name: opponent.name,
      bestMs: opponent.bestMs,
      levelIndex: opponent.levelIndex,
      track,
    };
  }

  private synthesizePaceGhost(bestMs: number, levelIndex: number): [number, number, number, number][] {
    const circuit = getCircuit(levelIndex);
    const totalSec = clamp(bestMs / 1000, 10, 120);
    const samples: [number, number, number, number][] = [];
    const steps = 90;
    for (let i = 0; i <= steps; i += 1) {
      const p = i / steps;
      const t = Math.round(p * totalSec * 1000) / 1000;
      const s = p * circuit.totalLength;
      const lane = Math.sin(p * Math.PI * 5) * 1.8;
      const pt = circuitPointAt(circuit, s, lane);
      samples.push([
        t,
        Math.round(pt.pos.x * 100) / 100,
        Math.round(pt.pos.z * 100) / 100,
        Math.round(pt.heading * 1000) / 1000,
      ]);
    }
    return samples;
  }

  private getMassDriverLocal(x: number, z: number): {
    localX: number;
    localZ: number;
    deckY: number;
    earthPos: THREE.Vector3;
    heading: number;
  } | null {
    const envs = [this.environment, this.outgoingEnvironment, this.incomingEnvironment];
    for (const env of envs) {
      const md = env?.userData?.massDriver as
        | {
            group: THREE.Group;
            trackCenterY: number;
            trackCenterZ: number;
            halfWidth: number;
            pitch: number;
            earthPos: THREE.Vector3;
          }
        | undefined;
      if (!env || !md) continue;
      if (this.transitionActive || !md.group.userData._wmReady) {
        md.group.updateWorldMatrix(true, false);
        md.group.userData._wmReady = true;
      }
      const local = md.group.worldToLocal(this._mdLocalVec.set(x, 0, z));
      if (Math.abs(local.x) <= md.halfWidth && local.z <= 30.0 && local.z >= -57.5) {
        const rampY =
          md.group.position.y +
          md.trackCenterY +
          (md.trackCenterZ - local.z) * Math.tan(md.pitch) +
          0.76;
        const deckY = local.z > 9.5 ? Math.max(md.group.position.y + 0.3, rampY) : rampY;
        return {
          localX: local.x,
          localZ: local.z,
          deckY,
          earthPos: md.earthPos,
          heading: md.group.rotation.y,
        };
      }
    }
    return null;
  }

  private getTrackGroundY(x: number, z: number, hintS?: number) {
    const mdHit = this.getMassDriverLocal(x, z);
    if (mdHit && (!this.player || this.player.group.position.y >= mdHit.deckY - 2.6)) {
      return mdHit.deckY;
    }
    if (this.activeCircuit) {
      const proj = projectOntoCircuit(this.activeCircuit, x, z, hintS);
      const roadY = proj.groundY + 0.12;
      if (proj.distance <= this.activeCircuit.halfWidth) return roadY;
      const t = THREE.MathUtils.smoothstep(
        proj.distance,
        this.activeCircuit.halfWidth,
        this.activeCircuit.halfWidth + 10,
      );
      return THREE.MathUtils.lerp(roadY, circuitTerrainHeight(this.activeCircuit, x, z) + 0.08, t);
    }
    return carGroundHeight(x, z);
  }

  private getTrackOffroadDist(x: number, z: number, hintS?: number) {
    if (this.activeCircuit) {
      const proj = projectOntoCircuit(this.activeCircuit, x, z, hintS);
      return Math.max(0, proj.distance - this.activeCircuit.halfWidth);
    }
    return distanceOutsideRoad(x, z);
  }

  private applyQualityTier(tier: 'high' | 'low') {
    if (this.qualityTier === tier) return;
    this.qualityTier = tier;
    this.bloomPass.enabled = tier === 'high';
    const ratio = tier === 'low' ? 1 : Math.min(window.devicePixelRatio, 1.25);
    const width = this.mount.clientWidth || window.innerWidth;
    const height = this.mount.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(ratio);
    this.composer.setPixelRatio(ratio);
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    if (tier === 'high') {
      for (const car of this.aiCars) car.group.visible = true;
    }
    this.emitHud(true);
  }

  private updateQualityMonitor(rawDt: number) {
    if (this.vrActive) return;
    const active = this.started && !this.paused && !this.gameOver && !this.finished;
    const nextTier = this.qualityMonitor.sample(rawDt, active);
    if (nextTier) this.applyQualityTier(nextTier);
  }

  private renderFrame() {
    if (this.renderer.xr.isPresenting || this.qualityTier === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  setVrMenuActionHandler(cb: ((action: VrMenuAction) => void) | null) {
    this.onVrMenuAction = cb;
  }

  setVrRaceConfig(
    laps: number,
    difficulty: RaceDifficulty,
    format: 'single' | 'champ8',
    canAdvanceRace = false,
  ) {
    this.vrRaceLaps = laps;
    this.vrRaceDifficulty = difficulty;
    this.vrRaceFormat = format;
    this.vrCanAdvanceRace = canAdvanceRace;
  }

  private getVrMenuState(): VrMenuState {
    return {
      selectedMode: this.gameMode,
      selectedLevel: this.levelIndex,
      selectedCar: this.carModelIndex,
      selectedColor: this.customCarColor,
      selectedNumber: this.customCarNumber,
      selectedMusic: this.audio.getMusicTrack(),
      soundEnabled: this.audio.soundOn,
      autoAccel: this.autoAccel,
      raceLaps: this.vrRaceLaps,
      raceDifficulty: this.vrRaceDifficulty,
      raceFormat: this.vrRaceFormat,
    };
  }

  private handleVrMenuAction(action: VrMenuAction) {
    switch (action.type) {
      case 'setMode':
        this.setMenuPreview(this.carModelIndex, this.levelIndex, action.mode);
        break;
      case 'stepLevel': {
        const nextLvl = (this.levelIndex + action.dir + LEVELS.length) % LEVELS.length;
        this.setMenuPreview(this.carModelIndex, nextLvl, this.gameMode);
        break;
      }
      case 'stepCar': {
        const nextCar = (this.carModelIndex + action.dir + CAR_MODELS.length) % CAR_MODELS.length;
        this.setMenuPreview(nextCar, this.levelIndex, this.gameMode);
        break;
      }
      case 'setColor':
        this.setPlayerCustomization(action.color, this.customCarNumber);
        break;
      case 'stepNumber': {
        const nextNum = ((this.customCarNumber - 1 + action.dir + 99) % 99) + 1;
        this.setPlayerCustomization(this.customCarColor, nextNum);
        break;
      }
      case 'cycleMusic':
        this.cycleMusicTrack();
        break;
      case 'toggleSound':
        this.toggleSound();
        break;
      case 'toggleAutoAccel':
        this.setAutoAccel(!this.autoAccel);
        break;
      case 'cycleLaps': {
        const lapChoices = [1, 3, 5, 10];
        const idx = lapChoices.indexOf(this.vrRaceLaps);
        this.vrRaceLaps = lapChoices[(idx + 1) % lapChoices.length];
        break;
      }
      case 'cycleDifficulty': {
        const diffs: RaceDifficulty[] = ['easy', 'normal', 'pro'];
        const idx = diffs.indexOf(this.vrRaceDifficulty);
        this.vrRaceDifficulty = diffs[(idx + 1) % diffs.length];
        break;
      }
      case 'toggleFormat':
        this.vrRaceFormat = this.vrRaceFormat === 'single' ? 'champ8' : 'single';
        break;
      case 'recenter':
        this.recenterVR();
        return;
      case 'exitVR':
        void this.toggleVR();
        return;
      case 'resume':
        this.setPaused(false);
        return;
      case 'restart':
        if (!this.onVrMenuAction) {
          this.restart();
          return;
        }
        break;
      case 'openMenu':
        if (!this.onVrMenuAction) {
          this.openMenu();
          return;
        }
        break;
      case 'nextStage':
        if (!this.onVrMenuAction) {
          this.restart();
          return;
        }
        break;
      case 'startRace':
      case 'startDaily':
        if (!this.onVrMenuAction) {
          this.startGame({
            gameMode: action.type === 'startDaily' ? 'time_attack' : this.gameMode,
            startLevel: this.levelIndex,
            startCar: this.carModelIndex,
            raceLaps: this.vrRaceLaps,
            raceDifficulty: this.vrRaceDifficulty,
          });
          return;
        }
        break;
    }
    this.onVrMenuAction?.(action);
  }

  public async toggleVR() {
    if (typeof navigator === 'undefined' || !('xr' in navigator) || !navigator.xr) return;
    this.audio.ensureAudio();
    if (this.vrSession) {
      await this.vrSession.end().catch(() => {});
      return;
    }
    try {
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local'],
      });
      this.vrSession = session;
      this.vrActive = true;
      this.paused = false;
      this.vrHeadOffset.set(0, 0, 0);
      this.controls.enabled = false;
      this.scene.remove(this.camera);
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      this.vrRig.add(this.camera);
      if (this.started) {
        this.setCameraMode('cockpit');
        if (this.player) {
          this.player.cockpit.visible = true;
          this.player.exterior.visible = false;
        }
        this.vrMenu.setVisible(false);
      } else {
        if (this.player) {
          this.player.cockpit.visible = false;
          this.player.exterior.visible = true;
        }
        this.vrMenu.setVisible(true);
      }
      // Meta Quest VR balanced GPU profile: Fixed Foveated Rendering + 0.75x scale + keep IBL reflections + 380m far plane
      this.applyQualityTier('low');
      this.renderer.xr.setFoveation(1.0);
      this.renderer.xr.setFramebufferScaleFactor(0.75);
      this.renderer.shadowMap.enabled = false;
      this.lightingRig.sun.castShadow = false;
      this.camera.near = 0.25;
      this.camera.far = 380;
      this.camera.updateProjectionMatrix();

      session.addEventListener('end', () => {
        this.vrSession = null;
        this.vrActive = false;
        this.vrMenu.setLaserPistolMode(false);
        this.vrLaserSystem.clear();
        this.vrMenu.setVisible(false);
        if (this.disposed) return;
        this.applyQualityTier('high');
        this.renderer.shadowMap.enabled = true;
        this.lightingRig.sun.castShadow = true;
        this.camera.near = this.mode === 'cockpit' ? 0.05 : 0.1;
        this.camera.far = 1000;
        this.camera.updateProjectionMatrix();
        this.vrRig.remove(this.camera);
        this.scene.add(this.camera);
        this.controls.enabled = this.mode === 'orbit' || (this.mode === 'chase' && !this.isCoarsePointer);
        if (!this.started && this.player) {
          this.player.cockpit.visible = false;
          this.player.exterior.visible = true;
          this.resetCamera('orbit');
        } else {
          this.resetCamera(this.mode === 'cockpit' ? 'chase' : this.mode);
        }
        this.emitHud(true);
      });
      await this.renderer.xr.setSession(session);
      this.syncVrLaserTargets();
      this.emitHud(true);
    } catch {
      this.vrSession = null;
      this.vrActive = false;
      this.vrMenu.setVisible(false);
      this.emitHud(true);
    }
  }

  public recenterVR() {
    if (!this.renderer.xr.isPresenting) return;
    // Clamp local head offset safely (max 1.5m) so recenter can NEVER teleport the rig away!
    const hx = clamp(this.camera.position.x, -1.5, 1.5);
    const hy = clamp(this.camera.position.y, -1.5, 1.5);
    const hz = clamp(this.camera.position.z, -1.5, 1.5);
    this.vrHeadOffset.set(-hx, -hy, -hz);
  }

  private getComboMultiplier() {
    return this.comboCount <= 0 ? 1 : Math.min(5, this.comboCount);
  }

  private registerComboAction(label: string, baseTimeBonus = 0) {
    this.comboCount += 1;
    this.comboTimer = this.comboMaxTime;
    this.comboLabel = label;
    const mult = this.getComboMultiplier();
    if (this.gameMode === 'evolution' && baseTimeBonus > 0) {
      const bonus = Math.min(4.5, Math.round(baseTimeBonus * mult * 10) / 10);
      this.timeRemaining += bonus;
      return bonus;
    }
    return 0;
  }

  private resetCombo() {
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboLabel = '';
    this.comboSlipTick = 0;
    this.comboDriftTick = 0;
  }

  private triggerImpactFeedback(
    kind: 'nearMiss' | 'turbo' | 'collision',
    shake: number,
    punch: number,
    duckLevel: number,
    duckDur: number,
  ) {
    this.cameraShake = Math.min(1, this.cameraShake + shake);
    this.fovPunch = clamp(this.fovPunch + punch, -5, 7);
    this.edgeFlash = kind === 'nearMiss' ? 'cyan' : kind === 'turbo' ? 'gold' : 'red';
    this.edgeFlashId += 1;
    this.edgeFlashTimer = 0.32;
    this.audio.duckMusic(duckLevel, duckDur);
    this.emitHud(true);
  }

  setVirtualControl(control: VirtualControl, active: boolean) {
    this.audio.ensureAudio();
    this.virtualControls[control] = active;
    if (control === 'fire' && active) {
      this.fireMissile();
    }
  }

  setPaused(paused: boolean) {
    if (!this.started || this.gameOver || this.finished) return;
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.keys = {};
      this.virtualControls = {
        accelerate: false,
        brake: false,
        left: false,
        right: false,
        handbrake: false,
        boost: false,
        fire: false,
      };
    } else {
      this.clock.getDelta();
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads.find((item) => item && item.connected);
      this.prevPadButtons = pad ? pad.buttons.map((b) => !!b?.pressed) : [];
    }
    this.emitHud(true);
  }

  togglePause() {
    this.setPaused(!this.paused);
  }

  openMenu() {
    this.started = false;
    this.paused = false;
    this.syncVrLaserTargets();
    this.keys = {};
    this.virtualControls = {
      accelerate: false,
      brake: false,
      left: false,
      right: false,
      handbrake: false,
      boost: false,
      fire: false,
    };
    this.player.speed = 0;
    this.aiCars.forEach((car) => { car.speed = 0; });
    if (this.renderer.xr.isPresenting) {
      this.vrMenu.setVisible(true);
      if (this.player) {
        this.player.cockpit.visible = false;
        this.player.exterior.visible = true;
      }
    } else {
      this.setCameraMode('orbit', false);
    }
    this.emitHud(true);
  }

  setMusicTrack(track: MusicTrackId) {
    this.audio.ensureAudio();
    this.audio.setMusicTrack(track);
    saveUserSettings({ musicTrack: track });
    const meta = MUSIC_TRACKS.find((t) => t.id === track);
    if (this.started && meta) {
      this.notice = `MUSICA · ${meta.name}`;
      this.noticeTimer = 1.8;
    }
    this.emitHud(true);
  }

  setPlayerCustomization(color: number | null, raceNumber: number) {
    this.customCarColor = color;
    this.customCarNumber = clamp(Math.round(raceNumber), 1, 99);
    if (!this.started && this.player) {
      const pos = this.player.group.position.clone();
      const heading = this.player.heading;
      const oldCar = this.player;
      this.scene.remove(oldCar.group);
      disposeCar(oldCar);
      const modelIdx = this.carModelIndex;
      this.player = createDetailedCar(
        this.customCarColor ?? CAR_MODELS[modelIdx].color,
        false,
        this.customCarNumber,
        modelIdx,
      );
      this.appliedCarColor = this.customCarColor;
      this.appliedCarNumber = this.customCarNumber;
      this.player.group.position.copy(pos);
      this.player.heading = heading;
      this.player.group.rotation.y = heading;
      this.scene.add(this.player.group);
      this.applyBiomeLighting(LEVELS[this.levelIndex]);
    }
  }

  cycleMusicTrack() {
    this.audio.ensureAudio();
    const next = this.audio.cycleMusicTrack();
    saveUserSettings({ musicTrack: next });
    const meta = MUSIC_TRACKS.find((t) => t.id === next);
    if (this.started && meta) {
      this.notice = `MUSICA · ${meta.name}`;
      this.noticeTimer = 1.8;
    }
    this.emitHud(true);
  }

  startGame(options: StartOptions) {
    this.audio.ensureAudio();
    this.gameMode = options.gameMode;
    this.startLevel = clamp(options.startLevel, 0, LEVELS.length - 1);
    this.startCar = clamp(options.startCar, 0, CAR_MODELS.length - 1);
    this.raceTotalLaps = clamp(Math.round(options.raceLaps ?? DEFAULT_RACE_LAPS), 1, 20);
    this.raceDifficulty = options.raceDifficulty ?? 'normal';
    this.isChampionship = !!options.isChampionship;
    this.championshipStage = options.championshipStage ?? 0;
    this.championshipTotalStages = options.championshipTotalStages ?? 0;
    if (options.carColor !== undefined) {
      this.customCarColor = options.carColor;
    }
    if (options.carNumber !== undefined && Number.isFinite(options.carNumber)) {
      this.customCarNumber = clamp(Math.round(options.carNumber), 1, 99);
    }
    if (options.musicTrack) {
      this.audio.setMusicTrack(options.musicTrack);
      saveUserSettings({ musicTrack: options.musicTrack });
    }
    this.started = true;
    this.paused = false;
    this.restart();
    this.setCameraMode(this.preferredCameraMode, false);
  }

  private applyBiomeLighting(theme: LevelTheme) {
    const profile = BIOME_LIGHTING[theme.detail];
    applyGlobalLightingBlend(this.lightingRig, theme, theme, 0);
    this.scene.background = new THREE.Color(profile.fogColor);
    this.scene.fog = new THREE.Fog(profile.fogColor, profile.fogNear, profile.fogFar);
    this.renderer.toneMappingExposure = profile.exposure;
    this.scene.environmentIntensity = profile.envIntensity;
    this.bloomPass.strength = profile.bloomStrength;
    this.bloomPass.threshold = profile.bloomThreshold;
    if (this.player?.headLight) {
      this.player.headLight.intensity = profile.headlightIntensity;
    }
    if (this.player?.headlightBeamMat) {
      this.player.headlightBeamMat.opacity = profile.headlightBeamOpacity;
    }
  }

  private isCircuitMode() {
    return this.gameMode === 'time_attack' || this.gameMode === 'race';
  }

  private createWorld(
    levelIndex = 0,
    targetEnvironment = this.environment,
    updateSceneSettings = true,
    attachToScene = true,
  ) {
    const normalizedIndex = ((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length;
    const theme = LEVELS[normalizedIndex];
    if (updateSceneSettings) {
      this.applyBiomeLighting(theme);
    }
    if (this.isCircuitMode() && attachToScene) {
      this.activeCircuit = buildCircuitWorld(normalizedIndex, targetEnvironment);
      this.scene.add(targetEnvironment);
      this.createAtmosphere(theme, targetEnvironment);
      this.createCircuitHazardsAndPowerUps(this.activeCircuit, normalizedIndex, targetEnvironment);
      return;
    }
    if (attachToScene) {
      this.activeCircuit = null;
      setActiveRoadCircuit(null);
    }
    buildBiomeWorld(normalizedIndex, targetEnvironment);
    if (attachToScene) this.scene.add(targetEnvironment);
    this.createAtmosphere(theme, targetEnvironment);
    this.createRoadHazards(theme, normalizedIndex, targetEnvironment);
  }

  private createCircuitHazardsAndPowerUps(
    circuit: CircuitData,
    levelIndex: number,
    environment: THREE.Group,
  ) {
    const theme = LEVELS[levelIndex];
    const hazardCount = Math.max(12, Math.round(circuit.totalLength / 115));
    for (let i = 0; i < hazardCount; i += 1) {
      const s = 32 + (i / hazardCount) * (circuit.totalLength - 55);
      const lane = ((i % 3) - 1) * 3.4;
      let type: RoadHazardType;
      if (theme.detail === 'moon' || theme.detail === 'mars') {
        type = 'ramp';
      } else if (theme.detail === 'ice') {
        type = i % 4 === 2 ? 'ramp' : 'ice';
      } else {
        type = i % 9 === 6 ? 'oil' : i % 3 === 0 ? 'ramp' : 'puddle';
      }
      const group = makeRoadHazard(type);
      const pt = circuitPointAt(circuit, s, lane);
      group.position.set(pt.pos.x, pt.pos.y + 0.14, pt.pos.z);
      group.rotation.set(pt.pitch, pt.heading, 0, 'YXZ');
      environment.add(group);
      this.roadHazards.push({
        type,
        environment,
        group,
        radius: type === 'ramp' ? 2.4 : type === 'ice' ? 2.35 : type === 'puddle' ? 2.1 : 1.7,
      });
    }

    const powerUpCount = Math.max(10, Math.round(circuit.totalLength / 135));
    for (let idx = 0; idx < powerUpCount; idx += 1) {
      const s = 55 + (idx / powerUpCount) * (circuit.totalLength - 80);
      const lane = (idx % 2 === 0 ? 1 : -1) * 2.8;
      const type: PowerUpType =
        idx % 5 === 3 ? 'missile' : (['turbo', 'ghost'][(idx + levelIndex) % 2] as PowerUpType);
      const pt = circuitPointAt(circuit, s, lane);
      const built = makeRoadPowerUp(type);
      built.group.position.set(pt.pos.x, pt.pos.y + 0.04, pt.pos.z);
      environment.add(built.group);
      this.roadPowerUps.push({
        type,
        environment,
        group: built.group,
        core: built.core,
        ring: built.ring,
        collected: false,
        respawnTimer: 0,
      });
    }
  }

  private getAiSpeed(index: number) {
    const maxSpeed = CAR_MODELS[this.carModelIndex].maxSpeed / 3.6;
    const turboMult = (this.aiTurboTimers[index] ?? 0) > 0 ? 1.32 : 1;
    if (this.gameMode === 'race' && this.activeCircuit) {
      const diffCfg =
        this.raceDifficulty === 'easy'
          ? { base: 0.78, step: 0.015, minRub: -0.09, maxRub: 0.07, div: 180, minClamp: 0.70, maxClamp: 0.96 }
          : this.raceDifficulty === 'pro'
            ? { base: 0.97, step: 0.016, minRub: -0.04, maxRub: 0.15, div: 140, minClamp: 0.90, maxClamp: 1.12 }
            : { base: 0.90, step: 0.017, minRub: -0.06, maxRub: 0.11, div: 160, minClamp: 0.82, maxClamp: 1.06 };
      const baseRatio = diffCfg.base + (index % RACE_AI_COUNT) * diffCfg.step;
      const len = this.activeCircuit.totalLength;
      const playerProg = (this.lap - 1) * len + this.prevCircuitS;
      const aiProg = (this.aiCircuitLap[index] ?? 0) * len + (this.aiCircuitS[index] ?? 0);
      const gap = playerProg - aiProg; // >0 means player is ahead
      const rubber = clamp(gap / diffCfg.div, diffCfg.minRub, diffCfg.maxRub);
      return maxSpeed * clamp(baseRatio + rubber, diffCfg.minClamp, diffCfg.maxClamp) * turboMult;
    }
    return maxSpeed * (0.48 + (index % 4) * 0.07) * turboMult;
  }

  private getActiveAiCount() {
    if (this.gameMode === 'race') return RACE_AI_COUNT;
    if (this.gameMode === 'time_attack') return 0;
    return AI_CAR_COUNT;
  }

  private createAiCar(index: number) {
    const car = createDetailedCar(
      AI_COLORS[index % AI_COLORS.length],
      true,
      10 + index * 7,
      this.carModelIndex,
    );
    car.lane = AI_LANES[index % AI_LANES.length];
    if (this.activeCircuit) {
      if (this.gameMode === 'race') {
        // Staggered 2-by-2 starting grid strictly BEHIND the start/finish line (s = 0)
        const gridBack = [10, 22, 34, 46];
        const row = Math.floor(index / 2);
        const s = (this.activeCircuit.totalLength - gridBack[row]) % this.activeCircuit.totalLength;
        car.lane = index % 2 === 0 ? -3.1 : 3.1;
        this.aiCircuitS[index] = s;
        this.aiCircuitLap[index] = -1;
        const pt = circuitPointAt(this.activeCircuit, s, car.lane);
        car.group.position.copy(pt.pos);
        car.previousPosition = car.group.position.clone();
        car.heading = pt.heading;
      } else {
        const s = ((index + 1) / (AI_CAR_COUNT + 1)) * this.activeCircuit.totalLength;
        this.aiCircuitS[index] = s;
        this.aiCircuitLap[index] = 0;
        const pt = circuitPointAt(this.activeCircuit, s, car.lane);
        car.group.position.copy(pt.pos);
        car.previousPosition = car.group.position.clone();
        car.heading = pt.heading;
      }
    } else {
      const z = 680 - index * 70;
      car.group.position.copy(roadPoint(z, car.lane));
      car.previousPosition = car.group.position.clone();
      car.heading = roadHeading(z);
    }
    car.group.rotation.y = car.heading;
    car.speed = this.gameMode === 'race' && this.raceCountdown > 0 ? 0 : this.getAiSpeed(index);
    return car;
  }

  private refreshAiCars(resetPositions = false) {
    this.aiModelIndex = this.carModelIndex;
    const previous = this.aiCars;
    const count = this.getActiveAiCount();
    this.aiCars = [];
    for (let index = 0; index < count; index += 1) {
      const car = this.createAiCar(index);
      const oldCar = previous[index];
      if (oldCar && !resetPositions) {
        car.group.position.copy(oldCar.group.position);
        car.previousPosition = oldCar.group.position.clone();
        car.heading = oldCar.heading;
        car.group.rotation.y = oldCar.heading;
        car.lane = oldCar.lane;
        car.aiTime = oldCar.aiTime;
        car.collisionCooldown = oldCar.collisionCooldown;
        car.hazardCooldown = oldCar.hazardCooldown;
        car.spinTimer = oldCar.spinTimer;
        car.spinDirection = oldCar.spinDirection;
        car.airHeight = oldCar.airHeight;
        car.verticalSpeed = oldCar.verticalSpeed;
        car.speed = this.getAiSpeed(index);
      }
      if (oldCar) {
        this.scene.remove(oldCar.group);
        disposeCar(oldCar);
      }
      this.scene.add(car.group);
      this.aiCars.push(car);
    }
    for (let index = count; index < previous.length; index += 1) {
      const extra = previous[index];
      if (extra) {
        this.scene.remove(extra.group);
        disposeCar(extra);
      }
    }
  }

  private createCars() {
    this.player = createDetailedCar(this.customCarColor ?? CAR_MODELS[0].color, false, this.customCarNumber, 0);
    this.appliedCarColor = this.customCarColor;
    this.appliedCarNumber = this.customCarNumber;
    const playerStart = roadPoint(720);
    this.player.group.position.copy(playerStart);
    this.player.heading = roadHeading(720);
    this.player.group.rotation.y = this.player.heading;
    this.scene.add(this.player.group);
    this.applyBiomeLighting(LEVELS[this.levelIndex]);
    this.refreshAiCars(true);
  }

  private createAtmosphere(theme: LevelTheme, environment: THREE.Group) {
    const kind: AtmosphereKind | null =
      theme.detail === 'ice' || theme.detail === 'mountain'
        ? 'snow'
        : theme.detail === 'forest' || theme.detail === 'amazon'
          ? 'fireflies'
          : theme.detail === 'desert' || theme.detail === 'mars'
            ? 'sand'
            : null;
    if (!kind) return;

    const count = kind === 'snow' ? 900 : kind === 'fireflies' ? 180 : 700;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const playerPosition = this.player?.group.position.clone() ?? roadPoint(720);
    environment.updateWorldMatrix(true, false);
    const center = environment.worldToLocal(playerPosition);
    const baseColor = new THREE.Color(kind === 'snow' ? 0xeaf7ff : kind === 'fireflies' ? 0xd8ff70 : 0xe7c58a);

    for (let i = 0; i < count; i += 1) {
      const offset = i * 3;
      positions[offset] = center.x + (Math.random() - 0.5) * 70;
      positions[offset + 1] = kind === 'snow' ? 0.5 + Math.random() * 18 : kind === 'fireflies' ? 0.6 + Math.random() * 7 : 0.2 + Math.random() * 12;
      positions[offset + 2] = center.z + (Math.random() - 0.5) * 90;
      speeds[i] = kind === 'snow' ? 2 + Math.random() * 4 : kind === 'fireflies' ? 0.4 + Math.random() * 0.8 : 4 + Math.random() * 7;
      phases[i] = Math.random() * Math.PI * 2;
      const color = baseColor.clone().offsetHSL((Math.random() - 0.5) * 0.08, 0, (Math.random() - 0.5) * 0.12);
      colors[offset] = color.r;
      colors[offset + 1] = color.g;
      colors[offset + 2] = color.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const material = new THREE.PointsMaterial({
      size: kind === 'snow' ? 0.28 : kind === 'fireflies' ? 0.38 : 0.16,
      map: getAtmosphereTexture(kind),
      transparent: true,
      opacity: kind === 'fireflies' ? 0.95 : 0.82,
      vertexColors: true,
      depthWrite: false,
      alphaTest: 0.02,
      blending: kind === 'fireflies' ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    environment.add(points);
    this.atmosphereEffects.push({
      kind,
      environment,
      points,
      positions,
      baseColors: kind === 'fireflies' ? colors : undefined,
      speeds,
      phases,
    });
  }

  private createRoadHazards(theme: LevelTheme, levelIndex: number, environment: THREE.Group) {
    let seed = 131 + levelIndex * 97;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const count = theme.detail === 'amazon' ? 12 : 10;
    const laneChoices = [-4.4, -2.2, 0, 2.2, 4.4];
    for (let i = 0; i < count; i += 1) {
      const t = (i + 0.5) / count;
      const z = THREE.MathUtils.lerp(665, -210, t) + (rand() - 0.5) * 18;
      const lane = laneChoices[Math.floor(rand() * laneChoices.length)];
      let type: RoadHazardType;
      if (theme.detail === 'moon' || theme.detail === 'mars') {
        type = 'ramp';
      } else if (theme.detail === 'ice') {
        type = i % 4 === 2 ? 'ramp' : 'ice';
      } else if (theme.detail === 'desert' || theme.detail === 'mountain') {
        type = i % 9 === 7 ? 'oil' : i % 3 === 0 ? 'ramp' : 'puddle';
      } else {
        type = i % 9 === 7 ? 'oil' : 'puddle';
      }
      const inFork = z < FORK_ENTRY_Z;
      // Keep gate portals (z = 0) and split nose (z = 60) clear of hazards.
      if (Math.abs(z) < 12 || Math.abs(z - 60) < 8) continue;
      const group = makeRoadHazard(type);
      const forkSide: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const point = inFork
        ? forkBranchPoint(z, forkSide, lane * 0.45, levelIndex)
        : roadPoint(z, lane, levelIndex);
      const groundY = roadElevation(point.z, levelIndex);
      const pitch = roadSlopePitch(point.z, levelIndex);
      const yaw = inFork
        ? forkBranchHeading(point.z, forkSide, levelIndex)
        : roadHeading(point.z, levelIndex);
      group.position.set(point.x, groundY + 0.02, point.z);
      group.rotation.set(pitch, yaw, 0, 'YXZ');
      environment.add(group);
      this.roadHazards.push({
        type,
        environment,
        group,
        radius: type === 'ramp' ? 2.4 : type === 'ice' ? 2.35 : type === 'puddle' ? 2.1 : 1.7,
      });
    }
    this.createRoadPowerUps(levelIndex, environment);
  }

  private createRoadPowerUps(levelIndex: number, environment: THREE.Group) {
    const spots: { z: number; lane: number; side?: -1 | 1; type: PowerUpType }[] = [
      { z: 625, lane: 0, type: 'turbo' },
      { z: 530, lane: -3.8, type: 'missile' },
      { z: 435, lane: 3.8, type: 'ghost' },
      { z: 335, lane: -2.2, type: 'turbo' },
      { z: 235, lane: 3.5, type: 'missile' },
      { z: 140, lane: -3.5, type: 'ghost' },
      { z: -65, lane: 0, side: -1, type: 'turbo' },
      { z: -65, lane: 0, side: 1, type: 'missile' },
    ];

    spots.forEach((spot, idx) => {
      const shiftedType: PowerUpType =
        idx < 6
          ? idx === 4
            ? 'missile'
            : (['turbo', 'ghost'][(idx + levelIndex) % 2] as PowerUpType)
          : spot.type === 'missile'
            ? 'turbo'
            : spot.type;
      const inFork = spot.z < FORK_ENTRY_Z;
      const point = inFork
        ? forkBranchPoint(spot.z, spot.side ?? 1, spot.lane * 0.4, levelIndex)
        : roadPoint(spot.z, spot.lane, levelIndex);
      const groundY = roadElevation(point.z, levelIndex);
      const built = makeRoadPowerUp(shiftedType);
      built.group.position.set(point.x, groundY + 0.04, point.z);
      environment.add(built.group);
      this.roadPowerUps.push({
        type: shiftedType,
        environment,
        group: built.group,
        core: built.core,
        ring: built.ring,
        collected: false,
        respawnTimer: 0,
      });
    });
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('keydown', this.onKeyDown);
    document.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerdown', this.onAudioGesture, true);
    document.addEventListener('click', this.onAudioGesture, true);
    document.addEventListener('touchend', this.onAudioGesture, true);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private clearActiveInputs() {
    this.keys = {};
    this.virtualControls = {
      accelerate: false,
      brake: false,
      left: false,
      right: false,
      handbrake: false,
      boost: false,
      fire: false,
    };
  }

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.clearActiveInputs();
      if (this.started && !this.paused && !this.gameOver && !this.finished) {
        this.setPaused(true);
      }
    }
  };

  private onWindowBlur = () => {
    this.clearActiveInputs();
    if (this.started && !this.paused && !this.gameOver && !this.finished) {
      this.setPaused(true);
    }
  };

  private onResize = () => {
    const width = this.mount.clientWidth || window.innerWidth;
    const height = this.mount.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2)));
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    this.audio.ensureAudio();
    this.keys[event.code] = true;
    if (event.repeat) return;
    if ((event.code === 'Escape' || event.code === 'KeyP') && this.started && !this.gameOver && !this.finished) {
      this.togglePause();
      return;
    }
    if (!this.started || this.paused) return;
    if (event.code === 'KeyC') this.setCameraMode(this.mode === 'cockpit' ? 'chase' : 'cockpit');
    if (event.code === 'KeyV') this.cycleCamera();
    if (event.code === 'KeyR') {
      if (this.gameOver || this.finished) this.restart();
      else this.resetPlayer();
    }
    if (event.code === 'KeyM') this.toggleSound();
    if (event.code === 'KeyT') this.cycleMusicTrack();
    if (event.code === 'KeyN') {
      if (this.gameMode === 'evolution') {
        this.notice = 'SALTO BIOMA NON DISPONIBILE IN SFIDA EVOLUZIONE';
        this.noticeTimer = 1.6;
        this.emitHud(true);
      } else {
        this.advanceLevel(false);
      }
    }
    if (event.code === 'KeyF' || event.code === 'KeyE') this.fireMissile();
  };

  private onKeyUp = (event: KeyboardEvent) => {
    this.keys[event.code] = false;
  };

  private resetCockpitLook() {
    this.cockpitYaw = 0;
    this.cockpitPitch = this.player?.cockpitDefaultPitch ?? COCKPIT_DEFAULT_PITCH;
    this.cockpitLookOffset = false;
    this.cockpitReturnTimer = 0;
    this.dragging = false;
  }

  private onPointerDown = (event: PointerEvent) => {
    this.audio.ensureAudio();
    if (this.mode !== 'cockpit' || this.transitionActive) return;
    this.dragging = true;
    this.lastMouse = { x: event.clientX, y: event.clientY };
    this.cockpitReturnTimer = 0;
    this.renderer.domElement.setPointerCapture(event.pointerId);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.transitionActive || this.mode !== 'cockpit' || !this.dragging) return;
    const dx = event.clientX - this.lastMouse.x;
    const dy = event.clientY - this.lastMouse.y;
    this.lastMouse = { x: event.clientX, y: event.clientY };
    if (dx === 0 && dy === 0) return;
    this.cockpitYaw = clamp(this.cockpitYaw + dx * 0.004, -Math.PI * 0.9, Math.PI * 0.9);
    this.cockpitPitch = clamp(this.cockpitPitch - dy * 0.004, -0.65, 0.65);
    this.cockpitLookOffset = true;
    this.cockpitReturnTimer = 0;
  };

  private onPointerUp = () => {
    this.dragging = false;
    this.cockpitReturnTimer = 0;
  };

  private updateCockpitLook(dt: number) {
    if (this.dragging || !this.cockpitLookOffset) return;
    if (Math.abs(this.player.speed) <= 0.5) {
      this.cockpitReturnTimer = 0;
      return;
    }
    this.cockpitReturnTimer += dt;
    if (this.cockpitReturnTimer < COCKPIT_RETURN_DELAY) return;
    const blend = Math.min(1, dt * 5);
    const targetPitch = this.player?.cockpitDefaultPitch ?? COCKPIT_DEFAULT_PITCH;
    this.cockpitYaw = THREE.MathUtils.lerp(this.cockpitYaw, 0, blend);
    this.cockpitPitch = THREE.MathUtils.lerp(this.cockpitPitch, targetPitch, blend);
    if (Math.abs(this.cockpitYaw) < 0.001 && Math.abs(this.cockpitPitch - targetPitch) < 0.001) {
      this.cockpitYaw = 0;
      this.cockpitPitch = targetPitch;
      this.cockpitLookOffset = false;
      this.cockpitReturnTimer = 0;
    }
  }

  private onAudioGesture = () => {
    this.audio.ensureAudio();
  };

  private cycleCamera() {
    const modes: CameraMode[] = ['chase', 'orbit', 'cockpit'];
    const next = modes[(modes.indexOf(this.mode) + 1) % modes.length];
    this.setCameraMode(next);
  }

  setPreferredCameraMode(mode: CameraMode) {
    this.preferredCameraMode = mode;
    saveUserSettings({ cameraMode: mode });
    if (this.started) {
      this.setCameraMode(mode, true);
    }
  }

  setCameraMode(mode: CameraMode, persist = true) {
    // Changing the camera must not complete a landscape transition: finishing
    // it early recenters the world and can teleport the car away from the road.
    this.mode = mode;
    if (persist && this.started) {
      this.preferredCameraMode = mode;
      saveUserSettings({ cameraMode: mode });
    }
    const cockpit = mode === 'cockpit';
    this.player.exterior.visible = !cockpit;
    this.player.cockpit.visible = cockpit;
    this.controls.enabled = mode === 'orbit' || (mode === 'chase' && !this.isCoarsePointer);
    this.camera.fov = cockpit ? 72 : 60;
    this.camera.near = cockpit ? 0.05 : 0.1;
    this.camera.updateProjectionMatrix();
    if (!cockpit) this.camera.up.set(0, 1, 0);
    this.resetCockpitLook();
    if (cockpit) this.updateCockpitDashboard(1);
    if (!cockpit) this.resetCamera(mode);
    this.emitHud(true);
  }

  private resetCamera(mode: CameraMode) {
    if (!this.player) return;
    const position = this.player.group.position.clone();
    const isPortraitChase = mode === 'chase' && this.camera.aspect < 0.85;
    const offset =
      mode === 'orbit'
        ? new THREE.Vector3(18, 12, 0)
        : isPortraitChase
          ? new THREE.Vector3(0, 9.5, 19)
          : new THREE.Vector3(0, 8, 16);
    offset.applyAxisAngle(yAxis, this.player.heading);
    this.camera.position.copy(position).add(offset);
    this.controls.target.copy(position).add(new THREE.Vector3(0, 1, 0));
    this.camAppliedOffset.set(0, 0, 0);
    this.camObstructionScale = 1;
    this.camCeilingOffset = 0;
    this.controls.update();
  }

  private disposeEnvironment(environment: THREE.Group) {
    this.scene.remove(environment);
    this.atmosphereEffects = this.atmosphereEffects.filter((effect) => effect.environment !== environment);
    this.roadHazards = this.roadHazards.filter((hazard) => hazard.environment !== environment);
    this.roadPowerUps = this.roadPowerUps.filter((pu) => pu.environment !== environment);
    const disposedGeometries = new Set<THREE.BufferGeometry>();
    const disposedMaterials = new Set<THREE.Material>();
    environment.traverse((object) => disposeObjectResources(object, disposedGeometries, disposedMaterials));
  }

  private updateTransitionLighting(progress: number) {
    const fromTheme = this.transitionFromTheme;
    const toTheme = this.transitionToTheme;
    if (!fromTheme || !toTheme) return;
    const fromP = BIOME_LIGHTING[fromTheme.detail];
    const toP = BIOME_LIGHTING[toTheme.detail];

    // Smoothly morph the single permanent scene lighting rig & sky dome (zero shader recompiles!)
    applyGlobalLightingBlend(this.lightingRig, fromTheme, toTheme, progress);

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(fromP.exposure, toP.exposure, progress);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(fromP.envIntensity, toP.envIntensity, progress);
    this.bloomPass.strength = THREE.MathUtils.lerp(fromP.bloomStrength, toP.bloomStrength, progress);
    this.bloomPass.threshold = THREE.MathUtils.lerp(fromP.bloomThreshold, toP.bloomThreshold, progress);
    if (this.player?.headLight) {
      this.player.headLight.intensity = THREE.MathUtils.lerp(
        fromP.headlightIntensity,
        toP.headlightIntensity,
        progress,
      );
    }
    if (this.player?.headlightBeamMat) {
      this.player.headlightBeamMat.opacity = THREE.MathUtils.lerp(
        fromP.headlightBeamOpacity,
        toP.headlightBeamOpacity,
        progress,
      );
    }
  }

  private updateTransitionColors(progress: number) {
    const fromTheme = this.transitionFromTheme;
    const toTheme = this.transitionToTheme;
    if (!fromTheme || !toTheme) return;
    const fromP = BIOME_LIGHTING[fromTheme.detail];
    const toP = BIOME_LIGHTING[toTheme.detail];
    const color = new THREE.Color(fromP.fogColor).lerp(new THREE.Color(toP.fogColor), progress);
    if (this.scene.background instanceof THREE.Color) this.scene.background.copy(color);
    else this.scene.background = color;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(color);
      // Gentle atmospheric mist embrace around midpoint dissolves distant biome geometry seamlessly
      const mist = Math.sin(progress * Math.PI);
      const baseNear = THREE.MathUtils.lerp(fromP.fogNear, toP.fogNear, progress);
      const baseFar = THREE.MathUtils.lerp(fromP.fogFar, toP.fogFar, progress);
      this.scene.fog.near = baseNear * (1 - mist * 0.28);
      this.scene.fog.far = baseFar * (1 - mist * 0.16);
    }
  }

  private alignCarToGround(car: RaceCar, dt = 0.016, hintS?: number) {
    if (car.group.rotation.order !== 'YXZ') car.group.rotation.order = 'YXZ';
    const position = car.group.position;
    position.y = this.getTrackGroundY(position.x, position.z, hintS) + car.airHeight;
    let targetTerrainPitch = 0;
    let targetTerrainRoll = 0;
    if (car.airHeight > 0.05) {
      targetTerrainPitch = clamp(car.verticalSpeed * 0.024, -0.22, 0.22);
    } else {
      const cos = Math.cos(car.heading);
      const sin = Math.sin(car.heading);
      const frontY = this.getTrackGroundY(position.x - sin * 2, position.z - cos * 2, hintS);
      const rearY = this.getTrackGroundY(position.x + sin * 2, position.z + cos * 2, hintS);
      const rightY = this.getTrackGroundY(position.x + cos * 1.2, position.z - sin * 1.2, hintS);
      const leftY = this.getTrackGroundY(position.x - cos * 1.2, position.z + sin * 1.2, hintS);
      targetTerrainPitch = clamp(Math.atan2(frontY - rearY, 4), -0.28, 0.28);
      targetTerrainRoll = clamp(Math.atan2(leftY - rightY, 2.4), -0.25, 0.25);
    }
    const blend = Math.min(1, dt * 9);
    car.group.rotation.x = THREE.MathUtils.lerp(car.group.rotation.x, targetTerrainPitch, blend);
    if (car.spinTimer <= 0) {
      car.group.rotation.z = THREE.MathUtils.lerp(car.group.rotation.z, targetTerrainRoll, blend);
    }
  }

  private initSkidMarks() {
    const maxSkids = 260;
    const geometry = new THREE.PlaneGeometry(0.32, 1.15);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({
      color: 0x111316,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    this.skidMarkMesh = new THREE.InstancedMesh(geometry, material, maxSkids);
    this.skidMarkMesh.frustumCulled = false;
    this.skidMarkMesh.count = 0;
    this.skidMarkMatrices = Array.from({ length: maxSkids }, () => new THREE.Matrix4());
    this.skidMarkCount = 0;
    this.skidMarkCursor = 0;
    this.scene.add(this.skidMarkMesh);
  }

  private clearSkidMarks() {
    if (!this.skidMarkMesh) return;
    this.skidMarkCount = 0;
    this.skidMarkCursor = 0;
    this.skidMarkMesh.count = 0;
    this.skidMarkMesh.instanceMatrix.needsUpdate = true;
  }

  private addSkidMark(position: THREE.Vector3, heading: number) {
    if (!this.skidMarkMesh) return;
    const maxSkids = this.skidMarkMatrices.length;
    const matrix = this.skidMarkMatrices[this.skidMarkCursor];
    this._skidQuat.setFromAxisAngle(yAxis, heading);
    this._skidPos.set(position.x, position.y, position.z);
    matrix.compose(this._skidPos, this._skidQuat, this._skidScale);
    this.skidMarkMesh.setMatrixAt(this.skidMarkCursor, matrix);
    this.skidMarkCursor = (this.skidMarkCursor + 1) % maxSkids;
    this.skidMarkCount = Math.min(maxSkids, this.skidMarkCount + 1);
    this.skidMarkMesh.count = this.skidMarkCount;
    this.skidMarkMesh.instanceMatrix.needsUpdate = true;
  }

  private spawnTireSmoke(position: THREE.Vector3, travelHeading: number) {
    const detail = LEVELS[this.levelIndex].detail;
    const smokeColor =
      detail === 'mars' ? 0xc86442 : detail === 'desert' ? 0xd8b47c : detail === 'ice' ? 0xeaf7ff : 0xd9e0e6;
    const material = new THREE.MeshBasicMaterial({
      color: smokeColor,
      transparent: true,
      opacity: detail === 'mars' ? 0.5 : 0.42,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.sharedSmokeGeometry, material);
    mesh.position.copy(position).add(new THREE.Vector3((Math.random() - 0.5) * 0.2, 0.18, (Math.random() - 0.5) * 0.2));
    this.scene.add(mesh);
    const backward = new THREE.Vector3(0, 0, 1).applyAxisAngle(yAxis, travelHeading);
    this.particles.push({
      mesh,
      velocity: backward
        .multiplyScalar(1.8 + Math.random() * 2.2)
        .add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.9 + Math.random() * 1.1, (Math.random() - 0.5) * 1.4)),
      life: 0.55 + Math.random() * 0.25,
      maxLife: 0.8,
      gravity: -0.6,
      growRate: 2.6,
      fadeOpacity: 0.42,
      sharedGeometry: true,
    });
  }

  private moveTransitionObjects(movement: THREE.Vector3) {
    if (movement.lengthSq() === 0) return;
    this.player.group.position.add(movement);
    this.previousPlayerPosition.add(movement);
    this.aiCars.forEach((car) => {
      car.group.position.add(movement);
      car.previousPosition?.add(movement);
    });
    this.camera.position.add(movement);
    this.controls.target.add(movement);
    this.particles.forEach((particle) => particle.mesh.position.add(movement));
    this.activeMissiles.forEach((m) => m.mesh.position.add(movement));
    this.explosionParticles.forEach((p) => p.mesh.position.add(movement));
    if (this.skidMarkMesh && this.skidMarkCount > 0) {
      const offsetMatrix = new THREE.Matrix4().makeTranslation(movement.x, movement.y, movement.z);
      for (let i = 0; i < this.skidMarkCount; i += 1) {
        this.skidMarkMatrices[i].premultiply(offsetMatrix);
        this.skidMarkMesh.setMatrixAt(i, this.skidMarkMatrices[i]);
      }
      this.skidMarkMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private finishTransition() {
    const outgoing = this.outgoingEnvironment;
    const incoming = this.incomingEnvironment;
    if (!outgoing || !incoming) {
      this.transitionActive = false;
      return;
    }

    // Recenter the incoming tile at the origin and move the dynamic objects by
    // the same offset, so their world positions (and the scenery around them)
    // stay exactly where they are while the new landscape becomes the world.
    this.moveTransitionObjects(incoming.position.clone().negate());
    incoming.position.set(0, 0, 0);
    const md = incoming.userData?.massDriver as { group?: THREE.Group } | undefined;
    if (md?.group) md.group.userData._wmReady = false;
    // The dynamic objects have just entered the incoming tile's coordinate
    // system; wrap any AI car that crossed the old tile boundary meanwhile.
    this.aiCars.forEach((car, index) => this.wrapAiCar(car, index));

    this.disposeEnvironment(outgoing);
    if (this.transitionZone) {
      this.disposeEnvironment(this.transitionZone);
      this.transitionZone = null;
    }
    this.environment = incoming;
    setActiveRoadLevelIndex(this.levelIndex);
    this.outgoingEnvironment = null;
    this.incomingEnvironment = null;
    this.transitionActive = false;
    this.transitionProgress = 0;
    this.transitionFromTheme = null;
    this.transitionToTheme = null;
    this.previousPlayerZ = this.player.group.position.z;

    const theme = LEVELS[this.levelIndex];
    this.applyBiomeLighting(theme);
    this.schedulePreload();
  }

  private createTransitionZone(fromTheme: LevelTheme, toTheme: LevelTheme) {
    return buildTransitionZone(fromTheme, toTheme);
  }

  private clearPreloadedTransition() {
    if (this.preloadTimer !== null) {
      window.clearTimeout(this.preloadTimer);
      this.preloadTimer = null;
    }
    if (this.preloadRightTimer !== null) {
      window.clearTimeout(this.preloadRightTimer);
      this.preloadRightTimer = null;
    }
    if (this.preloadCleanupTimer !== null) {
      window.clearTimeout(this.preloadCleanupTimer);
      this.preloadCleanupTimer = null;
    }
    this.preloadScheduled = false;
    if (this.preloadedEnvironment) this.disposeEnvironment(this.preloadedEnvironment);
    if (this.preloadedTransitionZone) this.disposeEnvironment(this.preloadedTransitionZone);
    if (this.preloadedRightEnvironment) this.disposeEnvironment(this.preloadedRightEnvironment);
    if (this.preloadedRightTransitionZone) this.disposeEnvironment(this.preloadedRightTransitionZone);
    this.preloadedLevelIndex = null;
    this.preloadedEnvironment = null;
    this.preloadedTransitionZone = null;
    this.preloadedRightLevelIndex = null;
    this.preloadedRightEnvironment = null;
    this.preloadedRightTransitionZone = null;
  }

  private getNextLevelIndex(branch: 'left' | 'right') {
    return getNextBiomeIndex(this.levelIndex, branch, this.gameMode);
  }

  private preloadBranch(branch: 'left' | 'right') {
    const targetLevelIndex = this.getNextLevelIndex(branch);
    const branchX = branch === 'right' ? FORK_MAX_SPREAD : -FORK_MAX_SPREAD;
    const incoming = new THREE.Group();
    incoming.position.set(branchX, 0, -LANDSCAPE_TRANSITION_DISTANCE);
    this.createWorld(targetLevelIndex, incoming, false, false);
    const zone = this.createTransitionZone(LEVELS[this.levelIndex], LEVELS[targetLevelIndex]);
    zone.position.set(branchX, 0, 0);
    if (branch === 'left') {
      this.preloadedLevelIndex = targetLevelIndex;
      this.preloadedEnvironment = incoming;
      this.preloadedTransitionZone = zone;
    } else {
      this.preloadedRightLevelIndex = targetLevelIndex;
      this.preloadedRightEnvironment = incoming;
      this.preloadedRightTransitionZone = zone;
    }
    this.warmPreloadedTransition(incoming, zone);
  }

  private preloadNextLevel() {
    this.clearPreloadedTransition();
    this.preloadBranch('left');
    // Skip building a duplicate world if both forks lead to the same biome (e.g. Moon -> Mars).
    if (this.getNextLevelIndex('right') === this.getNextLevelIndex('left')) return;
    // Stagger right-branch preload well apart so gameplay stays silky smooth.
    this.preloadRightTimer = window.setTimeout(() => {
      this.preloadRightTimer = null;
      if (this.disposed || this.transitionActive || this.preloadedRightEnvironment) return;
      this.preloadBranch('right');
    }, 900);
  }

  private warmPreloadedTransition(environment: THREE.Group, zone: THREE.Group) {
    // Upload textures asynchronously to GPU without stalling the pipeline (no readRenderTargetPixels / shader recompile!).
    const textures = new Set<THREE.Texture>();
    for (const root of [environment, zone]) {
      root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (!material) return;
        const materials = Array.isArray(material) ? material : [material];
        materials.forEach((item) => {
          Object.values(item).forEach((value) => {
            if (value instanceof THREE.Texture) textures.add(value);
          });
        });
      });
    }
    textures.forEach((texture) => {
      if (texture.image) this.renderer.initTexture(texture);
    });
  }

  private schedulePreload() {
    if (
      this.isCircuitMode() ||
      this.disposed ||
      this.transitionActive ||
      this.preloadScheduled ||
      this.preloadedEnvironment
    ) {
      return;
    }
    this.preloadScheduled = true;
    this.preloadTimer = window.setTimeout(() => {
      this.preloadTimer = null;
      this.preloadScheduled = false;
      if (this.disposed || this.transitionActive || this.preloadedEnvironment) return;
      this.preloadNextLevel();
    }, 650);
  }

  private getGateReward() {
    return Math.max(15, 45 - (this.lap - 1) * 5);
  }

  private evolveCar() {
    const modelIndex = Math.min(this.lap - 1, CAR_MODELS.length - 1);
    const oldCar = this.player;
    const position = oldCar.group.position.clone();
    const heading = oldCar.heading;
    const speed = oldCar.speed;
    const cockpitVisible = this.mode === 'cockpit';
    const nextCar = createDetailedCar(
      this.customCarColor ?? CAR_MODELS[modelIndex].color,
      false,
      this.customCarNumber,
      modelIndex,
    );
    nextCar.group.position.copy(position);
    nextCar.heading = heading;
    nextCar.speed = speed;
    nextCar.group.rotation.y = heading;
    nextCar.exterior.visible = !cockpitVisible;
    nextCar.cockpit.visible = cockpitVisible;
    this.scene.remove(oldCar.group);
    disposeCar(oldCar);
    this.scene.add(nextCar.group);
    this.player = nextCar;
    this.appliedCarColor = this.customCarColor;
    this.appliedCarNumber = this.customCarNumber;
    this.applyBiomeLighting(LEVELS[this.levelIndex]);
    if (cockpitVisible) this.resetCockpitLook();
    this.carModelIndex = modelIndex;
    this.playerMaxSpeed = CAR_MODELS[modelIndex].maxSpeed;
    this.refreshAiCars(false);
    this.notice = `${this.notice} · ${CAR_MODELS[modelIndex].name}`;
    this.noticeTimer = 3;
    this.audio.playEvolutionSound(this.carModelIndex);
    if (this.mode !== 'cockpit') this.resetCamera(this.mode);
  }

  private spawnFirework() {
    const center = this.player.group.position.clone().add(new THREE.Vector3(
      (Math.random() - 0.5) * 20,
      8 + Math.random() * 9,
      (Math.random() - 0.5) * 20,
    ));
    const colors = [0xff5a36, 0xffd166, 0x5ce1e6, 0xf7f3e8, 0xb388ff];
    for (let i = 0; i < 48; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.08 + Math.random() * 0.1, 4, 4),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length] }),
      );
      mesh.position.copy(center);
      const direction = new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5,
      ).normalize();
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: direction.multiplyScalar(5 + Math.random() * 9),
        life: 1.4 + Math.random() * 1.2,
        gravity: 3.5,
      });
    }
  }

  private startFireworks() {
    this.finished = true;
    this.gameOver = false;
    this.player.speed = 0;
    this.aiCars.forEach((car) => { car.speed = 0; });
    this.fireworkTimer = 0;
    this.fireworkCount = 0;
    this.spawnFirework();
    this.fireworkCount = 1;
    this.audio.playFireworkSound();
    this.emitHud(true);
  }

  private advanceLevel(fromGate = true, branch: 'left' | 'right' = 'left') {
    if (this.gameOver || this.finished || this.transitionActive) return;
    const fromTheme = LEVELS[this.levelIndex];

    // Manual biome skip (N / D-Pad Up): immediately switch to the next landscape at the entry straight
    // so skipping before the fork never strands the player on an unconnected branch.
    if (!fromGate) {
      this.clearPreloadedTransition();
      this.levelIndex = (this.levelIndex + 1) % LEVELS.length;
      setActiveRoadLevelIndex(this.levelIndex);
      this.disposeEnvironment(this.environment);
      this.environment = new THREE.Group();
      this.createWorld(this.levelIndex, this.environment);
      this.clearSkidMarks();
      const preservedSpeed = this.player.speed;
      if (this.activeCircuit) {
        const startS =
          this.gameMode === 'race'
            ? (this.activeCircuit.totalLength - 46) % this.activeCircuit.totalLength
            : CIRCUIT_START_OFFSET_METERS;
        const startLane = this.gameMode === 'race' ? 3.1 : 0;
        const startPt = circuitPointAt(this.activeCircuit, startS, startLane);
        this.player.group.position.copy(startPt.pos);
        this.player.heading = startPt.heading;
        this.prevCircuitS = startS;
        this.playerSectorMask = 0;
      } else {
        this.player.group.position.copy(roadPoint(720));
        this.player.heading = roadHeading(720);
      }
      this.player.group.rotation.y = this.player.heading;
      this.player.speed = this.isCircuitMode() ? 0 : preservedSpeed;
      this.player.airHeight = 0;
      this.player.verticalSpeed = 0;
      this.previousPlayerZ = 720;
      this.previousPlayerPosition.copy(this.player.group.position);
      this.aiTurboTimers = [];
      this.aiTargetLane = [];
      this.aiGhostTimers = [];
      this.aiGhostVisuals = [];
      this.aiLapElapsedMs = [];
      this.aiBestLapMs = [];
      this.aiFinishTimeMs = [];
      this.playerBestLapMs = null;
      this.fastestLapMs = null;
      this.fastestLapHolder = null;
      this.raceStandingsCache = [];
      this.refreshAiCars(true);
      this.resetCamera(this.mode === 'cockpit' ? 'chase' : this.mode);
      if (this.isCircuitMode()) {
        this.lap = this.gameMode === 'race' ? 0 : 1;
        this.lapTimes = [];
        this.lastGateTime = '00:00.000';
        this.simLapMs = 0;
        this.simGateMs = 0;
        this.simRunMs = 0;
        this.raceCountdown = 2.4;
        this.lastStartLightStep = 4;
        this.racePosition = this.gameMode === 'race' ? RACE_AI_COUNT + 1 : 1;
        this.ghostSamples = [];
        this.ghostRecordTimer = 0;
        const savedRecord = this.gameMode === 'time_attack' ? loadTimeRecord(this.levelIndex, this.carModelIndex) : null;
        this.bestTimeMs = savedRecord?.bestMs ?? null;
        this.activeGhostTrack =
          this.gameMode === 'time_attack' && this.opponentGhost && this.opponentGhost.levelIndex === this.levelIndex
            ? this.opponentGhost.track
            : savedRecord?.ghost ?? [];
      }
      this.emitHud(true);
      this.schedulePreload();
      return;
    }

    const previousLevel = this.levelIndex;
    this.levelIndex = this.getNextLevelIndex(branch);
    const toTheme = LEVELS[this.levelIndex];
    this.evolutionGatesInLap += 1;
    // In Evolution mode, require a full 8-biome lap before evolving (prevents right-fork +2 shortcut exploit).
    const wrappedLap =
      this.gameMode === 'evolution'
        ? this.evolutionGatesInLap >= LEVELS.length
        : this.levelIndex <= previousLevel;

    if (this.gameMode === 'evolution') {
      const bonus = branch === 'right' ? 3 : 0;
      const reward = this.gateReward + bonus;
      this.timeRemaining += reward;
      this.notice = bonus > 0 ? `+${reward} SEC · BIVIO DESTRO!` : `+${reward} SEC`;
      this.noticeTimer = 2;
    }
    this.audio.playGateSound();
    // Tempo intermedio: passaggio da gate a gate tra due paesaggi.
    this.lastGateTime = this.formatTime(this.simGateMs / 1000);
    this.simGateMs = 0;
    // Un giro equivale al completamento di tutti gli 8 paesaggi.
    if (wrappedLap) {
      this.evolutionGatesInLap = 0;
      this.lapTimes = [...this.lapTimes, this.formatTime(this.simLapMs / 1000)].slice(-5);
      this.simLapMs = 0;
      if (this.gameMode === 'evolution') {
        if (this.lap >= CAR_MODELS.length) {
          // Keep the final landscape visible while the finale plays.
          this.levelIndex = LEVELS.length - 1;
          this.startFireworks();
          return;
        }
        this.lap += 1;
        this.gateReward = this.getGateReward();
        this.evolveCar();
      } else {
        this.lap += 1;
      }
    }

    // Align the incoming landscape and transition zone directly onto the chosen branch
    // (left = -FORK_MAX_SPREAD, right = +FORK_MAX_SPREAD) so the branch continues
    // straight into its own landscape without ever merging back.
    const branchX = branch === 'right' ? FORK_MAX_SPREAD : -FORK_MAX_SPREAD;
    const outgoing = this.environment;
    const usePreloadedLeft =
      branch === 'left' &&
      this.preloadedLevelIndex === this.levelIndex &&
      !!this.preloadedEnvironment &&
      !!this.preloadedTransitionZone;
    const usePreloadedRight =
      branch === 'right' &&
      this.preloadedRightLevelIndex === this.levelIndex &&
      !!this.preloadedRightEnvironment &&
      !!this.preloadedRightTransitionZone;
    const reuseSharedSingleDest =
      branch === 'right' &&
      !usePreloadedRight &&
      this.preloadedLevelIndex === this.levelIndex &&
      !!this.preloadedEnvironment &&
      !!this.preloadedTransitionZone;
    let incoming: THREE.Group;
    let zone: THREE.Group;
    if (usePreloadedLeft || reuseSharedSingleDest) {
      incoming = this.preloadedEnvironment!;
      zone = this.preloadedTransitionZone!;
      incoming.position.x = branchX;
      zone.position.x = branchX;
      this.preloadedLevelIndex = null;
      this.preloadedEnvironment = null;
      this.preloadedTransitionZone = null;
      if (this.preloadCleanupTimer !== null) window.clearTimeout(this.preloadCleanupTimer);
      this.preloadCleanupTimer = window.setTimeout(() => {
        this.preloadCleanupTimer = null;
        if (!this.disposed) this.clearPreloadedTransition();
      }, 160);
    } else if (usePreloadedRight) {
      incoming = this.preloadedRightEnvironment!;
      zone = this.preloadedRightTransitionZone!;
      this.preloadedRightLevelIndex = null;
      this.preloadedRightEnvironment = null;
      this.preloadedRightTransitionZone = null;
      if (this.preloadCleanupTimer !== null) window.clearTimeout(this.preloadCleanupTimer);
      this.preloadCleanupTimer = window.setTimeout(() => {
        this.preloadCleanupTimer = null;
        if (!this.disposed) this.clearPreloadedTransition();
      }, 160);
    } else {
      this.clearPreloadedTransition();
      incoming = new THREE.Group();
      incoming.position.set(branchX, 0, -LANDSCAPE_TRANSITION_DISTANCE);
      this.createWorld(this.levelIndex, incoming, false, false);
      zone = this.createTransitionZone(fromTheme, toTheme);
      zone.position.set(branchX, 0, 0);
    }
    this.scene.add(incoming);
    this.scene.add(zone);
    this.transitionZone = zone;

    this.outgoingEnvironment = outgoing;
    this.incomingEnvironment = incoming;
    this.transitionStartZ = this.player.group.position.z;
    this.transitionProgress = 0;
    this.transitionFromTheme = fromTheme;
    this.transitionToTheme = toTheme;
    this.updateTransitionColors(0);
    this.updateTransitionLighting(0);
    this.transitionActive = true;
    this.emitHud(true);
  }

  private resetPlayer() {
    if (this.transitionActive) this.finishTransition();
    if (this.activeCircuit) {
      const startPt = circuitPointAt(this.activeCircuit, CIRCUIT_START_OFFSET_METERS, 0);
      this.player.group.position.copy(startPt.pos);
      this.player.heading = startPt.heading;
      this.prevCircuitS = CIRCUIT_START_OFFSET_METERS;
    } else {
      this.player.group.position.copy(roadPoint(720));
      this.player.heading = roadHeading(720);
    }
    this.player.speed = 0;
    this.player.group.rotation.y = this.player.heading;
    this.previousPlayerZ = 720;
    this.previousPlayerPosition.copy(this.player.group.position);
    this.puddleContact = false;
    this.iceContact = false;
    this.oilContact = null;
    this.rampContact = null;
    this.player.spinTimer = 0;
    this.player.hazardCooldown = 0;
    this.player.airHeight = 0;
    this.player.verticalSpeed = 0;
    this.boostActive = false;
    this.slipstreamActive = false;
    this.abilityActive = false;
    this.turboTimer = 0;
    this.miniTurboTimer = 0;
    this.driftHoldTime = 0;
    this.fovPunch = 0;
    this.edgeFlash = null;
    this.edgeFlashTimer = 0;
    this.resetCombo();
    this.ghostPowerTimer = 0;
    this.missileAmmo = 0;
    this.missileHits = 0;
    this.nearMissCount = 0;
    this.setPlayerGhostVisual(false);
    this.clearCombatEntities();
    this.resetCamera(this.mode === 'cockpit' ? 'chase' : this.mode);
    if (this.mode === 'cockpit') this.setCameraMode('chase');
  }

  restart() {
    this.runId += 1;
    if (this.transitionActive) this.finishTransition();
    this.clearPreloadedTransition();
    this.particles.forEach((particle) => {
      this.scene.remove(particle.mesh);
      if (!particle.sharedGeometry) particle.mesh.geometry.dispose();
      (particle.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
    this.clearSkidMarks();
    this.cameraShake = 0;
    const initialLevel = this.gameMode === 'evolution' ? 0 : this.startLevel;
    const initialCar = this.gameMode === 'evolution' ? 0 : this.startCar;
    const prevCarModelIndex = this.carModelIndex;
    this.lap = this.gameMode === 'race' ? 0 : 1;
    this.playerSectorMask = 0;
    this.evolutionGatesInLap = 0;
    this.simLapMs = 0;
    this.simGateMs = 0;
    this.simRunMs = 0;
    this.aiTurboTimers = [];
    this.aiTargetLane = [];
    this.aiGhostTimers = [];
    this.aiGhostVisuals = [];
    this.aiLapElapsedMs = [];
    this.aiBestLapMs = [];
    this.aiFinishTimeMs = [];
    this.playerBestLapMs = null;
    this.fastestLapMs = null;
    this.fastestLapHolder = null;
    this.frozenRunTimeMs = null;
    this.raceStandingsCache = [];
    this.lastGateTime = '00:00.000';
    this.lapTimes = [];
    this.timeRemaining = 45;
    this.gateReward = 45;
    this.carModelIndex = initialCar;
    this.playerMaxSpeed = CAR_MODELS[initialCar].maxSpeed;
    this.gameOver = false;
    this.finished = false;
    this.paused = false;
    this.notice = '';
    this.noticeTimer = 0;
    this.fireworkTimer = 0;
    this.fireworkCount = 0;
    this.collisionTimer = 0;
    this.clearActiveInputs();
    const canReuseWorld =
      this.levelIndex === initialLevel &&
      !this.transitionActive &&
      this.environment.children.length > 0 &&
      this.isCircuitMode() === (this.activeCircuit !== null);
    const canReusePlayer =
      !!this.player &&
      prevCarModelIndex === initialCar &&
      this.appliedCarColor === this.customCarColor &&
      this.appliedCarNumber === this.customCarNumber;

    this.levelIndex = initialLevel;
    setActiveRoadLevelIndex(initialLevel);
    this.transitionActive = false;
    this.transitionProgress = 0;
    this.outgoingEnvironment = null;
    this.incomingEnvironment = null;
    this.transitionZone = null;
    this.transitionFromTheme = null;
    this.transitionToTheme = null;

    this.ghostSamples = [];
    this.ghostRecordTimer = 0;
    this.raceCountdown = this.isCircuitMode() ? 2.4 : 0;
    this.lastStartLightStep = this.isCircuitMode() ? 4 : 0;
    this.racePosition = this.gameMode === 'race' ? RACE_AI_COUNT + 1 : 1;
    const savedRecord = this.gameMode === 'time_attack' ? loadTimeRecord(initialLevel, initialCar) : null;
    this.bestTimeMs = savedRecord?.bestMs ?? null;
    this.activeGhostTrack =
      this.gameMode === 'time_attack' && this.opponentGhost && this.opponentGhost.levelIndex === initialLevel
        ? this.opponentGhost.track
        : savedRecord?.ghost ?? [];
    if (this.ghostMesh) this.ghostMesh.visible = false;

    if (canReuseWorld) {
      for (const pu of this.roadPowerUps) {
        if (pu.environment === this.environment) {
          pu.collected = false;
          pu.respawnTimer = 0;
          pu.group.visible = true;
        }
      }
    } else {
      this.disposeEnvironment(this.environment);
      this.environment = new THREE.Group();
      this.createWorld(initialLevel, this.environment);
    }

    if (!canReusePlayer) {
      const oldCar = this.player;
      this.scene.remove(oldCar.group);
      disposeCar(oldCar);
      this.player = createDetailedCar(
        this.customCarColor ?? CAR_MODELS[initialCar].color,
        false,
        this.customCarNumber,
        initialCar,
      );
      this.appliedCarColor = this.customCarColor;
      this.appliedCarNumber = this.customCarNumber;
      this.scene.add(this.player.group);
    }
    this.resetCockpitLook();
    if (this.activeCircuit) {
      const startS =
        this.gameMode === 'race'
          ? (this.activeCircuit.totalLength - 46) % this.activeCircuit.totalLength
          : CIRCUIT_START_OFFSET_METERS;
      const startLane = this.gameMode === 'race' ? 3.1 : 0;
      const startPt = circuitPointAt(this.activeCircuit, startS, startLane);
      this.player.group.position.copy(startPt.pos);
      this.player.heading = startPt.heading;
      this.prevCircuitS = startS;
    } else {
      this.player.group.position.copy(roadPoint(720));
      this.player.heading = roadHeading(720);
    }
    this.player.group.rotation.y = this.player.heading;
    this.player.speed = 0;
    this.player.spinTimer = 0;
    this.player.collisionCooldown = 0;
    this.player.hazardCooldown = 0;
    this.player.airHeight = 0;
    this.player.verticalSpeed = 0;
    this.player.driftIntensity = 0;
    this.player.group.rotation.z = 0;
    this.player.exterior.visible = this.mode !== 'cockpit';
    this.player.cockpit.visible = this.mode === 'cockpit';
    this.applyBiomeLighting(LEVELS[this.levelIndex]);

    const aiCount = this.getActiveAiCount();
    if (canReusePlayer && this.aiCars.length === aiCount && this.aiModelIndex === this.carModelIndex) {
      this.aiCars.forEach((car, index) => {
        car.lane = AI_LANES[index % AI_LANES.length];
        if (this.activeCircuit) {
          if (this.gameMode === 'race') {
            const gridBack = [10, 22, 34, 46];
            const row = Math.floor(index / 2);
            const s = (this.activeCircuit.totalLength - gridBack[row]) % this.activeCircuit.totalLength;
            car.lane = index % 2 === 0 ? -3.1 : 3.1;
            this.aiCircuitS[index] = s;
            this.aiCircuitLap[index] = -1;
            const pt = circuitPointAt(this.activeCircuit, s, car.lane);
            car.group.position.copy(pt.pos);
            car.heading = pt.heading;
          } else {
            const s = ((index + 1) / (AI_CAR_COUNT + 1)) * this.activeCircuit.totalLength;
            this.aiCircuitS[index] = s;
            this.aiCircuitLap[index] = 0;
            const pt = circuitPointAt(this.activeCircuit, s, car.lane);
            car.group.position.copy(pt.pos);
            car.heading = pt.heading;
          }
        } else {
          const z = 680 - index * 70;
          car.group.position.copy(roadPoint(z, car.lane));
          car.heading = roadHeading(z);
        }
        car.previousPosition = car.group.position.clone();
        car.group.rotation.y = car.heading;
        car.group.rotation.z = 0;
        car.speed = this.gameMode === 'race' && this.raceCountdown > 0 ? 0 : this.getAiSpeed(index);
        car.aiTime = 0;
        car.collisionCooldown = 0;
        car.hazardCooldown = 0;
        car.spinTimer = 0;
        car.airHeight = 0;
        car.verticalSpeed = 0;
        car.group.visible = true;
      });
    } else {
      this.refreshAiCars(true);
    }
    this.previousPlayerZ = 720;
    this.previousPlayerPosition.copy(this.player.group.position);
    this.puddleContact = false;
    this.iceContact = false;
    this.oilContact = null;
    this.rampContact = null;
    this.boostCharge = 0;
    this.boostActive = false;
    this.slipstreamActive = false;
    this.abilityActive = false;
    this.turboTimer = 0;
    this.miniTurboTimer = 0;
    this.driftHoldTime = 0;
    this.fovPunch = 0;
    this.edgeFlash = null;
    this.edgeFlashTimer = 0;
    this.resetCombo();
    this.ghostPowerTimer = 0;
    this.missileAmmo = 0;
    this.missileHits = 0;
    this.nearMissCount = 0;
    this.setPlayerGhostVisual(false);
    this.clearCombatEntities();
    this.lastThrottleActive = false;
    this.lastUrgentSecond = 11;
    this.worldTime = 0;
    if (this.renderer.xr.isPresenting) {
      this.vrMenu.setVisible(false);
      this.setCameraMode('cockpit', false);
      if (this.player) {
        this.player.cockpit.visible = true;
        this.player.exterior.visible = false;
      }
    } else {
      this.resetCamera(this.mode === 'cockpit' ? 'chase' : this.mode);
    }
    this.syncVrLaserTargets();
    this.clock.getDelta();
    this.emitHud(true);
    this.schedulePreload();
  }

  private syncVrLaserTargets() {
    if (!this.vrLaserSystem) return;
    if (this.renderer.xr.isPresenting && this.started && this.gameMode === 'time_attack' && this.activeCircuit) {
      this.vrLaserSystem.spawnForCircuit(this.activeCircuit);
      this.prevVrLaserFirePressed = false;
      this.vrLaserRecoil = 0;
      this.vrLaserFlashTimer = 0;
      this.notice = 'PISTOLA LASER PRONTA! 30 BERSAGLI (+10 PT)';
      this.noticeTimer = 3.2;
    } else {
      this.vrLaserSystem.clear();
      this.vrMenu.setLaserPistolMode(false);
    }
  }

  private fireVrLaserPistol() {
    if (!this.vrLaserSystem.hasTargets()) return;
    if (!this.vrMenu.getRightPistolWorldRay(this.vrRayOrigin, this.vrRayDir)) return;
    this.audio.ensureAudio();
    this.audio.playLaserShotSound();
    this.vrLaserRecoil = 1;
    this.vrLaserFlashTimer = 0.06;
    const res = this.vrLaserSystem.fireShot(this.vrRayOrigin, this.vrRayDir);
    if (res.hit) {
      this.audio.playTargetHitSound(res.hitCount);
      this.vrMenu.pulseRightHaptic(0.85, 55);
      this.notice =
        res.hitCount >= res.totalCount
          ? `TUTTI I ${res.totalCount} BERSAGLI! ${res.score} PT!`
          : `+10 PT · BERSAGLI ${res.hitCount}/${res.totalCount} (${res.score} PT)`;
      this.noticeTimer = 1.6;
    } else {
      this.vrMenu.pulseRightHaptic(0.28, 22);
    }
  }

  private readVRControllerInput() {
    const session = this.renderer.xr.getSession();
    if (!session) return null;
    let throttle = 0;
    let brake = 0;
    let steer = 0;
    let handbrake = false;
    let boost = false;
    let firePressed = false;
    let recenterPressed = false;
    let pausePressed = false;

    const isLaserTimeAttack =
      this.gameMode === 'time_attack' &&
      this.started &&
      !this.paused &&
      !this.gameOver &&
      !this.finished;
    let laserFirePressed = false;

    for (const source of session.inputSources) {
      const gp = source.gamepad;
      if (!gp) continue;
      if (source.handedness === 'right') {
        const trigger = gp.buttons[0]?.value ?? 0;
        if (isLaserTimeAttack) {
          if (trigger > 0.45 || gp.buttons[0]?.pressed) laserFirePressed = true;
        } else if (trigger > 0.06) {
          throttle = Math.max(throttle, clamp(trigger, 0, 1));
        }
        if (gp.buttons[1]?.pressed || gp.buttons[4]?.pressed) boost = true; // Grip or A -> Boost
        if (gp.buttons[5]?.pressed) firePressed = true; // B -> Fire missile
        if (gp.buttons[3]?.pressed) recenterPressed = true; // Right stick click -> Recenter VR
      } else if (source.handedness === 'left') {
        const trigger = gp.buttons[0]?.value ?? 0;
        if (trigger > 0.06) brake = Math.max(brake, clamp(trigger, 0, 1));
        // Meta Quest Touch thumbstick is axes[2]/axes[3], fallback to axes[0]/axes[1]
        const rawX = Math.abs(gp.axes[2] ?? 0) > Math.abs(gp.axes[0] ?? 0) ? (gp.axes[2] ?? 0) : (gp.axes[0] ?? 0);
        if (Math.abs(rawX) > 0.14) steer = -clamp(rawX, -1, 1);
        if (isLaserTimeAttack) {
          const rawY = Math.abs(gp.axes[3] ?? 0) > Math.abs(gp.axes[1] ?? 0) ? (gp.axes[3] ?? 0) : (gp.axes[1] ?? 0);
          if (rawY < -0.14) throttle = Math.max(throttle, clamp(-rawY, 0, 1));
          else if (rawY > 0.25) brake = Math.max(brake, clamp((rawY - 0.15) / 0.85, 0, 1));
        }
        if (gp.buttons[1]?.pressed || gp.buttons[4]?.pressed) handbrake = true; // Left grip or X -> Handbrake
        if (gp.buttons[5]?.pressed) pausePressed = true; // Y -> Pause / Resume in VR
        if (gp.buttons[3]?.pressed) recenterPressed = true; // Left stick click -> Recenter VR
      }
    }

    if (pausePressed && !this.prevVrPausePressed && this.started && !this.gameOver && !this.finished) {
      this.togglePause();
    }
    if (isLaserTimeAttack && laserFirePressed && !this.prevVrLaserFirePressed) {
      this.fireVrLaserPistol();
    }
    if (firePressed && !this.prevVrFirePressed && this.started && !this.paused && !this.gameOver && !this.finished) {
      this.fireMissile();
    }
    if (recenterPressed && !this.prevVrRecenterPressed) {
      this.recenterVR();
    }
    this.prevVrPausePressed = pausePressed;
    this.prevVrLaserFirePressed = laserFirePressed;
    this.prevVrFirePressed = firePressed;
    this.prevVrRecenterPressed = recenterPressed;
    return { throttle, brake, steer, handbrake, boost };
  }

  private readGamepadInput() {
    const vrInput = this.renderer.xr.isPresenting ? this.readVRControllerInput() : null;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads.find((item) => item && item.connected);
    this.gamepadConnected = !!pad || !!vrInput;
    if (!pad) {
      this.prevPadButtons = [];
      this.padCameraX = 0;
      this.padCameraY = 0;
      return vrInput ?? { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
    }

    const pressed = (idx: number) => !!pad.buttons[idx]?.pressed;
    const justPressed = (idx: number) => pressed(idx) && !this.prevPadButtons[idx];
    const anyPressed = pad.buttons.some((b) => b?.pressed);
    if (anyPressed) this.audio.ensureAudio();

    // Edge-triggered controller actions during active gameplay.
    if (this.started && !this.gameOver && !this.finished) {
      if (justPressed(3)) this.cycleCamera(); // Y -> Cycle Camera
      if (justPressed(11)) {
        // R3 -> Recenter camera
        if (this.mode === 'cockpit') this.resetCockpitLook();
        else this.resetCamera(this.mode);
      }
      if (justPressed(12) && this.gameMode !== 'evolution') this.advanceLevel(false); // D-Pad Up -> Next landscape
      if (justPressed(13)) this.cycleMusicTrack(); // D-Pad Down -> Next music track
      if (justPressed(8)) this.resetPlayer(); // Select/Back -> Reset car
      if (justPressed(9)) this.togglePause(); // Start -> Pause
      if (justPressed(10) || (justPressed(2) && this.missileAmmo > 0)) this.fireMissile(); // L3 or X with ammo -> Fire missile
    }

    const rawSteer = pad.axes[0] ?? 0;
    const axisSteer = Math.abs(rawSteer) > 0.14 ? -clamp(rawSteer, -1, 1) : 0;
    const dpadLeft = pressed(14) ? 1 : 0;
    const dpadRight = pressed(15) ? 1 : 0;
    const steer = axisSteer !== 0 ? axisSteer : dpadLeft - dpadRight;

    const rawCamX = pad.axes[2] ?? 0;
    const rawCamY = pad.axes[3] ?? 0;
    this.padCameraX = Math.abs(rawCamX) > 0.16 ? rawCamX : 0;
    this.padCameraY = Math.abs(rawCamY) > 0.16 ? rawCamY : 0;

    const rt = pad.buttons[7]?.value ?? 0;
    const lt = pad.buttons[6]?.value ?? 0;
    const throttle = Math.max(vrInput?.throttle ?? 0, rt > 0.08 ? clamp(rt, 0, 1) : pressed(0) ? 1 : 0);
    const brake = Math.max(vrInput?.brake ?? 0, lt > 0.08 ? clamp(lt, 0, 1) : pressed(1) ? 1 : 0);
    const handbrake = (vrInput?.handbrake ?? false) || pressed(2) || pressed(5); // X or RB
    const boost = (vrInput?.boost ?? false) || pressed(4); // LB
    const finalSteer = vrInput && Math.abs(vrInput.steer) > 0.01 ? vrInput.steer : steer;

    this.prevPadButtons = pad.buttons.map((b) => !!b?.pressed);
    return { throttle, brake, steer: finalSteer, handbrake, boost };
  }

  private updateGhost(dt: number) {
    if (this.gameMode !== 'time_attack' || !this.started || this.raceCountdown > 0) {
      if (this.ghostMesh) this.ghostMesh.visible = false;
      return;
    }
    const elapsed = this.simLapMs / 1000;
    this.ghostRecordTimer += dt;
    if (this.ghostRecordTimer >= 0.1 && this.ghostSamples.length < 1800) {
      this.ghostRecordTimer = 0;
      const pos = this.player.group.position;
      this.ghostSamples.push([
        Math.round(elapsed * 100) / 100,
        Math.round(pos.x * 100) / 100,
        Math.round(pos.z * 100) / 100,
        Math.round(this.player.heading * 1000) / 1000,
      ]);
    }
    if (!this.ghostMesh || this.activeGhostTrack.length < 2) {
      if (this.ghostMesh) this.ghostMesh.visible = false;
      return;
    }
    const track = this.activeGhostTrack;
    let idx = 0;
    while (idx < track.length - 2 && track[idx + 1][0] < elapsed) {
      idx += 1;
    }
    const a = track[idx];
    const b = track[Math.min(track.length - 1, idx + 1)];
    const span = Math.max(0.001, b[0] - a[0]);
    const t = clamp((elapsed - a[0]) / span, 0, 1);
    const gx = THREE.MathUtils.lerp(a[1], b[1], t);
    const gz = THREE.MathUtils.lerp(a[2], b[2], t);
    const gh = lerpAngle(a[3], b[3], t);
    this.ghostMesh.visible = true;
    this.ghostMesh.position.set(gx, this.getTrackGroundY(gx, gz), gz);
    this.ghostMesh.rotation.y = gh;
  }

  private updatePlayer(dt: number) {
    const car = this.player;
    if (this.earthWarpTimer > 0) {
      this.earthWarpTimer += dt;
      const t = clamp(this.earthWarpTimer / this.earthWarpDuration, 0, 1);
      const ease = t * t * (1.8 - 0.8 * t);
      const prevPos = car.group.position.clone();
      car.group.position.lerpVectors(this.earthWarpStartPos, this.earthWarpEndPos, ease);
      car.group.position.y += Math.sin(t * Math.PI) * 12;
      const vel = car.group.position.clone().sub(prevPos);
      const horiz = Math.hypot(vel.x, vel.z) || 1;
      car.heading = Math.atan2(-vel.x, -vel.z);
      car.group.rotation.order = 'YXZ';
      car.group.rotation.y = car.heading;
      car.group.rotation.x = clamp(Math.atan2(vel.y, horiz), -0.35, 0.75);
      car.group.rotation.z = 0;
      car.exterior.rotation.set(0, 0, 0);
      car.speed = (this.playerMaxSpeed / 3.6) * (1.45 + t * 0.75);
      this.turboTimer = 0.5;
      this.boostActive = true;
      this.fovPunch = 12 * t;
      if (t > 0.84 && this.edgeFlash !== 'cyan') {
        this.edgeFlash = 'cyan';
        this.edgeFlashTimer = 0.55;
        this.edgeFlashId += 1;
      }
      if (Math.random() < 0.7) {
        this.spawnBoostFlame(car.group.position.clone(), car.heading);
      }
      if (t >= 1) {
        this.earthWarpTimer = 0;
        this.fovPunch = 0;
        const targetLevel = this.earthWarpTargetLevel;
        this.startGame({
          gameMode: 'race',
          startLevel: targetLevel,
          startCar: this.carModelIndex,
          carColor: this.customCarColor,
          carNumber: this.customCarNumber,
          raceLaps: this.raceTotalLaps,
          raceDifficulty: this.raceDifficulty,
        });
        this.notice = `🌍 ATTERRAGGIO SULLA TERRA · GRAN PREMIO ${LEVELS[targetLevel].name}!`;
        this.noticeTimer = 3.2;
      } else {
        this.player.exterior.visible = true;
        this.player.cockpit.visible = false;
      }
      return;
    }
    this.previousPlayerPosition.copy(car.group.position);
    car.collisionCooldown = Math.max(0, car.collisionCooldown - dt);
    car.hazardCooldown = Math.max(0, car.hazardCooldown - dt);
    if (car.spinTimer > 0) {
      car.spinTimer = Math.max(0, car.spinTimer - dt);
      car.heading += car.spinDirection * dt * 7 * Math.min(1, car.spinTimer * 2);
      car.speed *= Math.pow(0.985, dt * 60);
      car.group.rotation.z = Math.sin(this.worldTime * 18) * 0.06;
    } else {
      car.group.rotation.z = 0;
    }
    const pad = this.readGamepadInput();
    const holdingGrid = this.raceCountdown > 0;
    const keyBrake = !holdingGrid && (this.keys.KeyS || this.keys.ArrowDown || this.virtualControls.brake);
    const autoGas = !holdingGrid && this.autoAccel && !keyBrake && pad.brake < 0.05;
    const keyAccel = !holdingGrid && (this.keys.KeyW || this.keys.ArrowUp || this.virtualControls.accelerate || autoGas);
    const throttleAmount = holdingGrid ? 0 : keyAccel ? 1 : pad.throttle;
    const brakeAmount = holdingGrid ? 0 : keyBrake ? 1 : pad.brake;
    const accelerate = throttleAmount > 0.05;
    const brake = brakeAmount > 0.05;
    this.lastThrottleActive = holdingGrid ? !!(this.keys.KeyW || this.keys.ArrowUp || this.virtualControls.accelerate || pad.throttle > 0.05) : accelerate;
    const left = !holdingGrid && (this.keys.KeyA || this.keys.ArrowLeft || this.virtualControls.left);
    const right = !holdingGrid && (this.keys.KeyD || this.keys.ArrowRight || this.virtualControls.right);
    const handbrake = !holdingGrid && (this.keys.Space || this.virtualControls.handbrake || pad.handbrake);
    const boostKey = !holdingGrid && (this.keys.ShiftLeft || this.keys.ShiftRight || this.virtualControls.boost || pad.boost);

    const biome = LEVELS[this.levelIndex].physics;
    const isAgilityCar = this.carModelIndex === 0;
    const isSlipstreamCar = this.carModelIndex === 1;
    const isSuvCar = this.carModelIndex === 2;
    const isCabrioCar = this.carModelIndex === 3;
    const isSportCar = this.carModelIndex === 4;
    const isF1Car = this.carModelIndex === 5;
    const airborne = car.airHeight > 0.05 || car.verticalSpeed > 0;

    const keySteer = (left ? 1 : 0) - (right ? 1 : 0);
    const steering = car.spinTimer > 0 ? 0 : keySteer !== 0 ? keySteer : pad.steer;
    const baseMaxSpeed = this.playerMaxSpeed / 3.6;
    const speedRatioPre = clamp(Math.abs(car.speed) / Math.max(1, baseMaxSpeed), 0, 1);

    // Effective grip combines biome surface, F1 aerodynamic downforce, and ice patches.
    const effectiveGrip = clamp(
      biome.grip + (isF1Car ? speedRatioPre * 0.36 : 0) - (this.iceContact ? 0.32 : 0),
      0.24,
      1.28,
    );

    // Ability: Berlina Slipstream (drafting behind AI cars along heading vector).
    let inSlipstream = false;
    if (isSlipstreamCar && car.speed > 14 && !airborne) {
      const fwdX = -Math.sin(car.heading);
      const fwdZ = -Math.cos(car.heading);
      const rightX = Math.cos(car.heading);
      const rightZ = -Math.sin(car.heading);
      for (const aiCar of this.aiCars) {
        const dx = aiCar.group.position.x - car.group.position.x;
        const dz = aiCar.group.position.z - car.group.position.z;
        const aheadDist = dx * fwdX + dz * fwdZ;
        const latDist = Math.abs(dx * rightX + dz * rightZ);
        if (aheadDist > 4 && aheadDist < 28 && latDist < 2.8) {
          inSlipstream = true;
          break;
        }
      }
    }
    this.slipstreamActive = inSlipstream;

    // Ability: Boost / ERS management for Cabrio, Sportiva, and Formula 1.
    const canUseShiftBoost = isCabrioCar || isSportCar || isF1Car;
    if (isF1Car) {
      const recharge = brake || car.driftIntensity > 0.2 ? 24 : 11;
      if (!boostKey) this.boostCharge = clamp(this.boostCharge + recharge * dt, 0, 100);
    }
    if (this.miniTurboTimer > 0) this.miniTurboTimer = Math.max(0, this.miniTurboTimer - dt);
    if (this.edgeFlashTimer > 0) {
      this.edgeFlashTimer = Math.max(0, this.edgeFlashTimer - dt);
      if (this.edgeFlashTimer === 0) this.edgeFlash = null;
    }

    const wantsBoost =
      (canUseShiftBoost && boostKey && this.boostCharge > 2 && accelerate && !airborne) ||
      this.turboTimer > 0 ||
      this.miniTurboTimer > 0;
    this.boostActive = wantsBoost;
    if (this.boostActive && this.turboTimer <= 0 && this.miniTurboTimer <= 0) {
      const drainRate = isF1Car ? 30 : 38;
      this.boostCharge = Math.max(0, this.boostCharge - drainRate * dt);
    }

    // Dynamic brake lights & exhaust boost glow
    const brakingNow = brake || handbrake;
    if (car.brakeLightMaterial) {
      car.brakeLightMaterial.emissiveIntensity = brakingNow ? 5.2 : 1.9;
    }
    if (car.brakeGlowLight) {
      car.brakeGlowLight.intensity = brakingNow ? 9.5 : 2.2;
    }
    if (car.boostGlowLight) {
      car.boostGlowLight.intensity =
        this.turboTimer > 0 ? 24 : this.miniTurboTimer > 0 ? 20 : this.boostActive ? 18 : this.slipstreamActive ? 6 : 0;
      car.boostGlowLight.color.setHex(
        this.turboTimer > 0 ? 0x00e5ff : this.miniTurboTimer > 0 ? 0xffd166 : this.carModelIndex === 5 ? 0x5ce1e6 : 0xff7733,
      );
    }

    const boostSpeedMult =
      this.turboTimer > 0
        ? 1.38
        : this.boostActive
          ? isCabrioCar
            ? 1.2
            : 1.16
          : this.miniTurboTimer > 0
            ? 1.14
            : inSlipstream
              ? 1.14
              : 1;
    const comboSpeedMult = 1 + (this.getComboMultiplier() - 1) * 0.025;
    const maxSpeed = baseMaxSpeed * boostSpeedMult * comboSpeedMult;
    const prevDriftAbs = Math.abs(car.driftAngle);
    const isHandbrakeDrift = handbrake && steering !== 0 && car.speed > 7 && !airborne;

    if (accelerate && !airborne) {
      const accelBonus =
        this.turboTimer > 0 ? 22 : this.miniTurboTimer > 0 ? 15 : this.boostActive ? 14 : inSlipstream ? 6 : 0;
      car.speed += (22 + this.carModelIndex * 2 + accelBonus) * throttleAmount * dt;
    }
    if (brake && !airborne) {
      car.speed -= (18 + effectiveGrip * 9) * brakeAmount * dt;
    }
    if (!airborne && Math.abs(car.speed) > 1) {
      // Natural slope gravity: climbs add subtle load, descents add slight momentum.
      const slopePitch = this.activeCircuit
        ? projectOntoCircuit(this.activeCircuit, car.group.position.x, car.group.position.z, this.prevCircuitS).pitch
        : roadSlopePitch(car.group.position.z);
      car.speed -= Math.sin(slopePitch) * 6.5 * biome.gravity * dt;
    }
    const baseDrag = airborne ? 0.998 : handbrake ? (isHandbrakeDrift ? 0.99 : 0.945 + (1 - effectiveGrip) * 0.03) : 0.992;
    car.speed *= Math.pow(baseDrag, dt * 60);
    const offroad = this.getTrackOffroadDist(car.group.position.x, car.group.position.z, this.prevCircuitS) > 1;
    if (offroad && !airborne && !isSuvCar) {
      car.speed *= Math.pow(biome.offroadDrag, dt * 60);
    }
    car.speed = clamp(car.speed, -8, offroad && !isSuvCar ? Math.min(24, maxSpeed) : maxSpeed);

    const speedRatio = clamp(Math.abs(car.speed) / Math.max(1, baseMaxSpeed), 0, 1);
    if (Math.abs(car.speed) > 0.5 && steering !== 0) {
      const agilityMult = isAgilityCar ? 1.15 : 1;
      const airControl = airborne ? 0.25 : 1;
      const driftTurnBoost = isHandbrakeDrift ? 1.35 : 1 + car.driftIntensity * 0.2;
      car.heading += steering * dt * (1.1 + Math.abs(car.speed) * 0.025) * driftTurnBoost * agilityMult * airControl * Math.sign(car.speed);
    }

    let targetDrift = 0;
    if (!airborne) {
      if (isHandbrakeDrift) {
        targetDrift = steering * clamp(0.26 + speedRatio * 0.34 + (1 - effectiveGrip) * 0.22, 0.26, 0.65);
      } else if (steering !== 0 && car.speed > 10 && (speedRatio > 0.65 || effectiveGrip < 0.7)) {
        const slipThreshold = effectiveGrip < 0.7 ? 0.25 : 0.65;
        const lowGripSlide = Math.max(0, 1 - effectiveGrip) * 0.48;
        targetDrift = steering * (Math.max(0, speedRatio - slipThreshold) * 0.45 + lowGripSlide * speedRatio);
      }
    }
    const driftLerp = targetDrift !== 0 ? 6.0 : 2.2 + effectiveGrip * 3.0;
    car.driftAngle = THREE.MathUtils.lerp(car.driftAngle, targetDrift, Math.min(1, dt * driftLerp));
    if (Math.abs(car.driftAngle) < 0.005) car.driftAngle = 0;
    car.driftIntensity =
      !airborne && car.speed > 7 ? clamp((Math.abs(car.driftAngle) - 0.08) / 0.32, 0, 1) : 0;

    if (car.driftIntensity > 0.25 && !airborne && !offroad && car.spinTimer <= 0) {
      this.driftHoldTime += dt;
    } else if (offroad || airborne || car.spinTimer > 0) {
      this.driftHoldTime = 0;
    }

    // Ability: Cabrio Drift Turbo charging.
    if (isCabrioCar && car.driftIntensity > 0.22 && !airborne) {
      this.boostCharge = clamp(this.boostCharge + dt * 44 * car.driftIntensity, 0, 100);
    }

    // Track whether the current vehicle's unique ability is actively engaged.
    this.abilityActive =
      (isAgilityCar && (Math.abs(steering) > 0 && speedRatio > 0.4 || car.spinTimer > 0)) ||
      inSlipstream ||
      (isSuvCar && (offroad || this.puddleContact)) ||
      (isCabrioCar && (car.driftIntensity > 0.22 || this.boostActive)) ||
      (isSportCar && this.boostActive) ||
      (isF1Car && (this.boostActive || speedRatio > 0.75));

    // Combo decay & continuous chain sustain during slipstream or sustained drift.
    if (this.comboCount > 0) {
      if (inSlipstream || (car.driftIntensity > 0.3 && !airborne && !offroad)) {
        this.comboTimer = Math.max(this.comboTimer, 3.2);
      } else {
        this.comboTimer = Math.max(0, this.comboTimer - dt);
        if (this.comboTimer === 0) this.resetCombo();
      }
    }
    if (inSlipstream) {
      this.comboSlipTick += dt;
      if (this.comboSlipTick >= 1.7) {
        this.comboSlipTick = 0;
        this.registerComboAction('SCIA', 0.4);
      }
    } else {
      this.comboSlipTick = 0;
    }
    if (car.driftIntensity > 0.35 && !airborne && !offroad && car.spinTimer <= 0) {
      this.comboDriftTick += dt;
      if (this.comboDriftTick >= 1.6) {
        this.comboDriftTick = 0;
        this.registerComboAction('DRIFT', 0.4);
      }
    } else {
      this.comboDriftTick = 0;
    }

    // Clear Mini-Turbo when cleanly releasing a sustained drift.
    if (!handbrake && this.driftHoldTime >= 0.42 && prevDriftAbs > 0.2 && accelerate && !offroad && !airborne) {
      this.miniTurboTimer = clamp(0.65 + this.driftHoldTime * 0.35, 0.65, 1.15);
      car.speed = Math.min(maxSpeed * 1.12, car.speed + (isCabrioCar ? 7.5 : 5.5));
      this.driftHoldTime = 0;
      const bonus = this.registerComboAction('DRIFT TURBO', 0.6);
      this.notice = bonus > 0 ? `🔥 MINI-TURBO ×${this.getComboMultiplier()} · +${bonus.toFixed(1)}s!` : '🔥 MINI-TURBO!';
      this.noticeTimer = 0.95;
      this.audio.playBoostSound();
      this.triggerImpactFeedback('turbo', 0.14, 3.0, 0.62, 0.2);
    } else if (!handbrake && car.driftIntensity < 0.12) {
      this.driftHoldTime = 0;
    }

    const maxSteerVisual = clamp(0.42 - Math.abs(car.speed) * 0.004, 0.16, 0.42);
    const visualSteer = car.driftIntensity > 0.25 && steering === 0
      ? -Math.sign(car.driftAngle) * 0.22
      : steering * maxSteerVisual;
    car.steerAngle = THREE.MathUtils.lerp(car.steerAngle, visualSteer, Math.min(1, dt * 12));
    car.frontWheelPivots.forEach((pivot) => {
      pivot.rotation.y = car.steerAngle;
    });
    if (car.steeringWheel) {
      car.steeringWheel.rotation.z = car.steerAngle * 2.2;
    }

    const accel = (car.speed - car.previousSpeed) / Math.max(dt, 0.001);
    car.previousSpeed = car.speed;
    const targetPitch = airborne ? 0 : clamp(accel * 0.0018, -0.04, 0.04);
    const targetRoll = airborne ? 0 : -(steering * speedRatio * 0.055 + car.driftAngle * 0.09);
    const suspensionBlend = Math.min(1, dt * 8);
    car.pitchAngle = THREE.MathUtils.lerp(car.pitchAngle, targetPitch, suspensionBlend);
    car.rollAngle = THREE.MathUtils.lerp(car.rollAngle, targetRoll, suspensionBlend);
    car.exterior.rotation.x = car.pitchAngle;
    car.exterior.rotation.z = car.rollAngle + this.rampStuntRoll;

    car.group.rotation.y = car.heading;
    const travelHeading = car.heading - car.driftAngle * 0.72;
    this._fwdVec.set(0, 0, -1).applyAxisAngle(yAxis, travelHeading);
    car.group.position.addScaledVector(this._fwdVec, car.speed * dt);

    // Biome crosswind gusts (Desert, Mountain, Antarctica, Mars) perpendicular to car heading.
    if (biome.crosswind > 0 && Math.abs(car.speed) > 6) {
      const windResist = isF1Car ? 0.55 : isSuvCar ? 0.7 : 1;
      const gust = Math.sin(this.worldTime * 0.65) * Math.cos(this.worldTime * 0.27);
      const windForce = gust * biome.crosswind * speedRatio * windResist * dt * 1.1;
      car.group.position.x += Math.cos(car.heading) * windForce;
      car.group.position.z -= Math.sin(car.heading) * windForce;
    }

    // Vertical physics for low-gravity & ramp jumps.
    if (car.airHeight > 0 || car.verticalSpeed > 0) {
      car.verticalSpeed -= 22 * biome.gravity * dt;
      car.airHeight += car.verticalSpeed * dt;
      if (this.rampStuntRoll > 0) {
        this.rampStuntRoll += dt * 7.2;
        if (this.rampStuntRoll >= Math.PI * 2) this.rampStuntRoll = 0;
      }
      if (car.airHeight <= 0) {
        car.airHeight = 0;
        this.rampStuntRoll = 0;
        const impact = Math.min(1, Math.abs(car.verticalSpeed) / 14);
        car.verticalSpeed = 0;
        this.cameraShake = Math.min(1, this.cameraShake + 0.14 + impact * 0.16);
        this.audio.playLandingSound(impact);
      }
    } else {
      this.rampStuntRoll = 0;
    }

    if (this.activeCircuit) {
      // Keep car within the expanded F1 circuit arena.
      const maxArena = 700;
      if (Math.abs(car.group.position.x) > maxArena) {
        car.group.position.x = clamp(car.group.position.x, -maxArena, maxArena);
        car.speed *= 0.6;
      }
      if (Math.abs(car.group.position.z) > maxArena) {
        car.group.position.z = clamp(car.group.position.z, -maxArena, maxArena);
        car.speed *= 0.6;
      }

      // Physical circuit guardrails on City & Mountain circuits: block outward exits,
      // but allow re-entry if the car jumped over the guardrail from a ramp.
      const currentDetail = LEVELS[this.levelIndex].detail;
      if ((currentDetail === 'city' || currentDetail === 'mountain') && car.airHeight < 1.2) {
        const railLimit = this.activeCircuit.halfWidth + 0.15;
        const proj = projectOntoCircuit(this.activeCircuit, car.group.position.x, car.group.position.z, this.prevCircuitS);
        const absOff = Math.abs(proj.lateralOffset);
        if (absOff > railLimit && absOff < railLimit + 8) {
          const prevProj = projectOntoCircuit(
            this.activeCircuit,
            this.previousPlayerPosition.x,
            this.previousPlayerPosition.z,
            this.prevCircuitS,
          );
          const prevAbsOff = Math.abs(prevProj.lateralOffset);
          if (prevAbsOff <= railLimit + 0.6 || absOff > prevAbsOff) {
            const clampedPt = circuitPointAt(
              this.activeCircuit,
              proj.s,
              Math.sign(proj.lateralOffset) * railLimit,
            );
            car.group.position.x = clampedPt.pos.x;
            car.group.position.z = clampedPt.pos.z;
            if (car.collisionCooldown <= 0 && Math.abs(car.speed) > 4) {
              car.speed *= 0.88;
              car.collisionCooldown = 0.35;
              this.collisionTimer = 0.35;
              this.cameraShake = Math.min(1, this.cameraShake + 0.22);
              this.audio.playCollisionSound();
              this.spawnCollisionParticles(car.group.position.clone());
            }
          }
        }
      }
    } else {
      const centerX = roadCenterX(car.group.position.z);
      const maxLateral = forkSpread(car.group.position.z) + 85;
      car.group.position.x = clamp(car.group.position.x, centerX - maxLateral, centerX + maxLateral);
      if (Math.abs(car.group.position.x - centerX) >= maxLateral) car.speed *= 0.5;

      // Physical highway guardrails on City & Mountain winding/elevated stretches.
      // Allow re-entry if the car jumped over the guardrail from a ramp.
      const currentDetail = LEVELS[this.levelIndex].detail;
      if (
        (currentDetail === 'city' || currentDetail === 'mountain') &&
        car.group.position.z >= 148 &&
        car.group.position.z <= 736 &&
        car.airHeight < 1.2
      ) {
        const railLimit = ROAD_HALF_WIDTH + 0.15;
        const offsetX = car.group.position.x - centerX;
        const prevCenterX = roadCenterX(this.previousPlayerPosition.z);
        const prevOffsetX = this.previousPlayerPosition.x - prevCenterX;
        if (
          Math.abs(offsetX) > railLimit &&
          (Math.abs(prevOffsetX) <= railLimit + 0.6 || Math.abs(offsetX) > Math.abs(prevOffsetX))
        ) {
          car.group.position.x = centerX + Math.sign(offsetX) * railLimit;
          if (car.collisionCooldown <= 0 && Math.abs(car.speed) > 4) {
            car.speed *= 0.88;
            car.collisionCooldown = 0.35;
            this.collisionTimer = 0.35;
            this.cameraShake = Math.min(1, this.cameraShake + 0.22);
            this.audio.playCollisionSound();
            this.spawnCollisionParticles(car.group.position.clone());
          }
        }
      }

      // Physical collision with the yellow split-nose crash cushion at z = 60.
      if (Math.abs(car.group.position.z - 60) < 2.2 && car.airHeight < 1.1) {
        const noseOffset = car.group.position.x - centerX;
        if (Math.abs(noseOffset) < 2.15) {
          const pushSide = noseOffset >= 0 ? 1 : -1;
          car.group.position.x = centerX + pushSide * 2.25;
          if (car.collisionCooldown <= 0) {
            car.speed *= 0.72;
            car.collisionCooldown = 0.45;
            this.collisionTimer = 0.45;
            this.cameraShake = Math.min(1, this.cameraShake + 0.32);
            this.audio.playCollisionSound();
            this.spawnCollisionParticles(car.group.position.clone());
          }
        }
      }

      // Physical bumper collision with the central Y-fork divider island.
      const islandHalf = forkIslandHalfWidth(car.group.position.z);
      if (islandHalf > 0.7 && car.airHeight < 1.2) {
        const offsetFromCenter = car.group.position.x - centerX;
        const minClearance = islandHalf + 0.9;
        if (Math.abs(offsetFromCenter) < minClearance) {
          const pushSide = offsetFromCenter >= 0 ? 1 : -1;
          car.group.position.x = centerX + pushSide * minClearance;
          if (car.collisionCooldown <= 0) {
            car.speed *= 0.82;
            car.collisionCooldown = 0.45;
            this.collisionTimer = 0.45;
            this.cameraShake = Math.min(1, this.cameraShake + 0.28);
            this.audio.playCollisionSound();
            this.spawnCollisionParticles(car.group.position.clone());
          }
        }
      }
    }

    // Emit boost/ERS exhaust flames & sparks when boost is active.
    this.fxTimer = Math.max(0, this.fxTimer - dt);
    if (this.boostActive && this.fxTimer <= 0) {
      this.fxTimer = 0.032;
      car.group.updateMatrixWorld(true);
      for (const side of [-0.42, 0.42]) {
        const exhaustWorld = car.group.localToWorld(
          new THREE.Vector3(side, 0.42, car.rearWheelZ + 0.85),
        );
        this.spawnBoostFlame(exhaustWorld, travelHeading);
      }
    }

    // Emit rear tire skidmarks and smoke when drifting, braking hard, or spinning.
    const sliding = !airborne && (car.driftIntensity > 0.15 || car.spinTimer > 0 || (handbrake && Math.abs(car.speed) > 10));
    this.skidMarkTimer = Math.max(0, this.skidMarkTimer - dt);
    this.smokeTimer = Math.max(0, this.smokeTimer - dt);
    if (sliding && !offroad) {
      car.group.updateMatrixWorld(true);
      if (this.skidMarkTimer <= 0) {
        this.skidMarkTimer = 0.028;
        for (const side of [-1, 1]) {
          const rearWheelWorld = car.group.localToWorld(
            new THREE.Vector3(side * car.rearWheelTrackX, 0.045, car.rearWheelZ),
          );
          rearWheelWorld.y = this.getTrackGroundY(rearWheelWorld.x, rearWheelWorld.z, this.prevCircuitS) + 0.015;
          this.addSkidMark(rearWheelWorld, travelHeading);
        }
      }
      if (this.smokeTimer <= 0 && (car.driftIntensity > 0.2 || car.spinTimer > 0)) {
        this.smokeTimer = 0.045;
        for (const side of [-1, 1]) {
          const rearWheelWorld = car.group.localToWorld(
            new THREE.Vector3(side * car.rearWheelTrackX, 0.15, car.rearWheelZ),
          );
          this.spawnTireSmoke(rearWheelWorld, travelHeading);
        }
      }
    }

    if (this.activeCircuit) {
      this.alignCarToGround(car, dt, this.prevCircuitS);
      const proj = projectOntoCircuit(this.activeCircuit, car.group.position.x, car.group.position.z, this.prevCircuitS);
      const len = this.activeCircuit.totalLength;
      if (proj.s >= len * 0.3 && proj.s < len * 0.65 && (this.playerSectorMask & 1) === 0) {
        this.playerSectorMask |= 1;
      } else if (proj.s >= len * 0.65 && (this.playerSectorMask & 1) !== 0 && (this.playerSectorMask & 2) === 0) {
        this.playerSectorMask |= 2;
      }
      if (this.prevCircuitS > len * 0.72 && proj.s < len * 0.28) {
        if (this.gameMode === 'race' && this.lap === 0) {
          this.lap = 1;
          this.playerSectorMask = 0;
          this.simLapMs = 0;
          this.simGateMs = 0;
          this.prevCircuitS = proj.s;
          car.wheels.forEach((wheel) => {
            wheel.rotation.x += car.speed * dt * 2;
          });
          return;
        }
        if (this.playerSectorMask === 3) {
          this.playerSectorMask = 0;
          const lapMs = this.simLapMs;
          const lapFormatted = this.formatTime(lapMs / 1000);
          this.lastGateTime = lapFormatted;
          this.lapTimes = [...this.lapTimes, lapFormatted].slice(-5);
          this.lap += 1;
          this.simLapMs = 0;
          this.simGateMs = 0;
          if (this.gameMode === 'race') {
            if (this.playerBestLapMs === null || lapMs < this.playerBestLapMs) {
              this.playerBestLapMs = lapMs;
            }
            if (this.fastestLapMs === null || lapMs < this.fastestLapMs) {
              this.fastestLapMs = lapMs;
              this.fastestLapHolder = 'TU';
            }
            if (this.lap > this.raceTotalLaps) {
              this.racePosition = this.computeRacePosition();
              this.lap = this.raceTotalLaps;
              this.finished = true;
              this.frozenRunTimeMs = Math.max(0, Math.round(this.simRunMs));
              this.raceStandingsCache = this.computeRaceStandings(this.simRunMs);
              this.player.speed = 0;
              this.aiCars.forEach((ai) => { ai.speed = 0; });
              if (this.racePosition <= 3) {
                this.fireworkTimer = 0;
                this.fireworkCount = 0;
                this.spawnFirework();
                this.fireworkCount = 1;
                this.audio.playFireworkSound();
              } else {
                this.audio.playGateSound();
              }
              this.emitHud(true);
              return;
            }
            this.notice = `GIRO ${this.lap}/${this.raceTotalLaps} · ${lapFormatted}`;
            this.noticeTimer = 2.0;
            this.audio.playGateSound();
          } else if (this.bestTimeMs === null || lapMs < this.bestTimeMs) {
            this.bestTimeMs = lapMs;
            this.activeGhostTrack = this.ghostSamples.slice();
            saveTimeRecord(this.levelIndex, this.carModelIndex, {
              bestMs: lapMs,
              ghost: this.activeGhostTrack,
            });
            this.onNewBestGhost?.({
              levelIndex: this.levelIndex,
              carModelIndex: this.carModelIndex,
              bestTimeMs: lapMs,
              ghost: this.activeGhostTrack,
            });
            this.notice = `NUOVO RECORD · ${lapFormatted}`;
            this.noticeTimer = 2.6;
            this.audio.playEvolutionSound(this.carModelIndex);
          } else {
            this.notice = `GIRO COMPLETATO · ${lapFormatted}`;
            this.noticeTimer = 2.0;
            this.audio.playGateSound();
          }
          if (this.renderer.xr.isPresenting && this.gameMode === 'time_attack' && this.vrLaserSystem.hasTargets()) {
            const hit = this.vrLaserSystem.getHitCount();
            const total = this.vrLaserSystem.getTotalCount();
            const score = this.vrLaserSystem.getScore();
            this.notice = `${this.notice} · ${score} PT (${hit}/${total})`;
            this.noticeTimer = 3.0;
            this.vrLaserSystem.resetTargets();
          }
          this.ghostSamples = [];
          this.ghostRecordTimer = 0;
          this.emitHud(true);
        } else {
          this.playerSectorMask = 0;
        }
      }
      this.prevCircuitS = proj.s;
      car.wheels.forEach((wheel) => {
        wheel.rotation.x += car.speed * dt * 2;
      });
      return;
    }

    // While a transition is active the car must be allowed to drive past the
    // lap wrap point to reach the seam of the incoming landscape. If the player
    // somehow passed z = 0 without triggering the gate, start a seamless transition
    // instead of teleporting back abruptly.
    if (!this.transitionActive && car.group.position.z < ROAD_END_Z + 15) {
      const branch: 'left' | 'right' = car.group.position.x - roadCenterX(car.group.position.z) >= 0 ? 'right' : 'left';
      this.advanceLevel(true, branch);
    }
    this.alignCarToGround(car, dt);
    const roadOffsetAtLine = car.group.position.x - roadCenterX(0);
    const maxGateCorridor = forkSpread(0) + ROAD_HALF_WIDTH + 60;
    if (this.previousPlayerZ > 0 && car.group.position.z <= 0 && Math.abs(roadOffsetAtLine) < maxGateCorridor) {
      const branch: 'left' | 'right' = roadOffsetAtLine >= 0 ? 'right' : 'left';
      this.advanceLevel(true, branch);
      this.previousPlayerZ = this.player.group.position.z;
      this.previousPlayerPosition.copy(this.player.group.position);
      return;
    }
    this.previousPlayerZ = car.group.position.z;
    car.wheels.forEach((wheel) => {
      wheel.rotation.x += car.speed * dt * 2;
    });
  }

  private wrapAiCar(car: RaceCar, index: number) {
    const minZ = ROAD_END_Z + 15;
    const maxZ = ROAD_START_Z + AI_CAR_COUNT * 12;
    const routeLength = ROAD_START_Z - minZ;
    let z = car.group.position.z;
    const playerZ = this.player?.group.position.z ?? 720;
    // Relative Z along driving direction (driving goes from +Z toward -Z):
    // aheadDist > 0 means the car is ahead of the player.
    const aheadDist = playerZ - z;
    const nearPlayerView = aheadDist > -90 && aheadDist < 235;
    const offRoadFar = distanceOutsideRoad(car.group.position.x, z) > 12;

    // Never teleport an AI car while it is inside or near the player's camera view!
    if (nearPlayerView && z >= minZ - 20 && z <= maxZ + 20) {
      return;
    }
    if (z >= minZ && z <= maxZ && !offRoadFar) return;

    if (z < minZ || z > maxZ) {
      z = ((z - minZ) % routeLength + routeLength) % routeLength + minZ;
    }

    // Ensure recycled car spawns outside the player's visible corridor (in the far fog ahead or well behind)
    const spawnAhead = playerZ - z;
    if (spawnAhead > -95 && spawnAhead < 245) {
      const candidateAhead = playerZ - (255 + (index % 5) * 28);
      const candidateBehind = playerZ + (115 + (index % 4) * 25);
      z = candidateAhead >= minZ + 15 ? candidateAhead : Math.min(maxZ - 10, candidateBehind);
    }

    const inFork = forkSpread(z) > 0.2;
    const aiSide: -1 | 1 = index % 2 === 0 ? -1 : 1;
    const targetPoint = inFork ? forkBranchPoint(z, aiSide, car.lane * 0.45) : roadPoint(z, car.lane);
    car.group.position.copy(targetPoint);
    car.previousPosition = targetPoint.clone();
    car.heading = inFork ? forkBranchHeading(z, aiSide) : roadHeading(z);
    car.group.rotation.y = car.heading;
    car.speed = this.getAiSpeed(index);
    car.airHeight = 0;
    car.verticalSpeed = 0;
    car.spinTimer = 0;
    car.iceSlideTimer = 0;
    car.lastOilHazard = null;
    car.lastRampHazard = null;
    this.alignCarToGround(car);
  }

  private computeRacePosition() {
    if (this.gameMode !== 'race' || !this.activeCircuit) return 1;
    if (this.finished) return this.racePosition;
    this.racePosition = computeRacePosition({
      playerLap: this.lap,
      playerS: this.prevCircuitS,
      totalLength: this.activeCircuit.totalLength,
      aiCount: this.aiCars.length,
      aiLaps: this.aiCircuitLap,
      aiS: this.aiCircuitS,
      aiFinishTimeMs: this.aiFinishTimeMs,
    });
    return this.racePosition;
  }

  private computeRaceGaps(): { gapAhead: string | null; gapBehind: string | null } {
    if (this.gameMode !== 'race' || !this.activeCircuit || this.raceCountdown > 0 || this.lap === 0) {
      return { gapAhead: null, gapBehind: null };
    }
    return computeRaceGaps({
      playerLap: this.lap,
      playerS: this.prevCircuitS,
      playerSpeedMps: this.player.speed,
      totalLength: this.activeCircuit.totalLength,
      aiCount: this.aiCars.length,
      aiLaps: this.aiCircuitLap,
      aiS: this.aiCircuitS,
    });
  }

  private computeRaceStandings(elapsedRunMs: number): RaceStandingEntry[] {
    if (!this.activeCircuit) return [];
    return computeRaceStandings({
      totalLength: this.activeCircuit.totalLength,
      raceTotalLaps: this.raceTotalLaps,
      elapsedRunMs,
      carModelIndex: this.carModelIndex,
      playerFinished: this.finished,
      playerLap: this.lap,
      playerS: this.prevCircuitS,
      playerBestLapMs: this.playerBestLapMs,
      aiCount: this.aiCars.length,
      aiLaps: this.aiCircuitLap,
      aiS: this.aiCircuitS,
      aiBestLapMs: this.aiBestLapMs,
      aiFinishTimeMs: this.aiFinishTimeMs,
    });
  }

  private computeSharpTurn(): 'left' | 'right' | null {
    if (!this.activeCircuit || !this.started || this.raceCountdown > 0) return null;
    return computeUpcomingSharpTurn(this.activeCircuit, this.prevCircuitS, this.player.speed);
  }

  private updateAi(car: RaceCar, index: number, dt: number) {
    if (this.activeCircuit) {
      if (this.raceCountdown > 0) {
        car.speed = 0;
        this.alignCarToGround(car, dt, this.aiCircuitS[index]);
        return;
      }
      if (!car.previousPosition) car.previousPosition = car.group.position.clone();
      else car.previousPosition.copy(car.group.position);
      car.collisionCooldown = Math.max(0, car.collisionCooldown - dt);
      car.hazardCooldown = Math.max(0, car.hazardCooldown - dt);
      const len = this.activeCircuit.totalLength;
      const biome = LEVELS[this.levelIndex].physics;
      let desiredSpeed = this.getAiSpeed(index);
      let racingLineLane = 0;
      if (this.gameMode === 'race') {
        // Look ahead along circuit curvature so AI brakes into tight hairpins, hugs the apex, and respects biome grip.
        const samples = this.activeCircuit.samples;
        const count = samples.length;
        const stepLen = len / count;
        const curIdx = Math.floor(((this.aiCircuitS[index] ?? 0) / len) * count);
        const lookStart = Math.round(12 / stepLen);
        const lookEnd = Math.round(62 / stepLen);
        let curvSum = 0;
        let signedCurv = 0;
        for (let k = lookStart; k <= lookEnd; k += 1) {
          const c = samples[(curIdx + k) % count].curvature;
          curvSum += Math.abs(c);
          signedCurv += c;
        }
        const gripPenalty = clamp(1.1 - biome.grip * 0.15, 0.92, 1.15);
        const cornerFactor = clamp(1 - curvSum * 0.42 * gripPenalty, 0.5, 1.0);
        desiredSpeed *= cornerFactor;
        if (Math.abs(signedCurv) > 0.08) {
          // Hug inside apex on sharper corners
          racingLineLane = clamp(Math.sign(signedCurv) * Math.min(5.2, Math.abs(signedCurv) * 14), -5.2, 5.2);
        }
      }
      if (car.spinTimer > 0) {
        car.spinTimer = Math.max(0, car.spinTimer - dt);
        car.heading += car.spinDirection * dt * 7.5 * Math.min(1, car.spinTimer * 2);
        car.speed *= Math.pow(0.982, dt * 60);
      } else {
        car.speed = THREE.MathUtils.lerp(car.speed, desiredSpeed, Math.min(1, dt * 2.5));
      }
      if (car.airHeight > 0 || car.verticalSpeed > 0) {
        car.verticalSpeed -= 22 * biome.gravity * dt;
        car.airHeight += car.verticalSpeed * dt;
        if (car.airHeight <= 0) {
          car.airHeight = 0;
          car.verticalSpeed = 0;
        }
      }
      car.aiTime += dt;
      if (car.aiTime > 2.2 && car.spinTimer <= 0) {
        car.aiTime = 0;
        const curTargetLane = this.aiTargetLane[index] ?? car.lane;
        if (this.gameMode === 'race') {
          // Overtake slower AI directly ahead or aim for nearby uncollected power-ups
          let chosenLane =
            Math.abs(racingLineLane) > 1.2
              ? clamp(racingLineLane + (Math.random() - 0.5) * 1.4, -5.8, 5.8)
              : clamp(curTargetLane + (Math.random() - 0.5) * 2.8, -5.8, 5.8);
          const myS = this.aiCircuitS[index] ?? 0;
          for (let otherIdx = 0; otherIdx < this.aiCars.length; otherIdx += 1) {
            if (otherIdx === index) continue;
            const other = this.aiCars[otherIdx];
            const ds = ((this.aiCircuitS[otherIdx] ?? 0) - myS + len) % len;
            if (ds > 2 && ds < 24 && Math.abs(other.lane - car.lane) < 2.8) {
              chosenLane = other.lane >= 0 ? clamp(other.lane - 3.4, -5.8, 5.8) : clamp(other.lane + 3.4, -5.8, 5.8);
              break;
            }
          }
          // Steer toward nearby power-up if close
          for (const pu of this.roadPowerUps) {
            if (pu.collected || pu.environment !== this.environment) continue;
            const distSq =
              (pu.group.position.x - car.group.position.x) ** 2 +
              (pu.group.position.z - car.group.position.z) ** 2;
            if (distSq < 1200) {
              const puProj = projectOntoCircuit(this.activeCircuit, pu.group.position.x, pu.group.position.z, myS);
              const ds = (puProj.s - myS + len) % len;
              if (ds > 6 && ds < 36) {
                chosenLane = clamp(puProj.lateralOffset, -5.8, 5.8);
                break;
              }
            }
          }
          this.aiTargetLane[index] = chosenLane;
        } else {
          this.aiTargetLane[index] = clamp(curTargetLane + (Math.random() - 0.5) * 3.6, -6.0, 6.0);
        }
      }
      const prevLane = car.lane;
      if (car.spinTimer <= 0) {
        const goalLane = this.aiTargetLane[index] ?? car.lane;
        const laneDiff = goalLane - car.lane;
        const maxLaneStep = 3.4 * dt; // Smooth, natural ~3.4 m/s lateral lane-change speed
        car.lane += clamp(laneDiff, -maxLaneStep, maxLaneStep);
      }
      const laneVel = (car.lane - prevLane) / Math.max(dt, 0.001);
      if (this.gameMode === 'race') {
        this.aiLapElapsedMs[index] = (this.aiLapElapsedMs[index] ?? 0) + dt * 1000;
      }
      const prevS = this.aiCircuitS[index] ?? 0;
      const nextRaw = prevS + car.speed * dt;
      if (nextRaw >= len) {
        const nextLap = (this.aiCircuitLap[index] ?? 0) + 1;
        this.aiCircuitLap[index] = nextLap;
        if (this.gameMode === 'race') {
          if (nextLap === 0) {
            // Crossed start line to begin Lap 1
            this.aiLapElapsedMs[index] = 0;
          } else if (nextLap >= 1) {
            const aiLapMs = this.aiLapElapsedMs[index] ?? this.simRunMs;
            this.aiLapElapsedMs[index] = 0;
            if (aiLapMs > 3000) {
              const prevBest = this.aiBestLapMs[index] ?? null;
              if (prevBest === null || aiLapMs < prevBest) {
                this.aiBestLapMs[index] = aiLapMs;
              }
              if (this.fastestLapMs === null || aiLapMs < this.fastestLapMs) {
                this.fastestLapMs = aiLapMs;
                this.fastestLapHolder = AI_DRIVER_NAMES[index % AI_DRIVER_NAMES.length];
              }
            }
            if (nextLap >= this.raceTotalLaps && (this.aiFinishTimeMs[index] ?? null) === null) {
              this.aiFinishTimeMs[index] = this.simRunMs;
            }
          }
        }
      }
      this.aiCircuitS[index] = (nextRaw + len) % len;
      const target = circuitPointAt(this.activeCircuit, this.aiCircuitS[index], car.lane);
      car.group.position.x = target.pos.x;
      car.group.position.z = target.pos.z;
      if (car.spinTimer <= 0) {
        const laneYaw = clamp(-laneVel * 0.052, -0.22, 0.22);
        let dHeading = target.heading + laneYaw - car.heading;
        dHeading = Math.atan2(Math.sin(dHeading), Math.cos(dHeading));
        car.heading += dHeading * Math.min(1, dt * 7.5);
        car.steerAngle = THREE.MathUtils.lerp(car.steerAngle, clamp(-laneVel * 0.07, -0.32, 0.32), Math.min(1, dt * 8));
        car.frontWheelPivots.forEach((pivot) => {
          pivot.rotation.y = car.steerAngle;
        });
      }
      car.group.rotation.y = car.heading;
      this.alignCarToGround(car, dt, this.aiCircuitS[index]);
      car.wheels.forEach((wheel) => {
        wheel.rotation.x += car.speed * dt * 2;
      });
      return;
    }

    if (!car.previousPosition) car.previousPosition = car.group.position.clone();
    else car.previousPosition.copy(car.group.position);

    const biome = LEVELS[this.levelIndex].physics;
    car.collisionCooldown = Math.max(0, car.collisionCooldown - dt);
    car.hazardCooldown = Math.max(0, car.hazardCooldown - dt);
    if (car.iceSlideTimer && car.iceSlideTimer > 0) {
      car.iceSlideTimer = Math.max(0, car.iceSlideTimer - dt);
    }

    const airborne = car.airHeight > 0.05 || car.verticalSpeed > 0;
    const spinning = car.spinTimer > 0;

    car.aiTime += dt;
    if (car.aiTime > 5 && !airborne && !spinning) {
      car.aiTime = 0;
      const curGoal = this.aiTargetLane[index] ?? car.lane;
      this.aiTargetLane[index] = clamp(curGoal + (Math.random() - 0.5) * 4.5, -5.5, 5.5);
    }

    // Basic traffic avoidance: steer smoothly around slower AI cars directly ahead.
    const desiredSpeed = this.getAiSpeed(index);
    let targetSpeed = desiredSpeed;
    if (!airborne && !spinning) {
      for (let otherIndex = 0; otherIndex < this.aiCars.length; otherIndex += 1) {
        if (otherIndex === index) continue;
        const other = this.aiCars[otherIndex];
        const dzAhead = car.group.position.z - other.group.position.z;
        if (dzAhead > 3 && dzAhead < 20 && Math.abs(car.group.position.x - other.group.position.x) < 3.1) {
          const dodgeDir = car.lane <= other.lane ? -1 : 1;
          const candidateLane = clamp(car.lane + dodgeDir * 3.2, -5.5, 5.5);
          this.aiTargetLane[index] = Math.abs(candidateLane - other.lane) > 2.2 ? candidateLane : clamp(-other.lane, -5.5, 5.5);
          targetSpeed = Math.min(targetSpeed, other.speed * 0.96);
          break;
        }
      }
      const goalLane = this.aiTargetLane[index] ?? car.lane;
      const laneDiff = goalLane - car.lane;
      const maxLaneStep = 3.2 * dt;
      car.lane += clamp(laneDiff, -maxLaneStep, maxLaneStep);
    }

    if (spinning) {
      car.spinTimer = Math.max(0, car.spinTimer - dt);
      car.heading += car.spinDirection * dt * 7.5 * Math.min(1, car.spinTimer * 2);
      car.speed *= Math.pow(0.982, dt * 60);
      car.group.rotation.z = Math.sin(this.worldTime * 18 + index) * 0.08;
      if (car.group.position.distanceTo(this.player.group.position) < 130 && Math.random() < 0.35) {
        this.spawnTireSmoke(car.group.position.clone(), car.heading);
      }
    } else {
      car.group.rotation.z = THREE.MathUtils.lerp(car.group.rotation.z, 0, Math.min(1, dt * 8));
      if (!airborne) {
        car.speed = THREE.MathUtils.lerp(car.speed, targetSpeed, Math.min(1, dt * 2.5));
      }
    }

    // Vertical gravity & landing for AI ramp jumps
    if (car.airHeight > 0 || car.verticalSpeed > 0) {
      car.verticalSpeed -= 22 * biome.gravity * dt;
      car.airHeight += car.verticalSpeed * dt;
      if (car.airHeight <= 0) {
        car.airHeight = 0;
        car.verticalSpeed = 0;
      }
    }

    const inFork = forkSpread(car.group.position.z) > 0.2;
    const aiSide: -1 | 1 = index % 2 === 0 ? -1 : 1;
    const target = inFork
      ? forkBranchPoint(car.group.position.z, aiSide, car.lane * 0.45)
      : roadPoint(car.group.position.z, car.lane);
    const targetHeading = inFork
      ? forkBranchHeading(car.group.position.z, aiSide)
      : roadHeading(car.group.position.z);

    const previousX = car.group.position.x;
    if (spinning) {
      // Slight lateral drift during oil spinout while staying inside road margins
      car.group.position.x += car.spinDirection * dt * 2.2;
    } else if (!airborne) {
      const iceSliding = (car.iceSlideTimer ?? 0) > 0;
      const laneLerp = iceSliding ? 0.7 : 3.0;
      car.group.position.x = THREE.MathUtils.lerp(car.group.position.x, target.x, Math.min(1, dt * laneLerp));
      if (iceSliding) {
        car.group.position.x += (car.iceSlideDir ?? 1) * Math.sin(this.worldTime * 9 + index) * dt * 4.2;
      }
    }
    const lateralDelta = (car.group.position.x - previousX) / Math.max(dt, 0.001);

    if (!spinning) {
      const iceSliding = (car.iceSlideTimer ?? 0) > 0;
      const laneYaw = iceSliding
        ? (car.iceSlideDir ?? 1) * 0.28 * Math.sin(this.worldTime * 8 + index)
        : clamp(-lateralDelta * 0.036, -0.22, 0.22);
      const desiredYaw = targetHeading + laneYaw;
      let dHeading = desiredYaw - car.heading;
      dHeading = Math.atan2(Math.sin(dHeading), Math.cos(dHeading));
      car.heading += dHeading * Math.min(1, dt * (airborne ? 1.5 : 5.5));
    }

    car.steerAngle = THREE.MathUtils.lerp(car.steerAngle, clamp(-lateralDelta * 0.08, -0.35, 0.35), Math.min(1, dt * 8));
    car.frontWheelPivots.forEach((pivot) => {
      pivot.rotation.y = car.steerAngle;
    });
    car.group.rotation.y = car.heading;

    // While spinning, keep momentum sliding along road direction so car spins on the highway instead of veering sideways off-map
    const travelHeading = spinning ? targetHeading : car.heading;
    this._fwdVec.set(0, 0, -1).applyAxisAngle(yAxis, travelHeading);
    car.group.position.addScaledVector(this._fwdVec, car.speed * dt);
    if (!this.transitionActive) this.wrapAiCar(car, index);
    this.alignCarToGround(car, dt);
    car.wheels.forEach((wheel) => {
      wheel.rotation.x += car.speed * dt * 2;
    });
  }

  private updateAtmospheres(dt: number) {
    const activeEnvironments = new Set<THREE.Group>();
    [this.environment, this.outgoingEnvironment, this.incomingEnvironment].forEach((environment) => {
      if (environment) activeEnvironments.add(environment);
    });
    for (const effect of this.atmosphereEffects) {
      if (!activeEnvironments.has(effect.environment)) continue;
      // Hide outdoor wind/sand/snow particles while inside an enclosed tunnel (e.g. Great Pyramid)!
      if (this.tunnelDarkness > 0.15) {
        effect.points.visible = false;
        continue;
      }
      effect.points.visible = true;
      effect.environment.updateWorldMatrix(true, false);
      const center = effect.environment.worldToLocal(this.player.group.position.clone());
      const positions = effect.positions;
      const count = positions.length / 3;
      const activeCount = this.qualityTier === 'low' ? Math.floor(count * (this.vrActive ? 0.65 : 0.45)) : count;
      effect.points.geometry.setDrawRange(0, activeCount);
      for (let i = 0; i < activeCount; i += 1) {
        const offset = i * 3;
        const phase = effect.phases[i];
        const speed = effect.speeds[i];
        if (effect.kind === 'snow') {
          positions[offset] += Math.sin(this.worldTime * 1.7 + phase) * dt * 1.2;
          positions[offset + 1] -= speed * dt;
          positions[offset + 2] += dt * 0.6;
          if (positions[offset + 1] < 0.15) positions[offset + 1] = 16 + (phase % 1) * 4;
        } else if (effect.kind === 'sand') {
          positions[offset] += speed * dt;
          positions[offset + 1] += Math.sin(this.worldTime * 2.1 + phase) * dt * 0.8;
          positions[offset + 2] += Math.cos(this.worldTime * 1.4 + phase) * dt * 0.5;
          if (positions[offset + 1] < 0.1) positions[offset + 1] = 10 + (phase % 1) * 4;
          if (positions[offset + 1] > 14) positions[offset + 1] = 0.2;
        } else {
          positions[offset] += Math.sin(this.worldTime * 0.8 + phase) * dt * 0.7;
          positions[offset + 1] += Math.cos(this.worldTime * 1.1 + phase) * dt * 0.35;
          positions[offset + 2] += Math.sin(this.worldTime * 0.6 + phase * 1.7) * dt * 0.5;
          if (positions[offset + 1] < 0.4) positions[offset + 1] = 6 + (phase % 1) * 2;
          if (positions[offset + 1] > 8) positions[offset + 1] = 0.6;
        }
        positions[offset] = wrapAround(positions[offset], center.x, 70);
        positions[offset + 2] = wrapAround(positions[offset + 2], center.z, 90);
      }
      (effect.points.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      if (effect.baseColors) {
        const colorAttribute = effect.points.geometry.getAttribute('color') as THREE.BufferAttribute;
        for (let i = 0; i < count; i += 1) {
          const offset = i * 3;
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(this.worldTime * 3 + effect.phases[i] * 2));
          colorAttribute.setXYZ(
            i,
            effect.baseColors[offset] * pulse,
            effect.baseColors[offset + 1] * pulse,
            effect.baseColors[offset + 2] * pulse,
          );
        }
        colorAttribute.needsUpdate = true;
      }
    }
  }

  private handleRoadHazards(dt: number) {
    const car = this.player;
    this.massDriverLaunchCooldown = Math.max(0, this.massDriverLaunchCooldown - dt);
    const mdHit = this.getMassDriverLocal(car.group.position.x, car.group.position.z);
    if (mdHit && car.airHeight <= 0.35 && car.group.position.y >= mdHit.deckY - 2.2) {
      // Gentle magnetic rail assist: smoothly aligns heading & centers car on the glowing ramp
      if (car.speed > 4) {
        let dh = mdHit.heading - car.heading;
        dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        car.heading += dh * Math.min(1, dt * 6.5);
        car.group.position.x -= Math.cos(mdHit.heading) * mdHit.localX * Math.min(1, dt * 4.5);
        car.group.position.z += Math.sin(mdHit.heading) * mdHit.localX * Math.min(1, dt * 4.5);
        const maxBoosted = (this.playerMaxSpeed / 3.6) * 1.62;
        car.speed = Math.min(maxBoosted, car.speed + 55 * dt);
        this.boostActive = true;
        if (this.noticeTimer <= 0) {
          this.notice = '⚡ MASS DRIVER ATTIVO · AGGANCIO MAGNETICO!';
          this.noticeTimer = 0.8;
        }
      }
      if (mdHit.localZ <= -51.5 && this.massDriverLaunchCooldown <= 0 && car.speed > 12 && this.earthWarpTimer === 0) {
        this.massDriverLaunchCooldown = 3.5;
        // Pick a random Earth circuit (0..5: Bosco, Deserto, Montagna, Città, Antartide, Foresta Amazzonica)
        const earthLevels = [0, 1, 2, 3, 4, 5];
        const chosenEarth = earthLevels[Math.floor(Math.random() * earthLevels.length)];
        this.earthWarpTargetLevel = chosenEarth;
        this.earthWarpStartPos.copy(car.group.position);
        // Stop just outside Earth's 78m atmosphere halo so the camera never clips inside the Earth sphere
        const toEarth = mdHit.earthPos.clone().sub(this.earthWarpStartPos);
        const dist = toEarth.length();
        const stopDist = Math.max(40, dist - 92);
        this.earthWarpEndPos.copy(this.earthWarpStartPos).addScaledVector(toEarth.normalize(), stopDist);
        this.earthWarpTimer = 0.01;
        this.boostCharge = 100;
        this.spawnFirework();
        this.audio.playFireworkSound();
        this.audio.playBoostSound();
        this.triggerImpactFeedback('turbo', 0.3, 8.0, 0.85, 0.4);
        this.notice = `🌍 CATAPULTA VERSO LA TERRA · DESTINAZIONE: ${LEVELS[chosenEarth].name}!`;
        this.noticeTimer = 3.2;
      }
    }
    const isSuvCar = this.carModelIndex === 2;
    const isAgilityCar = this.carModelIndex === 0;
    const biome = LEVELS[this.levelIndex].physics;
    const activeEnvironments = new Set<THREE.Group>();
    [this.environment, this.outgoingEnvironment, this.incomingEnvironment].forEach((environment) => {
      if (environment) activeEnvironments.add(environment);
    });
    let inPuddle = false;
    let inIce = false;
    let inOil: RoadHazard | null = null;
    let inRamp: RoadHazard | null = null;
    for (const hazard of this.roadHazards) {
      if (!activeEnvironments.has(hazard.environment)) continue;
      hazard.environment.updateWorldMatrix(true, false);
      const current = hazard.environment.worldToLocal(this._hazardCurrVec.copy(car.group.position));
      const previous = hazard.environment.worldToLocal(this._hazardPrevVec.copy(this.previousPlayerPosition));
      const hazardPosition = hazard.group.position;
      const distance = distanceToSegment(
        hazardPosition.x,
        hazardPosition.z,
        previous.x,
        previous.z,
        current.x,
        current.z,
      );
      if (distance > hazard.radius + 1) continue;
      if (car.airHeight > 0.8) continue;

      if (hazard.type === 'ramp') {
        inRamp = hazard;
        if (this.rampContact !== hazard && car.speed > 8 && car.airHeight <= 0.2) {
          const launchBoost = biome.gravity < 0.6 ? 0.38 : 0.46;
          car.verticalSpeed = clamp(car.speed * launchBoost, 8.5, 16.5);
          car.airHeight = Math.max(car.airHeight, 0.22);
          car.speed = Math.min((this.playerMaxSpeed / 3.6) * 1.38, car.speed + 8);
          this.turboTimer = Math.max(this.turboTimer, 1.6);
          this.boostCharge = clamp(this.boostCharge + 35, 0, 100);
          const detail = LEVELS[this.levelIndex].detail;
          if (detail === 'moon' || detail === 'mars') {
            this.rampStuntRoll = 0.01;
          }
          const bonus = this.registerComboAction(
            detail === 'moon' || detail === 'mars' ? 'HYPER RAMPA 360°' : 'HYPER RAMPA',
            1.0,
          );
          this.notice =
            bonus > 0
              ? `🚀 HYPER RAMPA ×${this.getComboMultiplier()} · +${bonus.toFixed(1)}s!`
              : '🚀 RAMPA · TURBO DECOLLO!';
          this.noticeTimer = 1.8;
          this.audio.playBoostSound();
          this.triggerImpactFeedback('turbo', 0.22, 6.0, 0.72, 0.3);
          this.spawnBoostFlame(car.group.position.clone(), car.heading);
        }
      } else if (hazard.type === 'ice') {
        if (this.ghostPowerTimer <= 0) inIce = true;
      } else if (hazard.type === 'puddle') {
        if (this.ghostPowerTimer > 0) continue;
        inPuddle = true;
        if (Math.abs(car.speed) > 6 && Math.random() < 0.55) {
          this.spawnWaterSplash(car.group.position.clone(), car.heading);
        }
        if (!isSuvCar) {
          car.speed *= Math.pow(0.88, dt * 60);
          car.speed = Math.min(car.speed, (this.playerMaxSpeed / 3.6) * 0.62);
        }
      } else {
        if (this.ghostPowerTimer > 0) continue;
        inOil = hazard;
        if (this.oilContact !== hazard && car.hazardCooldown <= 0 && Math.abs(car.speed) > 2) {
          car.speed *= isAgilityCar ? 0.72 : 0.55;
          car.spinTimer = isAgilityCar ? 0.9 : 1.5;
          car.spinDirection = Math.random() > 0.5 ? 1 : -1;
          car.hazardCooldown = 2;
          this.collisionTimer = 0.65;
          this.audio.playCollisionSound();
          this.spawnCollisionParticles(car.group.position.clone());
          this.resetCombo();
          this.triggerImpactFeedback('collision', 0.35, -2.5, 0.4, 0.32);
        }
      }
    }
    if (inPuddle && !this.puddleContact && !inOil) {
      this.cameraShake = Math.min(1, this.cameraShake + (isSuvCar ? 0.04 : 0.1));
      this.audio.playSplashSound();
    }
    this.puddleContact = inPuddle;
    this.iceContact = inIce;
    this.oilContact = inOil;
    this.rampContact = inRamp;

    // Apply the exact same road hazards (ramps, puddles, oil slicks, ice patches) to AI traffic cars!
    const playerPos = this.player.group.position;
    for (let aiIndex = 0; aiIndex < this.aiCars.length; aiIndex += 1) {
      const aiCar = this.aiCars[aiIndex];
      if (aiCar.airHeight > 0.8) continue;
      const aiPrevWorld = aiCar.previousPosition ?? aiCar.group.position;
      const nearPlayer = aiCar.group.position.distanceTo(playerPos) < 135;
      let aiInOil: RoadHazard | null = null;
      let aiInRamp: RoadHazard | null = null;

      for (const hazard of this.roadHazards) {
        if (!activeEnvironments.has(hazard.environment)) continue;
        const aiCurr = hazard.environment.worldToLocal(this._hazardCurrVec.copy(aiCar.group.position));
        const aiPrev = hazard.environment.worldToLocal(this._hazardPrevVec.copy(aiPrevWorld));
        const hp = hazard.group.position;
        // Quick Z reject before segment distance
        if (Math.abs(aiCurr.z - hp.z) > 20 && Math.abs(aiPrev.z - hp.z) > 20) continue;
        const dist = distanceToSegment(hp.x, hp.z, aiPrev.x, aiPrev.z, aiCurr.x, aiCurr.z);
        if (dist > hazard.radius + 0.95) continue;

        if (hazard.type === 'ramp') {
          aiInRamp = hazard;
          if (aiCar.lastRampHazard !== hazard && aiCar.speed > 9 && aiCar.airHeight <= 0.15) {
            const launchBoost = biome.gravity < 0.6 ? 0.34 : 0.42;
            aiCar.verticalSpeed = clamp(aiCar.speed * launchBoost, 6.0, 13.8);
            aiCar.airHeight = Math.max(aiCar.airHeight, 0.18);
          }
        } else if (hazard.type === 'puddle') {
          if (nearPlayer && Math.abs(aiCar.speed) > 6 && Math.random() < 0.45) {
            this.spawnWaterSplash(aiCar.group.position.clone(), aiCar.heading);
          }
          if (aiCar.modelIndex !== 2) {
            aiCar.speed *= Math.pow(0.88, dt * 60);
            aiCar.speed = Math.min(aiCar.speed, this.getAiSpeed(aiIndex) * 0.62);
          }
        } else if (hazard.type === 'ice') {
          if ((aiCar.iceSlideTimer ?? 0) <= 0.1) {
            aiCar.iceSlideTimer = 0.9;
            aiCar.iceSlideDir = Math.random() > 0.5 ? 1 : -1;
          }
        } else if (hazard.type === 'oil') {
          aiInOil = hazard;
          if (aiCar.lastOilHazard !== hazard && aiCar.hazardCooldown <= 0 && Math.abs(aiCar.speed) > 3) {
            aiCar.speed *= 0.56;
            aiCar.spinTimer = 1.45;
            aiCar.spinDirection = Math.random() > 0.5 ? 1 : -1;
            aiCar.hazardCooldown = 2.4;
            aiCar.lane = clamp(aiCar.lane + aiCar.spinDirection * 2.2, -5.5, 5.5);
            if (nearPlayer) {
              this.spawnCollisionParticles(aiCar.group.position.clone());
            }
          }
        }
      }
      aiCar.lastOilHazard = aiInOil;
      aiCar.lastRampHazard = aiInRamp;
    }
  }

  private handleEnvironmentCollisions() {
    const car = this.player;
    if (!car) return;
    const envs = [
      this.environment,
      this.outgoingEnvironment,
      this.incomingEnvironment,
      this.transitionZone,
    ];
    const fwdX = -Math.sin(car.heading);
    const fwdZ = -Math.cos(car.heading);
    const carBottomY = this.getTrackGroundY(car.group.position.x, car.group.position.z, this.prevCircuitS) + car.airHeight;
    const carTopY = carBottomY + 1.4;
    const sampleOffsets = [1.15, -1.15];
    let anyHit = false;
    let totalPushX = 0;
    let totalPushZ = 0;

    for (const env of envs) {
      if (!env) continue;
      const grid = env.userData.colliderGrid as ColliderGrid | undefined;
      if (!grid) continue;
      const ex = env.position.x;
      const ez = env.position.z;

      for (const offset of sampleOffsets) {
        const lx = car.group.position.x - ex + fwdX * offset;
        const lz = car.group.position.z - ez + fwdZ * offset;
        const res = resolveCircleAgainstGrid(grid, lx, lz, carBottomY, carTopY, 0.95);
        if (res.hit) {
          car.group.position.x += res.pushX;
          car.group.position.z += res.pushZ;
          totalPushX += res.pushX;
          totalPushZ += res.pushZ;
          anyHit = true;
        }
      }
    }

    if (!anyHit) return;

    const pushLen = Math.hypot(totalPushX, totalPushZ);
    const prevSpeed = car.speed;
    if (pushLen > 0.0001) {
      const nx = totalPushX / pushLen;
      const nz = totalPushZ / pushLen;
      const headDot = nx * fwdX + nz * fwdZ;
      if (headDot < -0.35 && car.speed > 0) {
        car.speed = Math.min(car.speed * 0.3, 4.5);
      } else if (headDot > 0.35 && car.speed < 0) {
        car.speed = Math.max(car.speed * 0.3, -3);
      } else {
        car.speed *= 0.86;
      }
    }

    car.group.position.y =
      this.getTrackGroundY(car.group.position.x, car.group.position.z, this.prevCircuitS) + car.airHeight;

    if (car.collisionCooldown <= 0 && Math.abs(prevSpeed) > 4.5) {
      car.collisionCooldown = 0.45;
      this.collisionTimer = 0.45;
      this.audio.playCollisionSound();
      this.spawnCollisionParticles(car.group.position.clone());
      this.resetCombo();
      this.triggerImpactFeedback('collision', 0.32, -2.6, 0.4, 0.32);
    }
  }

  private handleCollisions(dt: number) {
    const playerPosition = this.player.group.position;
    const isSportCar = this.carModelIndex === 4;
    for (const car of this.aiCars) {
      car.nearMissCooldown = Math.max(0, car.nearMissCooldown - dt);
      const otherPosition = car.group.position;
      const dx = playerPosition.x - otherPosition.x;
      const dz = playerPosition.z - otherPosition.z;
      const distance = Math.hypot(dx, dz);

      // Near Miss bonus when passing traffic closely at high speed (enhanced range & time for Sportiva).
      const canManualBoost = this.carModelIndex >= 3;
      const nearMissRange = isSportCar ? 6.0 : 4.6;
      if (
        distance >= 3.55 &&
        distance < nearMissRange &&
        this.player.speed > 25 &&
        this.player.airHeight < 1.2 &&
        car.nearMissCooldown <= 0
      ) {
        car.nearMissCooldown = 2.6;
        this.nearMissCount += 1;
        const bonus = this.registerComboAction('SFIORAMENTO', isSportCar ? 1.0 : 0.8);
        if (canManualBoost) {
          this.boostCharge = clamp(this.boostCharge + (isSportCar ? 35 : 22), 0, 100);
        } else {
          this.miniTurboTimer = Math.max(this.miniTurboTimer, 0.55);
        }
        this.notice =
          bonus > 0
            ? `⚡ SFIORAMENTO ×${this.getComboMultiplier()} · +${bonus.toFixed(1)}s!`
            : canManualBoost
              ? '⚡ SFIORAMENTO · +BOOST!'
              : '⚡ SFIORAMENTO · MINI-TURBO!';
        this.noticeTimer = 1.3;
        this.audio.playNearMissSound();
        this.triggerImpactFeedback('nearMiss', 0.12, 2.6, 0.55, 0.22);
      }

      if (this.ghostPowerTimer > 0) continue;
      if (distance >= 3.5 || Math.abs(this.player.airHeight - car.airHeight) > 1.8) continue;
      const nx = distance > 0.001 ? dx / distance : 1;
      const nz = distance > 0.001 ? dz / distance : 0;
      const overlap = 3.5 - distance;
      playerPosition.x += nx * overlap * 0.55;
      playerPosition.z += nz * overlap * 0.55;
      otherPosition.x -= nx * overlap * 0.45;
      otherPosition.z -= nz * overlap * 0.45;
      if (car.collisionCooldown <= 0) {
        const relativeSpeed = this.player.speed - car.speed;
        this.player.speed *= 0.72;
        car.speed = Math.max(8, car.speed * 0.86 + relativeSpeed * 0.12);
        car.heading += (Math.random() - 0.5) * 0.35;
        car.collisionCooldown = 0.65;
        this.collisionTimer = 0.65;
        this.audio.playCollisionSound();
        this.spawnCollisionParticles(playerPosition.clone().add(otherPosition).multiplyScalar(0.5));
        this.resetCombo();
        this.triggerImpactFeedback('collision', 0.42, -3.2, 0.35, 0.38);
      }
    }

    // Prevent AI cars from clipping through each other.
    for (let i = 0; i < this.aiCars.length; i += 1) {
      const a = this.aiCars[i];
      for (let j = i + 1; j < this.aiCars.length; j += 1) {
        const b = this.aiCars[j];
        const dx = a.group.position.x - b.group.position.x;
        const dz = a.group.position.z - b.group.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= 3.4 || Math.abs(a.airHeight - b.airHeight) > 1.8) continue;
        const nx = distance > 0.001 ? dx / distance : 1;
        const nz = distance > 0.001 ? dz / distance : 0;
        const push = (3.4 - distance) * 0.5;
        a.group.position.x += nx * push;
        a.group.position.z += nz * push;
        b.group.position.x -= nx * push;
        b.group.position.z -= nz * push;
      }
    }
  }

  private spawnBoostFlame(position: THREE.Vector3, travelHeading: number) {
    const isF1 = this.carModelIndex === 5;
    const color = isF1 ? (Math.random() > 0.4 ? 0x5ce1e6 : 0xffffff) : Math.random() > 0.45 ? 0xff7a2e : 0xffd166;
    const mesh = new THREE.Mesh(
      this.sharedSmokeGeometry,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    mesh.position.copy(position);
    mesh.scale.setScalar(0.65);
    this.scene.add(mesh);
    const backward = new THREE.Vector3(0, 0, 1).applyAxisAngle(yAxis, travelHeading);
    this.particles.push({
      mesh,
      velocity: backward
        .multiplyScalar(6 + Math.random() * 5)
        .add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.3 + Math.random() * 0.6, (Math.random() - 0.5) * 1.1)),
      life: 0.16 + Math.random() * 0.08,
      maxLife: 0.24,
      gravity: 0,
      growRate: 1.4,
      fadeOpacity: 0.9,
      sharedGeometry: true,
    });
  }

  private spawnWaterSplash(position: THREE.Vector3, heading: number) {
    const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(yAxis, heading);
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(
        this.sharedSmokeGeometry,
        new THREE.MeshBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0.72, depthWrite: false }),
      );
      mesh.position.copy(position).addScaledVector(right, side * 0.95).add(new THREE.Vector3(0, 0.25, 0));
      mesh.scale.setScalar(0.55);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: right
          .clone()
          .multiplyScalar(side * (2.5 + Math.random() * 2.2))
          .add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 2.6 + Math.random() * 2.2, (Math.random() - 0.5) * 1.2)),
        life: 0.36 + Math.random() * 0.16,
        maxLife: 0.52,
        gravity: 11,
        growRate: 1.1,
        fadeOpacity: 0.72,
        sharedGeometry: true,
      });
    }
  }

  private spawnCollisionParticles(position: THREE.Vector3) {
    for (let i = 0; i < 14; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.1 + Math.random() * 0.12, 4, 4),
        new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd166 : 0xff5a36 }),
      );
      mesh.position.copy(position).add(new THREE.Vector3(0, 0.8, 0));
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 5, (Math.random() - 0.5) * 8),
        life: 0.8,
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const particle = this.particles[i];
      particle.life -= dt;
      particle.velocity.y -= (particle.gravity ?? 12) * dt;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      if (particle.growRate && particle.maxLife) {
        const elapsed = Math.max(0, particle.maxLife - particle.life);
        particle.mesh.scale.setScalar(1 + elapsed * particle.growRate);
        const mat = particle.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (particle.life / particle.maxLife) * (particle.fadeOpacity ?? 0.4));
      } else {
        particle.mesh.scale.setScalar(Math.max(0.01, particle.life));
      }
      if (particle.life <= 0) {
        this.scene.remove(particle.mesh);
        if (!particle.sharedGeometry) particle.mesh.geometry.dispose();
        (particle.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.earthWarpTimer > 0) {
      const t = clamp(this.earthWarpTimer / this.earthWarpDuration, 0, 1);
      const orbitAngle = this.player.heading + Math.PI + t * Math.PI * 2.1;
      const radius = THREE.MathUtils.lerp(9.5, 13.5, t);
      const height = THREE.MathUtils.lerp(3.2, 1.4, t);
      const carPos = this.player.group.position;
      this.camera.position.set(
        carPos.x + Math.sin(orbitAngle) * radius,
        carPos.y + height,
        carPos.z + Math.cos(orbitAngle) * radius,
      );
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(carPos.x, carPos.y + 0.8, carPos.z);
      const warpFov = THREE.MathUtils.lerp(72, 92, Math.sin(t * Math.PI));
      if (Math.abs(this.camera.fov - warpFov) > 0.05) {
        this.camera.fov = warpFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }
    const maxSpeed = Math.max(1, this.playerMaxSpeed / 3.6);
    const speedRatio = clamp(Math.abs(this.player.speed) / maxSpeed, 0, 1);
    const offroad = this.getTrackOffroadDist(this.player.group.position.x, this.player.group.position.z) > 1;

    // Dynamic FOV for speed sensation, boost, and drift.
    this.fovPunch = Math.abs(this.fovPunch) < 0.05 ? 0 : THREE.MathUtils.lerp(this.fovPunch, 0, Math.min(1, dt * 11));
    const portraitFovBonus =
      this.mode !== 'cockpit' && this.camera.aspect < 0.85
        ? clamp((0.85 - this.camera.aspect) * 28, 0, 14)
        : 0;
    const baseFov = (this.mode === 'cockpit' ? 72 : 60) + portraitFovBonus;
    const extraBoostFov =
      this.turboTimer > 0 ? 11 : this.miniTurboTimer > 0 ? 7.5 : this.boostActive ? 7 : this.slipstreamActive ? 4 : 0;
    const fovBoost =
      speedRatio * (this.mode === 'cockpit' ? 11 : 15) + this.player.driftIntensity * 2.5 + extraBoostFov + this.fovPunch;
    const targetFov = baseFov + fovBoost;
    const nextFov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 5));
    if (Math.abs(this.camera.fov - nextFov) > 0.02) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    // Decay trauma shake and add subtle high-speed / off-road vibration.
    this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
    const ambientShake =
      (offroad && Math.abs(this.player.speed) > 4 ? 0.055 * speedRatio : 0) +
      (speedRatio > 0.78 ? (speedRatio - 0.78) * 0.065 : 0);
    const shakeStrength = (this.cameraShake * this.cameraShake * 0.35 + ambientShake) * (this.mode === 'cockpit' ? 0.45 : 1);

    if (this.renderer.xr.isPresenting) {
      if (!this.started) {
        // VR Showroom Menu Mode: place viewer beside/in front of the preview car with the 3D menu panel.
        if (this.player) {
          this.player.cockpit.visible = false;
          this.player.exterior.visible = true;
          this.player.group.updateMatrixWorld(true);
          const carPos = this.player.group.position;
          const h = this.player.heading;
          const fwdX = -Math.sin(h);
          const fwdZ = -Math.cos(h);
          const rightX = Math.cos(h);
          const rightZ = -Math.sin(h);
          const vrQuat = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(0, h + Math.PI - 0.24, 0, 'YXZ'),
          );
          this.vrRig.position
            .set(
              carPos.x + fwdX * 4.5 - rightX * 1.15,
              carPos.y + 1.18,
              carPos.z + fwdZ * 4.5 - rightZ * 1.15,
            )
            .add(this.vrHeadOffset.clone().applyQuaternion(vrQuat));
          this.vrRig.quaternion.copy(vrQuat);
          this.vrRig.updateMatrixWorld(true);
          this.lightingRig.skyMesh.position.copy(this.vrRig.position);
        }
        return;
      }
      // Always keep cockpit interior visible while in VR!
      if (this.player) {
        if (!this.player.cockpit.visible) this.player.cockpit.visible = true;
        if (this.player.exterior.visible) this.player.exterior.visible = false;
        if (this.mode !== 'cockpit') this.mode = 'cockpit';
      }
      // VR Seated Cockpit Mode: lock vrRig to driver eye with strong anti-nausea Lock-to-Horizon stabilization!
      this.player.group.updateMatrixWorld(true);
      const worldEye = this.player.group.localToWorld(this.player.cockpitEye.clone());
      const carEuler = new THREE.Euler().setFromQuaternion(this.player.group.quaternion, 'YXZ');
      const vrQuat = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(carEuler.x * 0.25, carEuler.y, carEuler.z * 0.25, 'YXZ'),
      );
      this.vrRig.position.copy(worldEye).add(this.vrHeadOffset.clone().applyQuaternion(vrQuat));
      this.vrRig.quaternion.copy(vrQuat);
      this.vrRig.updateMatrixWorld(true);
      this.lightingRig.skyMesh.position.copy(this.vrRig.position);
      return;
    }

    if (this.mode === 'cockpit') {
      if (this.padCameraX !== 0 || this.padCameraY !== 0) {
        this.cockpitYaw = clamp(this.cockpitYaw + this.padCameraX * dt * 2.4, -Math.PI * 0.9, Math.PI * 0.9);
        this.cockpitPitch = clamp(this.cockpitPitch - this.padCameraY * dt * 1.6, -0.65, 0.65);
        this.cockpitLookOffset = true;
        this.cockpitReturnTimer = 0;
      } else {
        this.updateCockpitLook(dt);
      }
      this.player.group.updateMatrixWorld(true);
      const cockpitPosition = this.player.group.localToWorld(this._camEyeVec.copy(this.player.cockpitEye));
      if (shakeStrength > 0.001) {
        cockpitPosition.x += Math.sin(this.worldTime * 47) * shakeStrength;
        cockpitPosition.y += Math.cos(this.worldTime * 59) * shakeStrength * 0.7;
      }
      this.camera.position.copy(cockpitPosition);
      // Partial Lock-to-Horizon stabilization (~45% pitch/roll damping) so crests & bumps feel natural without staring at the sky!
      this._camEuler.setFromQuaternion(this.player.group.quaternion, 'YXZ');
      this._camEuler.set(this._camEuler.x * 0.55, this._camEuler.y, this._camEuler.z * 0.65, 'YXZ');
      this._camQuat.setFromEuler(this._camEuler);
      const cosPitch = Math.cos(this.cockpitPitch);
      this._camDirVec
        .set(
          Math.sin(this.cockpitYaw) * cosPitch,
          Math.sin(this.cockpitPitch),
          -Math.cos(this.cockpitYaw) * cosPitch,
        )
        .applyQuaternion(this._camQuat);
      this.camera.up.copy(this._camUpVec.set(0, 1, 0).applyQuaternion(this._camQuat));
      this.camera.lookAt(this._camLookVec.copy(cockpitPosition).add(this._camDirVec));
      return;
    }
    // Undo only the temporary wall/ceiling avoidance offset from the previous frame so OrbitControls zoom & drag work 100% freely!
    if (this.camAppliedOffset.lengthSq() > 0) {
      this.camera.position.sub(this.camAppliedOffset);
      this.camAppliedOffset.set(0, 0, 0);
    }
    const target = this._camTargetVec.copy(this.player.group.position);
    target.y += 1;
    this._camDeltaVec.copy(target).sub(this.controls.target);
    this.camera.position.add(this._camDeltaVec);
    this.controls.target.copy(target);
    if (this.padCameraX !== 0 || this.padCameraY !== 0) {
      // Right stick smoothly orbits the camera around the car in Chase/Orbit modes.
      this._camOffsetVec.copy(this.camera.position).sub(this.controls.target);
      this._camSpherical.setFromVector3(this._camOffsetVec);
      this._camSpherical.theta -= this.padCameraX * dt * 2.4;
      this._camSpherical.phi = clamp(this._camSpherical.phi + this.padCameraY * dt * 1.5, 0.16, Math.PI / 2.08);
      this.camera.position
        .copy(this.controls.target)
        .add(this._camOffsetVec.setFromSpherical(this._camSpherical));
    } else if (this.mode === 'chase') {
      // Follow travel direction slightly lagging behind nose angle so drifts
      // show the car sliding sideways through corners.
      const chaseHeading = this.player.heading - this.player.driftAngle * 0.45;
      this._camOffsetVec.copy(this.camera.position).sub(this.controls.target);
      this._camSpherical.setFromVector3(this._camOffsetVec);
      let dTheta = chaseHeading - this._camSpherical.theta;
      dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta));
      this._camSpherical.theta += dTheta * Math.min(1, dt * 6);
      this.camera.position
        .copy(this.controls.target)
        .add(this._camOffsetVec.setFromSpherical(this._camSpherical));
    }
    this.controls.update();
    const unobstructedPos = this._camUnobstructedVec.copy(this.camera.position);

    // Spring-arm camera obstruction avoidance: slide camera cleanly in front of any wall/column!
    const clearT = findCameraClearFraction(
      [this.environment, this.outgoingEnvironment, this.incomingEnvironment],
      target,
      unobstructedPos,
      1.05,
    );
    const armRate = clearT < this.camObstructionScale ? 18 : 4.5;
    this.camObstructionScale = THREE.MathUtils.lerp(
      this.camObstructionScale,
      clearT,
      Math.min(1, dt * armRate),
    );
    if (this.camObstructionScale < 0.999) {
      this.camera.position.lerpVectors(target, unobstructedPos, this.camObstructionScale);
    }
    // Universal ceiling / bridge / arch / tunnel-portal camera clearance: duck smoothly under any overhead structure!
    let safeCeilingY = findCameraClearCeilingY(
      [this.environment, this.outgoingEnvironment, this.incomingEnvironment],
      target,
      this.camera.position,
      3.0,
    );
    if (this.tunnelDarkness > 0.05) {
      safeCeilingY = Math.min(safeCeilingY, target.y + 5.2);
    }
    const minAllowedCamY = target.y + 1.15;
    let desiredDrop = 0;
    if (safeCeilingY < this.camera.position.y) {
      const clampedY = Math.max(minAllowedCamY, safeCeilingY);
      desiredDrop = Math.max(0, this.camera.position.y - clampedY);
    }
    const ceilRate = desiredDrop > this.camCeilingOffset ? 18 : 4.5;
    this.camCeilingOffset = THREE.MathUtils.lerp(
      this.camCeilingOffset,
      desiredDrop,
      Math.min(1, dt * ceilRate),
    );
    if (this.camCeilingOffset > 0.01) {
      this.camera.position.y = Math.max(minAllowedCamY, this.camera.position.y - this.camCeilingOffset);
    }
    this.camAppliedOffset.copy(this.camera.position).sub(unobstructedPos);
    if (this.camObstructionScale < 0.999 || this.camCeilingOffset > 0.01) {
      this.camera.lookAt(target);
    }
    if (shakeStrength > 0.001) {
      this.camera.position.x += Math.sin(this.worldTime * 43) * shakeStrength;
      this.camera.position.y += Math.cos(this.worldTime * 53) * shakeStrength * 0.7;
    }
  }

  setSoundEnabled(enabled: boolean) {
    const next = this.audio.setSoundEnabled(enabled);
    saveUserSettings({ sound: next });
    this.emitHud(true);
  }

  toggleSound() {
    const next = this.audio.toggleSound();
    saveUserSettings({ sound: next });
    this.emitHud(true);
  }

  private updateAudio() {
    this.audio.update({
      started: this.started,
      speed: this.player.speed,
      maxSpeedKmh: this.playerMaxSpeed,
      throttle: this.lastThrottleActive,
      carModelIndex: this.carModelIndex,
      levelIndex: this.levelIndex,
      cockpit: this.mode === 'cockpit',
      driftIntensity: this.player.driftIntensity,
      spinning: this.player.spinTimer > 0,
      boostActive: this.boostActive,
      slipstreamActive: this.slipstreamActive,
      urgentCountdown: this.gameMode === 'evolution' && this.timeRemaining <= 10 && this.timeRemaining > 0,
      gameOverOrFinished: this.gameOver || this.finished,
      transitionToLevelIndex:
        this.transitionActive && this.transitionToTheme ? LEVELS.indexOf(this.transitionToTheme) : null,
      transitionProgress: this.transitionActive ? this.transitionProgress : 0,
    });

    if (!this.started || this.paused || this.gameOver || this.finished || !this.player) {
      this.audio.updateProximityAmbience({}, LEVELS[this.levelIndex].detail, this.mode === 'cockpit');
      return;
    }

    const levels: Partial<Record<AmbientSoundKind, number>> = {};
    const playerPos = this.player.group.position;
    const envs = [this.environment, this.outgoingEnvironment, this.incomingEnvironment];
    for (const env of envs) {
      if (!env) continue;
      const anchors = env.userData.ambientSounds as AmbientSoundAnchor[] | undefined;
      if (!anchors || anchors.length === 0) continue;
      for (const anchor of anchors) {
        if (anchor.object) {
          anchor.object.getWorldPosition(this.proximityTempVec);
        } else {
          this.proximityTempVec.set(
            env.position.x + (anchor.x ?? 0),
            env.position.y + (anchor.y ?? 0),
            env.position.z + (anchor.z ?? 0),
          );
        }
        const dx = this.proximityTempVec.x - playerPos.x;
        const dy = this.proximityTempVec.y - playerPos.y;
        const dz = this.proximityTempVec.z - playerPos.z;
        const dist = Math.hypot(dx, dy * 0.8, dz);
        if (dist >= anchor.maxDist) continue;
        const linear = 1 - dist / anchor.maxDist;
        const intensity = linear * linear;
        const prev = levels[anchor.kind] ?? 0;
        if (intensity > prev) {
          levels[anchor.kind] = intensity;
        }
      }
    }
    this.audio.updateProximityAmbience(levels, LEVELS[this.levelIndex].detail, this.mode === 'cockpit');
  }

  private updateSunShadow() {
    if (!this.player) return;
    const playerPos = this.player.group.position;
    const texelSize = 116 / 1024;
    const snappedX = Math.round(playerPos.x / texelSize) * texelSize;
    const snappedZ = Math.round(playerPos.z / texelSize) * texelSize;
    const sun = this.lightingRig.sun;
    const offset = this.lightingRig.sunOffset;
    sun.target.position.set(snappedX, 0, snappedZ);
    sun.position.set(snappedX + offset.x, offset.y, snappedZ + offset.z);
    sun.target.updateMatrixWorld();
  }

  private updateTransition() {
    if (!this.transitionActive) return;
    // Progress follows the car's own travel through the change zone, so the
    // landscape change is paced smoothly by how fast the player actually drives.
    const span = Math.max(1, this.transitionStartZ - TRANSITION_ZONE_END);
    const progress = clamp((this.transitionStartZ - this.player.group.position.z) / span, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    this.transitionProgress = eased;

    this.updateTransitionColors(eased);
    this.updateTransitionLighting(eased);
    if (this.player.group.position.z <= TRANSITION_ZONE_END) this.finishTransition();
  }

  private formatTime(seconds: number) {
    return formatRaceTime(seconds);
  }

  private computeGear() {
    return computeVehicleGear(this.player.speed, this.playerMaxSpeed, this.carModelIndex);
  }

  private updateCockpitDashboard(dt: number) {
    if (this.mode !== 'cockpit' || !this.player.dashboard) return;
    this.dashboardTimer += dt;
    const minInterval = this.vrActive ? 0.1 : 0.05;
    if (this.dashboardTimer < minInterval) return;
    this.dashboardTimer = 0;

    const { canvas, context, texture } = this.player.dashboard;
    const w = canvas.width;
    const h = canvas.height;
    const kmh = Math.round(Math.abs(this.player.speed) * 3.6);
    const maxSpeed = Math.max(1, this.playerMaxSpeed);
    const speedRatio = clamp(kmh / maxSpeed, 0, 1);
    const gear = this.computeGear();
    const totalGears = this.carModelIndex === 5 ? 8 : this.carModelIndex === 4 ? 6 : 5;
    const gearPos = speedRatio * totalGears;
    const rpmRatio = kmh < 2 ? 0.12 : clamp(0.22 + (gearPos - Math.floor(gearPos)) * 0.78, 0.18, 1);

    context.fillStyle = '#091118';
    context.fillRect(0, 0, w, h);
    context.strokeStyle = '#1e3342';
    context.lineWidth = 4;
    context.strokeRect(4, 4, w - 8, h - 8);

    // Top F1-style RPM LED shift bar
    const ledCount = 14;
    const ledGap = 6;
    const ledW = (w - 40 - ledGap * (ledCount - 1)) / ledCount;
    const litLeds = Math.round(rpmRatio * ledCount);
    for (let i = 0; i < ledCount; i += 1) {
      const x = 20 + i * (ledW + ledGap);
      const isLit = i < litLeds;
      const color = i < 6 ? '#39e58c' : i < 10 ? '#ffd166' : '#ff4733';
      context.fillStyle = isLit ? color : '#18242e';
      context.fillRect(x, 18, ledW, 22);
    }

    // Center speed readout
    context.fillStyle = '#f7f7f2';
    context.font = 'bold 104px Arial';
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(String(kmh).padStart(3, '0'), 24, 152);
    context.fillStyle = '#5ce1e6';
    context.font = 'bold 24px Arial';
    context.fillText('KM/H', 216, 152);

    // Gear badge on the right
    context.fillStyle = '#ff5a36';
    context.fillRect(w - 122, 62, 98, 100);
    context.fillStyle = '#0b1218';
    context.font = 'bold 74px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(gear, w - 73, 114);

    // Bottom telemetry strip: countdown timer (Evolution) or live lap timer (Free / Time Attack)
    context.fillStyle = '#13212c';
    context.fillRect(20, h - 66, w - 40, 44);
    context.font = 'bold 28px monospace';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    if (this.gameMode === 'evolution') {
      const wholeSec = Math.max(0, Math.ceil(this.timeRemaining));
      const mins = Math.floor(wholeSec / 60).toString().padStart(2, '0');
      const secs = (wholeSec % 60).toString().padStart(2, '0');
      context.fillStyle = this.timeRemaining <= 10 ? '#ff5a36' : '#f7f7f2';
      context.fillText(`T ${mins}:${secs}`, 34, h - 44);
    } else {
      const elapsedSec = Math.max(0, this.simLapMs / 1000);
      const mins = Math.floor(elapsedSec / 60).toString().padStart(2, '0');
      const secs = Math.floor(elapsedSec % 60).toString().padStart(2, '0');
      const tenths = Math.floor((elapsedSec % 1) * 10);
      context.fillStyle = '#5ce1e6';
      context.fillText(`${mins}:${secs}.${tenths}`, 34, h - 44);
    }

    if (this.player.airHeight > 0.25) {
      context.fillStyle = '#5ce1e6';
      context.fillRect(w - 148, h - 60, 118, 32);
      context.fillStyle = '#0b1218';
      context.font = 'bold 22px Arial';
      context.textAlign = 'center';
      context.fillText('AIR JUMP', w - 89, h - 44);
    } else if (this.boostActive) {
      context.fillStyle = '#ff5a36';
      context.fillRect(w - 148, h - 60, 118, 32);
      context.fillStyle = '#fff';
      context.font = 'bold 22px Arial';
      context.textAlign = 'center';
      context.fillText(this.carModelIndex === 5 ? 'DRS/ERS' : 'BOOST', w - 89, h - 44);
    } else if (this.slipstreamActive) {
      context.fillStyle = '#5ce1e6';
      context.fillRect(w - 148, h - 60, 118, 32);
      context.fillStyle = '#0b1218';
      context.font = 'bold 22px Arial';
      context.textAlign = 'center';
      context.fillText('SCIA', w - 89, h - 44);
    } else if (this.player.driftIntensity > 0.2) {
      context.fillStyle = '#ffd166';
      context.fillRect(w - 148, h - 60, 118, 32);
      context.fillStyle = '#0b1218';
      context.font = 'bold 22px Arial';
      context.textAlign = 'center';
      context.fillText('DRIFT', w - 89, h - 44);
    } else if (this.gameMode === 'race') {
      const pos = this.computeRacePosition();
      context.fillStyle = '#ffd166';
      context.font = 'bold 22px monospace';
      context.textAlign = 'right';
      const mTxt = this.missileAmmo > 0 ? ` M×${this.missileAmmo}` : '';
      context.fillText(`P${pos}/${RACE_AI_COUNT + 1} · G${Math.max(1, this.lap)}/${this.raceTotalLaps}${mTxt}`, w - 28, h - 44);
    } else {
      context.fillStyle = '#9eabb2';
      context.font = 'bold 20px Arial';
      context.textAlign = 'right';
      context.fillText(LEVELS[this.levelIndex].name.slice(0, 14), w - 32, h - 44);
    }

    if (this.carModelIndex >= 3 || this.vrActive) {
      context.fillStyle = '#18242e';
      context.fillRect(20, h - 18, w - 40, 8);
      context.fillStyle = this.boostActive ? '#ff5a36' : '#5ce1e6';
      context.fillRect(20, h - 18, ((w - 40) * this.boostCharge) / 100, 8);
    }
    if (this.vrActive) {
      context.fillStyle = '#8fa6b3';
      context.font = 'bold 17px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('[Y] MENU', w / 2, h - 44);
    }

    texture.needsUpdate = true;
  }

  private buildMinimapState(): MinimapState {
    const pos = this.player?.group.position ?? new THREE.Vector3(0, 0, 720);
    const px = pos.x;
    const pz = pos.z;
    if (this.activeCircuit) {
      const roadPoints: [number, number][] = [];
      const samples = this.activeCircuit.samples;
      for (let i = 0; i < samples.length; i += 6) {
        roadPoints.push([samples[i].pos.x, samples[i].pos.z]);
      }
      roadPoints.push([samples[0].pos.x, samples[0].pos.z]);
      const aiPoints: [number, number][] = this.aiCars.map((ai) => [
        ai.group.position.x,
        ai.group.position.z,
      ]);
      const ghostPoint: [number, number] | null =
        this.ghostMesh && this.ghostMesh.visible
          ? [this.ghostMesh.position.x, this.ghostMesh.position.z]
          : null;
      return {
        isCircuit: true,
        playerX: px,
        playerZ: pz,
        playerHeading: this.player?.heading ?? 0,
        roadPoints,
        forkLeftPoints: [],
        forkRightPoints: [],
        aiPoints,
        ghostPoint,
      };
    }
    const zMin = pz - 240;
    const zMax = pz + 45;
    const roadPoints: [number, number][] = [];
    const forkLeftPoints: [number, number][] = [];
    const forkRightPoints: [number, number][] = [];
    for (let z = zMax; z >= zMin; z -= 15) {
      if (z >= FORK_ENTRY_Z) {
        roadPoints.push([roadCenterX(z), z]);
      } else {
        const sp = forkSpread(z);
        const cx = roadCenterX(z);
        forkLeftPoints.push([cx - sp, z]);
        forkRightPoints.push([cx + sp, z]);
      }
    }
    const aiPoints: [number, number][] = [];
    for (const ai of this.aiCars) {
      const dz = ai.group.position.z - pz;
      if (dz >= -240 && dz <= 45) {
        aiPoints.push([ai.group.position.x, ai.group.position.z]);
      }
    }
    const ghostPoint: [number, number] | null =
      this.ghostMesh && this.ghostMesh.visible
        ? [this.ghostMesh.position.x, this.ghostMesh.position.z]
        : null;
    return {
      isCircuit: false,
      playerX: px,
      playerZ: pz,
      playerHeading: this.player?.heading ?? 0,
      roadPoints,
      forkLeftPoints,
      forkRightPoints,
      aiPoints,
      ghostPoint,
    };
  }

  private emitHud(force = false) {
    const hudInterval = this.vrActive ? 1.0 : 0.1;
    if (!force && this.hudTimer < hudInterval) return;
    this.hudTimer = 0;
    const speed = Math.round(Math.abs(this.player.speed) * 3.6);
    const currentTheme = LEVELS[this.levelIndex];
    const currentModel = CAR_MODELS[this.carModelIndex];
    const forkLeftName = LEVELS[this.getNextLevelIndex('left')].name;
    const forkRightName = LEVELS[this.getNextLevelIndex('right')].name;
    const zPos = this.player?.group.position.z ?? 720;
    const gateProgress = this.activeCircuit
      ? this.gameMode === 'race' && this.lap === 0
        ? 0
        : clamp(this.prevCircuitS / this.activeCircuit.totalLength, 0, 1)
      : clamp((ROAD_START_Z - zPos) / (ROAD_START_Z - 0), 0, 1);
    const showForkPrompt =
      this.started &&
      !this.transitionActive &&
      !this.isCircuitMode() &&
      zPos > 0 &&
      zPos < 145;
    if ((this.finished || this.gameOver) && this.frozenRunTimeMs === null) {
      this.frozenRunTimeMs = Math.max(0, Math.round(this.simRunMs));
    }
    const effectiveRunMs = this.frozenRunTimeMs ?? Math.max(0, Math.round(this.simRunMs));
    const position = this.gameMode === 'race' ? this.computeRacePosition() : 1;
    const lightStep = this.raceCountdown > 0 ? Math.ceil(this.raceCountdown / 0.8) : 0;
    const { gapAhead, gapBehind } = this.computeRaceGaps();
    this.onHud({
      runId: this.runId,
      started: this.started,
      paused: this.paused,
      gameMode: this.gameMode,
      speed,
      gear: this.computeGear(),
      lap: this.gameMode === 'race' ? Math.max(1, this.lap) : this.lap,
      totalLaps: this.gameMode === 'race' ? this.raceTotalLaps : 0,
      position,
      totalRacers: this.gameMode === 'race' ? RACE_AI_COUNT + 1 : 1,
      raceCountdown: lightStep,
      sharpTurn: this.computeSharpTurn(),
      time:
        this.finished || this.gameOver
          ? this.lastGateTime
          : this.raceCountdown > 0
            ? '00:00.000'
            : this.formatTime(this.simLapMs / 1000),
      collision: this.collisionTimer > 0,
      mode: this.mode,
      sound: this.audio.soundOn,
      musicTrack: this.audio.getMusicTrack(),
      gamepadConnected: this.gamepadConnected,
      vrSupported: this.vrSupported,
      vrActive: this.vrActive,
      level: this.levelIndex + 1,
      levelName: currentTheme.name,
      biomeEffect: currentTheme.physics.label,
      gateProgress,
      forkLeftName,
      forkRightName,
      showForkPrompt,
      gateTime: this.lastGateTime,
      lapTimes: this.lapTimes,
      bestTime: this.bestTimeMs !== null ? this.formatTime(this.bestTimeMs / 1000) : null,
      timeRemaining: this.timeRemaining,
      gateReward: this.gateReward,
      carName: currentModel.name,
      abilityName: currentModel.abilityName,
      abilityDesc: currentModel.abilityDesc,
      abilityActive: this.abilityActive,
      canBoost: this.carModelIndex >= 3,
      boostCharge: Math.round(this.boostCharge),
      maxSpeed: this.playerMaxSpeed,
      runTimeMs: effectiveRunMs,
      activePowerUp: this.turboTimer > 0 ? 'turbo' : this.ghostPowerTimer > 0 ? 'ghost' : null,
      powerUpRemaining: Math.max(this.turboTimer, this.ghostPowerTimer),
      missileAmmo: this.missileAmmo,
      slipstream: this.slipstreamActive,
      missileHits: this.missileHits,
      nearMissCount: this.nearMissCount,
      gameOver: this.gameOver,
      finished: this.finished,
      notice: this.notice,
      qualityTier: this.qualityTier,
      edgeFlash: this.edgeFlash,
      edgeFlashId: this.edgeFlashId,
      comboCount: this.comboCount,
      comboMultiplier: this.getComboMultiplier(),
      comboProgress: this.comboCount > 0 ? clamp(this.comboTimer / this.comboMaxTime, 0, 1) : 0,
      comboLabel: this.comboLabel,
      opponentGhostName:
        this.gameMode === 'time_attack' && this.opponentGhost ? this.opponentGhost.name : null,
      raceDifficulty: this.raceDifficulty,
      gapAhead,
      gapBehind,
      fastestLapTime: this.fastestLapMs !== null ? this.formatTime(this.fastestLapMs / 1000) : null,
      fastestLapHolder: this.fastestLapHolder,
      playerHasFastestLap: this.fastestLapHolder === 'TU',
      raceStandings: this.gameMode === 'race' && this.finished ? this.raceStandingsCache : undefined,
      isChampionship: this.isChampionship,
      championshipStage: this.championshipStage,
      championshipTotalStages: this.championshipTotalStages,
      minimap: this.buildMinimapState(),
    });
  }

  private animate() {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    this.updateQualityMonitor(rawDt);
    const dt = Math.min(rawDt, 0.05);
    this.worldTime += dt;
    this.hudTimer += dt;
    this.collisionTimer = Math.max(0, this.collisionTimer - dt);
    this.noticeTimer = Math.max(0, this.noticeTimer - dt);
    if (this.noticeTimer === 0 && !this.gameOver && !this.finished) this.notice = '';

    if (this.paused) {
      this.physicsStep.reset();
      // Still poll gamepad Start/A/B while paused so controller can resume or return to menu.
      this.audio.update({
        started: false,
        speed: 0,
        maxSpeedKmh: this.playerMaxSpeed,
        throttle: false,
        carModelIndex: this.carModelIndex,
        levelIndex: this.levelIndex,
        cockpit: this.mode === 'cockpit',
        driftIntensity: 0,
        spinning: false,
        boostActive: false,
        slipstreamActive: false,
        urgentCountdown: false,
        gameOverOrFinished: true,
      });
      this.audio.updateProximityAmbience({}, LEVELS[this.levelIndex].detail, this.mode === 'cockpit');
      if (this.renderer.xr.isPresenting) {
        this.readVRControllerInput();
        this.updateCamera(dt);
        this.updateVrUi();
        this.lightingRig.skyMesh.position.copy(this.vrRig.position);
      }
      this.renderFrame();
      return;
    }

    if (this.started && this.gameMode === 'evolution' && !this.gameOver && !this.finished) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      const wholeSec = Math.ceil(this.timeRemaining);
      if (wholeSec <= 10 && wholeSec > 0 && wholeSec < this.lastUrgentSecond) {
        this.lastUrgentSecond = wholeSec;
        this.audio.playCountdownTick(wholeSec);
      } else if (wholeSec > 10) {
        this.lastUrgentSecond = 11;
      }
      if (this.timeRemaining === 0) {
        this.gameOver = true;
        this.player.speed = 0;
        this.aiCars.forEach((car) => { car.speed = 0; });
        this.keys = {};
        this.notice = 'TEMPO SCADUTO';
        this.noticeTimer = 999;
      }
    }

    if (this.started && !this.gameOver && !this.finished) {
      if (this.raceCountdown > 0) {
        this.raceCountdown = Math.max(0, this.raceCountdown - dt);
        const step = this.raceCountdown > 0 ? Math.ceil(this.raceCountdown / 0.8) : 0;
        if (step !== this.lastStartLightStep) {
          this.lastStartLightStep = step;
          if (step > 0) {
            this.audio.playCountdownTick(step);
          } else {
            this.simLapMs = 0;
            this.simGateMs = 0;
            this.simRunMs = 0;
            this.aiLapElapsedMs = [];
            if (this.gameMode === 'race' && this.lastThrottleActive) {
              this.turboTimer = Math.max(this.turboTimer, 1.5);
              this.player.speed = Math.max(this.player.speed, 22);
              this.notice = '⚡ PARTENZA RAZZO!';
              this.noticeTimer = 1.4;
              this.triggerImpactFeedback('turbo', 0.22, 3.8, 0.75, 0.28);
            } else {
              this.notice = 'VIA!';
              this.noticeTimer = 1.0;
            }
            this.audio.playBoostSound();
          }
          this.emitHud(true);
        }
      }
      // Fixed-timestep (60 Hz) physics, AI, collisions, hazards & combat for framerate independence.
      this.physicsStep.advance(dt, (fixedDt) => {
        if (this.gameOver || this.finished) return;
        if (this.raceCountdown <= 0 && this.earthWarpTimer === 0) {
          const dtMs = fixedDt * 1000;
          this.simRunMs += dtMs;
          this.simLapMs += dtMs;
          this.simGateMs += dtMs;
        }
        this.updatePlayer(fixedDt);
        this.handleEnvironmentCollisions();
        this.updateGhost(fixedDt);
        const px = this.player.group.position.x;
        const pz = this.player.group.position.z;
        const lowQuality = this.qualityTier === 'low';
        this.aiCars.forEach((car, index) => {
          this.updateAi(car, index, fixedDt);
          if (lowQuality) {
            const dx = car.group.position.x - px;
            const dz = car.group.position.z - pz;
            car.group.visible = dx * dx + dz * dz < 170 * 170;
          } else if (!car.group.visible) {
            car.group.visible = true;
          }
        });
        this.handleCollisions(fixedDt);
        this.handleRoadHazards(fixedDt);
        this.updatePowerUpsAndCombat(fixedDt);
      });
    } else {
      this.physicsStep.reset();
      this.player.speed = 0;
      this.aiCars.forEach((car) => { car.speed = 0; });
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      this.gamepadConnected = !!pads.find((item) => item && item.connected);
      if (!this.started) {
        // Gentle scenic orbit around the car on the start screen.
        const pos = this.player.group.position;
        const angle = this.worldTime * 0.25;
        this.camera.position.set(pos.x + Math.sin(angle) * 14, pos.y + 6.5, pos.z + Math.cos(angle) * 14);
        this.controls.target.set(pos.x, pos.y + 1, pos.z);
        this.controls.update();
      }
    }
    this.updateAtmospheres(dt);
    [this.environment, this.outgoingEnvironment, this.incomingEnvironment].forEach((env) => {
      if (!env) return;
      updateLightingAnimations(env, this.worldTime);
      updateMarsAnimations(env, this.worldTime, dt);
      updateEarthBiomeAnimations(env, this.worldTime, dt, this.player.group.position);
      updateExoticBiomeAnimations(env, this.worldTime, dt);
      updateWorldPropAnimations(env, this.worldTime, dt);
    });
    this.updateParticles(dt);
    if (this.finished) {
      this.fireworkTimer -= dt;
      if (this.fireworkTimer <= 0 && this.fireworkCount < 24) {
        this.spawnFirework();
        this.audio.playFireworkSound();
        this.fireworkCount += 1;
        this.fireworkTimer = 0.35 + Math.random() * 0.35;
      }
    }
    if (this.transitionActive && !this.gameOver && !this.finished) this.updateTransition();
    if (!this.vrActive) {
      this.updateSunShadow();
    }
    updatePooledAccentLights(
      this.lightingRig,
      [this.environment, this.outgoingEnvironment, this.incomingEnvironment],
      this.player.group.position,
      this.worldTime,
      this.vrActive ? 1 : 2,
    );
    this.lightingRig.skyMaterial.uniforms.uTime.value = this.worldTime;
    this.updateTunnelDarkness(dt);
    this.updateAudio();
    if (this.started || this.renderer.xr.isPresenting) this.updateCamera(dt);
    this.updateVrLaserState(dt);
    this.updateVrUi();
    this.lightingRig.skyMesh.position.copy(this.renderer.xr.isPresenting ? this.vrRig.position : this.camera.position);
    this.updateCockpitDashboard(dt);
    this.emitHud();
    this.renderFrame();
  }

  private getVrOverlayState(kind: 'pause' | 'finish'): VrOverlayState {
    const effectiveRunMs = this.frozenRunTimeMs ?? Math.max(0, Math.round(this.simRunMs));
    return {
      kind,
      gameMode: this.gameMode,
      finished: this.finished,
      gameOver: this.gameOver,
      levelName: LEVELS[this.levelIndex].name,
      carName: CAR_MODELS[this.carModelIndex].name,
      position: this.gameMode === 'race' ? this.computeRacePosition() : 1,
      totalRacers: this.gameMode === 'race' ? RACE_AI_COUNT + 1 : 1,
      runTimeFormatted: this.formatTime(effectiveRunMs / 1000),
      fastestLapTime: this.fastestLapMs !== null ? this.formatTime(this.fastestLapMs / 1000) : null,
      fastestLapHolder: this.fastestLapHolder,
      lapTimes: this.lapTimes,
      raceStandings: this.gameMode === 'race' && this.finished ? this.raceStandingsCache : [],
      isChampionship: this.isChampionship,
      championshipStage: this.championshipStage,
      championshipTotalStages: this.championshipTotalStages,
      canAdvanceRace: this.vrCanAdvanceRace,
      autoAccel: this.autoAccel,
      soundEnabled: this.audio.soundOn,
      selectedMusic: this.audio.getMusicTrack(),
      vrTargetScore: this.vrLaserSystem?.getScore() ?? 0,
      vrTargetsHit: this.vrLaserSystem?.getHitCount() ?? 0,
      vrTargetsTotal: this.vrLaserSystem?.getTotalCount() ?? 0,
    };
  }

  private updateVrLaserState(dt: number) {
    const isLaserActive =
      this.renderer.xr.isPresenting &&
      this.started &&
      !this.paused &&
      !this.gameOver &&
      !this.finished &&
      this.gameMode === 'time_attack' &&
      this.vrLaserSystem.hasTargets();

    this.vrMenu.setLaserPistolMode(isLaserActive);
    if (!isLaserActive) return;

    this.vrLaserSystem.update(dt);
    this.vrLaserRecoil = Math.max(0, this.vrLaserRecoil - dt * 8);
    this.vrLaserFlashTimer = Math.max(0, this.vrLaserFlashTimer - dt);

    let aimHitDist: number | null = null;
    if (this.vrMenu.getRightPistolWorldRay(this.vrRayOrigin, this.vrRayDir)) {
      const aim = this.vrLaserSystem.findAimTarget(this.vrRayOrigin, this.vrRayDir);
      if (aim) aimHitDist = aim.distance;
    }
    this.vrMenu.updateLaserPistolVisual(aimHitDist, this.vrLaserRecoil, this.vrLaserFlashTimer > 0);
  }

  private updateVrUi() {
    if (!this.renderer.xr.isPresenting) {
      this.vrMenu.setPanelMode('none');
      this.vrMenu.updateVisor({
        visible: false,
        raceCountdown: 0,
        showForkPrompt: false,
        forkLeftName: '',
        forkRightName: '',
        notice: '',
      });
      return;
    }

    if (!this.started) {
      this.vrMenu.setPanelMode('menu');
      this.vrMenu.update(this.renderer, this.getVrMenuState());
      this.vrMenu.updateVisor({
        visible: false,
        raceCountdown: 0,
        showForkPrompt: false,
        forkLeftName: '',
        forkRightName: '',
        notice: '',
      });
      return;
    }

    if (this.finished || this.gameOver) {
      this.vrMenu.setPanelMode('finish');
      this.vrMenu.updateOverlay(this.renderer, this.getVrOverlayState('finish'));
      this.vrMenu.updateVisor({
        visible: false,
        raceCountdown: 0,
        showForkPrompt: false,
        forkLeftName: '',
        forkRightName: '',
        notice: '',
      });
      return;
    }

    if (this.paused) {
      this.vrMenu.setPanelMode('pause');
      this.vrMenu.updateOverlay(this.renderer, this.getVrOverlayState('pause'));
      this.vrMenu.updateVisor({
        visible: false,
        raceCountdown: 0,
        showForkPrompt: false,
        forkLeftName: '',
        forkRightName: '',
        notice: '',
      });
      return;
    }

    this.vrMenu.setPanelMode('none');
    const zPos = this.player.group.position.z;
    const showForkPrompt =
      this.started &&
      !this.transitionActive &&
      !this.isCircuitMode() &&
      zPos > 0 &&
      zPos < 145;
    this.vrMenu.updateVisor({
      visible: true,
      raceCountdown: this.raceCountdown,
      showForkPrompt,
      forkLeftName: LEVELS[this.getNextLevelIndex('left')].name,
      forkRightName: LEVELS[this.getNextLevelIndex('right')].name,
      notice: this.notice,
      targetScore: this.gameMode === 'time_attack' ? this.vrLaserSystem.getScore() : 0,
      targetsHit: this.gameMode === 'time_attack' ? this.vrLaserSystem.getHitCount() : 0,
      targetsTotal: this.gameMode === 'time_attack' ? this.vrLaserSystem.getTotalCount() : 0,
    });
  }

  private updateTunnelDarkness(dt: number) {
    if (this.transitionActive) return;
    const samples = this.environment?.userData.tunnelSamples as THREE.Vector3[] | undefined;
    let inside = false;
    if (samples && samples.length > 0 && this.player) {
      const pp = this.player.group.position;
      for (let i = 0; i < samples.length; i += 1) {
        const s = samples[i];
        const dx = pp.x - s.x;
        const dz = pp.z - s.z;
        if (dx * dx + dz * dz < 16.5 * 16.5 && Math.abs(pp.y - s.y) < 12) {
          inside = true;
          break;
        }
      }
    }
    const targetDark = inside ? 1 : 0;
    const prev = this.tunnelDarkness;
    this.tunnelDarkness = THREE.MathUtils.lerp(prev, targetDark, Math.min(1, dt * 5.2));
    if (Math.abs(this.tunnelDarkness - targetDark) < 0.002) this.tunnelDarkness = targetDark;
    if (this.tunnelDarkness <= 0.001 && prev <= 0.001) return;

    const d = this.tunnelDarkness;
    const profile = BIOME_LIGHTING[LEVELS[this.levelIndex].detail];
    // Dim direct sunlight on the car roof when under the pyramid ceiling — NEVER shrink fog/visibility!
    this.lightingRig.sun.intensity = profile.sunIntensity * (1 - d * 0.82);
    this.lightingRig.hemisphere.intensity = profile.hemiIntensity * (1 - d * 0.45);
    this.lightingRig.rim.intensity = profile.rimIntensity * (1 - d * 0.78);

    if (this.player?.headLight) {
      this.player.headLight.intensity = Math.max(profile.headlightIntensity, d * 6.8);
    }
    if (this.player?.headlightBeamMat) {
      this.player.headlightBeamMat.opacity = profile.headlightBeamOpacity;
    }
    if (d > 0.05) {
      for (const light of this.lightingRig.accentLights) {
        light.intensity *= 1 + d * 1.45;
      }
    }
  }

  private setCarGhostVisual(car: RaceCar, active: boolean) {
    car.exterior.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const isArray = Array.isArray(obj.material);
      const mats = isArray ? [...obj.material] : [obj.material];
      let replaced = false;
      for (let i = 0; i < mats.length; i += 1) {
        let mat = mats[i];
        if (!mat || !(mat instanceof THREE.MeshStandardMaterial)) continue;
        if (active) {
          if (mat.userData.sharedMaterial) {
            mat = mat.clone();
            mat.userData.sharedMaterial = false;
            mats[i] = mat;
            replaced = true;
          }
          if (mat.userData.origOpacity === undefined) {
            mat.userData.origOpacity = mat.opacity;
            mat.userData.origTransparent = mat.transparent;
          }
          mat.transparent = true;
          mat.opacity = Math.min(mat.opacity, 0.44);
        } else if (mat.userData.origOpacity !== undefined) {
          mat.opacity = mat.userData.origOpacity as number;
          mat.transparent = mat.userData.origTransparent as boolean;
        }
      }
      if (replaced) {
        obj.material = isArray ? mats : mats[0];
      }
    });
  }

  private setPlayerGhostVisual(active: boolean) {
    if (!this.player || this.ghostVisualApplied === active) return;
    this.ghostVisualApplied = active;
    this.setCarGhostVisual(this.player, active);
  }

  private disposeMissileMesh(mesh: THREE.Group) {
    disposeSceneMissileMesh(this.scene, mesh);
  }

  private clearCombatEntities() {
    clearCombatEntitiesFromScene(this.scene, this.activeMissiles, this.explosionParticles);
  }

  private spawnMissileEntity(
    origin: THREE.Vector3,
    heading: number,
    speed: number,
    target: RaceCar | null,
    fromAi = false,
  ) {
    this.activeMissiles.push(
      createMissileEntity(this.scene, origin, heading, speed, target, fromAi),
    );
  }

  fireMissile() {
    if (!this.started || this.paused || this.gameOver || this.finished) return;
    if (this.missileAmmo <= 0) return;
    this.missileAmmo -= 1;

    // Pick closest AI car ahead along the player's actual 360° heading vector (works on both highways & circuits)
    const pPos = this.player.group.position;
    const fwdX = -Math.sin(this.player.heading);
    const fwdZ = -Math.cos(this.player.heading);
    const rightX = Math.cos(this.player.heading);
    const rightZ = -Math.sin(this.player.heading);
    let bestTarget: RaceCar | null = null;
    let bestScore = Infinity;
    for (const ai of this.aiCars) {
      const dx = ai.group.position.x - pPos.x;
      const dz = ai.group.position.z - pPos.z;
      const ahead = dx * fwdX + dz * fwdZ;
      const lateral = Math.abs(dx * rightX + dz * rightZ);
      if (ahead > 2 && ahead < 155 && lateral < 24) {
        const score = ahead + lateral * 2;
        if (score < bestScore) {
          bestScore = score;
          bestTarget = ai;
        }
      }
    }

    this.spawnMissileEntity(pPos, this.player.heading, Math.max(92, this.player.speed + 68), bestTarget, false);
    this.audio.playMissileLaunchSound();
    this.notice = bestTarget ? '🚀 MISSILE AGGANCIATO!' : '🚀 MISSILE LANCIATO!';
    this.noticeTimer = 1.0;
  }

  private spawnExplosion(origin: THREE.Vector3) {
    this.audio.playExplosionSound();
    this.cameraShake = Math.min(1, this.cameraShake + 0.55);
    spawnExplosionParticles(this.scene, origin, this.explosionParticles);
  }

  private updatePowerUpsAndCombat(dt: number) {
    if (this.turboTimer > 0) {
      this.turboTimer = Math.max(0, this.turboTimer - dt);
    }
    if (this.ghostPowerTimer > 0) {
      this.ghostPowerTimer = Math.max(0, this.ghostPowerTimer - dt);
      if (this.ghostPowerTimer <= 0) {
        this.setPlayerGhostVisual(false);
      }
    }
    for (let i = 0; i < this.aiCars.length; i += 1) {
      if ((this.aiTurboTimers[i] ?? 0) > 0) {
        this.aiTurboTimers[i] = Math.max(0, this.aiTurboTimers[i] - dt);
      }
      if ((this.aiGhostTimers[i] ?? 0) > 0) {
        this.aiGhostTimers[i] = Math.max(0, this.aiGhostTimers[i] - dt);
        if (!this.aiGhostVisuals[i]) {
          this.aiGhostVisuals[i] = true;
          this.setCarGhostVisual(this.aiCars[i], true);
        }
      } else if (this.aiGhostVisuals[i]) {
        this.aiGhostVisuals[i] = false;
        this.setCarGhostVisual(this.aiCars[i], false);
      }
    }

    const activeEnvs = new Set<THREE.Group>();
    [this.environment, this.outgoingEnvironment, this.incomingEnvironment].forEach((env) => {
      if (env) activeEnvs.add(env);
    });

    const playerPos = this.player.group.position;
    for (const pu of this.roadPowerUps) {
      if (!activeEnvs.has(pu.environment)) continue;
      if (pu.collected) {
        pu.respawnTimer -= dt;
        if (pu.respawnTimer <= 0) {
          pu.collected = false;
          pu.group.visible = true;
        }
        continue;
      }

      pu.core.rotation.y += dt * 2.4;
      pu.core.position.y = 1.25 + Math.sin(this.worldTime * 3.8) * 0.22;
      pu.ring.rotation.x = this.worldTime * 2.2;
      pu.ring.rotation.y = this.worldTime * 1.6;

      pu.environment.updateWorldMatrix(true, false);
      const localPlayer = pu.environment.worldToLocal(this._puLocalVec.copy(playerPos));
      const dx = localPlayer.x - pu.group.position.x;
      const dz = localPlayer.z - pu.group.position.z;
      if (dx * dx + dz * dz < 11.5 && this.player.airHeight < 3.0) {
        pu.collected = true;
        pu.respawnTimer = 12;
        pu.group.visible = false;
        this.audio.playPowerUpSound(pu.type);

        if (pu.type === 'turbo') {
          this.turboTimer = 3.8;
          this.boostCharge = 100;
          this.notice = '⚡ TURBO OVERDRIVE · 3.8s!';
          this.noticeTimer = 1.6;
          this.triggerImpactFeedback('turbo', 0.24, 4.5, 0.45, 0.32);
        } else if (pu.type === 'ghost') {
          this.ghostPowerTimer = 6.0;
          this.setPlayerGhostVisual(true);
          this.notice = '👻 SCUDO FANTASMA · 6.0s!';
          this.noticeTimer = 1.6;
        } else {
          this.missileAmmo = Math.min(2, this.missileAmmo + 1);
          this.notice = '🚀 +1 MISSILE VARCO · PREMI F!';
          this.noticeTimer = 1.6;
        }
        continue;
      }

      // In Gran Premio mode, competitive AI racers can also collect & use power-ups!
      if (this.gameMode === 'race' && this.raceCountdown <= 0) {
        for (let aiIdx = 0; aiIdx < this.aiCars.length; aiIdx += 1) {
          const aiCar = this.aiCars[aiIdx];
          const localAi = pu.environment.worldToLocal(this._puLocalVec.copy(aiCar.group.position));
          const adx = localAi.x - pu.group.position.x;
          const adz = localAi.z - pu.group.position.z;
          if (adx * adx + adz * adz < 11.5 && aiCar.airHeight < 3.0) {
            pu.collected = true;
            pu.respawnTimer = 12;
            pu.group.visible = false;
            if (pu.type === 'turbo') {
              this.aiTurboTimers[aiIdx] = 3.5;
            } else if (pu.type === 'ghost') {
              this.aiGhostTimers[aiIdx] = 5.0;
            } else {
              // AI locks onto the closest target genuinely AHEAD along its heading vector
              const afx = -Math.sin(aiCar.heading);
              const afz = -Math.cos(aiCar.heading);
              const arx = Math.cos(aiCar.heading);
              const arz = -Math.sin(aiCar.heading);
              const pdx = playerPos.x - aiCar.group.position.x;
              const pdz = playerPos.z - aiCar.group.position.z;
              const pAhead = pdx * afx + pdz * afz;
              const pLat = Math.abs(pdx * arx + pdz * arz);
              let targetCar: RaceCar | null = pAhead > 4 && pAhead < 125 && pLat < 22 ? this.player : null;
              if (!targetCar) {
                let bestAhead = Infinity;
                for (let o = 0; o < this.aiCars.length; o += 1) {
                  if (o === aiIdx) continue;
                  const other = this.aiCars[o];
                  const odx = other.group.position.x - aiCar.group.position.x;
                  const odz = other.group.position.z - aiCar.group.position.z;
                  const oAhead = odx * afx + odz * afz;
                  const oLat = Math.abs(odx * arx + odz * arz);
                  if (oAhead > 4 && oAhead < 125 && oLat < 22 && oAhead < bestAhead) {
                    bestAhead = oAhead;
                    targetCar = other;
                  }
                }
              }
              this.spawnMissileEntity(
                aiCar.group.position,
                aiCar.heading,
                Math.max(88, aiCar.speed + 60),
                targetCar,
                true,
              );
            }
            break;
          }
        }
      }
    }

    // Update homing missiles
    for (let i = this.activeMissiles.length - 1; i >= 0; i -= 1) {
      const m = this.activeMissiles[i];
      m.life -= dt;
      if (m.target && m.target.airHeight < 4) {
        const toTargetX = m.target.group.position.x - m.mesh.position.x;
        const toTargetZ = m.target.group.position.z - m.mesh.position.z;
        const desiredHeading = Math.atan2(-toTargetX, -toTargetZ);
        let diff = desiredHeading - m.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        m.heading += diff * Math.min(1, dt * 6.5);
        m.mesh.rotation.y = m.heading;
      }
      this._fwdVec.set(0, 0, -1).applyAxisAngle(yAxis, m.heading);
      m.mesh.position.addScaledVector(this._fwdVec, m.speed * dt);
      m.mesh.position.y = this.getTrackGroundY(m.mesh.position.x, m.mesh.position.z) + 0.9;

      let hitCar: RaceCar | null = null;
      if (m.fromAi && this.ghostPowerTimer <= 0 && this.player.airHeight < 3.5) {
        if (m.mesh.position.distanceTo(this.player.group.position) < 3.4) {
          this.spawnExplosion(this.player.group.position);
          this.player.speed *= 0.56;
          this.player.spinTimer = 0.95;
          this.player.spinDirection = Math.random() > 0.5 ? 1 : -1;
          this.collisionTimer = 0.65;
          this.notice = '💥 COLPITO DA UN MISSILE AVVERSARIO!';
          this.noticeTimer = 1.6;
          this.resetCombo();
          this.triggerImpactFeedback('collision', 0.42, -3.2, 0.35, 0.38);
          this.disposeMissileMesh(m.mesh);
          this.activeMissiles.splice(i, 1);
          continue;
        }
      }
      for (const ai of this.aiCars) {
        if (ai.airHeight > 3.5) continue;
        const dist = m.mesh.position.distanceTo(ai.group.position);
        if (dist < 3.6 && (!m.fromAi || m.life < 2.35)) {
          hitCar = ai;
          break;
        }
      }

      if (hitCar) {
        this.spawnExplosion(hitCar.group.position);
        const blastPos = hitCar.group.position;
        // Open a clean corridor in dense traffic: shove nearby AI cars aside.
        for (const ai of this.aiCars) {
          const distToBlast = ai.group.position.distanceTo(blastPos);
          if (ai === hitCar) {
            ai.airHeight = 0.7;
            ai.verticalSpeed = 24;
            ai.spinTimer = 1.65;
            ai.spinDirection = Math.random() > 0.5 ? 1 : -1;
            ai.speed *= 0.4;
          } else if (distToBlast < 11) {
            const sideDir = ai.group.position.x >= blastPos.x ? 1 : -1;
            ai.lane = clamp(ai.lane + sideDir * 4.2, -5.8, 5.8);
            ai.speed *= 0.85;
          }
        }
        // Only credit player hits, combos, notices, and badges for player-fired missiles.
        if (!m.fromAi) {
          this.missileHits += 1;
          const inCombo = this.comboCount > 0;
          const bonus = inCombo ? this.registerComboAction('VARCO', 1.2) : 0;
          this.notice =
            bonus > 0
              ? `💥 VARCO ×${this.getComboMultiplier()} · +${bonus.toFixed(1)}s!`
              : '💥 VARCO APERTO!';
          this.noticeTimer = 1.5;
          this.triggerImpactFeedback('turbo', 0.22, 3.8, 0.5, 0.28);
        }
        this.disposeMissileMesh(m.mesh);
        this.activeMissiles.splice(i, 1);
      } else if (m.life <= 0) {
        this.disposeMissileMesh(m.mesh);
        this.activeMissiles.splice(i, 1);
      }
    }

    // Update explosion particles
    stepExplosionParticles(this.scene, this.explosionParticles, dt);
  }

  dispose() {
    this.disposed = true;
    clearPbrOnLoadCallback();
    if (this.vrSession) {
      const activeSession = this.vrSession;
      this.vrSession = null;
      this.vrActive = false;
      void activeSession.end().catch(() => {});
    }
    this.activeCircuit = null;
    setActiveRoadCircuit(null);
    this.clearPreloadedTransition();
    this.clearCombatEntities();
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerdown', this.onAudioGesture, true);
    document.removeEventListener('click', this.onAudioGesture, true);
    document.removeEventListener('touchend', this.onAudioGesture, true);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.vrMenu.dispose();
    this.vrLaserSystem.dispose();
    this.audio.dispose();
    if (this.outgoingEnvironment) {
      this.disposeEnvironment(this.outgoingEnvironment);
      this.outgoingEnvironment = null;
    }
    if (this.incomingEnvironment) {
      this.disposeEnvironment(this.incomingEnvironment);
      this.incomingEnvironment = null;
    }
    if (this.transitionZone) {
      this.disposeEnvironment(this.transitionZone);
      this.transitionZone = null;
    }
    this.disposeEnvironment(this.environment);
    if (this.player) {
      this.scene.remove(this.player.group);
      disposeCar(this.player);
    }
    this.aiCars.forEach((car) => {
      this.scene.remove(car.group);
      disposeCar(car);
    });
    this.aiCars = [];
    this.particles.forEach((particle) => {
      this.scene.remove(particle.mesh);
      if (!particle.sharedGeometry) particle.mesh.geometry.dispose();
      (particle.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
    if (this.ghostMesh) {
      const disposedGeo = new Set<THREE.BufferGeometry>();
      const disposedMat = new Set<THREE.Material>();
      this.ghostMesh.traverse((obj) => disposeObjectResources(obj, disposedGeo, disposedMat));
      this.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
    this.skidMarkMesh?.geometry.dispose();
    (this.skidMarkMesh?.material as THREE.Material | undefined)?.dispose();
    this.sharedSmokeGeometry.dispose();
    this.envRenderTarget?.dispose();
    this.envRenderTarget = null;
    this.lightingRig.skyMesh.geometry.dispose();
    this.lightingRig.skyMaterial.dispose();
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.mount) this.mount.removeChild(this.renderer.domElement);
  }
}

