import { useCallback, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';

export default function App() {
  const [stats, setStats] = useState({
    fps: 60,
    speedKmh: 95,
    distanceKm: '0.00',
  });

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
              <div className="brand-subtitle">Step 2 · Endless Highway & Chase Camera</div>
            </div>
          </div>

          <div className="engine-status-pill">
            <span className="status-dot" />
            <span>
              {stats.speedKmh} KM/H · {stats.distanceKm} KM · {stats.fps} FPS
            </span>
          </div>
        </header>

        <footer className="step-footer">
          <div className="step-card">
            <div className="step-card-title">Step 2 Complete — Endless 4-Lane Highway & Rear Chase Camera</div>
            <div className="step-card-desc">
              Procedural asphalt lanes, guardrails, streetlights, roadside trees, and smooth rear camera active.
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
