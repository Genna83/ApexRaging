import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getCircuit } from './game/circuits';
import { LEVELS } from './game/types';
import {
  AI_DRIVER_NAMES,
  CameraMode,
  CAR_NAMES,
  type ChampionshipStanding,
  GameMode,
  HudState,
  LEVEL_NAMES,
  MUSIC_TRACKS,
  MusicTrackId,
  type RaceDifficulty,
  RacingGame,
  VirtualControl,
} from './game';
import {
  BADGE_DEFS,
  fetchMyTop5,
  fetchOpponentGhostTrack,
  fetchProfilePreferences,
  fetchWorldTop20,
  formatRecordMs,
  getDailyChallenge,
  getGoogleAvatarUrl,
  getGoogleDisplayName,
  type LeaderboardEntry,
  pickNextRival,
  saveGhostTrack,
  saveRunRecord,
  signInWithGoogle,
  signOutUser,
  supabase,
  upsertProfilePreferences,
} from './lib/supabase';

const LIVERY_COLORS: { label: string; hex: string | null }[] = [
  { label: 'Default', hex: null },
  { label: 'Rosso Corsa', hex: '#e84a3c' },
  { label: 'Arancio Neon', hex: '#ff5a36' },
  { label: 'Giallo Oro', hex: '#f2c14e' },
  { label: 'Verde Smeraldo', hex: '#2ecc71' },
  { label: 'Blu Elettrico', hex: '#2878d0' },
  { label: 'Viola Cyber', hex: '#8e44ad' },
  { label: 'Nero Stealth', hex: '#1f262d' },
];

const parseTimeMs = (formatted: string | null | undefined): number | null => {
  if (!formatted) return null;
  const match = /^(\d+):(\d+)\.(\d+)$/.exec(formatted.trim());
  if (!match) return null;
  return Number(match[1]) * 60000 + Number(match[2]) * 1000 + Number(match[3]);
};

const initialHud: HudState = {
  started: false,
  paused: false,
  gameMode: 'evolution',
  speed: 0,
  gear: 'N',
  lap: 1,
  totalLaps: 0,
  position: 1,
  totalRacers: 1,
  raceCountdown: 0,
  sharpTurn: null,
  time: '00:00.000',
  collision: false,
  mode: 'orbit',
  sound: true,
  musicTrack: 'synthwave',
  gamepadConnected: false,
  level: 1,
  levelName: 'BOSCO',
  biomeEffect: 'GRIP BILANCIATO',
  gateProgress: 0,
  forkLeftName: 'DESERTO',
  forkRightName: 'MONTAGNA',
  showForkPrompt: false,
  gateTime: '00:00.000',
  lapTimes: [],
  bestTime: null,
  timeRemaining: 45,
  gateReward: 45,
  carName: 'UTILITARIA',
  abilityName: 'AGILITÀ URBANA',
  abilityDesc: 'Sterzo +15% reattivo · recupero rapido dai testacoda',
  abilityActive: false,
  canBoost: false,
  boostCharge: 0,
  maxSpeed: 120,
  runTimeMs: 0,
  activePowerUp: null,
  powerUpRemaining: 0,
  missileAmmo: 0,
  slipstream: false,
  missileHits: 0,
  nearMissCount: 0,
  gameOver: false,
  finished: false,
  notice: '',
  minimap: {
    isCircuit: false,
    playerX: 0,
    playerZ: 720,
    playerHeading: 0,
    roadPoints: [],
    forkLeftPoints: [],
    forkRightPoints: [],
    aiPoints: [],
    ghostPoint: null,
  },
};

