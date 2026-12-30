import { memo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { CircuitPreviewCard } from './CircuitPreviewCard';
import {
  CameraMode,
  CAR_MODELS,
  CAR_NAMES,
  GameMode,
  LEVEL_NAMES,
  LEVELS,
  MUSIC_TRACKS,
  MusicTrackId,
  type RaceDifficulty,
} from '../game/types';
import {
  BADGE_DEFS,
  formatLeaderboardStatusLabel,
  formatRecordMs,
  getGoogleAvatarUrl,
  getLeaderboardModeSubtitle,
  getLeaderboardValueText,
  type LeaderboardEntry,
  type LeaderboardPeriod,
  pickNextRival,
} from '../lib/supabase';

export type MenuPage = 'home' | 'mode' | 'settings' | 'leaderboard';

export interface GameModeInfo {
  id: GameMode;
  title: string;
  shortTitle: string;
  tagline: string;
  desc: string;
}

export const LIVERY_COLORS: { label: string; hex: string | null }[] = [
  { label: 'Default', hex: null },
  { label: 'Rosso Corsa', hex: '#e84a3c' },
  { label: 'Arancio Neon', hex: '#ff5a36' },
  { label: 'Giallo Oro', hex: '#f2c14e' },
  { label: 'Verde Smeraldo', hex: '#2ecc71' },
  { label: 'Blu Elettrico', hex: '#2878d0' },
  { label: 'Viola Cyber', hex: '#8e44ad' },
  { label: 'Nero Stealth', hex: '#1f262d' },
];

const CAMERA_MODES: { id: CameraMode; label: string }[] = [
  { id: 'chase', label: 'INSEGUI' },
  { id: 'orbit', label: 'ORBITA' },
  { id: 'cockpit', label: 'ABITACOLO' },
];

const KEYBOARD_CONTROLS: { keys: string[]; action: string }[] = [
  { keys: ['W', 'A', 'S', 'D'], action: 'Guida (oppure Frecce)' },
  { keys: ['SPAZIO'], action: 'Freno a mano / Drift' },
  { keys: ['SHIFT'], action: 'Boost / ERS' },
  { keys: ['F', 'E'], action: 'Lancia missile' },
  { keys: ['C', 'V'], action: 'Abitacolo / Cambia visuale' },
  { keys: ['R', 'P'], action: 'Riposiziona auto / Pausa (ESC)' },
  { keys: ['M', 'T', 'N'], action: 'Audio · Musica · Paesaggio' },
];

const GAMEPAD_CONTROLS: { keys: string[]; action: string }[] = [
  { keys: ['RT', 'LT'], action: 'Gas / Freno (o A / B)' },
  { keys: ['STICK SX'], action: 'Sterzo (o D-Pad ← →)' },
  { keys: ['X', 'RB'], action: 'Freno a mano / Drift' },
  { keys: ['LB'], action: 'Boost / ERS' },
  { keys: ['L3', 'X'], action: 'Lancia missile (con munizioni)' },
  { keys: ['STICK DX', 'Y'], action: 'Camera (R3 ricentra) / Visuale' },
  { keys: ['D-PAD ↑↓'], action: 'Paesaggio / Traccia musicale' },
  { keys: ['START', 'BACK'], action: 'Pausa / Riposiziona auto' },
];

function CarSilhouette({ carIndex, accentHex }: { carIndex: number; accentHex: string }) {
  // Distinct side-profile silhouette per vehicle class (0: Utilitaria .. 5: Monoposto GP)
  if (carIndex === 5) {
    return (
      <svg viewBox="0 0 140 54" className="car-preview-svg" aria-hidden="true">
        <path d="M12 36 L22 28 L44 26 L58 18 L82 18 L96 27 L126 31 L128 38 L108 38 L102 32 L38 32 L32 38 L12 38 Z" fill={accentHex} />
        <rect x="10" y="22" width="12" height="5" rx="1" fill="#e4eaed" />
        <rect x="118" y="33" width="14" height="4" rx="1" fill="#5ce1e6" />
        <circle cx="34" cy="39" r="9" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
        <circle cx="104" cy="39" r="9" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
      </svg>
    );
  }
  if (carIndex === 2) {
    return (
      <svg viewBox="0 0 140 54" className="car-preview-svg" aria-hidden="true">
        <path d="M16 37 L18 22 L38 11 L90 11 L108 21 L124 25 L126 37 Z" fill={accentHex} />
        <path d="M42 14 L86 14 L100 22 L36 22 Z" fill="rgba(165,225,255,0.65)" />
        <circle cx="36" cy="39" r="9.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
        <circle cx="104" cy="39" r="9.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
      </svg>
    );
  }
  if (carIndex === 3) {
    return (
      <svg viewBox="0 0 140 54" className="car-preview-svg" aria-hidden="true">
        <path d="M14 38 L18 26 L44 25 L56 17 L64 17 L60 25 L114 25 L126 31 L126 38 Z" fill={accentHex} />
        <path d="M84 18 L92 25" stroke="#e4eaed" strokeWidth="3" strokeLinecap="round" />
        <circle cx="35" cy="39" r="8.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
        <circle cx="105" cy="39" r="8.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
      </svg>
    );
  }
  if (carIndex === 4) {
    return (
      <svg viewBox="0 0 140 54" className="car-preview-svg" aria-hidden="true">
        <path d="M12 38 L18 26 L44 23 L66 14 L96 15 L124 27 L128 38 Z" fill={accentHex} />
        <path d="M52 22 L68 16 L92 17 L102 24 Z" fill="rgba(165,225,255,0.7)" />
        <rect x="12" y="21" width="12" height="3" fill="#ffd166" />
        <circle cx="35" cy="39" r="8.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
        <circle cx="105" cy="39" r="8.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 140 54" className="car-preview-svg" aria-hidden="true">
      <path d={carIndex === 0 ? 'M20 38 L24 23 L46 13 L88 13 L106 23 L120 27 L122 38 Z' : 'M14 38 L18 25 L42 15 L88 15 L112 24 L125 28 L126 38 Z'} fill={accentHex} />
      <path d="M46 17 L85 17 L98 24 L38 24 Z" fill="rgba(165,225,255,0.68)" />
      <circle cx="36" cy="39" r="8.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
      <circle cx="104" cy="39" r="8.5" fill="#182028" stroke="#c4cdd1" strokeWidth="2.5" />
    </svg>
  );
}

function ModeArtwork({ mode }: { mode: GameMode }) {
  if (mode === 'evolution') {
    return (
      <svg viewBox="0 0 120 64" className="mode-art-svg" aria-hidden="true">
        <defs>
          <linearGradient id="evoGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ff5a36" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#ffd166" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <rect width="120" height="64" rx="6" fill="url(#evoGrad)" />
        <path d="M8 50 Q38 46 56 32 T110 14" fill="none" stroke="#ffd166" strokeWidth="3" strokeLinecap="round" />
        <path d="M10 54 L36 48 L64 36 L94 22" fill="none" stroke="#ff5a36" strokeWidth="2" strokeDasharray="4 4" />
        <circle cx="24" cy="48" r="4" fill="#e4eaed" />
        <circle cx="58" cy="31" r="4.5" fill="#ff5a36" />
        <polygon points="104,10 107,17 114,17 108,21 110,28 104,24 98,28 100,21 94,17 101,17" fill="#ffd166" />
      </svg>
    );
  }
  if (mode === 'race') {
    return (
      <svg viewBox="0 0 120 64" className="mode-art-svg" aria-hidden="true">
        <defs>
          <linearGradient id="gpGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5ce1e6" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#2878d0" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <rect width="120" height="64" rx="6" fill="url(#gpGrad)" />
        <path d="M14 44 C24 18, 56 18, 66 36 C76 52, 98 48, 108 20" fill="none" stroke="#5ce1e6" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="86" y="10" width="6" height="6" fill="#fff" />
        <rect x="92" y="10" width="6" height="6" fill="#18222c" />
        <rect x="86" y="16" width="6" height="6" fill="#18222c" />
        <rect x="92" y="16" width="6" height="6" fill="#fff" />
        <circle cx="24" cy="24" r="3.5" fill="#ff4733" />
        <circle cx="34" cy="24" r="3.5" fill="#ff4733" />
        <circle cx="44" cy="24" r="3.5" fill="#ff4733" />
      </svg>
    );
  }
  if (mode === 'time_attack') {
    return (
      <svg viewBox="0 0 120 64" className="mode-art-svg" aria-hidden="true">
        <defs>
          <linearGradient id="taGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8e44ad" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#5ce1e6" stopOpacity="0.14" />
          </linearGradient>
        </defs>
        <rect width="120" height="64" rx="6" fill="url(#taGrad)" />
        <circle cx="42" cy="34" r="18" fill="none" stroke="#5ce1e6" strokeWidth="2.5" />
        <path d="M42 22 V34 L50 39" fill="none" stroke="#ffd166" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="37" y="11" width="10" height="3" rx="1" fill="#5ce1e6" />
        <path d="M72 44 Q88 22 106 38" fill="none" stroke="#b388ff" strokeWidth="2.5" strokeDasharray="3 3" />
        <circle cx="96" cy="28" r="7" fill="rgba(92,225,230,0.32)" stroke="#5ce1e6" strokeWidth="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 64" className="mode-art-svg" aria-hidden="true">
      <defs>
        <linearGradient id="freeGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2ecc71" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#1a61a8" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <rect width="120" height="64" rx="6" fill="url(#freeGrad)" />
      <path d="M8 46 L34 22 L54 38 L76 18 L112 46 Z" fill="rgba(46,204,113,0.22)" stroke="#2ecc71" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="92" cy="18" r="6" fill="#ffd166" opacity="0.85" />
      <path d="M40 58 L56 38 M80 58 L64 38" stroke="#e4eaed" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="60" y1="58" x2="60" y2="41" stroke="#ffd166" strokeWidth="2" strokeDasharray="3 3" />
    </svg>
  );
}

interface StartMenuProps {
  menuPage: MenuPage;
  gameModes: GameModeInfo[];
  selectedMode: GameMode;
  selectedLevel: number;
  selectedCar: number;
  selectedMusic: MusicTrackId;
  selectedColor: string | null;
  selectedNumber: string;
  preferredCamera: CameraMode;
  raceLaps: number;
  raceDifficulty: RaceDifficulty;
  raceFormat: 'single' | 'cup4' | 'champ8';
  cup4Stages: number[];
  autoAccel: boolean;
  soundEnabled: boolean;
  gamepadConnected: boolean;
  vrSupported?: boolean;
  installAvailable: boolean;
  user: User | null;
  showAuthGate: boolean;
  profileName: string;
  authBusy: boolean;
  authMsg: string;
  unlockedBadges: string[];
  dailyChallenge: { dateLabel: string; levelIndex: number; carIndex: number; tag: string };
  leaderboardScope: 'world' | 'mine';
  leaderboardPeriod: LeaderboardPeriod;
  leaderboardMode: GameMode;
  leaderboardBiome: string;
  leaderboardCar: string;
  leaderboard: LeaderboardEntry[];
  leaderboardLoading: boolean;
  onPageChange: (page: MenuPage) => void;
  onSelectModePage: (mode: GameMode) => void;
  onSelectLevel: (level: number) => void;
  onSelectCar: (car: number) => void;
  onSelectMusic: (track: MusicTrackId) => void;
  onSelectColor: (hex: string | null) => void;
  onSelectNumber: (num: string) => void;
  onPreferredCameraChange: (mode: CameraMode) => void;
  onRaceLapsChange: (laps: number) => void;
  onRaceDifficultyChange: (diff: RaceDifficulty) => void;
  onRaceFormatChange: (fmt: 'single' | 'cup4' | 'champ8') => void;
  onCup4StageChange: (slotIndex: number, levelIndex: number) => void;
  onToggleAutoAccel: () => void;
  onToggleSound: () => void;
  onProfileNameChange: (name: string) => void;
  onSaveNickname: () => void;
  onGoogleSignIn: () => void;
  onContinueAsGuest: () => void;
  onSignOut: () => void;
  onInstallApp: () => void;
  onStartRace: () => void;
  onStartVR: () => void;
  onStartDailyChallenge: () => void;
  onOpenLeaderboardPage: (mode?: GameMode) => void;
  onLeaderboardScopeChange: (scope: 'world' | 'mine') => void;
  onLeaderboardPeriodChange: (period: LeaderboardPeriod) => void;
  onLeaderboardModeChange: (mode: GameMode) => void;
  onLeaderboardBiomeChange: (biome: string) => void;
  onLeaderboardCarChange: (car: string) => void;
  onChallengeGhost: (entry: LeaderboardEntry) => void;
}

export const StartMenu = memo(function StartMenu({
  menuPage,
  gameModes,
  selectedMode,
  selectedLevel,
  selectedCar,
  selectedMusic,
  selectedColor,
  selectedNumber,
  preferredCamera,
  raceLaps,
  raceDifficulty,
  raceFormat,
  cup4Stages,
  autoAccel,
  soundEnabled,
  gamepadConnected,
  vrSupported,
  installAvailable,
  user,
  showAuthGate,
  profileName,
  authBusy,
  authMsg,
  unlockedBadges,
  dailyChallenge,
  leaderboardScope,
  leaderboardPeriod,
  leaderboardMode,
  leaderboardBiome,
  leaderboardCar,
  leaderboard,
  leaderboardLoading,
  onPageChange,
  onSelectModePage,
  onSelectLevel,
  onSelectCar,
  onSelectMusic,
  onSelectColor,
  onSelectNumber,
  onPreferredCameraChange,
  onRaceLapsChange,
  onRaceDifficultyChange,
  onRaceFormatChange,
  onCup4StageChange,
  onToggleAutoAccel,
  onToggleSound,
  onProfileNameChange,
  onSaveNickname,
  onGoogleSignIn,
  onContinueAsGuest,
  onSignOut,
  onInstallApp,
  onStartRace,
  onStartVR,
  onStartDailyChallenge,
  onOpenLeaderboardPage,
  onLeaderboardScopeChange,
  onLeaderboardPeriodChange,
  onLeaderboardModeChange,
  onLeaderboardBiomeChange,
  onLeaderboardCarChange,
  onChallengeGhost,
}: StartMenuProps) {
  const [activeCupSlot, setActiveCupSlot] = useState<number>(0);
  const [controlsTab, setControlsTab] = useState<'keyboard' | 'gamepad'>(() =>
    gamepadConnected ? 'gamepad' : 'keyboard',
  );

  const activeModeInfo = gameModes.find((m) => m.id === selectedMode) ?? gameModes[0];
  const carModel = CAR_MODELS[selectedCar] ?? CAR_MODELS[0];
  const carAccentHex =
    selectedColor ?? `#${carModel.color.toString(16).padStart(6, '0')}`;

  const isCup4 = selectedMode === 'race' && raceFormat === 'cup4';
  const isChamp8 = selectedMode === 'race' && raceFormat === 'champ8';
  const displayedTrackIdx = isCup4 ? (cup4Stages[activeCupSlot] ?? 0) : selectedLevel;

  const stepCar = (dir: -1 | 1) => {
    onSelectCar((selectedCar + dir + CAR_NAMES.length) % CAR_NAMES.length);
  };

  const stepTrack = (dir: -1 | 1) => {
    const nextIdx = (displayedTrackIdx + dir + LEVEL_NAMES.length) % LEVEL_NAMES.length;
    if (isCup4) {
      onCup4StageChange(activeCupSlot, nextIdx);
    }
    onSelectLevel(nextIdx);
  };

  const rival =
    leaderboardScope === 'world' && leaderboardMode === 'time_attack' && leaderboard.length > 0
      ? pickNextRival(leaderboard, user?.id)
      : null;

  const pageTitle =
    menuPage === 'settings'
      ? 'IMPOSTAZIONI & PROFILO'
      : menuPage === 'leaderboard'
        ? 'CLASSIFICA MONDIALE'
        : activeModeInfo.shortTitle;

  return (
    <div className="start-overlay" role="dialog" aria-modal="true" aria-label="Menu principale">
      <section className="start-card panel menu-shell">
        {/* UNIFORM HEADER */}
        <header className="menu-shell-header">
          {menuPage === 'home' ? (
            <div className="menu-brand-left">
              <div className="brand-mark">A</div>
              <div className="brand-copy">
                <strong>APEX</strong>
                <span>RACING</span>
              </div>
              {gamepadConnected && <span className="gamepad-pill">PAD</span>}
            </div>
          ) : (
            <div className="menu-sub-header">
              <button
                type="button"
                className="menu-back-btn"
                onClick={() => onPageChange('home')}
                aria-label="Torna alla home"
              >
                ← INDIETRO
              </button>
              <h2 className="menu-page-title">{pageTitle}</h2>
            </div>
          )}

          <div className="menu-header-actions">
            <button
              type="button"
              className="menu-user-pill"
              onClick={() => onPageChange('settings')}
              title="Apri profilo e impostazioni"
            >
              {user && getGoogleAvatarUrl(user) ? (
                <img
                  src={getGoogleAvatarUrl(user)!}
                  alt={profileName}
                  className="menu-user-avatar"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="menu-user-dot" />
              )}
              <span>{user ? profileName || 'Pilota' : 'Ospite · Accedi'}</span>
            </button>
            <button
              type="button"
              className={`menu-gear-btn ${menuPage === 'settings' ? 'active' : ''}`}
              onClick={() => onPageChange(menuPage === 'settings' ? 'home' : 'settings')}
              aria-label="Impostazioni e profilo"
              title="Impostazioni e profilo"
            >
              ⚙
            </button>
          </div>
        </header>

        {/* UNIFORM BODY */}
        <div className="menu-page-body">
          {menuPage === 'home' && (
            <div className="home-page">
              <p className="home-intro">
                Scegli la modalità di guida o sfida i tempi della community.
              </p>

              <div className="home-mode-grid">
                {gameModes.map((gm) => (
                  <button
                    key={gm.id}
                    type="button"
                    className={`home-mode-card ${selectedMode === gm.id ? 'recent' : ''}`}
                    onClick={() => onSelectModePage(gm.id)}
                  >
                    <ModeArtwork mode={gm.id} />
                    <div className="home-mode-copy">
                      <strong>{gm.shortTitle}</strong>
                      <span>{gm.tagline}</span>
                    </div>
                    <span className="home-mode-arrow">→</span>
                  </button>
                ))}
              </div>

              <div className="home-featured-row">
                <button
                  type="button"
                  className="daily-challenge-btn home-feature-card"
                  onClick={onStartDailyChallenge}
                >
                  <div>
                    <span>🔥 SFIDA DELLA SETTIMANA · {dailyChallenge.dateLabel}</span>
                    <small>{dailyChallenge.tag}</small>
                  </div>
                  <strong>GIOCA →</strong>
                </button>

                <button
                  type="button"
                  className="home-leaderboard-card"
                  onClick={() => onOpenLeaderboardPage(selectedMode)}
                >
                  <div>
                    <span>🏆 CLASSIFICA</span>
                    <small>Top 20 mondiale e i tuoi record</small>
                  </div>
                  <strong>APRI →</strong>
                </button>
              </div>
            </div>
          )}

          {menuPage === 'mode' && (
            <div className="mode-detail-page">
              {selectedMode === 'evolution' && (
                <>
                  <div className="mode-tab-banner">
                    <span>{activeModeInfo.desc}</span>
                  </div>
                  <div className="evo-page-box">
                    <div className="evo-tier-pill">6 VEICOLI PROGRESSIVI · 8 BIOMI · PORTALI A BIVIO</div>
                    <p>
                      Parti con l’Utilitaria e supera ogni portale prima dello scadere del tempo per evolvere fino alla Monoposto GP scegliendo il percorso a ogni bivio.
                    </p>
                    <div className="evo-steps-strip">
                      <span>🚗 Utilitaria</span>
                      <b>→</b>
                      <span>🏎️ Cabrio / Sportiva</span>
                      <b>→</b>
                      <span>🏁 Monoposto GP</span>
                    </div>
                  </div>
                </>
              )}

              {selectedMode !== 'evolution' && (
                <>
                  {selectedMode === 'race' && (
                    <div className="gp-options panel">
                      <div className="gp-option-group">
                        <span>FORMATO</span>
                        <div className="music-pills">
                          <button
                            type="button"
                            className={`music-pill ${raceFormat === 'single' ? 'selected' : ''}`}
                            onClick={() => onRaceFormatChange('single')}
                          >
                            GARA SINGOLA
                          </button>
                          <button
                            type="button"
                            className={`music-pill ${raceFormat === 'cup4' ? 'selected' : ''}`}
                            onClick={() => {
                              onRaceFormatChange('cup4');
                              onSelectLevel(cup4Stages[activeCupSlot] ?? 0);
                            }}
                          >
                            🏆 COPPA 4 GARE
                          </button>
                          <button
                            type="button"
                            className={`music-pill ${raceFormat === 'champ8' ? 'selected' : ''}`}
                            onClick={() => {
                              onRaceFormatChange('champ8');
                              onSelectLevel(0);
                            }}
                          >
                            👑 CAMPIONATO 8
                          </button>
                        </div>
                      </div>
                      <div className="gp-option-row">
                        <div className="gp-option-group">
                          <span>GIRI</span>
                          <div className="music-pills">
                            {[1, 3, 5, 10].map((laps) => (
                              <button
                                key={laps}
                                type="button"
                                className={`music-pill ${raceLaps === laps ? 'selected' : ''}`}
                                onClick={() => onRaceLapsChange(laps)}
                              >
                                {laps}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="gp-option-group">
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
                                onClick={() => onRaceDifficultyChange(d.id)}
                              >
                                {d.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* CAR CAROUSEL */}
                  <div className="carousel-box panel">
                    <button
                      type="button"
                      className="carousel-arrow"
                      aria-label="Auto precedente"
                      onClick={() => stepCar(-1)}
                    >
                      ◀
                    </button>
                    <div className="car-carousel-body">
                      <CarSilhouette carIndex={selectedCar} accentHex={carAccentHex} />
                      <div className="car-carousel-info">
                        <div className="car-carousel-head">
                          <strong>{carModel.name}</strong>
                          <span className="car-speed-pill">{carModel.maxSpeed} KM/H</span>
                        </div>
                        <span className="car-ability-tag">{carModel.abilityName}</span>
                        <small>{carModel.abilityDesc}</small>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="carousel-arrow"
                      aria-label="Auto successiva"
                      onClick={() => stepCar(1)}
                    >
                      ▶
                    </button>
                  </div>

                  {/* CUP 4 STAGE SELECTOR */}
                  {isCup4 && (
                    <div className="cup4-slots">
                      {cup4Stages.map((lvlIdx, slotIdx) => (
                        <button
                          key={slotIdx}
                          type="button"
                          className={`cup4-slot-pill ${activeCupSlot === slotIdx ? 'active' : ''}`}
                          onClick={() => {
                            setActiveCupSlot(slotIdx);
                            onSelectLevel(lvlIdx);
                          }}
                        >
                          <span>TAPPA {slotIdx + 1}</span>
                          <strong>{LEVEL_NAMES[lvlIdx]}</strong>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* TRACK / BIOME CAROUSEL (hidden for Champ 8 since all 8 circuits are played) */}
                  {isChamp8 ? (
                    <div className="champ8-all-banner panel">
                      <span>👑 CAMPIONATO COMPLETO · 8 TAPPE</span>
                      <strong>TUTTI E 8 I CIRCUITI IN SEQUENZA (1. BOSCO → 8. MARTE)</strong>
                    </div>
                  ) : (
                    <div className="carousel-box track-carousel panel">
                      <button
                        type="button"
                        className="carousel-arrow"
                        aria-label="Pista precedente"
                        onClick={() => stepTrack(-1)}
                      >
                        ◀
                      </button>
                      <div className="track-carousel-inner">
                        {selectedMode === 'free' ? (
                          <div className="free-biome-info">
                            <span>BIOMA DI PARTENZA · {displayedTrackIdx + 1}/8</span>
                            <strong>{LEVEL_NAMES[displayedTrackIdx]}</strong>
                            <small>{LEVELS[displayedTrackIdx].physics.label}</small>
                          </div>
                        ) : (
                          <CircuitPreviewCard levelIndex={displayedTrackIdx} />
                        )}
                      </div>
                      <button
                        type="button"
                        className="carousel-arrow"
                        aria-label="Pista successiva"
                        onClick={() => stepTrack(1)}
                      >
                        ▶
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {menuPage === 'settings' && (
            <div className="settings-page">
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
                          onChange={(e) => onProfileNameChange(e.target.value)}
                          aria-label="Nome pilota"
                        />
                        <button
                          type="button"
                          className="mode-button"
                          onClick={onSaveNickname}
                          disabled={authBusy}
                        >
                          SALVA
                        </button>
                        <button
                          type="button"
                          className="mode-button menu-btn"
                          onClick={onSignOut}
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
                      <strong>PROFILO OSPITE (LOCALE)</strong>
                      <span>Accedi con Google per sincronizzare profilo, medaglie e tempi</span>
                    </div>
                    <button
                      type="button"
                      className="google-btn"
                      onClick={onGoogleSignIn}
                      disabled={authBusy}
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                        />
                      </svg>
                      <span>{authBusy ? 'CONNESSIONE...' : 'ACCEDI CON GOOGLE'}</span>
                    </button>
                  </div>
                )}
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
                {authMsg && <small className="auth-msg">{authMsg}</small>}
              </div>

              <div className="settings-toggles-row">
                <button
                  type="button"
                  className={`settings-toggle-card ${autoAccel ? 'active' : ''}`}
                  onClick={onToggleAutoAccel}
                >
                  <div>
                    <strong>AUTO-GAS</strong>
                    <small>Accelerazione automatica</small>
                  </div>
                  <span className="toggle-pill">{autoAccel ? 'ON' : 'OFF'}</span>
                </button>
                <button
                  type="button"
                  className={`settings-toggle-card ${soundEnabled ? 'active' : ''}`}
                  onClick={onToggleSound}
                >
                  <div>
                    <strong>AUDIO &amp; MOTORE</strong>
                    <small>Effetti sonori e musica</small>
                  </div>
                  <span className="toggle-pill">{soundEnabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              <div className="music-picker">
                <div className="music-picker-head">
                  <span>VISUALE PREFERITA</span>
                  <small>Usata all’avvio di ogni gara (C / V per cambiare in pista)</small>
                </div>
                <div className="music-pills">
                  {CAMERA_MODES.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      className={`music-pill ${preferredCamera === cam.id ? 'selected' : ''}`}
                      onClick={() => onPreferredCameraChange(cam.id)}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="music-picker">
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
                      onClick={() => onSelectMusic(track.id)}
                    >
                      {track.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="custom-livery-bar">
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
                      onClick={() => onSelectColor(c.hex)}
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
                    onChange={(e) => onSelectNumber(e.target.value.slice(0, 2))}
                  />
                </label>
              </div>

              {installAvailable && (
                <button type="button" className="mode-button install-full-btn" onClick={onInstallApp}>
                  📲 INSTALLA APP SUL DISPOSITIVO
                </button>
              )}

              <div className="settings-controls-card">
                <div className="music-picker-head">
                  <span>COMANDI DI GUIDA</span>
                  <div className="settings-controls-tabs" role="tablist" aria-label="Tipo di comandi">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={controlsTab === 'keyboard'}
                      className={`music-pill ${controlsTab === 'keyboard' ? 'selected' : ''}`}
                      onClick={() => setControlsTab('keyboard')}
                    >
                      ⌨ TASTIERA
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={controlsTab === 'gamepad'}
                      className={`music-pill ${controlsTab === 'gamepad' ? 'selected' : ''}`}
                      onClick={() => setControlsTab('gamepad')}
                    >
                      🎮 CONTROLLER {gamepadConnected ? '· CONNESSO' : ''}
                    </button>
                  </div>
                </div>
                <div className="settings-controls-grid">
                  {(controlsTab === 'gamepad' ? GAMEPAD_CONTROLS : KEYBOARD_CONTROLS).map((row) => (
                    <div key={row.action} className="settings-control-row">
                      <div className="control-keys">
                        {row.keys.map((k) => (
                          <kbd key={k} className="control-kbd">
                            {k}
                          </kbd>
                        ))}
                      </div>
                      <span className="control-action">{row.action}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {menuPage === 'leaderboard' && (
            <div className="leaderboard-inline-page">
              <div className="leaderboard-tabs">
                <button
                  type="button"
                  className={`music-pill ${leaderboardScope === 'world' ? 'selected' : ''}`}
                  onClick={() => onLeaderboardScopeChange('world')}
                >
                  🌍 MONDO · TOP 20
                </button>
                <button
                  type="button"
                  className={`music-pill ${leaderboardScope === 'mine' ? 'selected' : ''}`}
                  onClick={() => onLeaderboardScopeChange('mine')}
                >
                  👤 I MIEI TOP 5
                </button>
              </div>

              <div className="leaderboard-tabs">
                <button
                  type="button"
                  className={`music-pill ${leaderboardPeriod === 'all' ? 'selected' : ''}`}
                  onClick={() => onLeaderboardPeriodChange('all')}
                >
                  🕒 TUTTI I TEMPI
                </button>
                <button
                  type="button"
                  className={`music-pill ${leaderboardPeriod === '30d' ? 'selected' : ''}`}
                  onClick={() => onLeaderboardPeriodChange('30d')}
                >
                  📅 ULTIMI 30 GIORNI
                </button>
              </div>

              <div className="leaderboard-tabs">
                {gameModes
                  .filter((gm) => gm.id !== 'free')
                  .map((gm) => (
                    <button
                      key={gm.id}
                      type="button"
                      className={`music-pill ${leaderboardMode === gm.id ? 'selected' : ''}`}
                      onClick={() => onLeaderboardModeChange(gm.id)}
                    >
                      {gm.id === 'race' ? 'GRAN PREMI' : gm.shortTitle}
                    </button>
                  ))}
              </div>

              <p className="leaderboard-mode-hint">{getLeaderboardModeSubtitle(leaderboardMode)}</p>

              {leaderboardMode === 'time_attack' && (
                <div className="leaderboard-filters">
                  <label className="lb-filter-field">
                    <span>PISTA</span>
                    <select value={leaderboardBiome} onChange={(e) => onLeaderboardBiomeChange(e.target.value)}>
                      {LEVEL_NAMES.map((name, idx) => (
                        <option key={name} value={name}>
                          {idx + 1}. {name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="lb-filter-field">
                    <span>AUTO</span>
                    <select value={leaderboardCar} onChange={(e) => onLeaderboardCarChange(e.target.value)}>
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

              {rival && (
                <button
                  type="button"
                  className="rival-ghost-banner"
                  onClick={() => onChallengeGhost(rival)}
                >
                  <span>
                    👻 SFIDA GHOST RIVALE: <strong>{rival.display_name || 'Pilota'}</strong>
                  </span>
                  <small>
                    {formatRecordMs(rival.best_time_ms)} · {rival.biome_name}
                  </small>
                </button>
              )}

              <div className="leaderboard-list">
                {leaderboardLoading ? (
                  <p className="leaderboard-empty">Caricamento classifica...</p>
                ) : leaderboardScope === 'mine' && !user ? (
                  <p className="leaderboard-empty">
                    Accedi con Google da ⚙ Impostazioni per vedere e salvare i tuoi migliori 5 tempi.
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
                    const statusLabel = formatLeaderboardStatusLabel(entry, leaderboardScope);
                    const valueText = getLeaderboardValueText(entry);
                    return (
                      <div
                        key={entry.id}
                        className={`leaderboard-row ${isMe ? 'me' : ''} ${rank <= 3 ? `top-${rank}` : ''}`}
                      >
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
                        <strong className="lb-time">{valueText}</strong>
                        {!isMe && entry.game_mode === 'time_attack' && (
                          <button
                            type="button"
                            className="lb-ghost-btn"
                            title={`Sfida il Ghost di ${entry.display_name || 'Pilota'}`}
                            onClick={() => onChallengeGhost(entry)}
                          >
                            👻
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* UNIFORM FOOTER */}
        <footer className="menu-shell-footer">
          {menuPage === 'mode' ? (
            <div className="start-actions">
              <button type="button" className="restart-button start-go" onClick={onStartRace}>
                INIZIA GARA
              </button>
              {vrSupported && (
                <button type="button" className="mode-button" onClick={onStartVR}>
                  ENTRA IN VR (QUEST)
                </button>
              )}
            </div>
          ) : menuPage === 'home' ? (
            <small className="menu-footer-hint">
              {gamepadConnected
                ? 'Controller: B torna indietro · Start avvia gara rapida'
                : 'Seleziona una modalità per configurarla o clicca ⚙ per profilo e audio'}
            </small>
          ) : (
            <div className="menu-sub-footer">
              <button type="button" className="mode-button" onClick={() => onPageChange('home')}>
                ← TORNA ALLE MODALITÀ
              </button>
              {menuPage === 'settings' && (
                <small className="menu-footer-hint">Preferenze salvate automaticamente</small>
              )}
            </div>
          )}
        </footer>
      </section>

      {showAuthGate && (
        <div className="auth-gate-backdrop" role="dialog" aria-modal="true" aria-label="Accesso pilota">
          <div className="auth-gate-card panel">
            <span className="panel-label">PROFILO &amp; CLASSIFICHE</span>
            <h2>ACCEDI O GIOCA COME OSPITE</h2>
            <p className="auth-gate-desc">
              Con Google salvi i tuoi record mondiali, i punti Gran Premi, i Ghost e le medaglie.
              Come ospite puoi provare subito il gioco senza salvare i punteggi online.
            </p>
            {authMsg && <p className="auth-msg">{authMsg}</p>}
            <div className="auth-gate-actions">
              <button
                type="button"
                className="google-btn auth-gate-primary"
                disabled={authBusy}
                onClick={onGoogleSignIn}
              >
                {authBusy ? 'CONNESSIONE...' : 'ACCEDI CON GOOGLE'}
              </button>
              <button
                type="button"
                className="mode-button auth-gate-guest"
                onClick={onContinueAsGuest}
              >
                CONTINUA COME OSPITE
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
