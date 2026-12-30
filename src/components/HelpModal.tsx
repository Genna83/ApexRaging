import { memo } from 'react';
import type { GameMode } from '../game/types';

interface HelpModalProps {
  gamepadConnected: boolean;
  gameMode: GameMode;
}

export const HelpModal = memo(function HelpModal({ gamepadConnected, gameMode }: HelpModalProps) {
  return (
    <aside className="help-panel panel hud">
      <div className="help-head">
        <span className="panel-label">
          {gamepadConnected ? 'CONTROLLI CONTROLLER' : 'CONTROLLI'}
        </span>
        <small>H per chiudere</small>
      </div>
      {gamepadConnected ? (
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
            <kbd>T</kbd>{gameMode !== 'evolution' && <kbd>N</kbd>}
            <span>{gameMode !== 'evolution' ? 'cambia musica · cambia paesaggio' : 'cambia traccia musicale'}</span>
          </div>
          <div className="help-row">
            <kbd>P</kbd><kbd>R</kbd>
            <span>pausa (ESC) · riposiziona</span>
          </div>
        </>
      )}
    </aside>
  );
});
