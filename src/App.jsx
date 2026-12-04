import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameplayHUD } from './components/GameplayHUD';
import { GameOverModal } from './components/GameOverModal';
import { TouchControls } from './controls/TouchControls';
import { MainMenu } from './menus/MainMenu';
import { DailyRewardsModal } from './menus/DailyRewardsModal';
import { StatsModal } from './menus/StatsModal';
import { SettingsModal } from './menus/SettingsModal';
import {
  claimDailyReward,
  createDefaultSave,
  loadSaveData,
  persistSaveData,
  recordRunProgress,
} from './storage/saveSystem';

export default function App() {
  const engineRef = useRef(null);
  const [saveData, setSaveData] = useState(() => loadSaveData());
  const [screen, setScreen] = useState('menu'); // 'menu' | 'playing'
  const [activeModal, setActiveModal] = useState(null); // 'daily' | 'stats' | 'settings' | null
  const [lastXpEarned, setLastXpEarned] = useState(0);

  const [stats, setStats] = useState({
    fps: 60,
    speedKmh: 45,
    maxSpeedKmh: 45,
    distanceMeters: 0,
    distanceKm: '0.00',
    bestDistanceMeters: saveData.bestDistanceMeters,
    score: 0,
    coins: saveData.coins,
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

  const handleGameOver = useCallback((finalRunStats) => {
    setSaveData((prev) => {
      const { saveData: updated, xpEarned } = recordRunProgress(prev, finalRunStats);
      setLastXpEarned(xpEarned);
      return updated;
    });
  }, []);

  const handleEngineReady = useCallback((engine) => {
    engineRef.current = engine;
  }, []);

  // Sync saved settings & totals to engine whenever saveData changes
  useEffect(() => {
    if (!engineRef.current) return;
    engineRef.current.setGraphicsQuality(saveData.settings.graphics);
    engineRef.current.syncSavedOverview(saveData.coins, saveData.bestDistanceMeters);
  }, [saveData]);

  const handleStartPlay = useCallback(() => {
    setActiveModal(null);
    setScreen('playing');
    if (engineRef.current) {
      engineRef.current.startRace();
    }
  }, []);

  const handleReturnToMenu = useCallback(() => {
    setScreen('menu');
    setActiveModal(null);
    if (engineRef.current) {
      engineRef.current.enterMenuPreview();
    }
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

  const handleUpdateSettings = useCallback((patch) => {
    setSaveData((prev) => {
      const updated = {
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleClaimDaily = useCallback(() => {
    setSaveData((prev) => {
      const { saveData: updated } = claimDailyReward(prev);
      return updated;
    });
  }, []);

  const handleResetSave = useCallback(() => {
    const fresh = createDefaultSave();
    fresh.coins = 500;
    fresh.bestDistanceMeters = 0;
    fresh.totalDistanceMeters = 0;
    persistSaveData(fresh);
    setSaveData(fresh);
    setActiveModal(null);
  }, []);

  // Quick retry on R when Game Over
  useEffect(() => {
    if (screen !== 'playing' || !stats.isGameOver) return undefined;
    const onKeyDown = (e) => {
      if (e.key.toLowerCase() === 'r') {
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, stats.isGameOver, handleRestart]);

  return (
    <main className="app-shell">
      <GameCanvas
        onStatsUpdate={handleStatsUpdate}
        onGameOver={handleGameOver}
        onEngineReady={handleEngineReady}
        initialCoins={saveData.coins}
        initialBestDistance={saveData.bestDistanceMeters}
        graphicsQuality={saveData.settings.graphics}
      />

      {screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          onPlay={handleStartPlay}
          onOpenDailyRewards={() => setActiveModal('daily')}
          onOpenStats={() => setActiveModal('stats')}
          onOpenSettings={() => setActiveModal('settings')}
        />
      )}

      {screen === 'playing' && (
        <div className="gameplay-overlay">
          <GameplayHUD
            stats={stats}
            onPauseToggle={handlePauseToggle}
            onCameraCycle={handleCameraCycle}
            showTouchControls={saveData.settings.showTouchControls}
            onToggleTouchControls={() =>
              handleUpdateSettings({ showTouchControls: !saveData.settings.showTouchControls })
            }
          />

          {saveData.settings.showTouchControls && !stats.isGameOver && !stats.isPaused && (
            <TouchControls
              onControlChange={handleTouchControl}
              isNitroActive={stats.isNitroActive}
              isBraking={stats.isBraking}
              nitroLevel={stats.nitro}
            />
          )}
        </div>
      )}

      {screen === 'playing' && stats.isPaused && !stats.isGameOver && (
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
              <button type="button" className="btn-secondary" onClick={handleReturnToMenu}>
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {screen === 'playing' && stats.isGameOver && (
        <GameOverModal
          stats={stats}
          lastXpEarned={lastXpEarned}
          onRetry={handleRestart}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {activeModal === 'daily' && (
        <DailyRewardsModal
          saveData={saveData}
          onClaim={handleClaimDaily}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'stats' && (
        <StatsModal
          saveData={saveData}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={saveData.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
          onClose={() => setActiveModal(null)}
        />
      )}
    </main>
  );
}
