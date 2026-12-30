import * as THREE from 'three';

export type CameraMode = 'chase' | 'orbit' | 'cockpit';
export type GameMode = 'evolution' | 'race' | 'free' | 'time_attack';
export type RaceDifficulty = 'easy' | 'normal' | 'pro';
export type VirtualControl = 'accelerate' | 'brake' | 'left' | 'right' | 'handbrake' | 'boost' | 'fire';
export type PowerUpType = 'turbo' | 'ghost' | 'missile';
export type MusicTrackId = 'synthwave' | 'lofi_chill' | 'cyber_f1' | 'cosmic' | 'off';

export interface RaceStandingEntry {
  name: string;
  isPlayer: boolean;
  position: number;
  totalTimeMs: number | null;
  gapMs: number;
  bestLapMs: number | null;
  points: number;
}

export interface ChampionshipStanding {
  name: string;
  isPlayer: boolean;
  points: number;
  wins: number;
  podiums: number;
  lastRacePoints: number;
}

export const MUSIC_TRACKS: { id: MusicTrackId; name: string; desc: string }[] = [
  { id: 'synthwave', name: 'SYNTHWAVE 80s', desc: 'Beat retro OutRun · basso pulsante e arpeggi luminosi' },
  { id: 'lofi_chill', name: 'SUNSET LO-FI', desc: 'Groove rilassato · piano elettrico e campane morbide' },
  { id: 'cyber_f1', name: 'CYBER GP', desc: 'Elettronica ad alta energia · 134 BPM per alte velocità' },
  { id: 'cosmic', name: 'COSMIC HORIZON', desc: 'Synth spaziale cristallino · ideale per Luna e Marte' },
  { id: 'off', name: 'SOLO MOTORE', desc: 'Nessuna musica · solo motore, gomme e ambiente' },
];

export interface StartOptions {
  gameMode: GameMode;
  startLevel: number;
  startCar: number;
  musicTrack?: MusicTrackId;
  carColor?: number | null;
  carNumber?: number;
  raceLaps?: number;
  raceDifficulty?: RaceDifficulty;
  isChampionship?: boolean;
  championshipStage?: number;
  championshipTotalStages?: number;
}

export interface MinimapState {
  isCircuit: boolean;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  roadPoints: [number, number][];
  forkLeftPoints: [number, number][];
  forkRightPoints: [number, number][];
  aiPoints: [number, number][];
  ghostPoint: [number, number] | null;
}

export interface HudState {
  runId?: number;
  started: boolean;
  paused: boolean;
  gameMode: GameMode;
  speed: number;
  gear: string;
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  raceCountdown: number;
  sharpTurn: 'left' | 'right' | null;
  time: string;
  collision: boolean;
  mode: CameraMode;
  sound: boolean;
  musicTrack: MusicTrackId;
  gamepadConnected: boolean;
  vrSupported?: boolean;
  vrActive?: boolean;
  level: number;
  levelName: string;
  biomeEffect: string;
  gateProgress: number;
  forkLeftName: string;
  forkRightName: string;
  showForkPrompt: boolean;
  gateTime: string;
  lapTimes: string[];
  bestTime: string | null;
  timeRemaining: number;
  gateReward: number;
  carName: string;
  abilityName: string;
  abilityDesc: string;
  abilityActive: boolean;
  canBoost: boolean;
  boostCharge: number;
  maxSpeed: number;
  runTimeMs: number;
  activePowerUp: PowerUpType | null;
  powerUpRemaining: number;
  missileAmmo: number;
  slipstream: boolean;
  missileHits: number;
  nearMissCount: number;
  gameOver: boolean;
  finished: boolean;
  notice: string;
  qualityTier?: 'high' | 'low';
  edgeFlash?: 'cyan' | 'gold' | 'red' | null;
  edgeFlashId?: number;
  comboCount?: number;
  comboMultiplier?: number;
  comboProgress?: number;
  comboLabel?: string;
  opponentGhostName?: string | null;
  raceDifficulty?: RaceDifficulty;
  gapAhead?: string | null;
  gapBehind?: string | null;
  fastestLapTime?: string | null;
  fastestLapHolder?: string | null;
  playerHasFastestLap?: boolean;
  raceStandings?: RaceStandingEntry[];
  isChampionship?: boolean;
  championshipStage?: number;
  championshipTotalStages?: number;
  minimap: MinimapState;
}

