import { useCallback } from 'react';

/**
 * Multi-touch & pointer driving controls for mobile and desktop testing.
 * Bottom-left: Left/Right Steering + Brake pedal.
 * Bottom-right: Nitro boost + Accelerator pedal.
 */
export function TouchControls({ onControlChange, isNitroActive, isBraking, nitroLevel }) {
  const bindControl = useCallback(
    (controlName) => ({
      onPointerDown: (e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        onControlChange(controlName, true);
      },
      onPointerUp: (e) => {
        e.preventDefault();
        onControlChange(controlName, false);
      },
      onPointerCancel: () => onControlChange(controlName, false),
      onLostPointerCapture: () => onControlChange(controlName, false),
      onContextMenu: (e) => e.preventDefault(),
    }),
    [onControlChange]
  );

  return (
    <div className="touch-controls-layer">
      {/* Bottom Left: Steering + Brake */}
      <div className="controls-cluster-left">
        <div className="steer-btn-group">
          <button
            type="button"
            className="steer-btn"
            aria-label="Steer Left"
            {...bindControl('left')}
          >
            ◀
          </button>
          <button
            type="button"
            className="steer-btn"
            aria-label="Steer Right"
            {...bindControl('right')}
          >
            ▶
          </button>
        </div>

        <button
          type="button"
          className={`pedal-btn brake-pedal ${isBraking ? 'pressed' : ''}`}
          aria-label="Brake"
          {...bindControl('brake')}
        >
          <span className="pedal-grip" />
          <span className="pedal-label">BRAKE</span>
        </button>
      </div>

      {/* Bottom Right: Nitro + Accelerator */}
      <div className="controls-cluster-right">
        <button
          type="button"
          className={`nitro-btn ${isNitroActive ? 'active' : ''} ${nitroLevel < 5 ? 'empty' : ''}`}
          aria-label="Nitro Boost"
          {...bindControl('nitro')}
        >
          <span className="nitro-flame-icon">⚡</span>
          <span className="nitro-btn-text">N₂O</span>
        </button>

        <button
          type="button"
          className="pedal-btn gas-pedal"
          aria-label="Accelerate"
          {...bindControl('accelerate')}
        >
          <span className="pedal-grip" />
          <span className="pedal-label">GAS</span>
        </button>
      </div>
    </div>
  );
}
