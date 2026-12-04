import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameplayHUD } from './components/GameplayHUD';
import { GameOverModal } from './components/GameOverModal';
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
    bestDistanceMeters: 0,
    score: 0,
    coins: 0,
    runCoins: 0,
    nearMisses: 0,
    nitro: 100,
    isNitroActive: false,
    isBraking: false,
    isPaused: false,
    isGameOver: false,
    cameraMode: 'Chase',
    bonusPopup: null,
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

  // Allow pressing R to retry immediately on Game Over
  useEffect(() => {
    if (!stats.isGameOver) return undefined;
    const onKeyDown = (e) => {
      if (e.key.toLowerCase() === 'r') {
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stats.isGameOver, handleRestart]);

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

        {showTouchControls && !stats.isGameOver && !stats.isPaused && (
          <TouchControls
            onControlChange={handleTouchControl}
            isNitroActive={stats.isNitroActive}
            isBraking={stats.isBraking}
            nitroLevel={stats.nitro}
          />
        )}
      </div>

      {stats.isPaused && !stats.isGameOver && (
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

      {stats.isGameOver && (
        <GameOverModal stats={stats} onRetry={handleRestart} />
      )}
    </main>
  );
}
