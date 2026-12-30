import { memo } from 'react';
import type { ChampionshipStanding, GameMode, RaceStandingEntry } from '../game/types';
import { formatRecordMs } from '../lib/supabase';

interface PauseOverlayProps {
  gamepadConnected: boolean;
  isTouchDevice: boolean;
  gameMode: GameMode;
  autoAccel: boolean;
  onToggleAutoAccel: () => void;
  onResume: () => void;
  onRestart: () => void;
  onOpenMenu: () => void;
}

export const PauseOverlay = memo(function PauseOverlay({
  gamepadConnected,
  isTouchDevice,
  gameMode,
  autoAccel,
  onToggleAutoAccel,
  onResume,
  onRestart,
  onOpenMenu,
}: PauseOverlayProps) {
  return (
    <div className="end-overlay pause-overlay" role="dialog" aria-modal="true">
      <section className="end-card panel">
        <span className="panel-label">GARA IN PAUSA</span>
        <h1>PAUSA</h1>
        <p>Il cronometro è fermo. Riprendi quando sei pronto.</p>
        <div className="pause-hints">
          <span>
            {gamepadConnected
              ? 'RT/LT Gas/Freno · X Drift · LB Boost · L3 Missile · Y Vista · D-Pad ↓ Musica'
              : isTouchDevice
                ? '◀ ▶ Sterza · DRIFT in curva · FRENO a destra · Usa ⚙ in alto per Visuale, Auto-Gas e Audio'
                : `WASD Guida · SPACE Drift · SHIFT Boost · F Missile · C/V Vista · M Audio · T Musica · R Riposiziona${gameMode !== 'evolution' ? ' · N Bioma' : ''} · H Aiuto`}
          </span>
        </div>
        <div className="pause-options">
          <button
            type="button"
            className={`mode-button ${autoAccel ? 'active' : ''}`}
            onClick={onToggleAutoAccel}
          >
            AUTO-GAS: {autoAccel ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="end-actions">
          <button className="restart-button" onClick={onResume}>
            RIPRENDI <kbd>{gamepadConnected ? 'A' : 'P'}</kbd>
          </button>
          <button className="restart-button secondary" onClick={onRestart}>
            RIAVVIA
          </button>
          <button className="restart-button secondary" onClick={onOpenMenu}>
            MENU {gamepadConnected && <kbd>B</kbd>}
          </button>
        </div>
      </section>
    </div>
  );
});

interface FinishOverlayProps {
  finished: boolean;
  gameMode: GameMode;
  isChampionship?: boolean;
  championshipStage?: number;
  championshipTotalStages?: number;
  levelName: string;
  carName: string;
  position: number;
  totalRacers: number;
  runTimeMs: number;
  lapTimes: string[];
  fastestLapTime?: string | null;
  fastestLapHolder?: string | null;
  raceStandings?: RaceStandingEntry[];
  gamepadConnected: boolean;
  championship: {
    active: boolean;
    stages: number[];
    currentIdx: number;
    standings: ChampionshipStanding[];
  };
  endTab: 'race' | 'championship';
  onEndTabChange: (tab: 'race' | 'championship') => void;
  onNextStage: () => void;
  onRestart: () => void;
  onOpenLeaderboard: (mode: GameMode) => void;
  onOpenMenu: () => void;
}

const TROPHY_TIERS = {
  1: {
    key: 'gold',
    title: "COPPA D'ORO",
    subtitle: '1° Classificato · Campione del Torneo',
    rim: '#ffe88a',
    light: '#ffd24c',
    mid: '#d4941a',
    dark: '#7c4d05',
    pedestal: '#2b1e08',
  },
  2: {
    key: 'silver',
    title: "COPPA D'ARGENTO",
    subtitle: '2° Classificato · Podio Torneo',
    rim: '#ffffff',
    light: '#e4ecf4',
    mid: '#9aa8b8',
    dark: '#4d5966',
    pedestal: '#1c242d',
  },
  3: {
    key: 'bronze',
    title: 'COPPA DI BRONZO',
    subtitle: '3° Classificato · Podio Torneo',
    rim: '#f6c391',
    light: '#df9156',
    mid: '#9e5324',
    dark: '#54260c',
    pedestal: '#24140a',
  },
} as const;

function ChampionshipTrophy3D({
  rank,
  points,
  totalStages,
  topThree,
}: {
  rank: number;
  points: number;
  totalStages: number;
  topThree: ChampionshipStanding[];
}) {
  const tier = rank >= 1 && rank <= 3 ? TROPHY_TIERS[rank as 1 | 2 | 3] : null;
  const displayTier = tier ?? TROPHY_TIERS[1];

  return (
    <div className={`gp-trophy-showcase ${tier ? tier.key : 'none'}`}>
      {tier ? (
        <div className="gp-trophy-3d" aria-label={tier.title}>
          <svg viewBox="0 0 140 150" className="gp-trophy-svg">
            <defs>
              <linearGradient id={`cupBody-${tier.key}`} x1="0" y1="0" x2="1" y2="0.8">
                <stop offset="0%" stopColor={displayTier.dark} />
                <stop offset="28%" stopColor={displayTier.light} />
                <stop offset="50%" stopColor={displayTier.rim} />
                <stop offset="76%" stopColor={displayTier.mid} />
                <stop offset="100%" stopColor={displayTier.dark} />
              </linearGradient>
              <linearGradient id={`cupRim-${tier.key}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={displayTier.mid} />
                <stop offset="50%" stopColor={displayTier.rim} />
                <stop offset="100%" stopColor={displayTier.mid} />
              </linearGradient>
              <radialGradient id={`cupGlow-${tier.key}`} cx="50%" cy="45%" r="50%">
                <stop offset="0%" stopColor={displayTier.rim} stopOpacity="0.45" />
                <stop offset="100%" stopColor={displayTier.rim} stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="70" cy="64" r="56" fill={`url(#cupGlow-${tier.key})`} />
            {/* Handles */}
            <path
              d="M36 34 C14 34, 14 70, 38 74"
              fill="none"
              stroke={`url(#cupBody-${tier.key})`}
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M104 34 C126 34, 126 70, 102 74"
              fill="none"
              stroke={`url(#cupBody-${tier.key})`}
              strokeWidth="7"
              strokeLinecap="round"
            />
            {/* Cup bowl */}
            <path
              d="M34 26 L106 26 L98 76 C95 92, 84 100, 70 100 C56 100, 45 92, 42 76 Z"
              fill={`url(#cupBody-${tier.key})`}
              stroke={displayTier.dark}
              strokeWidth="1.5"
            />
            {/* Specular highlight */}
            <path
              d="M46 32 L54 32 L50 86 C46 80, 44 68, 46 32 Z"
              fill="#ffffff"
              opacity="0.32"
            />
            <ellipse cx="70" cy="26" rx="36" ry="6" fill={`url(#cupRim-${tier.key})`} stroke={displayTier.dark} strokeWidth="1.2" />
            {/* Stem */}
            <path d="M62 99 L78 99 L75 118 L65 118 Z" fill={`url(#cupBody-${tier.key})`} />
            <ellipse cx="70" cy="118" rx="18" ry="4.5" fill={`url(#cupRim-${tier.key})`} />
            {/* 3D Pedestal */}
            <rect x="40" y="121" width="60" height="19" rx="3" fill={displayTier.pedestal} stroke={displayTier.mid} strokeWidth="1.4" />
            <rect x="50" y="125" width="40" height="11" rx="2" fill={`url(#cupRim-${tier.key})`} />
            <text x="70" y="133.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill={displayTier.dark}>
              #{rank}
            </text>
          </svg>
        </div>
      ) : null}
      <div className="gp-trophy-copy">
        <span className="gp-trophy-tag">
          {totalStages >= 8 ? 'CAMPIONATO 8 GARE' : 'COPPA 4 GARE'} · PREMIAZIONE FINALE
        </span>
        <strong>{tier ? tier.title : `CLASSIFICATO #${rank}`}</strong>
        <small>
          {tier ? `${tier.subtitle} · ${points} PT` : `Fuori dal podio (${points} PT) — Riprova per la coppa!`}
        </small>
        <div className="gp-podium-pills">
          {topThree.map((entry, idx) => (
            <span key={entry.name} className={`gp-podium-pill rank-${idx + 1} ${entry.isPlayer ? 'me' : ''}`}>
              {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} {entry.name} ({entry.points} PT)
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export const FinishOverlay = memo(function FinishOverlay({
  finished,
  gameMode,
  isChampionship,
  championshipStage,
  championshipTotalStages,
  levelName,
  carName,
  position,
  totalRacers,
  runTimeMs,
  lapTimes,
  fastestLapTime,
  fastestLapHolder,
  raceStandings,
  gamepadConnected,
  championship,
  endTab,
  onEndTabChange,
  onNextStage,
  onRestart,
  onOpenLeaderboard,
  onOpenMenu,
}: FinishOverlayProps) {
  return (
    <div className={`end-overlay ${finished ? 'finale' : 'game-over'}`} role="dialog" aria-modal="true">
      <section className={`end-card panel ${gameMode === 'race' ? 'end-card-gp' : ''}`}>
        <span className="panel-label">
          {gameMode === 'race'
            ? isChampionship
              ? `COPPA · TAPPA ${(championshipStage ?? 0) + 1}/${championshipTotalStages} · ${levelName}`
              : `GRAN PREMIO · ${levelName}`
            : finished
              ? 'MONOPOSTO GP COMPLETATA'
              : 'SFIDA TERMINATA'}
        </span>
        <h1>
          {gameMode === 'race'
            ? position === 1
              ? '🥇 1° POSTO!'
              : position === 2
                ? '🥈 2° POSTO!'
                : position === 3
                  ? '🥉 3° POSTO!'
                  : `${position}° POSTO`
            : finished
              ? 'TITOLI DI CODA'
              : 'TEMPO SCADUTO'}
        </h1>
        {gameMode === 'race' ? (
          <>
            <p>
              {position <= 3
                ? `Podio conquistato su ${levelName} con ${carName}!`
                : `Gara completata in ${position}ª posizione su ${totalRacers}.`}
            </p>
            <p className="credits">
              TEMPO TOTALE: {formatRecordMs(runTimeMs)}
              {lapTimes.length > 0 && ` · BEST GIRO: ${lapTimes.slice().sort()[0]}`}
              {fastestLapTime && (
                <> · <span className="gp-fl purple">⚡ FL: {fastestLapTime} ({fastestLapHolder})</span></>
              )}
            </p>

            {championship.active && championship.currentIdx + 1 >= championship.stages.length && (
              <ChampionshipTrophy3D
                rank={Math.max(1, championship.standings.findIndex((s) => s.isPlayer) + 1)}
                points={championship.standings.find((s) => s.isPlayer)?.points ?? 0}
                totalStages={championship.stages.length}
                topThree={championship.standings.slice(0, 3)}
              />
            )}

            {championship.active && (
              <div className="gp-end-tabs">
                <button
                  type="button"
                  className={`music-pill ${endTab === 'race' ? 'selected' : ''}`}
                  onClick={() => onEndTabChange('race')}
                >
                  🏁 ORDINE D'ARRIVO
                </button>
                <button
                  type="button"
                  className={`music-pill ${endTab === 'championship' ? 'selected' : ''}`}
                  onClick={() => onEndTabChange('championship')}
                >
                  🏆 CLASSIFICA COPPA
                </button>
              </div>
            )}

            {endTab === 'race' && raceStandings && raceStandings.length > 0 && (
              <div className="gp-standings-table">
                {raceStandings.map((row) => {
                  const isFl = fastestLapHolder === row.name;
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
                    <span className="gp-pos">
                      {championship.currentIdx + 1 >= championship.stages.length && idx < 3
                        ? idx === 0
                          ? '🥇'
                          : idx === 1
                            ? '🥈'
                            : '🥉'
                        : `#${idx + 1}`}
                    </span>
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
        ) : finished ? (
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
          {gameMode === 'race' && championship.active && championship.currentIdx + 1 < championship.stages.length ? (
            <button className="restart-button" onClick={onNextStage}>
              PROSSIMA GARA ({championship.currentIdx + 2}/{championship.stages.length}) → {gamepadConnected && <kbd>A</kbd>}
            </button>
          ) : gameMode === 'race' && !championship.active ? (
            <>
              <button className="restart-button" onClick={onNextStage}>
                PROSSIMA PISTA → {gamepadConnected && <kbd>A</kbd>}
              </button>
              <button className="restart-button secondary" onClick={onRestart}>
                RIPARTI {!gamepadConnected && <kbd>R</kbd>}
              </button>
            </>
          ) : (
            <button className="restart-button" onClick={onRestart}>
              RIPARTI <kbd>{gamepadConnected ? 'A' : 'R'}</kbd>
            </button>
          )}
          <button className="restart-button secondary" onClick={() => onOpenLeaderboard(gameMode)}>
            🏆 TOP 20
          </button>
          <button className="restart-button secondary" onClick={onOpenMenu}>
            MENU {gamepadConnected && <kbd>B</kbd>}
          </button>
        </div>
      </section>
    </div>
  );
});
