import { useCallback, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameplayHUD } from './components/GameplayHUD';
import { TouchControls } from './controls/TouchControls';

export default function App() {
  const engineRef = useRef(null);
  const [showTouchControls, setShowTouchControls] = useState(true);
  const [stats, setStats] = useState({
    fps: 60,
    speedKmh: 45,
    maxSpeedKmh: 45,
    distanceMeters: 0,
    distanceKm: '0.00',
    score: 0,
    coins: 0,
    nitro: 100,
    isNitroActive: false,
    isBraking: false,
    isPaused: false,
    cameraMode: 'Chase',
  });

  const handleStatsUpdate = useCallback((nextStats) => {
    setStats(nextStats);
  }, []);

  const handleEngineReady = useCallback((engine) => {
    engineRef.current = engine;
  }, []);

  const handlePauseToggle = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.togglePause();
    }
  }, []);

  const handleCameraCycle = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.cycleCamera();
    }
  }, []);

  const handleRestart = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.restartRun();
    }
  }, []);

  const handleTouchControl = useCallback((control, active) => {
    if (engineRef.current) {
      engineRef.current.setTouchControl(control, active);
    }
  }, []);

  return (
    <main className="app-shell">
      <GameCanvas
        onStatsUpdate={handleStatsUpdate}
        onEngineReady={handleEngineReady}
      />

      <div className="gameplay-overlay">
        <GameplayHUD
          stats={stats}
          onPauseToggle={handlePauseToggle}
          onCameraCycle={handleCameraCycle}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
        />

        {showTouchControls && (
          <TouchControls
            onControlChange={handleTouchControl}
            isNitroActive={stats.isNitroActive}
            isBraking={stats.isBraking}
            nitroLevel={stats.nitro}
          />
        )}
      </div>

      {stats.isPaused && (
        <div className="pause-backdrop">
          <div className="pause-modal">
            <h2>Game Paused</h2>
            <p className="pause-stats">
              Distance: <strong>{stats.distanceKm} km</strong> · Score: <strong>{stats.score.toLocaleString()}</strong> · Top Speed: <strong>{stats.maxSpeedKmh} km/h</strong>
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