const formatCountdown = (seconds: number) => {
  const wholeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(wholeSeconds / 60).toString().padStart(2, '0');
  const remainder = (wholeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
};

const modes: { id: CameraMode; label: string; hint: string }[] = [
  { id: 'chase', label: 'INSEGUI', hint: 'Inseguimento' },
  { id: 'orbit', label: 'ORBITA', hint: 'Vista 3D libera' },
  { id: 'cockpit', label: 'ABITACOLO', hint: 'Prima persona' },
];

const gameModes: { id: GameMode; title: string; desc: string }[] = [
  {
    id: 'evolution',
    title: 'SFIDA EVOLUZIONE',
    desc: 'Corsa a tempo su 8 biomi · ogni giro completo (8 paesaggi) evolve l’auto fino alla Monoposto GP.',
  },
  {
    id: 'race',
    title: 'GRAN PREMIO · 3 GIRI',
    desc: 'Partenza in griglia contro 7 avversari competitivi sui circuiti chiusi con podio finale.',
  },
  {
    id: 'time_attack',
    title: 'TIME ATTACK · GHOST',
    desc: 'Sfida il tuo miglior tempo o i Ghost mondiali su circuito chiuso con salvataggio record.',
  },
  {
    id: 'free',
    title: 'GUIDA LIBERA',
    desc: 'Nessun timer · scegli auto e bioma di partenza ed esplora con i bivi ai gate.',
  },
];

type MenuRow =
  | 'mode'
  | 'car'
  | 'level'
  | 'gpFormat'
  | 'gpLaps'
  | 'gpDiff'
  | 'music'
  | 'livery'
  | 'start';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CIRCUIT_DESCRIPTIONS: { style: string; summary: string }[] = [
  { style: 'CIRCUITO VELOCE · SALISCENDI', summary: 'Tornante iniziale, sequenza a S in salita, lungo rettilineo e chicane finale.' },
  { style: 'CIRCUITO NEL DESERTO · STACCATE', summary: 'Tre lunghi rettilinei con staccate violente, doppio apex e vento laterale.' },
  { style: 'TEMPIO DELLA VELOCITÀ · ALPI', summary: 'Rettilineo lunghissimo, varianti veloci, doppia curva in quota e parabolica.' },
  { style: 'CIRCUITO CITTADINO · MURETTI', summary: 'Curve tecniche a 90°, tornante stretto, chicane del porto e lungo rettilineo.' },
  { style: 'CIRCUITO VELOCE · GHIACCIO', summary: 'Sequenza ritmica di curve ad ampio raggio dove gestire il sovrasterzo.' },
  { style: 'CIRCUITO A 8 · PONTE SOPRAELEVATO', summary: 'Serpentina tecnica a S, ponte 3D con sottopasso e curvone veloce finale.' },
  { style: 'ROLLERCOASTER · BASSA GRAVITÀ', summary: 'Scollinamenti ciechi, compressioni nei crateri e salto Mass-Driver.' },
  { style: 'CANYON GP · ALTA VELOCITÀ', summary: 'Esse veloci nel canyon marziano, staccata pesante e chicane finale.' },
];

function CircuitPreviewCard({ levelIndex }: { levelIndex: number }) {
  const { pathD, startPt, circuit } = useMemo(() => {
    const c = getCircuit(levelIndex);
    const pts = c.samples;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i].pos;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const pad = 12;
    const w = 180 - pad * 2;
    const h = 114 - pad * 2;
    const scale = Math.min(w / spanX, h / spanZ);
    const offX = (180 - spanX * scale) * 0.5;
    const offY = (114 - spanZ * scale) * 0.5;
    const mapX = (x: number) => offX + (x - minX) * scale;
    const mapY = (z: number) => offY + (z - minZ) * scale;

    let d = '';
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i].pos;
      d += `${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.z).toFixed(1)} `;
    }
    d += 'Z';
    const s0 = pts[0].pos;
    return {
      pathD: d,
      startPt: { x: mapX(s0.x), y: mapY(s0.z) },
      circuit: c,
    };
  }, [levelIndex]);

  const info = CIRCUIT_DESCRIPTIONS[levelIndex % CIRCUIT_DESCRIPTIONS.length];
  const theme = LEVELS[levelIndex % LEVELS.length];

  return (
    <div className="circuit-preview-card">
      <div className="circuit-svg-wrap">
        <svg viewBox="0 0 180 114" className="circuit-svg" aria-label={`Mappa circuito ${circuit.name}`}>
          <path d={pathD} fill="none" stroke="rgba(92,225,230,0.22)" strokeWidth="7" strokeLinejoin="round" />
          <path d={pathD} fill="none" stroke="#5ce1e6" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx={startPt.x} cy={startPt.y} r="4.2" fill="#f2c14e" stroke="#0d141f" strokeWidth="1.5" />
        </svg>
        {circuit.hasOverpass && <span className="overpass-badge">PONTE 3D</span>}
      </div>
      <div className="circuit-meta">
        <div className="circuit-meta-head">
          <strong>{circuit.name}</strong>
          <span className="circuit-len-pill">{Math.round(circuit.totalLength)} m</span>
        </div>
        <span className="circuit-style-tag">{info.style}</span>
        <p>{info.summary}</p>
        <small>{theme.physics.label}</small>
      </div>
    </div>
  );
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<RacingGame | null>(null);
  const [hud, setHud] = useState<HudState>(initialHud);
  const [selectedMode, setSelectedMode] = useState<GameMode>('evolution');
  const [selectedLevel, setSelectedLevel] = useState<number>(0);
  const [selectedCar, setSelectedCar] = useState<number>(0);
  const [selectedMusic, setSelectedMusic] = useState<MusicTrackId>('synthwave');
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [selectedNumber, setSelectedNumber] = useState<string>('07');
  const [raceLaps, setRaceLaps] = useState<number>(3);
  const [raceDifficulty, setRaceDifficulty] = useState<RaceDifficulty>('normal');
  const [raceFormat, setRaceFormat] = useState<'single' | 'cup4' | 'champ8'>('single');
  const [championship, setChampionship] = useState<{
    active: boolean;
    stages: number[];
    currentIdx: number;
    standings: ChampionshipStanding[];
  }>({ active: false, stages: [], currentIdx: 0, standings: [] });
  const [endTab, setEndTab] = useState<'race' | 'championship'>('race');
  const championshipAppliedRef = useRef<string>('');
  const [unlockedBadges, setUnlockedBadges] = useState<string[]>([]);
  const [badgeToast, setBadgeToast] = useState<string>('');
  const [menuRow, setMenuRow] = useState<MenuRow>('mode');
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [isTouchDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches,
  );
  const [autoAccel, setAutoAccel] = useState<boolean>(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [biomeToastVisible, setBiomeToastVisible] = useState<boolean>(false);

  useEffect(() => {
    gameRef.current?.setAutoAccel(autoAccel);
  }, [autoAccel]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const [profileName, setProfileName] = useState<string>('');
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authMsg, setAuthMsg] = useState<string>('');
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);
  const [leaderboardScope, setLeaderboardScope] = useState<'world' | 'mine'>('world');
  const [leaderboardMode, setLeaderboardMode] = useState<GameMode>('evolution');
  const [leaderboardBiome, setLeaderboardBiome] = useState<string>(LEVEL_NAMES[0]);
  const [leaderboardCar, setLeaderboardCar] = useState<string>('ALL');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState<boolean>(false);
  const prefsHydratedRef = useRef<boolean>(false);
  const lastSavedRecordRef = useRef<string>('');
  const runKeyRef = useRef<string>('');
  const prevStartedRef = useRef<boolean>(false);
  const prevTimeAttackLevelRef = useRef<number>(1);
  const pendingSaveRef = useRef<Promise<unknown> | null>(null);
  const leaderboardReqIdRef = useRef<number>(0);
  const leaderboardViewRef = useRef({
    show: false,
    mode: 'evolution' as GameMode,
    scope: 'world' as 'world' | 'mine',
    biome: LEVEL_NAMES[0] as string,
    car: 'ALL',
  });
  leaderboardViewRef.current = {
    show: showLeaderboard,
    mode: leaderboardMode,
    scope: leaderboardScope,
    biome: leaderboardBiome,
    car: leaderboardCar,
  };

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const loadLeaderboard = async (
    mode: GameMode,
    scope: 'world' | 'mine' = leaderboardViewRef.current.scope,
    silent = false,
    biomeName: string = leaderboardViewRef.current.biome,
    carName: string = leaderboardViewRef.current.car,
  ) => {
    const reqId = ++leaderboardReqIdRef.current;
    if (!silent) {
      setLeaderboardLoading(true);
    }
    if (pendingSaveRef.current) {
      try {
        await pendingSaveRef.current;
      } catch {
        // Ignore save errors and still load leaderboard
      }
    }
    if (reqId !== leaderboardReqIdRef.current) return;

    const filterOpts = mode === 'time_attack' || mode === 'race' ? { biomeName, carName } : undefined;
    let rows: LeaderboardEntry[] = [];
    if (scope === 'mine') {
      rows = user ? await fetchMyTop5(user, mode, filterOpts) : [];
    } else {
      rows = await fetchWorldTop20(mode, filterOpts);
    }
    if (reqId !== leaderboardReqIdRef.current) return;
    setLeaderboard(rows);
    setLeaderboardLoading(false);
  };

  // Supabase Auth session & profile preferences hydration
  useEffect(() => {
    let active = true;

    const handleSessionUser = async (nextUser: User | null) => {
      if (!active) return;
      setUser(nextUser);
      if (!nextUser) {
        prefsHydratedRef.current = false;
        setProfileName('');
        return;
      }

      const fallbackName = getGoogleDisplayName(nextUser);
      setProfileName(fallbackName);
      const prefs = await fetchProfilePreferences(nextUser.id);
      if (!active) return;

      if (prefs) {
        setProfileName(prefs.display_name || fallbackName);
        setSelectedMode(prefs.preferred_mode);
        setSelectedCar(prefs.preferred_car);
        setSelectedLevel(prefs.preferred_level);
        setSelectedMusic(prefs.preferred_music);
        setSelectedColor(prefs.preferred_color ?? null);
        setSelectedNumber(prefs.preferred_number || '07');
        setUnlockedBadges(Array.isArray(prefs.unlocked_badges) ? prefs.unlocked_badges : []);
        gameRef.current?.setMusicTrack(prefs.preferred_music);
      } else {
        await upsertProfilePreferences(nextUser, {
          display_name: fallbackName,
          preferred_mode: menuStateRef.current.selectedMode,
          preferred_car: menuStateRef.current.selectedCar,
          preferred_level: menuStateRef.current.selectedLevel,
          preferred_music: menuStateRef.current.selectedMusic,
          preferred_color: null,
          preferred_number: '07',
          unlocked_badges: [],
        });
      }
      prefsHydratedRef.current = true;
    };

    supabase.auth.getSession().then(({ data }) => {
      handleSessionUser(data.session?.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      handleSessionUser(session?.user ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Sync car livery color and race number live with 3D preview & gameplay
  useEffect(() => {
    const colorNum = selectedColor ? parseInt(selectedColor.replace('#', ''), 16) : null;
    const raceNum = Math.max(1, Math.min(99, parseInt(selectedNumber, 10) || 7));
    gameRef.current?.setPlayerCustomization(Number.isFinite(colorNum) ? colorNum : null, raceNum);
  }, [selectedColor, selectedNumber]);

  // Sync selected vehicle and landscape with the live 3D start-menu preview
  useEffect(() => {
    if (hud.started) return;
    const previewCar = selectedMode === 'evolution' ? 0 : selectedCar;
    const previewLevel = selectedMode === 'evolution' ? 0 : selectedLevel;
    gameRef.current?.setMenuPreview(previewCar, previewLevel);
  }, [hud.started, selectedMode, selectedCar, selectedLevel]);

  // Persist user preferences to Supabase whenever changed while signed in
  useEffect(() => {
    if (!user || !prefsHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      upsertProfilePreferences(user, {
        preferred_mode: selectedMode,
        preferred_car: selectedCar,
        preferred_level: selectedLevel,
        preferred_music: selectedMusic,
        sound_enabled: hud.sound,
        preferred_color: selectedColor,
        preferred_number: selectedNumber,
        unlocked_badges: unlockedBadges,
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [user, selectedMode, selectedCar, selectedLevel, selectedMusic, hud.sound, selectedColor, selectedNumber, unlockedBadges]);

  // Unlock gameplay achievement badges in real time
  useEffect(() => {
    if (!hud.started) return;
    const earned: string[] = [];
    if (hud.missileHits >= 1) earned.push('first_missile');
    if (hud.nearMissCount >= 3) earned.push('near_miss_3');
    if (hud.speed >= 250) earned.push('speed_300');
    if (hud.level >= 2) earned.push('sphinx_visitor');
    if (hud.level >= 8) earned.push('mars_lander');
    if (hud.finished && hud.gameMode === 'evolution') earned.push('f1_winner');

    const newOnes = earned.filter((id) => !unlockedBadges.includes(id));
    if (newOnes.length === 0) return;
    const next = [...unlockedBadges, ...newOnes];
    setUnlockedBadges(next);
    const firstBadge = BADGE_DEFS.find((b) => b.id === newOnes[0]);
    if (firstBadge) {
      setBadgeToast(`${firstBadge.icon} MEDAGLIA: ${firstBadge.title}`);
      window.setTimeout(() => setBadgeToast(''), 3200);
    }
  }, [hud.started, hud.missileHits, hud.nearMissCount, hud.speed, hud.level, hud.finished, hud.gameMode, unlockedBadges]);

  // Track each distinct race run (or Time Attack track switch) with a unique runKey
  useEffect(() => {
    const trackChanged =
      hud.started &&
      hud.gameMode === 'time_attack' &&
      prevStartedRef.current &&
      hud.level !== prevTimeAttackLevelRef.current;
    if ((hud.started && !prevStartedRef.current) || trackChanged) {
      runKeyRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      lastSavedRecordRef.current = '';
    }
    prevStartedRef.current = hud.started;
    prevTimeAttackLevelRef.current = hud.level;
  }, [hud.started, hud.gameMode, hud.level]);

  // Save race progress & lap records to Supabase for signed-in users.
  // Only laps completed during THIS run count (never re-upload preloaded localStorage bestTime).
  // In Evolution mode, also saves partial progress when time expires so non-finishers are ranked.
  useEffect(() => {
    if (!user || !hud.started || !runKeyRef.current) return;
    const lapCandidates = hud.lapTimes
      .map((t) => parseTimeMs(t))
      .filter((v): v is number => v !== null && v > 0);

    const totalMs = Math.max(hud.runTimeMs || 0, parseTimeMs(hud.time) ?? 0);
    const isEnd = hud.finished || hud.gameOver;

    if (hud.gameMode === 'evolution') {
      if (lapCandidates.length === 0 && !isEnd) return;
    } else if (hud.gameMode === 'race') {
      if (hud.totalLaps !== 3) return;
      if (!hud.finished && lapCandidates.length === 0) return;
    } else if (lapCandidates.length === 0) {
      return;
    }

    const bestMs = lapCandidates.length > 0 ? Math.min(...lapCandidates) : Math.max(1000, totalMs);
    const sig = `${runKeyRef.current}:${hud.gameMode}:${bestMs}:${hud.lap}:${hud.level}:${hud.finished}:${hud.gameOver}`;
    if (lastSavedRecordRef.current === sig) return;
    lastSavedRecordRef.current = sig;

    const savePromise = saveRunRecord({
      user,
      runKey: runKeyRef.current,
      gameMode: hud.gameMode,
      bestTimeMs: bestMs,
      totalTimeMs: Math.max(bestMs, totalMs),
      lapsCompleted: hud.lap,
      maxLevel: hud.level,
      completed: hud.finished,
      biomeName: hud.levelName || 'BOSCO',
      carName: hud.carName,
    });
    pendingSaveRef.current = savePromise;

    savePromise.then((res) => {
      if (pendingSaveRef.current === savePromise) {
        pendingSaveRef.current = null;
      }
      const view = leaderboardViewRef.current;
      if (res.saved && view.show && view.mode === hud.gameMode) {
        loadLeaderboard(hud.gameMode, view.scope, true, view.biome, view.car);
      }
    });
  }, [
    user,
    hud.started,
    hud.lapTimes,
    hud.finished,
    hud.gameOver,
    hud.lap,
    hud.level,
    hud.levelName,
    hud.gameMode,
    hud.carName,
    hud.time,
    hud.runTimeMs,
    hud.totalLaps,
  ]);

  useEffect(() => {
    if (
      !hud.finished ||
      hud.gameMode !== 'race' ||
      !hud.raceStandings ||
      !championship.active ||
      !runKeyRef.current
    ) {
      return;
    }
    const key = `${runKeyRef.current}:${championship.currentIdx}`;
    if (championshipAppliedRef.current === key) return;
    championshipAppliedRef.current = key;
    setEndTab('race');
    setChampionship((prev) => {
      if (!prev.active) return prev;
      const byName = new Map(hud.raceStandings!.map((r) => [r.name, r]));
      const updated = prev.standings.map((s) => {
        const res = byName.get(s.name);
        if (!res) return s;
        return {
          ...s,
          points: s.points + res.points,
          wins: s.wins + (res.position === 1 ? 1 : 0),
          podiums: s.podiums + (res.position <= 3 ? 1 : 0),
          lastRacePoints: res.points,
        };
      });
      updated.sort((a, b) => b.points - a.points || b.wins - a.wins);
      return { ...prev, standings: updated };
    });
  }, [hud.finished, hud.gameMode, hud.raceStandings, championship.active, championship.currentIdx]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthMsg('');
    const { error } = await signInWithGoogle();
    if (error) {
      setAuthMsg(error.message);
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    await signOutUser();
    setAuthBusy(false);
    setAuthMsg('');
  };

  const handleSaveNickname = async () => {
    if (!user) return;
    const clean = profileName.trim() || getGoogleDisplayName(user);
    setProfileName(clean);
    setAuthBusy(true);
    const { error } = await upsertProfilePreferences(user, { display_name: clean });
    setAuthBusy(false);
    setAuthMsg(error ? 'Errore salvataggio nome' : 'Nome salvato!');
    window.setTimeout(() => setAuthMsg(''), 2200);
  };

  const openLeaderboard = (mode?: GameMode, scope: 'world' | 'mine' = leaderboardScope) => {
    const targetMode = mode ?? selectedMode;
    const defaultBiome = hud.started ? hud.levelName || LEVEL_NAMES[0] : LEVEL_NAMES[selectedLevel];
    setLeaderboardMode(targetMode);
    setLeaderboardScope(scope);
    setLeaderboardBiome(defaultBiome);
    setShowLeaderboard(true);
    loadLeaderboard(targetMode, scope, false, defaultBiome, leaderboardCar);
  };

  const startRaceRef = useRef<() => void>(() => {});
  const menuStateRef = useRef({
    started: false,
    paused: false,
    gameOver: false,
    finished: false,
    selectedMode,
    selectedLevel,
    selectedCar,
    selectedMusic,
    selectedColor,
    selectedNumber,
    raceFormat,
    raceLaps,
    raceDifficulty,
    showLeaderboard,
    menuRow,
  });
  menuStateRef.current = {
    started: hud.started,
    paused: hud.paused,
    gameOver: hud.gameOver,
    finished: hud.finished,
    selectedMode,
    selectedLevel,
    selectedCar,
    selectedMusic,
    selectedColor,
    selectedNumber,
    raceFormat,
    raceLaps,
    raceDifficulty,
    showLeaderboard,
    menuRow,
  };

  useEffect(() => {
    if (hud.started) return;
    const el = document.querySelector(`[data-menu-row="${menuRow}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [menuRow, hud.started, selectedMode]);

  useEffect(() => {
    if (!mountRef.current) return;
    const game = new RacingGame(mountRef.current, (nextHud) => {
      setHud(nextHud);
    });
    gameRef.current = game;
    game.setAutoAccel(autoAccel);
    game.setOnNewBestGhost(({ levelIndex, carModelIndex, bestTimeMs, ghost }) => {
      const currentUser = userRef.current;
      if (currentUser && ghost.length >= 2) {
        void saveGhostTrack(currentUser, levelIndex, carModelIndex, bestTimeMs, ghost);
      }
    });
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  // Keep menu music selection synced if changed via keyboard/gamepad in-game.
  useEffect(() => {
    setSelectedMusic(hud.musicTrack);
  }, [hud.musicTrack]);

  // Show the center biome banner briefly when starting a race or entering a new biome,
  // then auto-hide it so the road horizon ahead stays 100% unobstructed.
  useEffect(() => {
    if (!hud.started) {
      setBiomeToastVisible(false);
      return;
    }
    setBiomeToastVisible(true);
    const timer = window.setTimeout(() => setBiomeToastVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [hud.started, hud.level]);

  // Close mobile quick popover automatically when paused or exiting race.
  useEffect(() => {
    if (hud.paused || !hud.started) {
      setMobileMenuOpen(false);
    }
  }, [hud.paused, hud.started]);

  // Toggle controls help overlay with H, and close leaderboard with Escape.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.code === 'Escape' && leaderboardViewRef.current.show) {
        setShowLeaderboard(false);
        return;
      }
      if (event.code === 'KeyH' && menuStateRef.current.started) {
        setShowHelp((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Full Gamepad navigation for Start Menu and End Overlay (D-Pad / Left Stick + A / B / Start / Y).
  useEffect(() => {
    let rafId = 0;
    let lastNavTime = 0;
    let prevButtons: boolean[] = [];
    let wasModalActive = false;

    const poll = (now: number) => {
      rafId = window.requestAnimationFrame(poll);
      const st = menuStateRef.current;
      const inMenu = !st.started;
      const inPause = st.started && st.paused && !st.gameOver && !st.finished;
      const inEnd = st.started && (st.gameOver || st.finished);
      if (!inMenu && !inEnd && !inPause) {
        wasModalActive = false;
        prevButtons = [];
        return;
      }

      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const pad = pads.find((item) => item && item.connected);
      if (!pad) {
        wasModalActive = false;
        prevButtons = [];
        return;
      }

      if (!wasModalActive) {
        wasModalActive = true;
        prevButtons = pad.buttons.map((b) => !!b?.pressed);
        return;
      }

      const pressed = (idx: number) => !!pad.buttons[idx]?.pressed;
      const justPressed = (idx: number) => pressed(idx) && !prevButtons[idx];

      if (inPause) {
        if (justPressed(0) || justPressed(9)) {
          gameRef.current?.setPaused(false);
        } else if (justPressed(1)) {
          gameRef.current?.openMenu();
        }
        prevButtons = pad.buttons.map((b) => !!b?.pressed);
        return;
      }

      if (inEnd) {
        if (justPressed(0) || justPressed(9)) {
          gameRef.current?.restart();
        } else if (justPressed(1)) {
          gameRef.current?.openMenu();
        }
        prevButtons = pad.buttons.map((b) => !!b?.pressed);
        return;
      }

      // Start Menu navigation
      if (st.showLeaderboard) {
        if (justPressed(1)) setShowLeaderboard(false);
        prevButtons = pad.buttons.map((b) => !!b?.pressed);
        return;
      }

      if (justPressed(4) || justPressed(5)) {
        // LB / RB -> quick switch mode tab from anywhere
        const dir = justPressed(5) ? 1 : -1;
        const idx = gameModes.findIndex((m) => m.id === st.selectedMode);
        const nextMode = gameModes[(idx + dir + gameModes.length) % gameModes.length].id;
        setSelectedMode(nextMode);
        setMenuRow('mode');
        prevButtons = pad.buttons.map((b) => !!b?.pressed);
        return;
      }

      // Vertical row groups (spatial 2D navigation: Left/Right moves between side-by-side controls!)
      const rows: MenuRow[] =
        st.selectedMode === 'evolution'
          ? ['mode', 'music', 'livery', 'start']
          : st.selectedMode === 'race'
            ? ['mode', 'car', 'gpFormat', 'gpLaps', 'music', 'livery', 'start']
            : ['mode', 'car', 'music', 'livery', 'start'];

      const rowGroupOf = (r: MenuRow): MenuRow => {
        if (r === 'level') return 'car';
        if (r === 'gpDiff') return 'gpLaps';
        return r;
      };

      const axisX = pad.axes[0] ?? 0;
      const axisY = pad.axes[1] ?? 0;
      const up = pressed(12) || axisY < -0.55;
      const down = pressed(13) || axisY > 0.55;
      const left = pressed(14) || axisX < -0.55;
      const right = pressed(15) || axisX > 0.55;

      if (now - lastNavTime > 175) {
        if (up || down) {
          const curGroup = rowGroupOf(st.menuRow);
          const curIdx = rows.includes(curGroup) ? rows.indexOf(curGroup) : 0;
          const nextIdx = (curIdx + (down ? 1 : -1) + rows.length) % rows.length;
          let targetRow = rows[nextIdx];
          if (targetRow === 'car' && st.menuRow === 'gpDiff') targetRow = 'level';
          if (targetRow === 'gpLaps' && st.menuRow === 'level') targetRow = 'gpDiff';
          setMenuRow(targetRow);
          lastNavTime = now;
        } else if (left || right) {
          const dir = right ? 1 : -1;
          if (st.menuRow === 'mode') {
            const idx = gameModes.findIndex((m) => m.id === st.selectedMode);
            setSelectedMode(gameModes[(idx + dir + gameModes.length) % gameModes.length].id);
          } else if (st.menuRow === 'car' || st.menuRow === 'level') {
            setMenuRow(st.menuRow === 'car' ? 'level' : 'car');
          } else if (st.menuRow === 'gpLaps' || st.menuRow === 'gpDiff') {
            setMenuRow(st.menuRow === 'gpLaps' ? 'gpDiff' : 'gpLaps');
          } else if (st.menuRow === 'gpFormat') {
            const formats: ('single' | 'cup4' | 'champ8')[] = ['single', 'cup4', 'champ8'];
            const idx = formats.indexOf(st.raceFormat);
            setRaceFormat(formats[(idx + dir + formats.length) % formats.length]);
          } else if (st.menuRow === 'music') {
            const idx = MUSIC_TRACKS.findIndex((t) => t.id === st.selectedMusic);
            const nextTrack = MUSIC_TRACKS[(idx + dir + MUSIC_TRACKS.length) % MUSIC_TRACKS.length].id;
            setSelectedMusic(nextTrack);
            gameRef.current?.setMusicTrack(nextTrack);
          } else if (st.menuRow === 'livery') {
            const idx = LIVERY_COLORS.findIndex((c) => c.hex === st.selectedColor);
            const cur = idx >= 0 ? idx : 0;
            setSelectedColor(LIVERY_COLORS[(cur + dir + LIVERY_COLORS.length) % LIVERY_COLORS.length].hex);
          }
          lastNavTime = now;
        }
      }

      if (justPressed(3)) {
        // Y -> quick cycle music in menu
        gameRef.current?.cycleMusicTrack();
      }
      if (justPressed(0)) {
        // A -> cycle value on focused control, or start race when on Start / Mode
        if (st.menuRow === 'car') {
          setSelectedCar((st.selectedCar + 1) % CAR_NAMES.length);
        } else if (st.menuRow === 'level') {
          setSelectedLevel((st.selectedLevel + 1) % LEVEL_NAMES.length);
        } else if (st.menuRow === 'gpFormat') {
          const formats: ('single' | 'cup4' | 'champ8')[] = ['single', 'cup4', 'champ8'];
          setRaceFormat(formats[(formats.indexOf(st.raceFormat) + 1) % formats.length]);
        } else if (st.menuRow === 'gpLaps') {
          const lapsList = [3, 5, 10];
          setRaceLaps(lapsList[(lapsList.indexOf(st.raceLaps) + 1) % lapsList.length]);
        } else if (st.menuRow === 'gpDiff') {
          const diffs: RaceDifficulty[] = ['easy', 'normal', 'pro'];
          setRaceDifficulty(diffs[(diffs.indexOf(st.raceDifficulty) + 1) % diffs.length]);
        } else if (st.menuRow === 'music') {
          gameRef.current?.cycleMusicTrack();
        } else if (st.menuRow === 'livery') {
          const idx = LIVERY_COLORS.findIndex((c) => c.hex === st.selectedColor);
          setSelectedColor(LIVERY_COLORS[((idx >= 0 ? idx : 0) + 1) % LIVERY_COLORS.length].hex);
        } else {
          startRaceRef.current();
        }
      }
      if (justPressed(9)) {
        // Start -> always launch race immediately
        startRaceRef.current();
      }

      prevButtons = pad.buttons.map((b) => !!b?.pressed);
    };

    rafId = window.requestAnimationFrame(poll);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const changeMode = (mode: CameraMode) => {
    gameRef.current?.setCameraMode(mode);
  };

  const chooseMusic = (track: MusicTrackId) => {
    setSelectedMusic(track);
    gameRef.current?.setMusicTrack(track);
  };

  const startRace = () => {
    const colorNum = selectedColor ? parseInt(selectedColor.replace('#', ''), 16) : null;
    const raceNum = Math.max(1, Math.min(99, parseInt(selectedNumber, 10) || 7));
    gameRef.current?.setOpponentGhost(null);
    if (selectedMode === 'race' && raceFormat !== 'single') {
      const stageCount = raceFormat === 'cup4' ? 4 : LEVEL_NAMES.length;
      const stages = Array.from({ length: stageCount }, (_, idx) => (selectedLevel + idx) % LEVEL_NAMES.length);
      const initialStandings: ChampionshipStanding[] = ['TU', ...AI_DRIVER_NAMES].map((name) => ({
        name,
        isPlayer: name === 'TU',
        points: 0,
        wins: 0,
        podiums: 0,
        lastRacePoints: 0,
      }));
      championshipAppliedRef.current = '';
      setEndTab('race');
      setChampionship({ active: true, stages, currentIdx: 0, standings: initialStandings });
      gameRef.current?.startGame({
        gameMode: 'race',
        startLevel: stages[0],
        startCar: selectedCar,
        musicTrack: selectedMusic,
        carColor: Number.isFinite(colorNum) ? colorNum : null,
        carNumber: raceNum,
        raceLaps,
        raceDifficulty,
        isChampionship: true,
        championshipStage: 0,
        championshipTotalStages: stages.length,
      });
      return;
    }
    setChampionship({ active: false, stages: [], currentIdx: 0, standings: [] });
    setEndTab('race');
    gameRef.current?.startGame({
      gameMode: selectedMode,
      startLevel: selectedMode === 'evolution' ? 0 : selectedLevel,
      startCar: selectedMode === 'evolution' ? 0 : selectedCar,
      musicTrack: selectedMusic,
      carColor: Number.isFinite(colorNum) ? colorNum : null,
      carNumber: raceNum,
      raceLaps: selectedMode === 'race' ? raceLaps : undefined,
      raceDifficulty: selectedMode === 'race' ? raceDifficulty : undefined,
    });
  };
  startRaceRef.current = startRace;

  const nextChampionshipStage = () => {
    const nextIdx = championship.currentIdx + 1;
    if (!championship.active || nextIdx >= championship.stages.length) return;
    const colorNum = selectedColor ? parseInt(selectedColor.replace('#', ''), 16) : null;
    const raceNum = Math.max(1, Math.min(99, parseInt(selectedNumber, 10) || 7));
    runKeyRef.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    lastSavedRecordRef.current = '';
    setEndTab('race');
    setChampionship((prev) => ({ ...prev, currentIdx: nextIdx }));
    gameRef.current?.startGame({
      gameMode: 'race',
      startLevel: championship.stages[nextIdx],
      startCar: selectedCar,
      musicTrack: selectedMusic,
      carColor: Number.isFinite(colorNum) ? colorNum : null,
      carNumber: raceNum,
      raceLaps,
      raceDifficulty,
      isChampionship: true,
      championshipStage: nextIdx,
      championshipTotalStages: championship.stages.length,
    });
  };

  const dailyChallenge = getDailyChallenge();
  const startDailyChallenge = () => {
    const colorNum = selectedColor ? parseInt(selectedColor.replace('#', ''), 16) : null;
    const raceNum = Math.max(1, Math.min(99, parseInt(selectedNumber, 10) || 7));
    setSelectedMode('time_attack');
    setSelectedLevel(dailyChallenge.levelIndex);
    setSelectedCar(dailyChallenge.carIndex);
    gameRef.current?.setOpponentGhost(null);
    gameRef.current?.startGame({
      gameMode: 'time_attack',
      startLevel: dailyChallenge.levelIndex,
      startCar: dailyChallenge.carIndex,
      musicTrack: selectedMusic,
      carColor: Number.isFinite(colorNum) ? colorNum : null,
      carNumber: raceNum,
    });
  };

  const challengeOpponentGhost = async (entry: LeaderboardEntry) => {
    const levelIdx = Math.max(0, (LEVEL_NAMES as readonly string[]).indexOf(entry.biome_name));
    const carIdx = Math.max(0, (CAR_NAMES as readonly string[]).indexOf(entry.car_name));
    const colorNum = selectedColor ? parseInt(selectedColor.replace('#', ''), 16) : null;
    const raceNum = Math.max(1, Math.min(99, parseInt(selectedNumber, 10) || 7));
    const track = await fetchOpponentGhostTrack(entry.user_id, levelIdx, carIdx);
    setShowLeaderboard(false);
    setSelectedMode('time_attack');
    setSelectedLevel(levelIdx);
    setSelectedCar(carIdx);
    gameRef.current?.setOpponentGhost({
      name: entry.display_name || 'Rivale',
      bestMs: entry.best_time_ms,
      levelIndex: levelIdx,
      track,
    });
    gameRef.current?.startGame({
      gameMode: 'time_attack',
      startLevel: levelIdx,
      startCar: carIdx,
      musicTrack: selectedMusic,
      carColor: Number.isFinite(colorNum) ? colorNum : null,
      carNumber: raceNum,
    });
  };

  const openMenu = () => {
    setMobileMenuOpen(false);
    gameRef.current?.openMenu();
  };

  const togglePause = () => {
    setMobileMenuOpen(false);
    gameRef.current?.togglePause();
  };

  const restart = () => {
    runKeyRef.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    lastSavedRecordRef.current = '';
    gameRef.current?.restart();
  };

  const bindTouch = (control: VirtualControl) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      gameRef.current?.setVirtualControl(control, true);
    },
    onPointerUp: () => gameRef.current?.setVirtualControl(control, false),
    onPointerCancel: () => gameRef.current?.setVirtualControl(control, false),
    onLostPointerCapture: () => gameRef.current?.setVirtualControl(control, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const speedPercent = Math.min(100, (hud.speed / Math.max(1, hud.maxSpeed)) * 100);
  const firstLap = hud.lap - hud.lapTimes.length + (hud.finished ? 1 : 0);
  const currentTrackMeta = MUSIC_TRACKS.find((t) => t.id === hud.musicTrack) ?? MUSIC_TRACKS[0];

  let circuitCenterX = 0;
  let circuitCenterZ = 0;
  let circuitScale = 0.2;
  if (hud.minimap.isCircuit && hud.minimap.roadPoints.length > 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [rx, rz] of hud.minimap.roadPoints) {
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (rz < minZ) minZ = rz;
      if (rz > maxZ) maxZ = rz;
    }
    circuitCenterX = (minX + maxX) * 0.5;
    circuitCenterZ = (minZ + maxZ) * 0.5;
    circuitScale = Math.min(
      96 / Math.max(1, maxX - minX),
      112 / Math.max(1, maxZ - minZ),
    );
  }

  const toMinimapXY = (wx: number, wz: number): [number, number] => {
    if (hud.minimap.isCircuit && hud.minimap.roadPoints.length > 2) {
      const mx = 60 + (wx - circuitCenterX) * circuitScale;
      const my = 68 + (wz - circuitCenterZ) * circuitScale;
      return [mx, my];
    }
    const dx = wx - hud.minimap.playerX;
    const dz = wz - hud.minimap.playerZ;
    // Isotropic scale so highway curves aren't distorted
    const mx = 60 + dx * 0.46;
    const my = 110 + dz * 0.46;
    return [mx, my];
  };
  const [playerMapX, playerMapY] = hud.minimap.isCircuit
    ? toMinimapXY(hud.minimap.playerX, hud.minimap.playerZ)
    : [60, 110];
  const toPolyline = (pts: [number, number][]) =>
    pts
      .map(([wx, wz]) => {
        const [mx, my] = toMinimapXY(wx, wz);
        return `${mx.toFixed(1)},${my.toFixed(1)}`;
      })
      .join(' ');

  return (
    <main className={`app ${hud.mode === 'cockpit' ? 'cockpit-mode' : ''} ${!hud.started ? 'menu-open' : ''}`}>
      <div ref={mountRef} className="game-canvas" />
      <div className="vignette" />

      {!hud.started && (
        <div className="start-overlay" role="dialog" aria-modal="true">
          <section className="start-card panel">
            <div className="start-brand">
              <div className="brand-mark">A</div>
              <div className="brand-copy">
                <strong>APEX</strong>
                <span>RACING</span>
              </div>
              {hud.gamepadConnected && (
                <span className="gamepad-pill">CONTROLLER CONNESSO</span>
              )}
            </div>
            <p className="start-subtitle">
              Dalla Utilitaria alla Monoposto GP attraverso 8 biomi terrestri e spaziali.
            </p>

            <div className="auth-bar">
              {user ? (
                <div className="auth-user">
                  {getGoogleAvatarUrl(user) && (
                    <img
                      src={getGoogleAvatarUrl(user)!}
                      alt={profileName}
                      className="auth-avatar"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <div className="auth-fields">
                    <span className="auth-tag">ACCOUNT GOOGLE · SINCRONIZZATO</span>
                    <div className="auth-name-row">
                      <input
                        type="text"
                        value={profileName}
                        maxLength={24}
                        onChange={(e) => setProfileName(e.target.value)}
                        aria-label="Nome pilota"
                      />
                      <button
                        type="button"
                        className="mode-button"
                        onClick={handleSaveNickname}
                        disabled={authBusy}
                      >
                        SALVA
                      </button>
                      <button
                        type="button"
                        className="mode-button menu-btn"
                        onClick={handleSignOut}
                        disabled={authBusy}
                      >
                        ESCI
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="auth-guest">
                  <div className="auth-guest-copy">
                    <strong>REGISTRAZIONE PILOTA</strong>
                    <span>Accedi con Google per salvare preferenze e tempi in classifica</span>
                  </div>
                  <button
                    type="button"
                    className="google-btn"
                    onClick={handleGoogleSignIn}
                    disabled={authBusy}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z" />
                    </svg>
                    <span>{authBusy ? 'CONNESSIONE...' : 'ACCEDI CON GOOGLE'}</span>
                  </button>
                </div>
              )}
              <div className="auth-right-actions">
                <div className="badges-strip" title="Medaglie sbloccate">
                  {BADGE_DEFS.map((b) => {
                    const unlocked = unlockedBadges.includes(b.id);
                    return (
                      <span
                        key={b.id}
                        className={`badge-chip ${unlocked ? 'unlocked' : ''}`}
                        title={`${b.title}: ${b.desc}`}
                      >
                        {b.icon}
                      </span>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="leaderboard-open-btn"
                  onClick={() => openLeaderboard(selectedMode)}
                >
                  🏆 TOP 20 RECORD
                </button>
              </div>
              {authMsg && <small className="auth-msg">{authMsg}</small>}
            </div>

            <div className={`mode-tabs ${menuRow === 'mode' ? 'pad-focus' : ''}`} data-menu-row="mode" role="tablist" aria-label="Modalità di gioco">
              {gameModes.map((gm) => (
                <button
                  key={gm.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedMode === gm.id}
                  className={`mode-tab ${selectedMode === gm.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedMode(gm.id);
                    setMenuRow('mode');
                  }}
                >
                  <strong>{gm.title}</strong>
                </button>
              ))}
            </div>

            <div className="mode-tab-page" role="tabpanel">
              <div className="mode-tab-banner">
                <span>{gameModes.find((m) => m.id === selectedMode)?.desc}</span>
              </div>

              {selectedMode === 'evolution' && (
                <div className="evo-page-box">
                  <div className="evo-tier-pill">6 VEICOLI PROGRESSIVI · 8 BIOMI · PORTALI A BIVIO</div>
                  <p>
                    Parti con l’Utilitaria e supera ogni portale prima dello scadere del tempo per evolvere fino alla Monoposto GP scegliendo il percorso a ogni bivio.
                  </p>
                </div>
              )}

              {selectedMode === 'time_attack' && (
                <button type="button" className="daily-challenge-btn daily-inline" onClick={startDailyChallenge}>
                  <div>
                    <span>🔥 SFIDA DEL GIORNO · {dailyChallenge.dateLabel}</span>
                    <small>Preset Time Attack: {dailyChallenge.tag}</small>
                  </div>
                  <strong>GIOCA ORA →</strong>
                </button>
              )}

              {(selectedMode === 'race' || selectedMode === 'time_attack') && (
                <CircuitPreviewCard levelIndex={selectedLevel} />
              )}

              {selectedMode !== 'evolution' && (
                <div className="start-pickers">
                  <label className={`picker-field ${menuRow === 'car' ? 'pad-focus' : ''}`} data-menu-row="car">
                    <span>VEICOLO</span>
                    <select
                      value={selectedCar}
                      onChange={(e) => setSelectedCar(Number(e.target.value))}
                    >
                      {CAR_NAMES.map((name, idx) => (
                        <option key={name} value={idx}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className={`picker-field ${menuRow === 'level' ? 'pad-focus' : ''}`} data-menu-row="level">
                    <span>
                      {selectedMode === 'free'
                        ? 'BIOMA DI PARTENZA'
                        : selectedMode === 'race' && raceFormat !== 'single'
                          ? 'TAPPA 1'
                          : 'CIRCUITO'}
                    </span>
                    <select
                      value={selectedLevel}
                      onChange={(e) => setSelectedLevel(Number(e.target.value))}
                    >
                      {LEVEL_NAMES.map((name, idx) => (
                        <option key={name} value={idx}>
                          {idx + 1}. {name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              {selectedMode === 'race' && (
                <div className="gp-options panel">
                  <div className={`gp-option-group ${menuRow === 'gpFormat' ? 'pad-focus' : ''}`} data-menu-row="gpFormat">
                    <span>FORMATO</span>
                    <div className="music-pills">
                      <button
                        type="button"
                        className={`music-pill ${raceFormat === 'single' ? 'selected' : ''}`}
                        onClick={() => { setRaceFormat('single'); setMenuRow('gpFormat'); }}
                      >
                        GARA SINGOLA
                      </button>
                      <button
                        type="button"
                        className={`music-pill ${raceFormat === 'cup4' ? 'selected' : ''}`}
                        onClick={() => { setRaceFormat('cup4'); setMenuRow('gpFormat'); }}
                      >
                        🏆 COPPA 4 GARE
                      </button>
                      <button
                        type="button"
                        className={`music-pill ${raceFormat === 'champ8' ? 'selected' : ''}`}
                        onClick={() => { setRaceFormat('champ8'); setMenuRow('gpFormat'); }}
                      >
                        👑 CAMPIONATO 8
                      </button>
                    </div>
                  </div>
                  <div className="gp-option-row">
                    <div className={`gp-option-group ${menuRow === 'gpLaps' ? 'pad-focus' : ''}`} data-menu-row="gpLaps">
                      <span>GIRI</span>
                      <div className="music-pills">
                        {[3, 5, 10].map((laps) => (
                          <button
                            key={laps}
                            type="button"
                            className={`music-pill ${raceLaps === laps ? 'selected' : ''}`}
                            onClick={() => { setRaceLaps(laps); setMenuRow('gpLaps'); }}
                          >
                            {laps}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className={`gp-option-group ${menuRow === 'gpDiff' ? 'pad-focus' : ''}`} data-menu-row="gpDiff">
                      <span>DIFFICOLTÀ AI</span>
                      <div className="music-pills">
                        {([
                          { id: 'easy', label: 'FACILE' },
                          { id: 'normal', label: 'PRO' },
                          { id: 'pro', label: 'LEGGENDA' },
                        ] as const).map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            className={`music-pill ${raceDifficulty === d.id ? 'selected' : ''}`}
                            onClick={() => { setRaceDifficulty(d.id); setMenuRow('gpDiff'); }}
                          >
                            {d.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className={`music-picker ${menuRow === 'music' ? 'pad-focus' : ''}`} data-menu-row="music">
              <div className="music-picker-head">
                <span>COLONNA SONORA</span>
                <small>{MUSIC_TRACKS.find((t) => t.id === selectedMusic)?.desc}</small>
              </div>
              <div className="music-pills">
                {MUSIC_TRACKS.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    className={`music-pill ${selectedMusic === track.id ? 'selected' : ''}`}
                    onClick={() => {
                      chooseMusic(track.id);
                      setMenuRow('music');
                    }}
                  >
                    {track.name}
                  </button>
                ))}
              </div>
            </div>

            <div className={`custom-livery-bar ${menuRow === 'livery' ? 'pad-focus' : ''}`} data-menu-row="livery">
              <div className="livery-swatches">
                <span>LIVREA</span>
                {LIVERY_COLORS.map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    title={c.label}
                    className={`swatch-btn ${selectedColor === c.hex ? 'selected' : ''}`}
                    style={{
                      background: c.hex ?? 'linear-gradient(135deg, #e84a3c 50%, #2878d0 50%)',
                    }}
                    onClick={() => setSelectedColor(c.hex)}
                  />
                ))}
              </div>
              <label className="number-picker">
                <span>N°</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={selectedNumber}
                  onChange={(e) => setSelectedNumber(e.target.value.slice(0, 2))}
                />
              </label>
            </div>

            <div className="start-actions" data-menu-row="start">
              <button
                type="button"
                className={`restart-button start-go ${menuRow === 'start' ? 'pad-focus' : ''}`}
                onClick={startRace}
              >
                INIZIA GARA
              </button>
              {installPrompt && (
                <button type="button" className="mode-button" onClick={handleInstallApp}>
                  INSTALLA APP
                </button>
              )}
              <small>
                {hud.gamepadConnected
                  ? 'Controller: LB/RB tab · D-Pad/Stick sposta · A cambia/conferma · Start avvia'
                  : 'Tastiera · Gamepad (navigazione + camera) · Touch supportati'}
              </small>
            </div>
          </section>
        </div>
      )}

      {hud.started && (
        <>
          <header className="topbar hud">
            <div className="topbar-left">
              <div className="brand">
                <div className="brand-mark">A</div>
                <div className="brand-copy">
                  <strong>APEX</strong>
                  <span>RACING</span>
                </div>
              </div>
              <nav className="mode-switch panel" aria-label="Modalità visuale">
                {modes.map((mode) => (
                  <button
                    key={mode.id}
                    className={hud.mode === mode.id ? 'mode-button active' : 'mode-button'}
                    onClick={() => changeMode(mode.id)}
                    title={mode.hint}
                  >
                    {mode.label}
                  </button>
                ))}
                <button
                  className={`mode-button ${showHelp ? 'active' : ''}`}
                  onClick={() => setShowHelp((prev) => !prev)}
                  title="Mostra/nascondi controlli (H)"
                >
                  ?
                </button>
                <button className="mode-button" onClick={togglePause} title="Metti in pausa (P / ESC)">
                  PAUSA
                </button>
                <button className="mode-button menu-btn" onClick={openMenu} title="Torna al menu">
                  MENU
                </button>
              </nav>
              {isTouchDevice && (
                <div className="mobile-compact-actions">
                  <button
                    type="button"
                    className="mode-button mobile-icon-btn"
                    onClick={togglePause}
                    aria-label="Pausa"
                    title="Pausa"
                  >
                    ⏸
                  </button>
                  <button
                    type="button"
                    className={`mode-button mobile-icon-btn ${mobileMenuOpen ? 'active' : ''}`}
                    onClick={() => setMobileMenuOpen((prev) => !prev)}
                    aria-label="Opzioni rapide"
                    title="Opzioni rapide"
                  >
                    ⚙
                  </button>
                  <button
                    type="button"
                    className={`mode-button mobile-gas-pill ${autoAccel ? 'active' : ''}`}
                    onClick={() => setAutoAccel((prev) => !prev)}
                    title="Attiva/disattiva accelerazione automatica"
                  >
                    {autoAccel ? 'AUTO-GAS' : 'GAS MAN'}
                  </button>
                </div>
              )}
            </div>

            {isTouchDevice && mobileMenuOpen && (
              <div className="mobile-quick-popover panel">
                <button
                  type="button"
                  className="mode-button"
                  onClick={() => {
                    const nextIdx = (modes.findIndex((m) => m.id === hud.mode) + 1) % modes.length;
                    changeMode(modes[nextIdx].id);
                  }}
                >
                  VISTA: {modes.find((m) => m.id === hud.mode)?.label ?? 'INSEGUI'}
                </button>
                <button
                  type="button"
                  className={`mode-button ${autoAccel ? 'active' : ''}`}
                  onClick={() => setAutoAccel((prev) => !prev)}
                >
                  AUTO-GAS: {autoAccel ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className="mode-button"
                  onClick={() => gameRef.current?.cycleMusicTrack()}
                >
                  ♫ {currentTrackMeta.name}
                </button>
                <button
                  type="button"
                  className={`mode-button ${hud.sound ? 'active' : ''}`}
                  onClick={() => gameRef.current?.toggleSound()}
                >
                  AUDIO: {hud.sound ? 'ON' : 'OFF'}
                </button>
                <button
                  type="button"
                  className="mode-button menu-btn"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openMenu();
                  }}
                >
                  MENU PRINCIPALE
                </button>
              </div>
            )}

            <div className="journey-bar panel" aria-label={hud.gameMode === 'time_attack' || hud.gameMode === 'race' ? 'Progresso giro' : 'Progresso viaggio'}>
              <div className="journey-meta">
                <span className="journey-biome">
                  {hud.gameMode === 'time_attack' || hud.gameMode === 'race'
                    ? `CIRCUITO · ${hud.levelName || 'BOSCO'}`
                    : `${hud.level || 1}/8 · ${hud.levelName || 'BOSCO'}`}
                </span>
                <span className="journey-effect">{hud.biomeEffect}</span>
              </div>
              {hud.gameMode === 'time_attack' || hud.gameMode === 'race' ? (
                <div className="journey-dots" aria-label="Settori del circuito">
                  {[0, 1, 2].map((sector) => {
                    const threshold = sector / 3;
                    const nextThreshold = (sector + 1) / 3;
                    const cls =
                      hud.gateProgress >= nextThreshold
                        ? 'done'
                        : hud.gateProgress >= threshold
                          ? 'current'
                          : '';
                    return (
                      <span
                        key={sector}
                        title={`Settore ${sector + 1}`}
                        className={`journey-dot ${cls}`}
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="journey-dots">
                  {LEVEL_NAMES.map((name, idx) => (
                    <span
                      key={name}
                      title={name}
                      className={`journey-dot ${idx + 1 === hud.level ? 'current' : idx + 1 < hud.level ? 'done' : ''}`}
                    />
                  ))}
                </div>
              )}
              <div className="journey-track">
                <span style={{ width: `${Math.round(hud.gateProgress * 100)}%` }} />
              </div>
            </div>

            <div className="topbar-right">
              <div className="race-stats panel">
                <span>
                  {hud.gameMode === 'evolution'
                    ? `TEMPO · GIRO ${hud.lap}/6`
                    : hud.gameMode === 'race'
                      ? `POS ${hud.position}/${hud.totalRacers} · GIRO ${hud.lap}/${hud.totalLaps}`
                      : hud.gameMode === 'time_attack'
                        ? `TIME ATTACK · GIRO ${hud.lap}`
                        : `GUIDA LIBERA · GIRO ${hud.lap}`}
                </span>
                {hud.gameMode === 'evolution' ? (
                  <strong className={`countdown ${hud.timeRemaining <= 10 ? 'danger' : ''}`}>
                    {formatCountdown(hud.timeRemaining)}
                  </strong>
                ) : (
                  <strong className="countdown">{hud.time}</strong>
                )}
                <div className="timer">
                  {hud.gameMode === 'race' ? (
                    <>
                      {hud.gapAhead && <span className="gp-gap ahead">▲ {hud.gapAhead}</span>}
                      {hud.gapAhead && hud.gapBehind && ' · '}
                      {hud.gapBehind && <span className="gp-gap behind">▼ {hud.gapBehind}</span>}
                      {(hud.gapAhead || hud.gapBehind) && hud.fastestLapTime && ' · '}
                      {hud.fastestLapTime && (
                        <span className={hud.playerHasFastestLap ? 'gp-fl purple' : 'gp-fl'}>
                          ⚡ {hud.fastestLapTime}
                        </span>
                      )}
                      {!hud.gapAhead && !hud.gapBehind && !hud.fastestLapTime && (
                        <>GRIGLIA · {hud.totalLaps} GIRI</>
                      )}
                    </>
                  ) : hud.bestTime ? (
                    `BEST ${hud.bestTime}`
                  ) : hud.gameMode === 'time_attack' ? (
                    `GIRO ${hud.lap} · ${Math.round(hud.gateProgress * 100)}%`
                  ) : (
                    `LV ${String(hud.level || 1).padStart(2, '0')} · ${hud.time}`
                  )}
                  {hud.qualityTier === 'low' && <span className="eco-badge"> · ECO</span>}
                </div>
              </div>
              <div className="audio-controls">
                <button
                  className="music-toggle panel"
                  onClick={() => gameRef.current?.cycleMusicTrack()}
                  title="Cambia traccia musicale (T / D-Pad ↓)"
                >
                  <span className="music-tag">♫</span>
                  <span>{currentTrackMeta.name}</span>
                </button>
                <button
                  className={`sound-toggle panel ${hud.sound ? 'on' : ''}`}
                  onClick={() => gameRef.current?.toggleSound()}
                  title="Attiva/disattiva audio e musica (M)"
                >
                  <span className="sound-icon">{hud.sound ? '♪' : '×'}</span>
                  <span>{hud.sound ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>
          </header>

          {(hud.lapTimes.length > 0 || hud.bestTime || hud.opponentGhostName || hud.gateTime !== '00:00.000') && (
            <aside className="laps-panel panel hud">
              <span className="panel-label">TEMPI</span>
              {(hud.gameMode !== 'time_attack' || hud.gateTime !== '00:00.000') && (
                <div className="lap-gate-row">
                  <span>{hud.gameMode === 'time_attack' ? 'ULTIMO GIRO' : 'ULTIMO GATE'}</span>
                  <strong>{hud.gateTime}</strong>
                </div>
              )}
              {hud.bestTime && (
                <div className="lap-gate-row">
                  <span>RECORD GHOST</span>
                  <strong>{hud.bestTime}</strong>
                </div>
              )}
              {hud.opponentGhostName && (
                <div className="lap-gate-row rival">
                  <span>VS GHOST</span>
                  <strong>{hud.opponentGhostName}</strong>
                </div>
              )}
              {hud.lapTimes.length > 0 && (
                <div className="lap-times">
                  <span className="lap-times-label">ULTIMI GIRI</span>
                  {hud.lapTimes.slice(-3).map((time, index) => (
                    <div className="lap-time-row" key={index}>
                      <span>GIRO {firstLap + Math.max(0, hud.lapTimes.length - 3) + index}</span>
                      <strong>{time}</strong>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}

          {hud.edgeFlash && hud.edgeFlashId && (
            <div key={hud.edgeFlashId} className={`screen-edge-flash ${hud.edgeFlash}`} aria-hidden="true" />
          )}
          <div className="center-hud-stack hud">
            {hud.raceCountdown > 0 && (
              <div className="start-lights-hud panel" role="status" aria-label="Semaforo partenza">
                <div className="lights-row">
                  {[3, 2, 1].map((n) => (
                    <span
                      key={n}
                      className={`start-light ${hud.raceCountdown <= n ? 'red' : ''}`}
                    />
                  ))}
                </div>
                <strong>{hud.raceCountdown}</strong>
                <small className="start-boost-hint">TIENI GAS (W / ↑) PER PARTENZA RAZZO!</small>
              </div>
            )}
            {hud.sharpTurn && !hud.showForkPrompt && hud.raceCountdown === 0 && (
              <div className={`sharp-turn-pill ${hud.sharpTurn}`} role="status">
                {hud.sharpTurn === 'left' ? '◀ CURVA STRETTA' : 'CURVA STRETTA ▶'}
              </div>
            )}
            {biomeToastVisible && !hud.showForkPrompt && hud.raceCountdown === 0 && (
              <div className="level-banner panel" role="status">
                <span>
                  {hud.gameMode === 'race'
                    ? hud.isChampionship
                      ? `COPPA · TAPPA ${(hud.championshipStage ?? 0) + 1}/${hud.championshipTotalStages} · ${hud.totalLaps} GIRI`
                      : `GRAN PREMIO · ${hud.totalLaps} GIRI`
                    : hud.gameMode === 'time_attack'
                      ? 'CIRCUITO TIME ATTACK'
                      : `PAESAGGIO ${hud.level || 1}/8`}
                </span>
                <strong>{hud.levelName || 'BOSCO'}</strong>
                <em className="biome-effect">{hud.biomeEffect}</em>
              </div>
            )}
            {hud.showForkPrompt && (
              <div className="fork-prompt panel" role="status">
                <div className="fork-side left">
                  <span>← SINISTRA</span>
                  <strong>{hud.forkLeftName}</strong>
                </div>
                <div className="fork-divider">BIVIO GATE</div>
                <div className="fork-side right">
                  <span>DESTRA →</span>
                  <strong>{hud.forkRightName}</strong>
                  {hud.gameMode === 'evolution' && <em>+3 SEC BONUS</em>}
                </div>
              </div>
            )}
            {(hud.comboCount ?? 0) > 0 && (
              <div className="combo-hud panel" role="status" aria-label="Moltiplicatore combo">
                <div className="combo-head">
                  <span className="combo-mult">×{hud.comboMultiplier ?? 1}</span>
                  <span className="combo-label">{hud.comboLabel || 'COMBO'}</span>
                </div>
                <div className="combo-track">
                  <span style={{ width: `${Math.round((hud.comboProgress ?? 0) * 100)}%` }} />
                </div>
              </div>
            )}
            {hud.notice && <div className="game-notice" role="status">{hud.notice}</div>}
            {hud.collision && <div className="collision-message visible">COLLISIONE!</div>}
            {badgeToast && <div className="badge-toast" role="status">{badgeToast}</div>}
          </div>

          {(hud.activePowerUp || hud.missileAmmo > 0 || hud.slipstream) && (
            <div className="powerup-hud hud">
              {hud.activePowerUp === 'turbo' && (
                <div className="powerup-pill turbo">
                  ⚡ TURBO <strong>{hud.powerUpRemaining.toFixed(1)}s</strong>
                </div>
              )}
              {hud.activePowerUp === 'ghost' && (
                <div className="powerup-pill ghost">
                  👻 FANTASMA <strong>{hud.powerUpRemaining.toFixed(1)}s</strong>
                </div>
              )}
              {hud.missileAmmo > 0 && (
                <button
                  type="button"
                  className="powerup-pill missile"
                  onClick={() => gameRef.current?.fireMissile()}
                  title="Lancia missile (F / E)"
                >
                  🚀 MISSILI ×{hud.missileAmmo} <kbd>F</kbd>
                </button>
              )}
              {hud.slipstream && <div className="powerup-pill slip">💨 SCIA</div>}
            </div>
          )}

          <aside className="minimap-panel panel hud" aria-label="Radar tracciato">
            <span className="panel-label">RADAR</span>
            <svg viewBox="0 0 120 136" className="minimap-svg">
              {hud.minimap.roadPoints.length > 1 && (
                <polyline
                  points={toPolyline(hud.minimap.roadPoints)}
                  fill="none"
                  stroke="rgba(244,241,222,0.75)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {hud.minimap.forkLeftPoints.length > 1 && (
                <polyline
                  points={toPolyline(hud.minimap.forkLeftPoints)}
                  fill="none"
                  stroke="#5ce1e6"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {hud.minimap.forkRightPoints.length > 1 && (
                <polyline
                  points={toPolyline(hud.minimap.forkRightPoints)}
                  fill="none"
                  stroke="#ffd166"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {hud.minimap.aiPoints.map(([ax, az], idx) => {
                const [mx, my] = toMinimapXY(ax, az);
                return <circle key={idx} cx={mx} cy={my} r="2.6" fill="#ff5a36" />;
              })}
              {hud.minimap.ghostPoint && (() => {
                const [gx, gy] = toMinimapXY(hud.minimap.ghostPoint[0], hud.minimap.ghostPoint[1]);
                return <circle cx={gx} cy={gy} r="3.2" fill="#5ce1e6" stroke="#fff" strokeWidth="1" />;
              })()}
              <g transform={`translate(${playerMapX.toFixed(1)}, ${playerMapY.toFixed(1)}) rotate(${(-hud.minimap.playerHeading * 180) / Math.PI})`}>
                <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#ffffff" stroke="#ff5a36" strokeWidth="1.2" />
              </g>
            </svg>
          </aside>

          <section className="speed-panel panel hud">
            <div className="speed-heading">
              <span>VELOCITÀ</span>
              <span className="live-dot" />
            </div>
            <div className="speed-readout">
              <strong>{String(hud.speed).padStart(3, '0')}</strong>
              <span>KM/H</span>
            </div>
            <div className="speed-track">
              <span style={{ width: `${speedPercent}%` }} />
            </div>
            <div className="gear-row">
              <span>MARCIA</span>
              <strong>{hud.gear}</strong>
            </div>
          </section>

          <aside className="evolution-panel panel hud">
            <div className="evolution-head">
              <strong>{hud.carName}</strong>
              <span className="evolution-max">{hud.maxSpeed} KM/H</span>
            </div>
            <div className={`ability-box ${hud.abilityActive ? 'active' : ''}`}>
              <div className="ability-header">
                <b>{hud.abilityName}</b>
                {hud.gameMode === 'evolution' && <span>GATE +{hud.gateReward}s</span>}
              </div>
              {hud.canBoost && (
                <div className="boost-bar" aria-label="Carica turbo">
                  <span style={{ width: `${hud.boostCharge}%` }} />
                </div>
              )}
            </div>
          </aside>

          {showHelp && (
            <aside className="help-panel panel hud">
              <div className="help-head">
                <span className="panel-label">
                  {hud.gamepadConnected ? 'CONTROLLI CONTROLLER' : 'CONTROLLI'}
                </span>
                <small>H per chiudere</small>
              </div>
              {hud.gamepadConnected ? (
                <>
                  <div className="help-row">
                    <kbd>RT</kbd><kbd>LT</kbd>
                    <span>gas / freno · Stick Sx sterza</span>
                  </div>
                  <div className="help-row">
                    <kbd>R-STICK</kbd>
                    <span>muovi camera · R3 ricentra</span>
                  </div>
                  <div className="help-row">
                    <kbd>Y</kbd>
                    <span>cambia vista (Chase/Orbit/Cockpit)</span>
                  </div>
                  <div className="help-row">
                    <kbd>X</kbd><kbd>LB</kbd>
                    <span>drift / boost ERS</span>
                  </div>
                  <div className="help-row">
                    <kbd>D-PAD</kbd>
                    <span>↑ paesaggio · ↓ musica</span>
                  </div>
                  <div className="help-row">
                    <kbd>START</kbd>
                    <span>pausa · Back riposiziona</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="help-row">
                    <div className="keys">
                      <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>
                    </div>
                    <span>guida l'auto</span>
                  </div>
                  <div className="help-row">
                    <kbd>SPACE</kbd>
                    <span>freno a mano · drift in curva</span>
                  </div>
                  <div className="help-row">
                    <kbd>SHIFT</kbd>
                    <span>boost / ERS (Cabrio · Sportiva · Monoposto GP)</span>
                  </div>
                  <div className="help-row">
                    <kbd>C</kbd><kbd>V</kbd>
                    <span>abitacolo · cambia visuale</span>
                  </div>
                  <div className="help-row">
                    <kbd>F</kbd><kbd>M</kbd>
                    <span>lancia missile · audio on/off</span>
                  </div>
                  <div className="help-row">
                    <kbd>T</kbd>{hud.gameMode !== 'evolution' && <kbd>N</kbd>}
                    <span>{hud.gameMode !== 'evolution' ? 'cambia musica · cambia paesaggio' : 'cambia traccia musicale'}</span>
                  </div>
                  <div className="help-row">
                    <kbd>P</kbd><kbd>R</kbd>
                    <span>pausa (ESC) · riposiziona</span>
                  </div>
                </>
              )}
            </aside>
          )}

          {hud.mode === 'cockpit' && (
            <div className="cockpit-hint panel">
              <span className="panel-label">VISTA ABITACOLO</span>
              <strong>{hud.gamepadConnected ? 'Usa lo Stick Destro per guardare intorno' : 'Trascina il mouse per guardare intorno'}</strong>
              <span>La vista torna avanti in movimento · {hud.gamepadConnected ? 'Y per cambiare vista' : 'C per uscire'}</span>
            </div>
          )}

          <div className={`touch-controls ${autoAccel ? 'auto-gas' : ''} ${!hud.canBoost ? 'no-boost' : ''}`} aria-label="Controlli touch">
            {autoAccel ? (
              <>
                <div className="touch-left-wrap">
                  <div className="touch-aux-row">
                    {hud.missileAmmo > 0 && (
                      <button type="button" className="touch-btn fire" {...bindTouch('fire')}>
                        🚀 {hud.missileAmmo}
                      </button>
                    )}
                    <button type="button" className="touch-btn small drift" {...bindTouch('handbrake')}>DRIFT</button>
                  </div>
                  <button type="button" className="touch-btn steer-wide" aria-label="Sterza sinistra" {...bindTouch('left')}>◀</button>
                </div>
                <div className="touch-right-wrap">
                  <div className="touch-aux-row right">
                    {hud.canBoost && (
                      <button type="button" className="touch-btn small accent" {...bindTouch('boost')}>BOOST</button>
                    )}
                    <button type="button" className="touch-btn small brake" {...bindTouch('brake')}>FRENO</button>
                  </div>
                  <button type="button" className="touch-btn steer-wide" aria-label="Sterza destra" {...bindTouch('right')}>▶</button>
                </div>
              </>
            ) : (
              <>
                <div className="touch-left-wrap">
                  {hud.missileAmmo > 0 && (
                    <button type="button" className="touch-btn fire" {...bindTouch('fire')}>
                      🚀 {hud.missileAmmo}
                    </button>
                  )}
                  <div className="touch-cluster left">
                    <button type="button" className="touch-btn" aria-label="Sterza sinistra" {...bindTouch('left')}>◀</button>
                    <button type="button" className="touch-btn" aria-label="Sterza destra" {...bindTouch('right')}>▶</button>
                  </div>
                </div>
                <div className="touch-cluster right">
                  <button type="button" className="touch-btn small drift" {...bindTouch('handbrake')}>DRIFT</button>
                  {hud.canBoost && (
                    <button type="button" className="touch-btn small accent" {...bindTouch('boost')}>BOOST</button>
                  )}
                  <button type="button" className="touch-btn brake" {...bindTouch('brake')}>FRENO</button>
                  <button type="button" className="touch-btn gas" {...bindTouch('accelerate')}>GAS</button>
                </div>
              </>
            )}
          </div>

          {hud.paused && !hud.gameOver && !hud.finished && (
            <div className="end-overlay pause-overlay" role="dialog" aria-modal="true">
              <section className="end-card panel">
                <span className="panel-label">GARA IN PAUSA</span>
                <h1>PAUSA</h1>
                <p>Il cronometro è fermo. Riprendi quando sei pronto.</p>
                <div className="pause-hints">
                  <span>
                    {hud.gamepadConnected
                      ? 'RT/LT Gas/Freno · X Drift · LB Boost · L3 Missile · Y Vista · D-Pad ↓ Musica'
                      : isTouchDevice
                        ? '◀ ▶ Sterza · DRIFT in curva · FRENO a destra · Usa ⚙ in alto per Visuale, Auto-Gas e Audio'
                        : `WASD Guida · SPACE Drift · SHIFT Boost · F Missile · C/V Vista · M Audio · T Musica · R Riposiziona${hud.gameMode !== 'evolution' ? ' · N Bioma' : ''} · H Aiuto`}
                  </span>
                </div>
                <div className="pause-options">
                  <button
                    type="button"
                    className={`mode-button ${autoAccel ? 'active' : ''}`}
                    onClick={() => setAutoAccel((prev) => !prev)}
                  >
                    AUTO-GAS: {autoAccel ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="end-actions">
                  <button className="restart-button" onClick={togglePause}>
                    RIPRENDI <kbd>{hud.gamepadConnected ? 'A' : 'P'}</kbd>
                  </button>
                  <button className="restart-button secondary" onClick={restart}>
                    RIAVVIA
                  </button>
                  <button className="restart-button secondary" onClick={openMenu}>
                    MENU {hud.gamepadConnected && <kbd>B</kbd>}
                  </button>
                </div>
              </section>
            </div>
          )}

          {(hud.gameOver || hud.finished) && (
            <div className={`end-overlay ${hud.finished ? 'finale' : 'game-over'}`} role="dialog" aria-modal="true">
              <section className={`end-card panel ${hud.gameMode === 'race' ? 'end-card-gp' : ''}`}>
                <span className="panel-label">
                  {hud.gameMode === 'race'
                    ? hud.isChampionship
                      ? `COPPA · TAPPA ${(hud.championshipStage ?? 0) + 1}/${hud.championshipTotalStages} · ${hud.levelName}`
                      : `GRAN PREMIO · ${hud.levelName}`
                    : hud.finished
                      ? 'MONOPOSTO GP COMPLETATA'
                      : 'SFIDA TERMINATA'}
                </span>
                <h1>
                  {hud.gameMode === 'race'
                    ? hud.position === 1
                      ? '🥇 1° POSTO!'
                      : hud.position === 2
                        ? '🥈 2° POSTO!'
                        : hud.position === 3
                          ? '🥉 3° POSTO!'
                          : `${hud.position}° POSTO`
                    : hud.finished
                      ? 'TITOLI DI CODA'
                      : 'TEMPO SCADUTO'}
                </h1>
                {hud.gameMode === 'race' ? (
                  <>
                    <p>
                      {hud.position <= 3
                        ? `Podio conquistato su ${hud.levelName} con ${hud.carName}!`
                        : `Gara completata in ${hud.position}ª posizione su ${hud.totalRacers}.`}
                    </p>
                    <p className="credits">
                      TEMPO TOTALE: {formatRecordMs(hud.runTimeMs)}
                      {hud.lapTimes.length > 0 && ` · BEST GIRO: ${hud.lapTimes.slice().sort()[0]}`}
                      {hud.fastestLapTime && (
                        <> · <span className="gp-fl purple">⚡ FL: {hud.fastestLapTime} ({hud.fastestLapHolder})</span></>
                      )}
                    </p>

                    {championship.active && (
                      <div className="gp-end-tabs">
                        <button
                          type="button"
                          className={`music-pill ${endTab === 'race' ? 'selected' : ''}`}
                          onClick={() => setEndTab('race')}
                        >
                          🏁 ORDINE D'ARRIVO
                        </button>
                        <button
                          type="button"
                          className={`music-pill ${endTab === 'championship' ? 'selected' : ''}`}
                          onClick={() => setEndTab('championship')}
                        >
                          🏆 CLASSIFICA COPPA
                        </button>
                      </div>
                    )}

                    {endTab === 'race' && hud.raceStandings && hud.raceStandings.length > 0 && (
                      <div className="gp-standings-table">
                        {hud.raceStandings.map((row) => {
                          const isFl = hud.fastestLapHolder === row.name;
                          return (
                            <div key={row.name} className={`gp-standing-row ${row.isPlayer ? 'me' : ''}`}>
                              <span className="gp-pos">P{row.position}</span>
                              <strong className="gp-name">
                                {row.name} {isFl && <span className="gp-fl-badge" title="Giro Veloce">⚡</span>}
                              </strong>
                              <span className="gp-time">
                                {row.position === 1 && row.totalTimeMs !== null
                                  ? formatRecordMs(row.totalTimeMs)
                                  : `+${(row.gapMs / 1000).toFixed(2)}s`}
                              </span>
                              <span className="gp-pts">+{row.points} PT</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {endTab === 'championship' && championship.active && (
                      <div className="gp-standings-table">
                        {championship.standings.map((row, idx) => (
                          <div key={row.name} className={`gp-standing-row ${row.isPlayer ? 'me' : ''}`}>
                            <span className="gp-pos">#{idx + 1}</span>
                            <strong className="gp-name">
                              {row.name}
                              {row.wins > 0 && <small className="gp-wins"> · {row.wins}V</small>}
                            </strong>
                            <span className="gp-time">+{row.lastRacePoints}</span>
                            <span className="gp-pts">{row.points} PT</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : hud.finished ? (
                  <>
                    <p>Hai completato tutti i paesaggi con la Monoposto GP.</p>
                    <p className="credits">
                      GIOCO REALIZZATO DA Gennaro Mogavero e Camilla&amp;Leonardo.
                    </p>
                  </>
                ) : (
                  <p>Il countdown è terminato. Riprova per riprendere la sfida.</p>
                )}
                <div className="end-actions">
                  {hud.gameMode === 'race' && championship.active && championship.currentIdx + 1 < championship.stages.length ? (
                    <button className="restart-button" onClick={nextChampionshipStage}>
                      PROSSIMA GARA ({championship.currentIdx + 2}/{championship.stages.length}) →
                    </button>
                  ) : (
                    <button className="restart-button" onClick={restart}>
                      RIPARTI <kbd>{hud.gamepadConnected ? 'A' : 'R'}</kbd>
                    </button>
                  )}
                  <button className="restart-button secondary" onClick={() => openLeaderboard(hud.gameMode)}>
                    🏆 TOP 20
                  </button>
                  <button className="restart-button secondary" onClick={openMenu}>
                    MENU {hud.gamepadConnected && <kbd>B</kbd>}
                  </button>
                </div>
              </section>
            </div>
          )}

        </>
      )}

      {showLeaderboard && (
        <div
          className="end-overlay leaderboard-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Classifica Top 20"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLeaderboard(false);
          }}
        >
          <section className="leaderboard-card panel">
            <div className="leaderboard-head">
              <div>
                <span className="panel-label">
                  {leaderboardScope === 'mine' ? 'RECORD PERSONALI' : 'CLASSIFICA MONDIALE'}
                </span>
                <h2>{leaderboardScope === 'mine' ? 'I MIEI TOP 5 TEMPI' : 'TOP 20 MONDO'}</h2>
              </div>
              <button
                type="button"
                className="mode-button menu-btn"
                onClick={() => setShowLeaderboard(false)}
              >
                CHIUDI
              </button>
            </div>

            <div className="leaderboard-tabs">
              <button
                type="button"
                className={`music-pill ${leaderboardScope === 'world' ? 'selected' : ''}`}
                onClick={() => {
                  setLeaderboardScope('world');
                  loadLeaderboard(leaderboardMode, 'world');
                }}
              >
                🌍 MONDO · TOP 20
              </button>
              <button
                type="button"
                className={`music-pill ${leaderboardScope === 'mine' ? 'selected' : ''}`}
                onClick={() => {
                  setLeaderboardScope('mine');
                  loadLeaderboard(leaderboardMode, 'mine');
                }}
              >
                👤 I MIEI TOP 5
              </button>
            </div>

            <div className="leaderboard-tabs">
              {gameModes.map((gm) => (
                <button
                  key={gm.id}
                  type="button"
                  className={`music-pill ${leaderboardMode === gm.id ? 'selected' : ''}`}
                  onClick={() => {
                    setLeaderboardMode(gm.id);
                    loadLeaderboard(gm.id, leaderboardScope, false, leaderboardBiome, leaderboardCar);
                  }}
                >
                  {gm.title}
                </button>
              ))}
            </div>

            {(leaderboardMode === 'time_attack' || leaderboardMode === 'race') && (
              <div className="leaderboard-filters">
                <label className="lb-filter-field">
                  <span>PISTA</span>
                  <select
                    value={leaderboardBiome}
                    onChange={(e) => {
                      const nextBiome = e.target.value;
                      setLeaderboardBiome(nextBiome);
                      loadLeaderboard(leaderboardMode, leaderboardScope, false, nextBiome, leaderboardCar);
                    }}
                  >
                    {LEVEL_NAMES.map((name, idx) => (
                      <option key={name} value={name}>
                        {idx + 1}. {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="lb-filter-field">
                  <span>AUTO</span>
                  <select
                    value={leaderboardCar}
                    onChange={(e) => {
                      const nextCar = e.target.value;
                      setLeaderboardCar(nextCar);
                      loadLeaderboard(leaderboardMode, leaderboardScope, false, leaderboardBiome, nextCar);
                    }}
                  >
                    <option value="ALL">TUTTE LE AUTO</option>
                    {CAR_NAMES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {leaderboardScope === 'world' && leaderboardMode === 'time_attack' && leaderboard.length > 0 && (() => {
              const rival = pickNextRival(leaderboard, user?.id);
              if (!rival) return null;
              return (
                <button
                  type="button"
                  className="rival-ghost-banner"
                  onClick={() => void challengeOpponentGhost(rival)}
                >
                  <span>👻 SFIDA GHOST RIVALE: <strong>{rival.display_name || 'Pilota'}</strong></span>
                  <small>{formatRecordMs(rival.best_time_ms)} · {rival.biome_name}</small>
                </button>
              );
            })()}

            <div className="leaderboard-list">
              {leaderboardLoading ? (
                <p className="leaderboard-empty">Caricamento classifica...</p>
              ) : leaderboardScope === 'mine' && !user ? (
                <p className="leaderboard-empty">
                  Accedi con Google dal menu principale per vedere e salvare i tuoi migliori 5 tempi.
                </p>
              ) : leaderboard.length === 0 ? (
                <p className="leaderboard-empty">
                  {leaderboardScope === 'mine'
                    ? 'Non hai ancora registrato tempi in questa modalità. Avvia una gara!'
                    : 'Nessun tempo registrato in questa modalità. Accedi con Google e gareggia!'}
                </p>
              ) : (
                leaderboard.map((entry, index) => {
                  const isMe = user?.id === entry.user_id;
                  const rank = index + 1;
                  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
                  const statusLabel =
                    entry.game_mode === 'evolution'
                      ? entry.completed
                        ? '🏆 COMPLETATA'
                        : `${entry.biome_name} · Giro ${entry.laps_completed}/6`
                      : entry.game_mode === 'race'
                        ? `🏁 ${entry.biome_name} · ${entry.car_name}`
                        : `LV ${entry.max_level} · ${entry.laps_completed} giri`;
                  const displayMs = entry.game_mode === 'race' ? entry.total_time_ms : entry.best_time_ms;
                  return (
                    <div key={entry.id} className={`leaderboard-row ${isMe ? 'me' : ''} ${rank <= 3 ? `top-${rank}` : ''}`}>
                      <span className="lb-rank">{medal}</span>
                      <div className="lb-driver">
                        {entry.avatar_url && (
                          <img
                            src={entry.avatar_url}
                            alt={entry.display_name}
                            className="lb-avatar"
                            referrerPolicy="no-referrer"
                          />
                        )}
                        <div>
                          <strong>{entry.display_name || 'Pilota'}</strong>
                          <small>{statusLabel}</small>
                        </div>
                      </div>
                      <strong className="lb-time">{formatRecordMs(displayMs)}</strong>
                      {!isMe && entry.game_mode === 'time_attack' && (
                        <button
                          type="button"
                          className="lb-ghost-btn"
                          title={`Sfida il Ghost di ${entry.display_name || 'Pilota'}`}
                          onClick={() => void challengeOpponentGhost(entry)}
                        >
                          👻
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
