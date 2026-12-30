import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { CircuitPreviewCard } from './components/CircuitPreviewCard';
import { GameHud } from './components/GameHud';
import { LeaderboardModal } from './components/LeaderboardModal';
import { FinishOverlay, PauseOverlay } from './components/PauseAndFinishOverlays';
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
  getDailyChallenge,
  getGoogleAvatarUrl,
  getGoogleDisplayName,
  type LeaderboardEntry,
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
  const prevRunIdRef = useRef<number | undefined>(undefined);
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

  const loadLeaderboard = useCallback(async (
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
    const currentUser = userRef.current;
    let rows: LeaderboardEntry[] = [];
    if (scope === 'mine') {
      rows = currentUser ? await fetchMyTop5(currentUser, mode, filterOpts) : [];
    } else {
      rows = await fetchWorldTop20(mode, filterOpts);
    }
    if (reqId !== leaderboardReqIdRef.current) return;
    setLeaderboard(rows);
    setLeaderboardLoading(false);
  }, []);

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
        if (typeof prefs.sound_enabled === 'boolean') {
          gameRef.current?.setSoundEnabled(prefs.sound_enabled);
        }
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

  // Sync selected vehicle, landscape, and mode with the live 3D start-menu preview
  useEffect(() => {
    if (hud.started) return;
    const previewCar = selectedMode === 'evolution' ? 0 : selectedCar;
    const previewLevel = selectedMode === 'evolution' ? 0 : selectedLevel;
    gameRef.current?.setMenuPreview(previewCar, previewLevel, selectedMode);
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
    const runChanged = hud.started && hud.runId !== undefined && hud.runId !== prevRunIdRef.current;
    const trackChanged =
      hud.started &&
      hud.gameMode === 'time_attack' &&
      prevStartedRef.current &&
      hud.level !== prevTimeAttackLevelRef.current;
    if ((hud.started && !prevStartedRef.current) || runChanged || trackChanged) {
      runKeyRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      lastSavedRecordRef.current = '';
    }
    prevStartedRef.current = hud.started;
    prevRunIdRef.current = hud.runId;
    prevTimeAttackLevelRef.current = hud.level;
  }, [hud.started, hud.runId, hud.gameMode, hud.level]);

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
      if (hud.totalLaps !== 3 || !hud.finished) return;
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

  // Reset React championship state if the engine exited championship (e.g. Moon Mass-Driver warp)
  useEffect(() => {
    if (hud.started && hud.gameMode === 'race' && !hud.isChampionship && championship.active) {
      setChampionship({ active: false, stages: [], currentIdx: 0, standings: [] });
    }
  }, [hud.started, hud.gameMode, hud.isChampionship, championship.active]);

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

  const changeMode = useCallback((mode: CameraMode) => {
    gameRef.current?.setCameraMode(mode);
  }, []);

  const toggleVR = useCallback(() => {
    void gameRef.current?.toggleVR();
  }, []);

  const toggleHelp = useCallback(() => {
    setShowHelp((prev) => !prev);
  }, []);

  const toggleMobileMenu = useCallback(() => {
    setMobileMenuOpen((prev) => !prev);
  }, []);

  const cycleMusic = useCallback(() => {
    gameRef.current?.cycleMusicTrack();
  }, []);

  const toggleSound = useCallback(() => {
    gameRef.current?.toggleSound();
  }, []);

  const fireMissile = useCallback(() => {
    gameRef.current?.fireMissile();
  }, []);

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

  const dailyChallenge = useMemo(() => getDailyChallenge(), []);
  const startDailyChallenge = () => {
    const colorNum = selectedColor ? parseInt(selectedColor.replace('#', ''), 16) : null;
    const raceNum = Math.max(1, Math.min(99, parseInt(selectedNumber, 10) || 7));
    setChampionship({ active: false, stages: [], currentIdx: 0, standings: [] });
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
    setChampionship({ active: false, stages: [], currentIdx: 0, standings: [] });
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

  const openMenu = useCallback(() => {
    setMobileMenuOpen(false);
    gameRef.current?.openMenu();
  }, []);

  const togglePause = useCallback(() => {
    setMobileMenuOpen(false);
    gameRef.current?.togglePause();
  }, []);

  const restart = useCallback(() => {
    runKeyRef.current =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    lastSavedRecordRef.current = '';
    gameRef.current?.restart();
  }, []);

  const handleTouchControl = useCallback((control: VirtualControl, active: boolean) => {
    gameRef.current?.setVirtualControl(control, active);
  }, []);

  const toggleAutoAccel = useCallback(() => {
    setAutoAccel((prev) => !prev);
  }, []);

  const closeLeaderboard = useCallback(() => {
    setShowLeaderboard(false);
  }, []);

  const handleLeaderboardScopeChange = useCallback((scope: 'world' | 'mine') => {
    setLeaderboardScope(scope);
    void loadLeaderboard(leaderboardViewRef.current.mode, scope);
  }, [loadLeaderboard]);

  const handleLeaderboardModeChange = useCallback((mode: GameMode) => {
    setLeaderboardMode(mode);
    const v = leaderboardViewRef.current;
    void loadLeaderboard(mode, v.scope, false, v.biome, v.car);
  }, [loadLeaderboard]);

  const handleLeaderboardBiomeChange = useCallback((nextBiome: string) => {
    setLeaderboardBiome(nextBiome);
    const v = leaderboardViewRef.current;
    void loadLeaderboard(v.mode, v.scope, false, nextBiome, v.car);
  }, [loadLeaderboard]);

  const handleLeaderboardCarChange = useCallback((nextCar: string) => {
    setLeaderboardCar(nextCar);
    const v = leaderboardViewRef.current;
    void loadLeaderboard(v.mode, v.scope, false, v.biome, nextCar);
  }, [loadLeaderboard]);

  const challengeOpponentGhostRef = useRef(challengeOpponentGhost);
  challengeOpponentGhostRef.current = challengeOpponentGhost;
  const handleChallengeGhost = useCallback((entry: LeaderboardEntry) => {
    void challengeOpponentGhostRef.current(entry);
  }, []);

  const openLeaderboardRef = useRef(openLeaderboard);
  openLeaderboardRef.current = openLeaderboard;
  const handleOpenLeaderboard = useCallback((mode: GameMode) => {
    openLeaderboardRef.current(mode);
  }, []);

  const nextChampionshipStageRef = useRef(nextChampionshipStage);
  nextChampionshipStageRef.current = nextChampionshipStage;
  const handleNextStage = useCallback(() => {
    nextChampionshipStageRef.current();
  }, []);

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
              {hud.vrSupported && (
                <button
                  type="button"
                  className="mode-button"
                  onClick={() => {
                    startRace();
                    void gameRef.current?.toggleVR();
                  }}
                >
                  ENTRA IN VR (QUEST)
                </button>
              )}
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
          <GameHud
            hud={hud}
            modes={modes}
            isTouchDevice={isTouchDevice}
            autoAccel={autoAccel}
            mobileMenuOpen={mobileMenuOpen}
            showHelp={showHelp}
            biomeToastVisible={biomeToastVisible}
            badgeToast={badgeToast}
            onChangeMode={changeMode}
            onToggleVR={toggleVR}
            onToggleHelp={toggleHelp}
            onTogglePause={togglePause}
            onOpenMenu={openMenu}
            onToggleMobileMenu={toggleMobileMenu}
            onToggleAutoAccel={toggleAutoAccel}
            onCycleMusic={cycleMusic}
            onToggleSound={toggleSound}
            onFireMissile={fireMissile}
            onTouchControl={handleTouchControl}
          />
          {hud.paused && !hud.gameOver && !hud.finished && (
            <PauseOverlay
              gamepadConnected={hud.gamepadConnected}
              isTouchDevice={isTouchDevice}
              gameMode={hud.gameMode}
              autoAccel={autoAccel}
              onToggleAutoAccel={toggleAutoAccel}
              onResume={togglePause}
              onRestart={restart}
              onOpenMenu={openMenu}
            />
          )}

          {(hud.gameOver || hud.finished) && (
            <FinishOverlay
              finished={hud.finished}
              gameMode={hud.gameMode}
              isChampionship={hud.isChampionship}
              championshipStage={hud.championshipStage}
              championshipTotalStages={hud.championshipTotalStages}
              levelName={hud.levelName}
              carName={hud.carName}
              position={hud.position}
              totalRacers={hud.totalRacers}
              runTimeMs={hud.runTimeMs}
              lapTimes={hud.lapTimes}
              fastestLapTime={hud.fastestLapTime}
              fastestLapHolder={hud.fastestLapHolder}
              raceStandings={hud.raceStandings}
              gamepadConnected={hud.gamepadConnected}
              championship={championship}
              endTab={endTab}
              onEndTabChange={setEndTab}
              onNextStage={handleNextStage}
              onRestart={restart}
              onOpenLeaderboard={handleOpenLeaderboard}
              onOpenMenu={openMenu}
            />
          )}

        </>
      )}

      {showLeaderboard && (
        <LeaderboardModal
          user={user}
          gameModes={gameModes}
          leaderboardScope={leaderboardScope}
          leaderboardMode={leaderboardMode}
          leaderboardBiome={leaderboardBiome}
          leaderboardCar={leaderboardCar}
          leaderboard={leaderboard}
          leaderboardLoading={leaderboardLoading}
          onClose={closeLeaderboard}
          onScopeChange={handleLeaderboardScopeChange}
          onModeChange={handleLeaderboardModeChange}
          onBiomeChange={handleLeaderboardBiomeChange}
          onCarChange={handleLeaderboardCarChange}
          onChallengeGhost={handleChallengeGhost}
        />
      )}
    </main>
  );
}
