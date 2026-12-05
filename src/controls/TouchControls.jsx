import { useCallback, useRef, useState } from 'react';

/**
 * Multi-touch & pointer driving controls supporting 3 Steering Modes:
 * - 'tilt' (Default): Phone tilt/gyroscope indicator + Brake/Gas/Nitro pedals
 * - 'buttons': Classic < > arrow buttons
 * - 'wheel': Interactive rotatable steering wheel
 */
export function TouchControls({
  steeringMode = 'tilt',
  tiltAxis = 0,
  onControlChange,
  onWheelSteer,
  onCalibrateTilt,
  isNitroActive,
  isBraking,
  nitroLevel,
}) {
  const [wheelAngleDeg, setWheelAngleDeg] = useState(0);
  const wheelRef = useRef(null);
  const wheelPointerIdRef = useRef(null);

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

  const updateWheelFromPointer = useCallback(
    (clientX, clientY) => {
      const el = wheelRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;

      // Combine horizontal drag + radial angle for effortless thumb steering
      let normalized = Math.max(-1, Math.min(1, dx / (rect.width * 0.45)));
      if (Math.abs(dy) > 10 && Math.hypot(dx, dy) > 18) {
        const angleRad = Math.atan2(dx, -dy);
        const angleNorm = Math.max(-1, Math.min(1, angleRad / (Math.PI * 0.55)));
        if (Math.abs(angleNorm) > Math.abs(normalized)) {
          normalized = angleNorm;
        }
      }

      setWheelAngleDeg(normalized * 105);
      onWheelSteer?.(normalized);
    },
    [onWheelSteer]
  );

  const releaseWheel = useCallback(() => {
    wheelPointerIdRef.current = null;
    setWheelAngleDeg(0);
    onWheelSteer?.(0);
  }, [onWheelSteer]);

  return (
    <div className="touch-controls-layer">
      {/* Bottom Left: Tilt Status / Arrow Buttons / Steering Wheel + Brake */}
      <div className="controls-cluster-left">
        {steeringMode === 'buttons' && (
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
        )}

        {steeringMode === 'wheel' && (
          <div
            ref={wheelRef}
            className="steering-wheel-pad"
            role="slider"
            aria-label="Steering Wheel"
            aria-valuemin={-100}
            aria-valuemax={100}
            aria-valuenow={Math.round((wheelAngleDeg / 105) * 100)}
            onPointerDown={(e) => {
              e.preventDefault();
              wheelPointerIdRef.current = e.pointerId;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              updateWheelFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (wheelPointerIdRef.current !== e.pointerId) return;
              updateWheelFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (wheelPointerIdRef.current === e.pointerId) releaseWheel();
            }}
            onPointerCancel={releaseWheel}
            onLostPointerCapture={releaseWheel}
            onContextMenu={(e) => e.preventDefault()}
          >
            <svg
              viewBox="0 0 120 120"
              className="steering-wheel-svg"
              style={{ transform: `rotate(${wheelAngleDeg}deg)` }}
            >
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="rgba(226,232,240,0.8)"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r="45"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeDasharray="16 266"
                strokeDashoffset="-64"
              />
              <line x1="14" y1="60" x2="106" y2="60" stroke="rgba(226,232,240,0.75)" strokeWidth="8" strokeLinecap="round" />
              <line x1="60" y1="60" x2="60" y2="106" stroke="rgba(226,232,240,0.75)" strokeWidth="8" strokeLinecap="round" />
              <circle cx="60" cy="60" r="14" fill="#0f172a" stroke="#38bdf8" strokeWidth="3" />
            </svg>
          </div>
        )}

        {steeringMode === 'tilt' && (
          <div className="tilt-hud-widget">
            <div className="tilt-widget-label">TILT STEER</div>
            <div className="tilt-bar-track">
              <div
                className="tilt-bar-thumb"
                style={{ left: `${50 + tiltAxis * 42}%` }}
              />
            </div>
            <button
              type="button"
              className="tilt-center-btn"
              onClick={onCalibrateTilt}
              title="Re-center phone tilt"
            >
              ⌖ Center
            </button>
          </div>
        )}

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
