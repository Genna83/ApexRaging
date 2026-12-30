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
              PROSSIMA GARA ({championship.currentIdx + 2}/{championship.stages.length}) →
            </button>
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