export interface BiomeCurve {
  ampA: number;
  freqA: number;
  ampB: number;
  freqB: number;
  phase: number;
  hillAmpA: number;
  hillFreqA: number;
  hillAmpB: number;
  hillFreqB: number;
}

export interface BiomePhysics {
  grip: number;
  gravity: number;
  crosswind: number;
  offroadDrag: number;
  ambientWind: number;
  label: string;
}

export interface LevelTheme {
  name: string;
  ground: string;
  road: string;
  fog: number;
  skyTop: number;
  skyBottom: number;
  stars: number;
  detail: 'forest' | 'desert' | 'mountain' | 'city' | 'ice' | 'amazon' | 'moon' | 'mars';
  physics: BiomePhysics;
  curve: BiomeCurve;
}

export const LEVEL_NAMES = [
  'BOSCO',
  'DESERTO',
  'MONTAGNA',
  'CITTÀ',
  'ANTARTIDE',
  'FORESTA AMAZZONICA',
  'PAESAGGIO LUNARE',
  'PAESAGGIO MARZIANO',
] as const;

export const CAR_NAMES = [
  'UTILITARIA',
  'AUTO BERLINA',
  'AUTO SUV',
  'AUTO CABRIO',
  'AUTO SPORTIVA',
  'MONOPOSTO GP',
] as const;

