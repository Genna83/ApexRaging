import { memo } from 'react';
import { HelpModal } from './HelpModal';
import { Minimap } from './Minimap';
import { TouchControls } from './TouchControls';
import {
  CameraMode,
  type HudState,
  LEVEL_NAMES,
  MUSIC_TRACKS,
  type VirtualControl,
} from '../game';

const formatCountdown = (seconds: number) => {
  const wholeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(wholeSeconds / 60).toString().padStart(2, '0');
  const remainder = (wholeSeconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
};

export interface CameraModeMeta {
  id: CameraMode;
  label: string;
  hint: string;
}

interface GameHudProps {
  hud: HudState;
  modes: CameraModeMeta[];
  isTouchDevice: boolean;
  autoAccel: boolean;
  mobileMenuOpen: boolean;
  showHelp: boolean;
  biomeToastVisible: boolean;
  badgeToast: string;
  onChangeMode: (mode: CameraMode) => void;
  onToggleVR: () => void;
  onToggleHelp: () => void;
  onTogglePause: () => void;
  onOpenMenu: () => void;
  onToggleMobileMenu: () => void;
  onToggleAutoAccel: () => void;
  onCycleMusic: () => void;
  onToggleSound: () => void;
  onFireMissile: () => void;
  onTouchControl: (control: VirtualControl, active: boolean) => void;
}

export const GameHud = memo(function GameHud({
  hud,
  modes,
  isTouchDevice,
  autoAccel,
  mobileMenuOpen,
  showHelp,
  biomeToastVisible,
  badgeToast,
  onChangeMode,
  onToggleVR,
  onToggleHelp,
  onTogglePause,
  onOpenMenu,
  onToggleMobileMenu,
  onToggleAutoAccel,
  onCycleMusic,
  onToggleSound,
  onFireMissile,
  onTouchControl,
}: GameHudProps) {
  const speedPercent = Math.min(100, (hud.speed / Math.max(1, hud.maxSpeed)) * 100);
  const firstLap = hud.lap - hud.lapTimes.length + (hud.finished ? 1 : 0);
  const currentTrackMeta = MUSIC_TRACKS.find((t) => t.id === hud.musicTrack) ?? MUSIC_TRACKS[0];

  return (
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
                onClick={() => onChangeMode(mode.id)}
                title={mode.hint}
              >
                {mode.label}
              </button>
            ))}
            {hud.vrSupported && (
              <button
                className={`mode-button ${hud.vrActive ? 'active' : ''}`}
                onClick={onToggleVR}
                title="Attiva/disattiva modalità VR WebXR (Meta Quest)"
              >
                {hud.vrActive ? 'ESCI VR' : 'VR'}
              </button>
            )}
            <button
              className={`mode-button ${showHelp ? 'active' : ''}`}
              onClick={onToggleHelp}
              title="Mostra/nascondi controlli (H)"
            >
              ?
            </button>
            <button className="mode-button" onClick={onTogglePause} title="Metti in pausa (P / ESC)">
              PAUSA
            </button>
            <button className="mode-button menu-btn" onClick={onOpenMenu} title="Torna al menu">
              MENU
            </button>
          </nav>
          {isTouchDevice && (
            <div className="mobile-compact-actions">
              <button
                type="button"
                className="mode-button mobile-icon-btn"
                onClick={onTogglePause}
                aria-label="Pausa"
                title="Pausa"
              >
                ⏸
              </button>
              <button
                type="button"
                className={`mode-button mobile-icon-btn ${mobileMenuOpen ? 'active' : ''}`}
                onClick={onToggleMobileMenu}
                aria-label="Opzioni rapide"
                title="Opzioni rapide"
              >
                ⚙
              </button>
              <button
                type="button"
                className={`mode-button mobile-gas-pill ${autoAccel ? 'active' : ''}`}
                onClick={onToggleAutoAccel}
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
                onChangeMode(modes[nextIdx].id);
              }}
            >
              VISTA: {modes.find((m) => m.id === hud.mode)?.label ?? 'INSEGUI'}
            </button>
            <button
              type="button"
              className={`mode-button ${autoAccel ? 'active' : ''}`}
              onClick={onToggleAutoAccel}
            >
              AUTO-GAS: {autoAccel ? 'ON' : 'OFF'}
            </button>
            <button type="button" className="mode-button" onClick={onCycleMusic}>
              ♫ {currentTrackMeta.name}
            </button>
            <button
              type="button"
              className={`mode-button ${hud.sound ? 'active' : ''}`}
              onClick={onToggleSound}
            >
              AUDIO: {hud.sound ? 'ON' : 'OFF'}
            </button>
            <button type="button" className="mode-button menu-btn" onClick={onOpenMenu}>
              MENU PRINCIPALE
            </button>
          </div>
        )}

        <div
          className="journey-bar panel"
          aria-label={hud.gameMode === 'time_attack' || hud.gameMode === 'race' ? 'Progresso giro' : 'Progresso viaggio'}
        >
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
                return <span key={sector} title={`Settore ${sector + 1}`} className={`journey-dot ${cls}`} />;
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
              onClick={onCycleMusic}
              title="Cambia traccia musicale (T / D-Pad ↓)"
            >
              <span className="music-tag">♫</span>
              <span>{currentTrackMeta.name}</span>
            </button>
            <button
              className={`sound-toggle panel ${hud.sound ? 'on' : ''}`}
              onClick={onToggleSound}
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
                <span key={n} className={`start-light ${hud.raceCountdown <= n ? 'red' : ''}`} />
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
        {hud.notice && (
          <div className="game-notice" role="status">
            {hud.notice}
          </div>
        )}
        {hud.collision && <div className="collision-message visible">COLLISIONE!</div>}
        {badgeToast && (
          <div className="badge-toast" role="status">
            {badgeToast}
          </div>
        )}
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
              onClick={onFireMissile}
              title="Lancia missile (F / E)"
            >
              🚀 MISSILI ×{hud.missileAmmo} <kbd>F</kbd>
            </button>
          )}
          {hud.slipstream && <div className="powerup-pill slip">💨 SCIA</div>}
        </div>
      )}

      <Minimap minimap={hud.minimap} />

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

      {showHelp && <HelpModal gamepadConnected={hud.gamepadConnected} gameMode={hud.gameMode} />}

      {hud.mode === 'cockpit' && (
        <div className="cockpit-hint panel">
          <span className="panel-label">VISTA ABITACOLO</span>
          <strong>
            {hud.gamepadConnected
              ? 'Usa lo Stick Destro per guardare intorno'
              : 'Trascina il mouse per guardare intorno'}
          </strong>
          <span>
            La vista torna avanti in movimento · {hud.gamepadConnected ? 'Y per cambiare vista' : 'C per uscire'}
          </span>
        </div>
      )}

      <TouchControls
        autoAccel={autoAccel}
        canBoost={hud.canBoost}
        missileAmmo={hud.missileAmmo}
        onControlChange={onTouchControl}
      />
    </>
  );
});
