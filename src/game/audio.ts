import {
  type AmbientSoundKind,
  CAR_MODELS,
  clamp,
  type EngineAudioLayer,
  LEVELS,
  type LevelTheme,
  midiToFrequency,
  MUSIC_TRACKS,
  type MusicTrackId,
} from './types';

export interface AudioFrameState {
  started: boolean;
  speed: number;
  maxSpeedKmh: number;
  throttle: boolean;
  carModelIndex: number;
  levelIndex: number;
  cockpit: boolean;
  driftIntensity: number;
  spinning: boolean;
  boostActive: boolean;
  slipstreamActive: boolean;
  urgentCountdown: boolean;
  gameOverOrFinished: boolean;
  transitionToLevelIndex?: number | null;
  transitionProgress?: number;
}

interface TrackPattern {
  bpm: number;
  chords: number[][];
  bass: number[];
  lead: (number | null)[];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  leadCutoff: number;
  chordCutoff: number;
}

const TRACK_PATTERNS: Record<Exclude<MusicTrackId, 'off'>, TrackPattern> = {
  synthwave: {
    bpm: 116,
    chords: [
      [57, 60, 64, 67], // Am7
      [53, 57, 60, 64], // Fmaj7
      [55, 60, 64, 67], // C/G
      [55, 59, 62, 67], // G
    ],
    bass: [45, 41, 48, 43], // A2, F2, C3, G2
    lead: [72, null, 76, 79, 76, null, 72, 74, 76, null, 79, 81, 79, null, 76, 74],
    kickSteps: [0, 4, 8, 12],
    snareSteps: [4, 12],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    leadCutoff: 2400,
    chordCutoff: 1500,
  },
  lofi_chill: {
    bpm: 92,
    chords: [
      [50, 57, 60, 64], // Dm9
      [55, 59, 62, 65], // G7
      [52, 55, 59, 64], // Cmaj7
      [57, 61, 64, 67], // A7
    ],
    bass: [38, 43, 48, 45], // D2, G2, C3, A2
    lead: [69, null, null, 72, null, 76, null, null, 74, null, 72, null, 69, null, 67, null],
    kickSteps: [0, 7, 10],
    snareSteps: [4, 12],
    hatSteps: [2, 6, 10, 14],
    bassWave: 'triangle',
    leadWave: 'sine',
    leadCutoff: 1700,
    chordCutoff: 1150,
  },
  cyber_f1: {
    bpm: 134,
    chords: [
      [52, 55, 59, 64], // Em
      [48, 55, 60, 64], // C
      [50, 57, 62, 66], // D
      [47, 54, 59, 62], // Bm
    ],
    bass: [40, 36, 38, 35], // E2, C2, D2, B1
    lead: [76, 79, null, 83, 79, 76, 74, null, 76, 79, 83, 86, 83, null, 79, 76],
    kickSteps: [0, 4, 8, 12, 14],
    snareSteps: [4, 12],
    hatSteps: [0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14],
    bassWave: 'sawtooth',
    leadWave: 'square',
    leadCutoff: 2800,
    chordCutoff: 1900,
  },
  cosmic: {
    bpm: 104,
    chords: [
      [53, 57, 60, 64], // Fmaj7
      [55, 59, 62, 66], // Gmaj7
      [52, 55, 59, 62], // Em7
      [57, 60, 64, 67], // Am7
    ],
    bass: [41, 43, 40, 45], // F2, G2, E2, A2
    lead: [76, null, 79, null, 84, null, 79, 76, 74, null, 76, null, 79, null, 83, null],
    kickSteps: [0, 8],
    snareSteps: [12],
    hatSteps: [2, 6, 10, 14],
    bassWave: 'triangle',
    leadWave: 'sine',
    leadCutoff: 3200,
    chordCutoff: 1800,
  },
};

export class AudioEngine {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineLayers: EngineAudioLayer[] = [];
  private enginePulseGain: GainNode | null = null;
  private engineLfo: OscillatorNode | null = null;
  private engineLfoGain: GainNode | null = null;
  private engineNoiseFilter: BiquadFilterNode | null = null;
  private engineNoiseGain: GainNode | null = null;
  private engineTurboFilter: BiquadFilterNode | null = null;
  private engineTurboGain: GainNode | null = null;
  private driftNoiseFilter: BiquadFilterNode | null = null;
  private driftNoiseGain: GainNode | null = null;
  private driftSquealOsc: OscillatorNode | null = null;
  private driftSquealGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicDuckUntil = 0;
  private musicDuckLevel = 1;
  private lastLevelIndex = -1;
  private musicStepIndex = 0;
  private musicBarIndex = 0;
  private nextMusicStepTime = 0;
  private musicTrack: MusicTrackId = 'synthwave';
  private audioSources: (OscillatorNode | AudioBufferSourceNode)[] = [];
  private nextBirdTime = 0;
  private nextTrainHornTime = 0;
  private trainProxGain: GainNode | null = null;
  private pumpProxGain: GainNode | null = null;
  private metroProxGain: GainNode | null = null;
  private planeProxGain: GainNode | null = null;
  private rocketProxGain: GainNode | null = null;
  private lastGear = 0;
  public soundOn = true;

  getMusicTrack(): MusicTrackId {
    return this.musicTrack;
  }

  setMusicTrack(track: MusicTrackId) {
    this.musicTrack = track;
    this.musicStepIndex = 0;
    this.musicBarIndex = 0;
    if (this.audioContext) {
      this.nextMusicStepTime = this.audioContext.currentTime + 0.05;
    }
  }

