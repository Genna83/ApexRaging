import { memo } from 'react';
import type { VirtualControl } from '../game/types';

interface TouchControlsProps {
  autoAccel: boolean;
  canBoost: boolean;
  missileAmmo: number;
  onControlChange: (control: VirtualControl, active: boolean) => void;
}

export const TouchControls = memo(function TouchControls({
  autoAccel,
  canBoost,
  missileAmmo,
  onControlChange,
}: TouchControlsProps) {
  const bindTouch = (control: VirtualControl) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      onControlChange(control, true);
    },
    onPointerUp: () => onControlChange(control, false),
    onPointerCancel: () => onControlChange(control, false),
    onLostPointerCapture: () => onControlChange(control, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div
      className={`touch-controls ${autoAccel ? 'auto-gas' : ''} ${!canBoost ? 'no-boost' : ''}`}
      aria-label="Controlli touch"
    >
      {autoAccel ? (
        <>
          <div className="touch-left-wrap">
            <div className="touch-aux-row">
              {missileAmmo > 0 && (
                <button type="button" className="touch-btn fire" {...bindTouch('fire')}>
                  🚀 {missileAmmo}
                </button>
              )}
              <button type="button" className="touch-btn small drift" {...bindTouch('handbrake')}>
                DRIFT
              </button>
            </div>
            <button type="button" className="touch-btn steer-wide" aria-label="Sterza sinistra" {...bindTouch('left')}>
              ◀
            </button>
          </div>
          <div className="touch-right-wrap">
            <div className="touch-aux-row right">
              {canBoost && (
                <button type="button" className="touch-btn small accent" {...bindTouch('boost')}>
                  BOOST
                </button>
              )}
              <button type="button" className="touch-btn small brake" {...bindTouch('brake')}>
                FRENO
              </button>
            </div>
            <button type="button" className="touch-btn steer-wide" aria-label="Sterza destra" {...bindTouch('right')}>
              ▶
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="touch-left-wrap">
            {missileAmmo > 0 && (
              <button type="button" className="touch-btn fire" {...bindTouch('fire')}>
                🚀 {missileAmmo}
              </button>
            )}
            <div className="touch-cluster left">
              <button type="button" className="touch-btn" aria-label="Sterza sinistra" {...bindTouch('left')}>
                ◀
              </button>
              <button type="button" className="touch-btn" aria-label="Sterza destra" {...bindTouch('right')}>
                ▶
              </button>
            </div>
          </div>
          <div className="touch-cluster right">
            <button type="button" className="touch-btn small drift" {...bindTouch('handbrake')}>
              DRIFT
            </button>
            {canBoost && (
              <button type="button" className="touch-btn small accent" {...bindTouch('boost')}>
                BOOST
              </button>
            )}
            <button type="button" className="touch-btn brake" {...bindTouch('brake')}>
              FRENO
            </button>
            <button type="button" className="touch-btn gas" {...bindTouch('accelerate')}>
              GAS
            </button>
          </div>
        </>
      )}
    </div>
  );
});
