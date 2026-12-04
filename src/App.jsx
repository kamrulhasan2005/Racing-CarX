import { useCallback, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';

export default function App() {
  const engineRef = useRef(null);
  const [stats, setStats] = useState({
    fps: 60,
    speedKmh: 45,
    maxSpeedKmh: 45,
    distanceKm: '0.00',
    nitro: 100,
    isNitroActive: false,
    isBraking: false,
    isPaused: false,
  });

  const handleStatsUpdate = useCallback((nextStats) => {
    setStats(nextStats);
  }, []);

  const handleEngineReady = useCallback((engine) => {
    engineRef.current = engine;
  }, []);

  const handlePauseToggle = () => {
    if (engineRef.current) {
      engineRef.current.togglePause();
    }
  };

  const handleRestart = () => {
    if (engineRef.current) {
      engineRef.current.restartRun();
    }
  };

  return (
    <main className="app-shell">
      <GameCanvas
        onStatsUpdate={handleStatsUpdate}
        onEngineReady={handleEngineReady}
      />

      <div className="step-overlay">
        <header className="brand-header">
          <div className="brand-badge">
            <span className="brand-logo-mark" />
            <div>
              <div className="brand-title">Racing-CarX</div>
              <div className="brand-subtitle">Step 3 · Player Car & Driving Controls</div>
            </div>
          </div>

          <div className="hud-right-group">
            <div className="telemetry-pill">
              <div className="telemetry-item">
                <span className="telemetry-label">SPEED</span>
                <span className={`telemetry-value ${stats.isNitroActive ? 'nitro-text' : ''}`}>
                  {stats.speedKmh} <small>KM/H</small>
                </span>
              </div>
              <div className="telemetry-divider" />
              <div className="telemetry-item">
                <span className="telemetry-label">DIST</span>
                <span className="telemetry-value">
                  {stats.distanceKm} <small>KM</small>
                </span>
              </div>
              <div className="telemetry-divider" />
              <div className="telemetry-item nitro-meter-wrap">
                <span className="telemetry-label">NITRO</span>
                <div className="nitro-bar-track">
                  <div
                    className={`nitro-bar-fill ${stats.isNitroActive ? 'active' : ''}`}
                    style={{ width: `${stats.nitro}%` }}
                  />
                </div>
              </div>
              <div className="telemetry-divider" />
              <span className="fps-tag">{stats.fps} FPS</span>
            </div>

            <button
              type="button"
              className="pause-icon-btn"
              onClick={handlePauseToggle}
              title="Pause (ESC)"
            >
              {stats.isPaused ? '▶' : '❚❚'}
            </button>
          </div>
        </header>

        <footer className="step-footer">
          <div className="step-card controls-guide-card">
            <div className="controls-keys-row">
              <span><kbd>W</kbd> / <kbd>↑</kbd> Accelerate</span>
              <span><kbd>S</kbd> / <kbd>↓</kbd> Brake</span>
              <span><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd> Steer</span>
              <span><kbd>Space</kbd> Nitro</span>
              <span><kbd>ESC</kbd> Pause</span>
            </div>
          </div>
        </footer>
      </div>

      {stats.isPaused && (
        <div className="pause-backdrop">
          <div className="pause-modal">
            <h2>Game Paused</h2>
            <p className="pause-stats">
              Distance: <strong>{stats.distanceKm} km</strong> · Top Speed: <strong>{stats.maxSpeedKmh} km/h</strong>
            </p>
            <div className="pause-actions">
              <button type="button" className="btn-primary" onClick={handlePauseToggle}>
                Resume Driving
              </button>
              <button type="button" className="btn-secondary" onClick={handleRestart}>
                Restart Run
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