export const LEVELS: LevelTheme[] = [
  {
    name: 'BOSCO', ground: '#527d3c', road: '#6b737d', fog: 0xb9d9e8, skyTop: 0x1a61a8, skyBottom: 0xfaa66a, stars: 0, detail: 'forest',
    physics: { grip: 1.0, gravity: 1.0, crosswind: 0, offroadDrag: 0.965, ambientWind: 1.0, label: 'GRIP BILANCIATO · COLLINE' },
    curve: { ampA: 18, freqA: 0.014, ampB: 28, freqB: 0.0055, phase: 0, hillAmpA: 3.4, hillFreqA: 0.011, hillAmpB: 2.0, hillFreqB: 0.005 },
  },
  {
    name: 'DESERTO', ground: '#c2a36b', road: '#8c6f4a', fog: 0xe7c58a, skyTop: 0x3b82b8, skyBottom: 0xffc06a, stars: 0, detail: 'desert',
    physics: { grip: 0.88, gravity: 1.0, crosswind: 3.4, offroadDrag: 0.955, ambientWind: 1.35, label: 'VENTO LATERALE · DUNE' },
    curve: { ampA: 12, freqA: 0.01, ampB: 32, freqB: 0.0048, phase: 0.8, hillAmpA: 4.8, hillFreqA: 0.013, hillAmpB: 2.6, hillFreqB: 0.0055 },
  },
  {
    name: 'MONTAGNA', ground: '#7b8178', road: '#727982', fog: 0xc5d5df, skyTop: 0x274b6d, skyBottom: 0xd9e6ef, stars: 0, detail: 'mountain',
    physics: { grip: 0.94, gravity: 1.0, crosswind: 1.6, offroadDrag: 0.96, ambientWind: 1.15, label: 'TORNANTI · GRANDI SALITE' },
    curve: { ampA: 26, freqA: 0.019, ampB: 20, freqB: 0.007, phase: 1.2, hillAmpA: 7.5, hillFreqA: 0.012, hillAmpB: 5.5, hillFreqB: 0.005 },
  },
  {
    name: 'CITTÀ', ground: '#59636b', road: '#6b737d', fog: 0x8799a5, skyTop: 0x182b45, skyBottom: 0xe58b5a, stars: 0, detail: 'city',
    physics: { grip: 1.06, gravity: 1.0, crosswind: 0, offroadDrag: 0.965, ambientWind: 0.85, label: 'ALTO GRIP · SOPRAELEVATE' },
    curve: { ampA: 20, freqA: 0.022, ampB: 16, freqB: 0.006, phase: 2.1, hillAmpA: 2.8, hillFreqA: 0.014, hillAmpB: 1.4, hillFreqB: 0.006 },
  },
  {
    name: 'ANTARTIDE', ground: '#d9f2f5', road: '#8fb7c4', fog: 0xd9f2f5, skyTop: 0x274b6d, skyBottom: 0xbfe8ff, stars: 0, detail: 'ice',
    physics: { grip: 0.44, gravity: 1.0, crosswind: 2.2, offroadDrag: 0.972, ambientWind: 1.4, label: 'GHIACCIO · PENDII SCIVOLOSI' },
    curve: { ampA: 16, freqA: 0.013, ampB: 30, freqB: 0.0052, phase: 0.4, hillAmpA: 5.2, hillFreqA: 0.011, hillAmpB: 3.0, hillFreqB: 0.0045 },
  },
  {
    name: 'FORESTA AMAZZONICA', ground: '#2f6b3a', road: '#70685f', fog: 0x8dbb8a, skyTop: 0x1a4d3a, skyBottom: 0xe0b76a, stars: 0, detail: 'amazon',
    physics: { grip: 0.82, gravity: 1.0, crosswind: 0, offroadDrag: 0.945, ambientWind: 0.95, label: 'FONDO UMIDO · SALISCENDI' },
    curve: { ampA: 23, freqA: 0.019, ampB: 20, freqB: 0.0075, phase: 1.6, hillAmpA: 4.5, hillFreqA: 0.015, hillAmpB: 2.8, hillFreqB: 0.006 },
  },
  {
    name: 'PAESAGGIO LUNARE', ground: '#8a8a86', road: '#7d7d79', fog: 0x111118, skyTop: 0x000005, skyBottom: 0x111122, stars: 1, detail: 'moon',
    physics: { grip: 0.78, gravity: 0.28, crosswind: 0, offroadDrag: 0.975, ambientWind: 0.0, label: 'BASSA GRAVITÀ · CRATERI' },
    curve: { ampA: 11, freqA: 0.012, ampB: 20, freqB: 0.0045, phase: 0.3, hillAmpA: 5.8, hillFreqA: 0.014, hillAmpB: 3.2, hillFreqB: 0.0055 },
  },
  {
    name: 'PAESAGGIO MARZIANO', ground: '#a34f32', road: '#6e3528', fog: 0xc26a45, skyTop: 0x3b1518, skyBottom: 0xe58a5a, stars: 0.25, detail: 'mars',
    physics: { grip: 0.82, gravity: 0.52, crosswind: 2.8, offroadDrag: 0.96, ambientWind: 0.7, label: 'GRAVITÀ 0.5G · CANYON' },
    curve: { ampA: 19, freqA: 0.016, ampB: 24, freqB: 0.006, phase: 2.5, hillAmpA: 6.8, hillFreqA: 0.013, hillAmpB: 4.2, hillFreqB: 0.005 },
  },
];

