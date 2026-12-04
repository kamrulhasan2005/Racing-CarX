import { useCallback, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';

export default function App() {
  const [stats, setStats] = useState({ fps: 60 });

  const handleStatsUpdate = useCallback((nextStats) => {
    setStats(nextStats);
  }, []);

  return (
    <main className="app-shell">
      <GameCanvas onStatsUpdate={handleStatsUpdate} />

      <div className="step-overlay">
        <header className="brand-header">
          <div className="brand-badge">
            <span className="brand-logo-mark" />
            <div>
              <div className="brand-title">Racing-CarX</div>
              <div className="brand-subtitle">3D Ultimate Traffic Racer</div>
            </div>
          </div>

          <div className="engine-status-pill">
            <span className="status-dot" />
            <span>WebGL 3D Ready · {stats.fps} FPS</span>
          </div>
        </header>

        <footer className="step-footer">
          <div className="step-card">
            <div className="step-card-title">Step 1 Complete — Core 3D Engine Initialized</div>
            <div className="step-card-desc">
              Vite + React + Three.js WebGL renderer, lighting, shadows, and responsive viewport are active.
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
