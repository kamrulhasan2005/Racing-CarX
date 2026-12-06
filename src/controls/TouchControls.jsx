import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Multi-touch & pointer driving controls with per-button pointer tracking
 * so GAS, Brake, Nitro, and Steering never drop input on mobile.
 */
export function TouchControls({
  steeringMode = 'tilt',
  onControlChange,
  onWheelSteer,
  isNitroActive,
  isBraking,
  nitroLevel,
}) {
  const [wheelAngleDeg, setWheelAngleDeg] = useState(0);
  const [gasPressed, setGasPressed] = useState(false);
  const wheelRef = useRef(null);
  const wheelPointerIdRef = useRef(null);
  const activePointersRef = useRef({
    left: new Set(),
    right: new Set(),
    accelerate: new Set(),
    brake: new Set(),
    nitro: new Set(),
  });

  // Clear all active controls if TouchControls unmounts
  useEffect(() => {
    const pointers = activePointersRef.current;
    return () => {
      for (const name of Object.keys(pointers)) {
        pointers[name].clear();
        onControlChange(name, false);
      }
      onWheelSteer?.(0);
    };
  }, [onControlChange, onWheelSteer]);

  const bindControl = useCallback(
    (controlName) => {
      const addPointer = (id) => {
        const set = activePointersRef.current[controlName];
        set.add(id);
        onControlChange(controlName, true);
        if (controlName === 'accelerate') setGasPressed(true);
      };

      const removePointer = (id) => {
        const set = activePointersRef.current[controlName];
        set.delete(id);
        if (set.size === 0) {
          onControlChange(controlName, false);
          if (controlName === 'accelerate') setGasPressed(false);
        }
      };

      return {
        onPointerDown: (e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore capture errors on unsupported browsers
          }
          addPointer(e.pointerId);
        },
        onPointerUp: (e) => {
          e.preventDefault();
          removePointer(e.pointerId);
        },
        onPointerCancel: (e) => {
          removePointer(e.pointerId);
        },
        onContextMenu: (e) => e.preventDefault(),
      };
    },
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

  const brakePedal = (
    <button
      type="button"
      className={`pedal-btn brake-pedal ${isBraking ? 'pressed' : ''}`}
      aria-label="Brake"
      {...bindControl('brake')}
    >
      <span className="pedal-grip" />
      <span className="pedal-label">BRAKE</span>
    </button>
  );

  const gasPedal = (
    <button
      type="button"
      className={`pedal-btn gas-pedal ${gasPressed ? 'pressed' : ''}`}
      aria-label="Accelerate"
      {...bindControl('accelerate')}
    >
      <span className="pedal-grip" />
      <span className="pedal-label">GAS</span>
    </button>
  );

  const nitroButton = (
    <button
      type="button"
      className={`nitro-btn ${isNitroActive ? 'active' : ''} ${nitroLevel < 5 ? 'empty' : ''}`}
      aria-label="Nitro Boost"
      {...bindControl('nitro')}
    >
      <span className="nitro-flame-icon">⚡</span>
      <span className="nitro-btn-text">N₂O</span>
    </button>
  );

  if (steeringMode === 'tilt') {
    return (
      <div className="touch-controls-layer">
        <div className="controls-cluster-left">{brakePedal}</div>
        <div className="controls-cluster-right">
          {nitroButton}
          {gasPedal}
        </div>
      </div>
    );
  }

  return (
    <div className="touch-controls-layer">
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
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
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
      </div>

      <div className="controls-cluster-center">{nitroButton}</div>

      <div className="controls-cluster-right">
        {brakePedal}
        {gasPedal}
      </div>
    </div>
  );
}