export const CAR_MODELS = [
  {
    name: 'UTILITARIA', color: 0xf05a28, maxSpeed: 120,
    abilityName: 'AGILITÀ URBANA',
    abilityDesc: 'Sterzo +15% reattivo · recupero rapido dai testacoda',
    engine: { base: 42, range: 150, harmonic: 2, waveform: 'sawtooth' as OscillatorType, subWaveform: 'triangle' as OscillatorType, harmonicWaveform: 'square' as OscillatorType, filter: 420, filterRange: 850, volume: 0.2, noise: 0.018 },
  },
  {
    name: 'AUTO BERLINA', color: 0x2878d0, maxSpeed: 140,
    abilityName: 'SCIA (SLIPSTREAM)',
    abilityDesc: 'Resta dietro al traffico per +14% velocità in sorpasso',
    engine: { base: 48, range: 175, harmonic: 3, waveform: 'triangle' as OscillatorType, subWaveform: 'sine' as OscillatorType, harmonicWaveform: 'sawtooth' as OscillatorType, filter: 650, filterRange: 1200, volume: 0.23, noise: 0.022 },
  },
  {
    name: 'AUTO SUV', color: 0x59636b, maxSpeed: 160,
    abilityName: '4×4 FUORISTRADA',
    abilityDesc: 'Immune a pozze d’acqua e tagli fuoristrada senza frenare',
    engine: { base: 34, range: 145, harmonic: 2, waveform: 'square' as OscillatorType, subWaveform: 'sawtooth' as OscillatorType, harmonicWaveform: 'square' as OscillatorType, filter: 360, filterRange: 900, volume: 0.28, noise: 0.035 },
  },
  {
    name: 'AUTO CABRIO', color: 0xf2c14e, maxSpeed: 180,
    abilityName: 'DRIFT TURBO',
    abilityDesc: 'Derapa con SPACE per caricare il turbo · SHIFT attiva boost',
    engine: { base: 56, range: 210, harmonic: 2, waveform: 'triangle' as OscillatorType, subWaveform: 'sine' as OscillatorType, harmonicWaveform: 'triangle' as OscillatorType, filter: 850, filterRange: 1500, volume: 0.2, noise: 0.025 },
  },
  {
    name: 'AUTO SPORTIVA', color: 0xe84a3c, maxSpeed: 200,
    abilityName: 'NEAR MISS',
    abilityDesc: 'Raggio sfioramento ampliato: +1s timer in Evoluzione e +35% carica turbo',
    engine: { base: 68, range: 260, harmonic: 3, waveform: 'sawtooth' as OscillatorType, subWaveform: 'square' as OscillatorType, harmonicWaveform: 'sawtooth' as OscillatorType, filter: 1100, filterRange: 2100, volume: 0.25, noise: 0.035 },
  },
  {
    name: 'MONOPOSTO GP', color: 0xf7f3e8, maxSpeed: 220,
    abilityName: 'DRS & DOWNFORCE',
    abilityDesc: 'Alto grip in velocità · premi SHIFT per scaricare ERS (255 km/h)',
    engine: { base: 88, range: 340, harmonic: 4, waveform: 'sawtooth' as OscillatorType, subWaveform: 'square' as OscillatorType, harmonicWaveform: 'sawtooth' as OscillatorType, filter: 1500, filterRange: 2800, volume: 0.3, noise: 0.05 },
  },
];

export interface CockpitDashboard {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

export interface RaceCar {
  group: THREE.Group;
  exterior: THREE.Group;
  cockpit: THREE.Group;
  cockpitEye: THREE.Vector3;
  cockpitDefaultPitch?: number;
  wheels: THREE.Group[];
  frontWheelPivots: THREE.Group[];
  steeringWheel: THREE.Group | null;
  dashboard: CockpitDashboard | null;
  brakeLightMaterial: THREE.MeshStandardMaterial | null;
  headLight?: THREE.SpotLight | null;
  headlightBeamMat?: THREE.MeshBasicMaterial | null;
  brakeGlowLight?: THREE.PointLight | null;
  boostGlowLight?: THREE.PointLight | null;
  rearWheelTrackX: number;
  rearWheelZ: number;
  speed: number;
  previousSpeed: number;
  heading: number;
  steerAngle: number;
  driftAngle: number;
  driftIntensity: number;
  pitchAngle: number;
  rollAngle: number;
  airHeight: number;
  verticalSpeed: number;
  nearMissCooldown: number;
  ai: boolean;
  modelIndex: number;
  lane: number;
  aiTime: number;
  collisionCooldown: number;
  hazardCooldown: number;
  spinTimer: number;
  spinDirection: number;
  previousPosition?: THREE.Vector3;
  iceSlideTimer?: number;
  iceSlideDir?: number;
  lastOilHazard?: RoadHazard | null;
  lastRampHazard?: RoadHazard | null;
}

export interface Particle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife?: number;
  gravity?: number;
  growRate?: number;
  fadeOpacity?: number;
  sharedGeometry?: boolean;
}

export interface EngineAudioLayer {
  oscillator: OscillatorNode;
  gain: GainNode;
  ratio: number;
  level: number;
  kind: 'primary' | 'sub' | 'harmonic' | 'upper' | 'detuned';
}