  cycleMusicTrack(): MusicTrackId {
    const idx = MUSIC_TRACKS.findIndex((t) => t.id === this.musicTrack);
    const next = MUSIC_TRACKS[(idx + 1) % MUSIC_TRACKS.length].id;
    this.setMusicTrack(next);
    return next;
  }

  ensureAudio() {
    if (!this.audioContext) this.initAudio();
    if (this.audioContext && this.audioContext.state !== 'running') {
      void this.audioContext.resume().catch(() => undefined);
    }
    if (this.audioContext && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.soundOn ? 0.72 : 0, this.audioContext.currentTime, 0.03);
    }
  }

  private createNoiseBuffers(context: AudioContext) {
    const length = context.sampleRate * 2;
    const brown = context.createBuffer(1, length, context.sampleRate);
    const brownData = brown.getChannelData(0);
    const white = context.createBuffer(1, length, context.sampleRate);
    const whiteData = white.getChannelData(0);

    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const sample = Math.random() * 2 - 1;
      whiteData[i] = sample * 0.65;
      last = (last + 0.02 * sample) / 1.02;
      brownData[i] = last * 3.5;
    }
    this.brownNoiseBuffer = brown;
    this.whiteNoiseBuffer = white;
  }

  private autoDisconnect(source: AudioScheduledSourceNode, ...nodes: AudioNode[]) {
    source.onended = () => {
      try {
        source.disconnect();
      } catch {
        // Already disconnected.
      }
      nodes.forEach((node) => {
        try {
          node.disconnect();
        } catch {
          // Already disconnected.
        }
      });
    };
  }

  private initAudio() {
    const AudioContextConstructor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return;
    const context = new AudioContextConstructor();
    this.audioContext = context;

    const master = context.createGain();
    master.gain.value = this.soundOn ? 0.72 : 0;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 14;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;
    master.connect(compressor);
    compressor.connect(context.destination);
    this.masterGain = master;

    this.createNoiseBuffers(context);

    // Wind uses warm brown noise.
    const wind = context.createBufferSource();
    wind.buffer = this.brownNoiseBuffer;
    wind.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 0.6;
    const ambientGain = context.createGain();
    ambientGain.gain.value = 0.0001;
    wind.connect(windFilter);
    windFilter.connect(ambientGain);
    ambientGain.connect(master);
    wind.start();
    this.audioSources.push(wind);
    this.ambientGain = ambientGain;
    this.ambientFilter = windFilter;

    // Engine master bus
    const engineGain = context.createGain();
    engineGain.gain.value = 0.0001;
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 700;
    engineFilter.Q.value = 0.8;
    const enginePulse = context.createGain();
    enginePulse.gain.value = 0.85;
    enginePulse.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(master);
    this.engineGain = engineGain;
    this.engineFilter = engineFilter;
    this.enginePulseGain = enginePulse;

    // Sub-harmonic cylinder pulse LFO
    const engineLfo = context.createOscillator();
    const engineLfoGain = context.createGain();
    engineLfo.type = 'sine';
    engineLfo.frequency.value = 24;
    engineLfoGain.gain.value = 0.14;
    engineLfo.connect(engineLfoGain);
    engineLfoGain.connect(enginePulse.gain);
    engineLfo.start();
    this.audioSources.push(engineLfo);
    this.engineLfo = engineLfo;
    this.engineLfoGain = engineLfoGain;

    const addEngineLayer = (
      kind: EngineAudioLayer['kind'],
      waveform: OscillatorType,
      ratio: number,
      level: number,
    ) => {
      const oscillator = context.createOscillator();
      oscillator.type = waveform;
      oscillator.frequency.value = 48 * ratio;
      const gain = context.createGain();
      gain.gain.value = level;
      oscillator.connect(gain);
      gain.connect(enginePulse);
      oscillator.start();
      this.audioSources.push(oscillator);
      this.engineLayers.push({ oscillator, gain, ratio, level, kind });
    };
    addEngineLayer('primary', 'sawtooth', 1, 0.16);
    addEngineLayer('sub', 'triangle', 0.5, 0.09);
    addEngineLayer('harmonic', 'square', 2, 0.035);
    addEngineLayer('upper', 'sine', 2, 0.018);
    addEngineLayer('detuned', 'sawtooth', 1.006, 0.045);

    // Intake rumble (brown noise)
    const intakeNoiseSource = context.createBufferSource();
    intakeNoiseSource.buffer = this.brownNoiseBuffer;
    intakeNoiseSource.loop = true;
    const engineNoiseFilter = context.createBiquadFilter();
    engineNoiseFilter.type = 'bandpass';
    engineNoiseFilter.frequency.value = 900;
    engineNoiseFilter.Q.value = 1.1;
    const engineNoiseGain = context.createGain();
    engineNoiseGain.gain.value = 0.0001;
    intakeNoiseSource.connect(engineNoiseFilter);
    engineNoiseFilter.connect(engineNoiseGain);
    engineNoiseGain.connect(enginePulse);
    intakeNoiseSource.start();
    this.audioSources.push(intakeNoiseSource);
    this.engineNoiseFilter = engineNoiseFilter;
    this.engineNoiseGain = engineNoiseGain;

    // High-frequency white noise source for crisp turbo/ERS hiss and tire drift screech
    const brightNoiseSource = context.createBufferSource();
    brightNoiseSource.buffer = this.whiteNoiseBuffer;
    brightNoiseSource.loop = true;

    const engineTurboFilter = context.createBiquadFilter();
    engineTurboFilter.type = 'bandpass';
    engineTurboFilter.frequency.value = 2400;
    engineTurboFilter.Q.value = 2.4;
    const engineTurboGain = context.createGain();
    engineTurboGain.gain.value = 0.0001;
    brightNoiseSource.connect(engineTurboFilter);
    engineTurboFilter.connect(engineTurboGain);
    engineTurboGain.connect(master);
    this.engineTurboFilter = engineTurboFilter;
    this.engineTurboGain = engineTurboGain;

    const driftNoiseFilter = context.createBiquadFilter();
    driftNoiseFilter.type = 'bandpass';
    driftNoiseFilter.frequency.value = 1850;
    driftNoiseFilter.Q.value = 5.0;
    const driftNoiseGain = context.createGain();
    driftNoiseGain.gain.value = 0.0001;
    brightNoiseSource.connect(driftNoiseFilter);
    driftNoiseFilter.connect(driftNoiseGain);
    driftNoiseGain.connect(master);
    brightNoiseSource.start();
    this.audioSources.push(brightNoiseSource);
    this.driftNoiseFilter = driftNoiseFilter;
    this.driftNoiseGain = driftNoiseGain;

    const driftSquealOsc = context.createOscillator();
    driftSquealOsc.type = 'triangle';
    driftSquealOsc.frequency.value = 1180;
    const driftSquealFilter = context.createBiquadFilter();
    driftSquealFilter.type = 'bandpass';
    driftSquealFilter.frequency.value = 1350;
    driftSquealFilter.Q.value = 3;
    const driftSquealGain = context.createGain();
    driftSquealGain.gain.value = 0.0001;
    driftSquealOsc.connect(driftSquealFilter);
    driftSquealFilter.connect(driftSquealGain);
    driftSquealGain.connect(master);
    driftSquealOsc.start();
    this.audioSources.push(driftSquealOsc);
    this.driftSquealOsc = driftSquealOsc;
    this.driftSquealGain = driftSquealGain;

    // Clean music bus with dynamic lowpass filter (opens with speed/gear/nitro)
    const musicFilter = context.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 2400;
    musicFilter.Q.value = 0.85;
    musicFilter.connect(master);
    this.musicFilter = musicFilter;

    const musicGain = context.createGain();
    musicGain.gain.value = this.soundOn ? 0.52 : 0;
    musicGain.connect(musicFilter);
    this.musicGain = musicGain;

    this.nextBirdTime = context.currentTime + 3;
    this.nextTrainHornTime = context.currentTime + 4;
    this.nextMusicStepTime = context.currentTime + 0.1;

    // --- Spatial proximity ambient layers (train, pumpjack, metro, airplane, rocket) ---
    // 1. Express train: crisp rail-clack (white noise) + diesel chug (125 Hz)
    const trainSrc = context.createBufferSource();
    trainSrc.buffer = this.whiteNoiseBuffer;
    trainSrc.loop = true;
    const trainFilter = context.createBiquadFilter();
    trainFilter.type = 'bandpass';
    trainFilter.frequency.value = 620;
    trainFilter.Q.value = 1.0;
    const trainHum = context.createOscillator();
    trainHum.type = 'sawtooth';
    trainHum.frequency.value = 125;
    const trainHumGain = context.createGain();
    trainHumGain.gain.value = 0.15;
    const trainChugGain = context.createGain();
    trainChugGain.gain.value = 0.68;
    const trainLfo = context.createOscillator();
    trainLfo.type = 'sine';
    trainLfo.frequency.value = 4.5;
    const trainLfoAmt = context.createGain();
    trainLfoAmt.gain.value = 0.32;
    trainLfo.connect(trainLfoAmt);
    trainLfoAmt.connect(trainChugGain.gain);
    const trainProxGain = context.createGain();
    trainProxGain.gain.value = 0.0001;
    trainSrc.connect(trainFilter);
    trainHum.connect(trainHumGain);
    trainHumGain.connect(trainFilter);
    trainFilter.connect(trainChugGain);
    trainChugGain.connect(trainProxGain);
    trainProxGain.connect(master);
    trainSrc.start();
    trainHum.start();
    trainLfo.start();
    this.audioSources.push(trainSrc, trainHum, trainLfo);
    this.trainProxGain = trainProxGain;

    // 2. Oil pumpjack: rhythmic hydraulic thump + mechanical creak (1.6 Hz)
    const pumpOsc = context.createOscillator();
    pumpOsc.type = 'sawtooth';
    pumpOsc.frequency.value = 135;
    const pumpSrc = context.createBufferSource();
    pumpSrc.buffer = this.whiteNoiseBuffer;
    pumpSrc.loop = true;
    const pumpFilter = context.createBiquadFilter();
    pumpFilter.type = 'bandpass';
    pumpFilter.frequency.value = 420;
    pumpFilter.Q.value = 1.2;
    const pumpPulse = context.createGain();
    pumpPulse.gain.value = 0.55;
    const pumpLfo = context.createOscillator();
    pumpLfo.type = 'sine';
    pumpLfo.frequency.value = 1.6;
    const pumpLfoAmt = context.createGain();
    pumpLfoAmt.gain.value = 0.45;
    pumpLfo.connect(pumpLfoAmt);
    pumpLfoAmt.connect(pumpPulse.gain);
    const pumpProxGain = context.createGain();
    pumpProxGain.gain.value = 0.0001;
    pumpOsc.connect(pumpFilter);
    pumpSrc.connect(pumpFilter);
    pumpFilter.connect(pumpPulse);
    pumpPulse.connect(pumpProxGain);
    pumpProxGain.connect(master);
    pumpOsc.start();
    pumpSrc.start();
    pumpLfo.start();
    this.audioSources.push(pumpOsc, pumpSrc, pumpLfo);
    this.pumpProxGain = pumpProxGain;

    // 3. City monorail/metro: futuristic electric whine + high-speed air whoosh
    const metroOsc = context.createOscillator();
    metroOsc.type = 'triangle';
    metroOsc.frequency.value = 280;
    const metroOsc2 = context.createOscillator();
    metroOsc2.type = 'sine';
    metroOsc2.frequency.value = 560;
    const metroWhoosh = context.createBufferSource();
    metroWhoosh.buffer = this.whiteNoiseBuffer;
    metroWhoosh.loop = true;
    const metroFilter = context.createBiquadFilter();
    metroFilter.type = 'bandpass';
    metroFilter.frequency.value = 880;
    metroFilter.Q.value = 1.1;
    const metroProxGain = context.createGain();
    metroProxGain.gain.value = 0.0001;
    metroOsc.connect(metroFilter);
    metroOsc2.connect(metroFilter);
    metroWhoosh.connect(metroFilter);
    metroFilter.connect(metroProxGain);
    metroProxGain.connect(master);
    metroOsc.start();
    metroOsc2.start();
    metroWhoosh.start();
    this.audioSources.push(metroOsc, metroOsc2, metroWhoosh);
    this.metroProxGain = metroProxGain;

    // 4. Airplane / Jet: bright turbine roar + prop harmonic
    const planeSrc = context.createBufferSource();
    planeSrc.buffer = this.whiteNoiseBuffer;
    planeSrc.loop = true;
    const planeOsc = context.createOscillator();
    planeOsc.type = 'sawtooth';
    planeOsc.frequency.value = 175;
    const planeOscGain = context.createGain();
    planeOscGain.gain.value = 0.08;
    const planeFilter = context.createBiquadFilter();
    planeFilter.type = 'bandpass';
    planeFilter.frequency.value = 360;
    planeFilter.Q.value = 0.85;
    const planeProxGain = context.createGain();
    planeProxGain.gain.value = 0.0001;
    planeSrc.connect(planeFilter);
    planeOsc.connect(planeOscGain);
    planeOscGain.connect(planeFilter);
    planeFilter.connect(planeProxGain);
    planeProxGain.connect(master);
    planeSrc.start();
    planeOsc.start();
    this.audioSources.push(planeSrc, planeOsc);
    this.planeProxGain = planeProxGain;

    // 5. Mars rocket pad: powerful thruster roar audible on mobile & desktop
    const rocketSrc = context.createBufferSource();
    rocketSrc.buffer = this.whiteNoiseBuffer;
    rocketSrc.loop = true;
    const rocketSub = context.createOscillator();
    rocketSub.type = 'sawtooth';
    rocketSub.frequency.value = 110;
    const rocketSubGain = context.createGain();
    rocketSubGain.gain.value = 0.3;
    const rocketFilter = context.createBiquadFilter();
    rocketFilter.type = 'lowpass';
    rocketFilter.frequency.value = 480;
    const rocketProxGain = context.createGain();
    rocketProxGain.gain.value = 0.0001;
    rocketSrc.connect(rocketFilter);
    rocketSub.connect(rocketSubGain);
    rocketSubGain.connect(rocketFilter);
    rocketFilter.connect(rocketProxGain);
    rocketProxGain.connect(master);
    rocketSrc.start();
    rocketSub.start();
    this.audioSources.push(rocketSrc, rocketSub);
    this.rocketProxGain = rocketProxGain;
  }

  setSoundEnabled(enabled: boolean) {
    if (this.soundOn === enabled) return this.soundOn;
    this.soundOn = enabled;
    if (this.audioContext && this.masterGain) {
      const now = this.audioContext.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.soundOn ? 0.65 : 0, now, 0.04);
    }
    return this.soundOn;
  }

  toggleSound() {
    this.soundOn = !this.soundOn;
    this.ensureAudio();
    if (this.audioContext && this.masterGain) {
      const now = this.audioContext.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.soundOn ? 0.65 : 0, now, 0.04);
    }
    return this.soundOn;
  }

  update(state: AudioFrameState) {
    const context = this.audioContext;
    if (!context) return;
    const now = context.currentTime;
    if (context.state === 'suspended' && this.soundOn) void context.resume().catch(() => undefined);

    const maxSpeed = Math.max(1, state.maxSpeedKmh / 3.6);
    const speedRatio = clamp(Math.abs(state.speed) / maxSpeed, 0, 1);
    const activeRace = state.started && !state.gameOverOrFinished;

    const isMoon = LEVELS[state.levelIndex]?.detail === 'moon';
    this.updateMusic(context, now, activeRace, speedRatio, state.urgentCountdown, state.boostActive, isMoon);
    if (
      this.engineLayers.length < 5 ||
      !this.engineGain ||
      !this.engineFilter ||
      !this.enginePulseGain ||
      !this.engineLfo ||
      !this.engineLfoGain
    ) return;

    if (!activeRace) {
      this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
      this.engineNoiseGain?.gain.setTargetAtTime(0.0001, now, 0.08);
      this.engineTurboGain?.gain.setTargetAtTime(0.0001, now, 0.08);
      this.driftNoiseGain?.gain.setTargetAtTime(0.0001, now, 0.06);
      this.driftSquealGain?.gain.setTargetAtTime(0.0001, now, 0.06);
      this.ambientGain?.gain.setTargetAtTime(0.0001, now, 0.15);
      this.lastGear = 0;
      return;
    }

    const throttle = state.throttle ? 1 : 0;
    const profile = CAR_MODELS[state.carModelIndex].engine;
    const totalGears = state.carModelIndex === 5 ? 8 : state.carModelIndex === 4 ? 6 : 5;
    const gearPosition = speedRatio * totalGears;
    const gear = Math.min(totalGears - 1, Math.floor(gearPosition));
    if (gear > this.lastGear && speedRatio > 0.25 && state.carModelIndex >= 3) {
      this.playShiftPop();
    }
    this.lastGear = gear;

    const gearFraction = gearPosition - gear;
    const rpm = clamp(0.18 + gearFraction * 0.72 + throttle * 0.1 + (state.boostActive ? 0.08 : 0), 0.18, 1.05);
    const frequency =
      profile.base +
      rpm * profile.range +
      Math.sin(now * (18 + state.carModelIndex * 2)) * (0.8 + rpm * 1.4);
    const cockpit = state.cockpit;
    const biomeDetail = LEVELS[state.levelIndex].detail;
    const nextIdx =
      state.transitionToLevelIndex !== undefined && state.transitionToLevelIndex !== null && state.transitionToLevelIndex >= 0
        ? state.transitionToLevelIndex
        : null;
    const tBlend = nextIdx !== null ? clamp(state.transitionProgress ?? 0, 0, 1) : 0;
    const curMoon = biomeDetail === 'moon' ? 1 : 0;
    const nextMoon = nextIdx !== null && LEVELS[nextIdx]?.detail === 'moon' ? 1 : 0;
    const moonBlend = curMoon + (nextMoon - curMoon) * tBlend;
    const isMoonVacuum = moonBlend > 0.5;

    if (this.lastLevelIndex !== -1 && this.lastLevelIndex !== state.levelIndex) {
      this.playBiomePortalSound(biomeDetail === 'moon');
    }
    this.lastLevelIndex = state.levelIndex;

    this.engineLayers.forEach((layer) => {
      const waveform = layer.kind === 'primary'
        ? profile.waveform
        : layer.kind === 'sub'
          ? profile.subWaveform
          : layer.kind === 'harmonic'
            ? profile.harmonicWaveform
            : layer.kind === 'upper'
              ? 'sine'
              : 'sawtooth';
      const ratio = layer.kind === 'harmonic' ? profile.harmonic : layer.ratio;
      const loadBoost = layer.kind === 'harmonic' ? 0.65 + throttle * 0.35 : 1;
      layer.oscillator.type = waveform;
      layer.oscillator.frequency.setTargetAtTime(frequency * ratio, now, 0.045);
      layer.gain.gain.setTargetAtTime(layer.level * (0.72 + rpm * 0.28) * loadBoost, now, 0.08);
    });
    this.engineLfo.frequency.setTargetAtTime(frequency * 0.5, now, 0.045);
    this.engineLfoGain.gain.setTargetAtTime(0.1 + rpm * 0.09, now, 0.08);
    this.enginePulseGain.gain.setTargetAtTime(0.85, now, 0.1);

    const spaceMuffle = 1 - moonBlend * 0.58;
    this.engineFilter.frequency.setTargetAtTime(
      (profile.filter * (cockpit ? 0.55 : 1) +
        rpm * profile.filterRange * (cockpit ? 0.35 : 2.2) +
        throttle * 250) * spaceMuffle,
      now,
      0.08,
    );
    const volume = this.soundOn
      ? (0.045 + rpm * 0.22 + throttle * 0.04) * profile.volume * 2.4 * (cockpit ? 1.08 : 1) * (isMoonVacuum ? 0.78 : 1)
      : 0;
    this.engineGain.gain.setTargetAtTime(volume, now, 0.06);

    if (this.engineNoiseFilter && this.engineNoiseGain) {
      this.engineNoiseFilter.frequency.setTargetAtTime(frequency * 4 + 300, now, 0.08);
      this.engineNoiseGain.gain.setTargetAtTime(
        this.soundOn ? profile.noise * (0.25 + rpm * 0.75) * (throttle ? 1 : 0.55) * spaceMuffle : 0,
        now,
        0.08,
      );
    }
    if (this.engineTurboFilter && this.engineTurboGain) {
      const turboFreq = state.boostActive ? 2600 + rpm * 2400 : 1800 + rpm * 2200;
      const turboLevel = state.boostActive
        ? 0.065
        : state.slipstreamActive
          ? 0.032
          : profile.noise * rpm * 0.45;
      this.engineTurboFilter.frequency.setTargetAtTime(turboFreq, now, 0.06);
      this.engineTurboGain.gain.setTargetAtTime(
        this.soundOn ? turboLevel * (cockpit ? 0.65 : 1) : 0,
        now,
        0.06,
      );
    }
    if (this.ambientGain && this.ambientFilter) {
      const curWind = LEVELS[state.levelIndex].physics.ambientWind;
      const nextWind = nextIdx !== null && LEVELS[nextIdx] ? LEVELS[nextIdx].physics.ambientWind : curWind;
      const biomeWind = curWind + (nextWind - curWind) * tBlend;
      const slipBoost = state.slipstreamActive ? 1.35 : 1;
      const windVolume = this.soundOn
        ? ((cockpit ? 0.015 : 0.025) + speedRatio * 0.09) * biomeWind * slipBoost
        : 0;
      const windCutoff = (350 + speedRatio * 1200) * (1 - moonBlend * 0.65);
      this.ambientGain.gain.setTargetAtTime(windVolume, now, 0.14);
      this.ambientFilter.frequency.setTargetAtTime(Math.max(140, windCutoff), now, 0.14);
    }
    if (this.driftNoiseFilter && this.driftNoiseGain && this.driftSquealOsc && this.driftSquealGain) {
      const slideIntensity = clamp(Math.max(state.driftIntensity, state.spinning ? 0.85 : 0), 0, 1);
      const activeSlide = this.soundOn ? slideIntensity * (0.45 + speedRatio * 0.55) : 0;
      const cockpitDamp = cockpit ? 0.55 : 1;
      const spaceDamp = isMoonVacuum ? 0.35 : 1;
      this.driftNoiseFilter.frequency.setTargetAtTime(1600 + speedRatio * 850 + Math.sin(now * 24) * 90, now, 0.06);
      this.driftNoiseGain.gain.setTargetAtTime(activeSlide * 0.095 * cockpitDamp * spaceDamp, now, 0.05);
      this.driftSquealOsc.frequency.setTargetAtTime(1020 + speedRatio * 420 + Math.sin(now * 31) * 45, now, 0.06);
      this.driftSquealGain.gain.setTargetAtTime(activeSlide * 0.028 * cockpitDamp * spaceDamp, now, 0.05);
    }

    const hasBirds = biomeDetail === 'forest' || biomeDetail === 'amazon' || biomeDetail === 'mountain';
    if (this.soundOn && hasBirds && now >= this.nextBirdTime) {
      this.playBird();
      this.nextBirdTime = now + 5 + Math.random() * 9;
    }
  }

  updateProximityAmbience(
    levels: Partial<Record<AmbientSoundKind, number>>,
    _biomeDetail: LevelTheme['detail'],
    cockpit: boolean,
  ) {
    const context = this.audioContext;
    if (!context || !this.masterGain) return;
    const now = context.currentTime;
    const damp = this.soundOn ? (cockpit ? 0.58 : 1) : 0;

    const trainLv = (levels.train ?? 0) * damp;
    const pumpLv = (levels.pumpjack ?? 0) * damp;
    const metroLv = (levels.metro ?? 0) * damp;
    const planeLv = (levels.airplane ?? 0) * damp;
    const rocketLv = (levels.rocket ?? 0) * damp;

    this.trainProxGain?.gain.setTargetAtTime(Math.max(0.0001, trainLv * 0.11), now, 0.08);
    this.pumpProxGain?.gain.setTargetAtTime(Math.max(0.0001, pumpLv * 0.14), now, 0.08);
    this.metroProxGain?.gain.setTargetAtTime(Math.max(0.0001, metroLv * 0.15), now, 0.08);
    this.planeProxGain?.gain.setTargetAtTime(Math.max(0.0001, planeLv * 0.12), now, 0.12);
    this.rocketProxGain?.gain.setTargetAtTime(Math.max(0.0001, rocketLv * 0.18), now, 0.1);

    // Distant train horn when passing near the locomotive
    if (trainLv > 0.28 && now >= this.nextTrainHornTime) {
      this.nextTrainHornTime = now + 6 + Math.random() * 5;
      this.playTrainHorn(context, now, trainLv * 0.15);
    }
  }

  private playTrainHorn(context: AudioContext, now: number, volume: number) {
    if (!this.masterGain) return;
    for (const freq of [370, 466]) {
      const osc = context.createOscillator();
      const g = context.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(volume, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.9);
      this.autoDisconnect(osc, filter, g);
    }
  }

  private updateMusic(
    context: AudioContext,
    now: number,
    activeRace: boolean,
    speedRatio: number,
    urgentCountdown: boolean,
    boostActive: boolean,
    isMoonVacuum: boolean,
  ) {
    if (!this.musicGain) return;
    const musicEnabled = this.soundOn && this.musicTrack !== 'off';
    const duckMult = now < this.musicDuckUntil ? this.musicDuckLevel : 1;
    const targetGain = musicEnabled ? (activeRace ? 0.46 : 0.58) * duckMult : 0;
    this.musicGain.gain.setTargetAtTime(targetGain, now, 0.08);
    if (this.musicFilter) {
      const baseCutoff = !activeRace ? 2400 : 1200 + speedRatio * 5200;
      const targetCutoff = boostActive
        ? 11500
        : isMoonVacuum
          ? Math.max(780, baseCutoff * 0.62)
          : baseCutoff;
      this.musicFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
      this.musicFilter.Q.setTargetAtTime(boostActive ? 1.6 : 0.85, now, 0.08);
    }
    if (!musicEnabled) return;

    const pattern = TRACK_PATTERNS[this.musicTrack as Exclude<MusicTrackId, 'off'>];
    const tempoBoost = urgentCountdown ? 1.12 : activeRace ? 1 + speedRatio * 0.07 : 0.94;
    const stepDuration = 60 / (pattern.bpm * tempoBoost) / 4; // 16th-note step

    // Catch up cleanly if the tab was backgrounded.
    if (this.nextMusicStepTime < now - 0.25) {
      this.nextMusicStepTime = now + 0.02;
    }

    while (this.nextMusicStepTime <= now + 0.08) {
      this.scheduleMusicStep(context, this.nextMusicStepTime, pattern, stepDuration, activeRace);
      this.nextMusicStepTime += stepDuration;
      this.musicStepIndex = (this.musicStepIndex + 1) % 16;
      if (this.musicStepIndex === 0) {
        this.musicBarIndex = (this.musicBarIndex + 1) % pattern.chords.length;
      }
    }
  }

  private scheduleMusicStep(
    context: AudioContext,
    time: number,
    pattern: TrackPattern,
    stepDuration: number,
    activeRace: boolean,
  ) {
    const step = this.musicStepIndex;
    const bar = this.musicBarIndex;
    const chord = pattern.chords[bar];
    const bassNote = pattern.bass[bar];

    // Percussion (only play full beat during race; softer groove in menu)
    const drumScale = activeRace ? 1 : 0.55;
    if (pattern.kickSteps.includes(step)) {
      this.playKick(context, time, 0.22 * drumScale);
    }
    if (pattern.snareSteps.includes(step)) {
      this.playSnare(context, time, 0.1 * drumScale);
    }
    if (pattern.hatSteps.includes(step)) {
      this.playHiHat(context, time, (step % 4 === 2 ? 0.055 : 0.032) * drumScale);
    }

    // Crisp plucked 8th-note bass (no continuous low drone!)
    if (step % 2 === 0) {
      const octaveJump = step === 6 || step === 14 ? 12 : 0;
      this.playPluck(
        context,
        time,
        bassNote + octaveJump,
        stepDuration * 1.45,
        pattern.bassWave,
        0.13,
        620,
      );
    }

    // Soft rhythmic chord stab on beat 1 (and off-beat on beat 3 for lofi/cosmic)
    if (step === 0 || (step === 8 && (this.musicTrack === 'lofi_chill' || this.musicTrack === 'cosmic'))) {
      this.playChordStab(context, time, chord, stepDuration * 4.5, 0.042, pattern.chordCutoff);
    }

    // Melodic lead / arpeggio
    const leadNote = pattern.lead[step];
    if (leadNote !== null) {
      const transpose = bar === 1 ? -2 : bar === 2 ? 0 : bar === 3 ? -1 : 0;
      this.playPluck(
        context,
        time,
        leadNote + transpose,
        stepDuration * 1.9,
        pattern.leadWave,
        0.075,
        pattern.leadCutoff,
      );
    }
  }

  private playKick(context: AudioContext, time: number, level: number) {
    if (!this.musicGain) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.085);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);
    osc.connect(gain);
    gain.connect(this.musicGain);
    this.autoDisconnect(osc, gain);
    osc.start(time);
    osc.stop(time + 0.15);
  }

  private playSnare(context: AudioContext, time: number, level: number) {
    if (!this.musicGain || !this.whiteNoiseBuffer) return;
    const noise = context.createBufferSource();
    noise.buffer = this.whiteNoiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.11);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    this.autoDisconnect(noise, filter, gain);
    noise.start(time, Math.random() * 0.5, 0.12);
  }

  private playHiHat(context: AudioContext, time: number, level: number) {
    if (!this.musicGain || !this.whiteNoiseBuffer) return;
    const noise = context.createBufferSource();
    noise.buffer = this.whiteNoiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6800;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    this.autoDisconnect(noise, filter, gain);
    noise.start(time, Math.random() * 0.8, 0.05);
  }

  private playPluck(
    context: AudioContext,
    time: number,
    midi: number,
    duration: number,
    wave: OscillatorType,
    level: number,
    cutoff: number,
  ) {
    if (!this.musicGain) return;
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(midiToFrequency(midi), time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff * 1.4, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, cutoff * 0.45), time + duration);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    this.autoDisconnect(osc, filter, gain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playChordStab(
    context: AudioContext,
    time: number,
    notes: number[],
    duration: number,
    level: number,
    cutoff: number,
  ) {
    if (!this.musicGain) return;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    filter.connect(gain);
    gain.connect(this.musicGain);

    notes.forEach((midi, idx) => {
      const osc = context.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFrequency(midi), time);
      osc.connect(filter);
      if (idx === notes.length - 1) {
        this.autoDisconnect(osc, filter, gain);
      } else {
        this.autoDisconnect(osc);
      }
      osc.start(time);
      osc.stop(time + duration + 0.02);
    });
  }

  private playShiftPop() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn || !this.brownNoiseBuffer) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.brownNoiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.6;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    this.autoDisconnect(source, filter, gain);
    source.start(now, Math.random() * 0.5, 0.1);
  }

  playSplashSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn || !this.whiteNoiseBuffer) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.whiteNoiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.32);
    filter.Q.value = 1.0;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    this.autoDisconnect(source, filter, gain);
    source.start(now, Math.random() * 0.4, 0.36);
  }

  playLandingSound(impact = 0.6) {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(95 + impact * 35, now);
    oscillator.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08 + impact * 0.1, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    oscillator.connect(gain);
    gain.connect(master);
    this.autoDisconnect(oscillator, gain);
    oscillator.start(now);
    oscillator.stop(now + 0.2);
  }

  playCountdownTick(secondsLeft: number) {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(secondsLeft <= 3 ? 1120 : 840, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.065, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    oscillator.connect(gain);
    gain.connect(master);
    this.autoDisconnect(oscillator, gain);
    oscillator.start(now);
    oscillator.stop(now + 0.09);
  }

  playGateSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    [660, 990].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, now + index * 0.08);
      gain.gain.setValueAtTime(0.0001, now + index * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08, now + index * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.08 + 0.22);
      oscillator.connect(gain);
      gain.connect(master);
      this.autoDisconnect(oscillator, gain);
      oscillator.start(now + index * 0.08);
      oscillator.stop(now + index * 0.08 + 0.24);
    });
  }

  playEvolutionSound(carModelIndex: number) {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(90, now);
    oscillator.frequency.exponentialRampToValueAtTime(420 + carModelIndex * 90, now + 0.45);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    oscillator.connect(gain);
    gain.connect(master);
    this.autoDisconnect(oscillator, gain);
    oscillator.start(now);
    oscillator.stop(now + 0.52);
  }

  playFireworkSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const pitchJitter = 0.85 + Math.random() * 0.35;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(180 * pitchJitter, now);
    oscillator.frequency.exponentialRampToValueAtTime(1150 * pitchJitter, now + 0.18);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    oscillator.connect(gain);
    gain.connect(master);
    this.autoDisconnect(oscillator, gain);
    oscillator.start(now);
    oscillator.stop(now + 0.48);
  }

  private playBird() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    for (let chirp = 0; chirp < 2; chirp += 1) {
      const start = now + chirp * 0.16;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'sine';
      const base = 1500 + Math.random() * 1300;
      oscillator.frequency.setValueAtTime(base, start);
      oscillator.frequency.exponentialRampToValueAtTime(base * 1.45, start + 0.07);
      oscillator.frequency.exponentialRampToValueAtTime(base * 0.72, start + 0.18);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.045, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
      oscillator.connect(gain);
      gain.connect(master);
      this.autoDisconnect(oscillator, gain);
      oscillator.start(start);
      oscillator.stop(start + 0.22);
    }
  }

  playBoostSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(220, now);
    oscillator.frequency.exponentialRampToValueAtTime(880, now + 0.22);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.075, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    oscillator.connect(gain);
    gain.connect(master);
    this.autoDisconnect(oscillator, gain);
    oscillator.start(now);
    oscillator.stop(now + 0.28);
  }

  playCollisionSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(105, now);
    oscillator.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    oscillator.connect(gain);
    gain.connect(master);
    this.autoDisconnect(oscillator, gain);
    oscillator.start(now);
    oscillator.stop(now + 0.22);
  }

  playPowerUpSound(kind: 'turbo' | 'ghost' | 'missile') {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const notes =
      kind === 'turbo'
        ? [523.25, 659.25, 987.77]
        : kind === 'ghost'
          ? [440, 587.33, 880]
          : [392, 523.25, 783.99];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = kind === 'ghost' ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.08, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain);
      gain.connect(master);
      this.autoDisconnect(osc, gain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playMissileLaunchSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.26);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(gain);
    gain.connect(master);
    this.autoDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playExplosionSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const sub = context.createOscillator();
    const subGain = context.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    sub.connect(subGain);
    subGain.connect(master);
    this.autoDisconnect(sub, subGain);
    sub.start(now);
    sub.stop(now + 0.48);

    if (this.brownNoiseBuffer) {
      const noise = context.createBufferSource();
      noise.buffer = this.brownNoiseBuffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.45);
      const nGain = context.createGain();
      nGain.gain.setValueAtTime(0.2, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(master);
      this.autoDisconnect(noise, nGain);
      noise.start(now);
      noise.stop(now + 0.5);
    }
  }

  duckMusic(level = 0.42, durationSec = 0.28) {
    const context = this.audioContext;
    if (!context || !this.musicGain || !this.soundOn || this.musicTrack === 'off') return;
    const now = context.currentTime;
    this.musicDuckLevel = level;
    this.musicDuckUntil = Math.max(this.musicDuckUntil, now + durationSec);
    this.musicGain.gain.setTargetAtTime(0.46 * level, now, 0.02);
  }

  private playBiomePortalSound(toMoon: boolean) {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(toMoon ? 520 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(toMoon ? 95 : 540, now + 0.42);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(toMoon ? 1400 : 2800, now);
    filter.frequency.exponentialRampToValueAtTime(toMoon ? 220 : 3600, now + 0.42);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    this.autoDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  playNearMissSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(master);
    this.autoDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playLaserShotSound() {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.13);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.Q.setValueAtTime(2.2, now);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    this.autoDisconnect(osc, gain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playTargetHitSound(hitCount = 1) {
    const context = this.audioContext;
    const master = this.masterGain;
    if (!context || !master || !this.soundOn) return;
    const now = context.currentTime;
    const baseFreq = 660 + Math.min(12, hitCount) * 28;

    const osc1 = context.createOscillator();
    const gain1 = context.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(baseFreq, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.09);
    gain1.gain.setValueAtTime(0.14, now);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc1.connect(gain1);
    gain1.connect(master);
    this.autoDisconnect(osc1, gain1);
    osc1.start(now);
    osc1.stop(now + 0.17);

    const osc2 = context.createOscillator();
    const gain2 = context.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(baseFreq * 2, now + 0.04);
    gain2.gain.setValueAtTime(0.09, now + 0.04);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc2.connect(gain2);
    gain2.connect(master);
    this.autoDisconnect(osc2, gain2);
    osc2.start(now + 0.04);
    osc2.stop(now + 0.23);
  }

  dispose() {
    this.audioSources.forEach((source) => {
      try {
        source.stop();
      } catch {
        // Source already stopped.
      }
    });
    this.audioSources = [];
    this.engineLayers = [];
    if (this.audioContext) void this.audioContext.close().catch(() => undefined);
    this.audioContext = null;
  }
}