export type AtmosphereKind = 'snow' | 'fireflies' | 'sand';
export type RoadHazardType = 'puddle' | 'oil' | 'ice' | 'ramp';
export type AmbientSoundKind = 'train' | 'pumpjack' | 'metro' | 'airplane' | 'rocket' | 'animal';

export interface AmbientSoundAnchor {
  kind: AmbientSoundKind;
  object?: THREE.Object3D;
  x?: number;
  y?: number;
  z?: number;
  maxDist: number;
}

export function registerAmbientSound(target: THREE.Group, anchor: AmbientSoundAnchor) {
  let list = target.userData.ambientSounds as AmbientSoundAnchor[] | undefined;
  if (!list) {
    list = [];
    target.userData.ambientSounds = list;
  }
  list.push(anchor);
}

export interface AtmosphereEffect {
  kind: AtmosphereKind;
  environment: THREE.Group;
  points: THREE.Points;
  positions: Float32Array;
  baseColors?: Float32Array;
  speeds: Float32Array;
  phases: Float32Array;
}

export interface RoadHazard {
  type: RoadHazardType;
  environment: THREE.Group;
  group: THREE.Group;
  radius: number;
}

export interface RoadPowerUp {
  type: PowerUpType;
  environment: THREE.Group;
  group: THREE.Group;
  core: THREE.Mesh;
  ring: THREE.Mesh;
  collected: boolean;
  respawnTimer: number;
}

export const yAxis = new THREE.Vector3(0, 1, 0);
export const clamp = THREE.MathUtils.clamp;
export const COCKPIT_DEFAULT_PITCH = -0.072;
export const COCKPIT_RETURN_DELAY = 1.2;
export const ROAD_HALF_WIDTH = 9;
export const ROAD_START_Z = 760;
export const ROAD_END_Z = -240;
export const ROAD_VISUAL_EXTENSION = 240;
export const ROAD_VISUAL_START_Z = ROAD_START_Z + ROAD_VISUAL_EXTENSION;
export const ROAD_VISUAL_END_Z = ROAD_END_Z - ROAD_VISUAL_EXTENSION;
export const LANDSCAPE_TRANSITION_DISTANCE = ROAD_VISUAL_START_Z - ROAD_VISUAL_END_Z;
export const AI_CAR_COUNT = 12;
export const AI_LANES = [-5.2, 0, 5.2, -2.8, 2.8, -5.2, 0, 5.2];
export const AI_COLORS = [0x2878d0, 0xf2c14e, 0x8e44ad, 0x2ecc71, 0xe8e8e8, 0xff5a36, 0x5ce1e6, 0xb388ff];
export const MUSIC_VOLUME = 0.85;
export const MUSIC_NOTE_PATTERN = [0, 2, 1, 3, 2, 1, 0, 2];
export const MUSIC_CHORDS = [
  [50, 57, 62, 66],
  [47, 54, 59, 62],
  [43, 50, 55, 59],
  [45, 52, 57, 61],
];
export const midiToFrequency = (note: number) => 440 * Math.pow(2, (note - 69) / 12);
// Spatial blend zone between two landscapes. The outgoing scenery ends around
// z=-235 and the incoming one starts 145 units past the tile seam, so the
// change zone spans the gap and mixes both landscapes gradually.
export const TRANSITION_ZONE_START = -240;
export const TRANSITION_ZONE_END = ROAD_VISUAL_END_Z - 145;

/** Single source of truth for Y-fork destination biome (used by both 3D portals and transition logic). */
export function getNextBiomeIndex(
  levelIndex: number,
  branch: 'left' | 'right',
  gameMode?: GameMode,
): number {
  const normalized = ((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length;
  if (gameMode === 'time_attack') return normalized;
  if (branch === 'left') return (normalized + 1) % LEVELS.length;
  // Never skip Mars (last biome) when taking the right fork from Moon
  if (normalized === LEVELS.length - 2) return LEVELS.length - 1;
  return (normalized + 2) % LEVELS.length;
}

/** Shortest-path angular interpolation in radians (handles ±π wrap without 360° spin glitches). */
export function lerpAngle(a: number, b: number, t: number): number {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

