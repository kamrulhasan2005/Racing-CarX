import { useCallback, useEffect, useRef, useState } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { GameplayHUD } from './components/GameplayHUD';
import { GameOverModal } from './components/GameOverModal';
import { TouchControls } from './controls/TouchControls';
import { MainMenu } from './menus/MainMenu';
import { OnlineLobbyModal } from './menus/OnlineLobbyModal';
import { DailyRewardsModal } from './menus/DailyRewardsModal';
import { StatsModal } from './menus/StatsModal';
import { SettingsModal } from './menus/SettingsModal';
import { MissionsModal } from './missions/MissionsModal';
import { GarageView } from './garage/GarageView';
import { getCarById } from './garage/carCatalog';
import { ENVIRONMENTS } from './game/EnvironmentManager';
import { generateRoomCode, OnlineRoomClient } from './network/OnlineRoomClient';
import {
  isMobileOrTouchDevice,
  isPortraitViewport,
  tryEnterLandscapeMode,
} from './utils/orientationHelper';
import {
  applyCarCustomization,
  buyVehicle,
  claimDailyReward,
  createDefaultSave,
  loadSaveData,
  persistSaveData,
  recordRunProgress,
  selectVehicle,
  upgradeVehiclePart,
} from './storage/saveSystem';

export default function App() {
  const engineRef = useRef(null);
  const [saveData, setSaveData] = useState(() => loadSaveData());
  const [screen, setScreen] = useState('menu'); // 'menu' | 'garage' | 'playing'
  const [garageInitialTab, setGarageInitialTab] = useState('overview');
  const [activeModal, setActiveModal] = useState(null); // 'daily' | 'stats' | 'settings' | 'missions' | 'install' | 'online' | null
  const [onlinePlayerName, setOnlinePlayerName] = useState(() => {
    try {
      return localStorage.getItem('rcx_online_name') || `Racer-${Math.floor(100 + Math.random() * 899)}`;
    } catch {
      return 'Racer';
    }
  });
  const [onlineStatus, setOnlineStatus] = useState({ status: 'idle', message: '', roomCode: '', isHost: false });
  const [onlineRoomState, setOnlineRoomState] = useState(null);
  const onlineClientRef = useRef(null);
  const [lastXpEarned, setLastXpEarned] = useState(0);
  const [dismissPortraitTip, setDismissPortraitTip] = useState(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isInstalledApp, setIsInstalledApp] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
      Boolean(window.navigator?.standalone)
    );
  });

  const [stats, setStats] = useState({
    fps: 60,
    gameMode: saveData.selectedGameMode,
    speedKmh: 45,
    maxSpeedKmh: 45,
    distanceMeters: 0,
    distanceKm: '0.00',
    elapsedSeconds: 0,
    timeTrialRemaining: 75,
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
    runResultType: 'crash',
    isOnline: false,
    onlineRoomCode: null,
    racePos: 6,
    raceTotalRacers: 6,
    onlineStandings: [],
    currentLap: 1,
    totalLaps: 2,
    elapsedMs: 0,
    bestLapSeconds: null,
    trackLength: 1800,
    trackName: 'Winding Coastal Highway',
    turnWarning: null,
    minimap: null,
    crashFlash: false,
    isDrifting: false,
    damageLevel: 0,
    countdownText: null,
    cameraMode: 'Chase',
    tiltAxis: 0,
    bonusPopup: null,
    missionProgress: null,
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

  useEffect(() => {
    if (!engineRef.current) return;
    const selectedCar = getCarById(saveData.selectedCarId);
    const custom = saveData.carCustomizations[selectedCar.id] || {};
    const upgrades = saveData.carUpgrades[selectedCar.id] || {};
    engineRef.current.setPlayerCarConfig(selectedCar, custom, upgrades);
    engineRef.current.setEnvironment(saveData.selectedEnvironmentId, saveData.selectedTimeOfDay);
    engineRef.current.setWeather(saveData.selectedWeather || 'clear');
    engineRef.current.setGraphicsQuality(saveData.settings.graphics);
    engineRef.current.setSoundEnabled(saveData.settings.soundEnabled);
    engineRef.current.setSteeringMode(saveData.settings.steeringMode || 'tilt');
    engineRef.current.syncSavedOverview(
      saveData.coins,
      saveData.bestDistanceMeters,
      saveData.completedMissionIds || []
    );
  }, [saveData]);

  useEffect(() => {
    const checkOrientation = () => {
      setIsPortraitMobile(isMobileOrTouchDevice() && isPortraitViewport());
    };
    checkOrientation();
    window.addEventListener('resize', checkOrientation);
    window.addEventListener('orientationchange', checkOrientation);
    return () => {
      window.removeEventListener('resize', checkOrientation);
      window.removeEventListener('orientationchange', checkOrientation);
    };
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onInstalled = () => {
      setInstallPromptEvent(null);
      setIsInstalledApp(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (installPromptEvent) {
      installPromptEvent.prompt();
      const choice = await installPromptEvent.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') {
        setInstallPromptEvent(null);
      }
    } else {
      setActiveModal('install');
    }
  }, [installPromptEvent]);

  const activateMobileLandscapeAndTilt = useCallback(async () => {
    if (isMobileOrTouchDevice()) {
      await tryEnterLandscapeMode();
    }
    if (engineRef.current && (saveData.settings.steeringMode || 'tilt') === 'tilt') {
      await engineRef.current.requestTiltPermission();
    }
  }, [saveData.settings.steeringMode]);

  const handleStartPlay = useCallback(
    (overrideMode, overrideMissionId) => {
      activateMobileLandscapeAndTilt();
      setActiveModal(null);
      setScreen('playing');
      const modeToPlay = overrideMode || saveData.selectedGameMode || 'endless';
      const missionToPlay = overrideMissionId || saveData.activeMissionId || 'dist_2000';
      if (engineRef.current) {
        engineRef.current.startRace(
          modeToPlay,
          missionToPlay,
          saveData.completedMissionIds || []
        );
      }
    },
    [activateMobileLandscapeAndTilt, saveData.selectedGameMode, saveData.activeMissionId, saveData.completedMissionIds]
  );

  const handleOpenGarage = useCallback(
    (tab = 'overview') => {
      setActiveModal(null);
      setGarageInitialTab(tab);
      setScreen('garage');
      if (engineRef.current) {
        const selectedCar = getCarById(saveData.selectedCarId);
        const custom = saveData.carCustomizations[selectedCar.id] || {};
        engineRef.current.enterGarage(selectedCar, custom);
      }
    },
    [saveData.selectedCarId, saveData.carCustomizations]
  );

  const handleReturnToMenu = useCallback(() => {
    setScreen('menu');
    setActiveModal(null);
    if (onlineClientRef.current) {
      onlineClientRef.current.disconnect(true);
      setOnlineRoomState(null);
      setOnlineStatus({ status: 'idle', message: '', roomCode: '', isHost: false });
    }
    if (engineRef.current) {
      engineRef.current.enterMenuPreview();
    }
  }, []);

  const ensureOnlineClient = useCallback(() => {
    if (onlineClientRef.current) return onlineClientRef.current;
    const client = new OnlineRoomClient({
      onStatusChange: (st) => setOnlineStatus(st),
      onLobbyUpdate: (room) => setOnlineRoomState(room),
      onRemoteState: (packet) => {
        engineRef.current?.ingestOnlinePlayerState(packet);
      },
      onRaceStart: (snapshot) => {
        setActiveModal(null);
        setScreen('playing');
        if (isMobileOrTouchDevice()) {
          tryEnterLandscapeMode().catch(() => {});
        }
        if (engineRef.current) {
          engineRef.current.startOnlineRace(snapshot, client.playerId, (telemetry) => {
            client.publishRaceState(telemetry);
          });
        }
      },
      onBackToLobby: () => {
        setScreen('menu');
        setActiveModal('online');
        engineRef.current?.enterMenuPreview();
      },
      onError: () => {},
    });
    onlineClientRef.current = client;
    return client;
  }, []);

  useEffect(() => {
    return () => {
      onlineClientRef.current?.dispose();
    };
  }, []);

  const getLocalOnlineDriverMeta = useCallback(() => {
    const car = getCarById(saveData.selectedCarId);
    const custom = saveData.carCustomizations[car.id] || {};
    return {
      name: (onlinePlayerName || 'Racer').trim() || 'Racer',
      carId: car.id,
      carName: car.name,
      paintColor: custom.paintColor || car.defaultColor,
      spoilerStyle: custom.spoilerStyle || car.spoilerStyle,
    };
  }, [onlinePlayerName, saveData.selectedCarId, saveData.carCustomizations]);

  const handleChangeOnlineName = useCallback((nextName) => {
    setOnlinePlayerName(nextName);
    try {
      localStorage.setItem('rcx_online_name', nextName);
    } catch {
      // ignore
    }
    const car = getCarById(saveData.selectedCarId);
    const custom = saveData.carCustomizations[car.id] || {};
    onlineClientRef.current?.updateLocalCar(car, custom, nextName);
  }, [saveData.selectedCarId, saveData.carCustomizations]);

  const handleCreateOnlineRoom = useCallback(() => {
    const client = ensureOnlineClient();
    const code = generateRoomCode();
    client.connectAndSubscribe(code, true, getLocalOnlineDriverMeta(), {
      environmentId: saveData.selectedEnvironmentId,
      timeOfDay: saveData.selectedTimeOfDay,
      totalLaps: 2,
      fillBots: true,
    });
  }, [ensureOnlineClient, getLocalOnlineDriverMeta, saveData.selectedEnvironmentId, saveData.selectedTimeOfDay]);

  const handleJoinOnlineRoom = useCallback((code) => {
    const client = ensureOnlineClient();
    client.connectAndSubscribe(code, false, getLocalOnlineDriverMeta());
  }, [ensureOnlineClient, getLocalOnlineDriverMeta]);

  const handleLeaveOnlineRoom = useCallback(() => {
    onlineClientRef.current?.disconnect(true);
    setOnlineRoomState(null);
    setOnlineStatus({ status: 'idle', message: '', roomCode: '', isHost: false });
  }, []);

  const handleBackToOnlineLobby = useCallback(() => {
    if (onlineClientRef.current?.isHost) {
      onlineClientRef.current.hostReturnToLobby();
    }
    setScreen('menu');
    setActiveModal('online');
    engineRef.current?.enterMenuPreview();
  }, []);

  const handleSelectWeather = useCallback((weatherId) => {
    setSaveData((prev) => {
      const updated = { ...prev, selectedWeather: weatherId };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleSelectEnvironment = useCallback((envId) => {
    setSaveData((prev) => {
      const updated = { ...prev, selectedEnvironmentId: envId };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleSelectTimeOfDay = useCallback((timeId) => {
    setSaveData((prev) => {
      const updated = { ...prev, selectedTimeOfDay: timeId };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleSelectGameMode = useCallback((modeId) => {
    setSaveData((prev) => {
      const updated = { ...prev, selectedGameMode: modeId };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleSelectMission = useCallback((missionId) => {
    setSaveData((prev) => {
      const updated = { ...prev, activeMissionId: missionId };
      persistSaveData(updated);
      return updated;
    });
  }, []);

  const handleStartMissionMode = useCallback(
    (missionId) => {
      setSaveData((prev) => {
        const updated = {
          ...prev,
          selectedGameMode: 'mission',
          activeMissionId: missionId,
        };
        persistSaveData(updated);
        return updated;
      });
      handleStartPlay('mission', missionId);
    },
    [handleStartPlay]
  );

  const handlePreviewGarageCar = useCallback((carSpec, custom) => {
    if (engineRef.current) {
      engineRef.current.previewGarageCar(carSpec, custom);
    }
  }, []);

  const handleBuyCar = useCallback(
    (carSpec) => {
      let res = { ok: false, reason: 'Failed', saveData };
      setSaveData((prev) => {
        res = buyVehicle(prev, carSpec);
        return res.saveData;
      });
      return res;
    },
    [saveData]
  );

  const handleSelectCar = useCallback((carId) => {
    setSaveData((prev) => selectVehicle(prev, carId));
  }, []);

  const handleUpgradePart = useCallback(
    (carId, partKey) => {
      let res = { ok: false, reason: 'Failed', saveData };
      setSaveData((prev) => {
        res = upgradeVehiclePart(prev, carId, partKey);
        return res.saveData;
      });
      return res;
    },
    [saveData]
  );

  const handleApplyCustomization = useCallback(
    (carId, patch, cost) => {
      let res = { ok: false, reason: 'Failed', saveData };
      setSaveData((prev) => {
        res = applyCarCustomization(prev, carId, patch, cost);
        return res.saveData;
      });
      return res;
    },
    [saveData]
  );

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

  const handleNextRace = useCallback(() => {
    const idx = ENVIRONMENTS.findIndex((e) => e.id === saveData.selectedEnvironmentId);
    const nextEnv = ENVIRONMENTS[(idx + 1) % ENVIRONMENTS.length];
    setSaveData((prev) => {
      const updated = { ...prev, selectedEnvironmentId: nextEnv.id };
      persistSaveData(updated);
      return updated;
    });
    if (engineRef.current) {
      engineRef.current.setEnvironment(nextEnv.id, saveData.selectedTimeOfDay);
      engineRef.current.restartRun();
    }
  }, [saveData.selectedEnvironmentId, saveData.selectedTimeOfDay]);

  const handleFinishFreeDrive = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.finishFreeDrive();
    }
  }, []);

  const handleTouchControl = useCallback((control, active) => {
    if (engineRef.current) {
      engineRef.current.setTouchControl(control, active);
    }
  }, []);

  const handleWheelSteer = useCallback((axis) => {
    if (engineRef.current) {
      engineRef.current.setWheelSteerAxis(axis);
    }
  }, []);

  const handleCalibrateTilt = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.calibrateTilt();
    }
  }, []);

  const handleCycleSteeringMode = useCallback(async () => {
    const order = ['tilt', 'buttons', 'wheel'];
    const current = saveData.settings.steeringMode || 'tilt';
    const next = order[(order.indexOf(current) + 1) % order.length];
    if (next === 'tilt' && engineRef.current) {
      await engineRef.current.requestTiltPermission();
    }
    setSaveData((prev) => {
      const updated = {
        ...prev,
        settings: {
          ...prev.settings,
          steeringMode: next,
        },
      };
      persistSaveData(updated);
      return updated;
    });
  }, [saveData.settings.steeringMode]);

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

  const initialCarSpec = getCarById(saveData.selectedCarId);

  return (
    <main className="app-shell">
      <GameCanvas
        onStatsUpdate={handleStatsUpdate}
        onGameOver={handleGameOver}
        onEngineReady={handleEngineReady}
        initialCoins={saveData.coins}
        initialBestDistance={saveData.bestDistanceMeters}
        graphicsQuality={saveData.settings.graphics}
        initialCarSpec={initialCarSpec}
        initialCustomization={saveData.carCustomizations[initialCarSpec.id] || {}}
        initialUpgrades={saveData.carUpgrades[initialCarSpec.id] || {}}
        initialEnvironmentId={saveData.selectedEnvironmentId}
        initialTimeOfDay={saveData.selectedTimeOfDay}
        initialWeather={saveData.selectedWeather || 'clear'}
        soundEnabled={saveData.settings.soundEnabled}
        steeringMode={saveData.settings.steeringMode || 'tilt'}
      />

      {screen === 'playing' && !stats.isPaused && !stats.isGameOver && (
        <div
          className={`speed-lines-overlay ${stats.isNitroActive ? 'nitro' : ''}`}
          style={{
            opacity: stats.isNitroActive
              ? 0.55
              : Math.max(0, Math.min(0.4, (stats.speedKmh - 165) / 140)),
          }}
        />
      )}

      {screen === 'menu' && (
        <MainMenu
          saveData={saveData}
          isInstalledApp={isInstalledApp}
          onInstallApp={handleInstallApp}
          onPlay={() => handleStartPlay()}
          onOpenOnline={() => setActiveModal('online')}
          onOpenGarage={() => handleOpenGarage('overview')}
          onOpenUpgrades={() => handleOpenGarage('upgrade')}
          onOpenMissions={() => setActiveModal('missions')}
          onOpenDailyRewards={() => setActiveModal('daily')}
          onOpenStats={() => setActiveModal('stats')}
          onOpenSettings={() => setActiveModal('settings')}
          onSelectEnvironment={handleSelectEnvironment}
          onSelectTimeOfDay={handleSelectTimeOfDay}
          onSelectWeather={handleSelectWeather}
          onSelectGameMode={handleSelectGameMode}
        />
      )}

      {screen === 'garage' && (
        <GarageView
          saveData={saveData}
          initialTab={garageInitialTab}
          onPreviewCar={handlePreviewGarageCar}
          onSelectCar={handleSelectCar}
          onBuyCar={handleBuyCar}
          onUpgradePart={handleUpgradePart}
          onApplyCustomization={handleApplyCustomization}
          onBack={handleReturnToMenu}
          onDragStart={() => engineRef.current?.setGarageDragging(true)}
          onDragMove={(dx, dy) => engineRef.current?.orbitGarage(dx, dy)}
          onDragEnd={() => engineRef.current?.setGarageDragging(false)}
        />
      )}

      {screen === 'playing' && (
        <div className="gameplay-overlay">
          <GameplayHUD
            stats={stats}
            steeringMode={saveData.settings.steeringMode || 'tilt'}
            onPauseToggle={handlePauseToggle}
            onCameraCycle={handleCameraCycle}
            onCycleSteeringMode={handleCycleSteeringMode}
            showTouchControls={saveData.settings.showTouchControls}
            onToggleTouchControls={() =>
              handleUpdateSettings({ showTouchControls: !saveData.settings.showTouchControls })
            }
          />

          {saveData.settings.showTouchControls && !stats.isGameOver && !stats.isPaused && (
            <TouchControls
              steeringMode={saveData.settings.steeringMode || 'tilt'}
              onControlChange={handleTouchControl}
              onWheelSteer={handleWheelSteer}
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
              {stats.gameMode === 'freedrive' && (
                <button type="button" className="btn-secondary" onClick={handleFinishFreeDrive}>
                  Finish & Save Free Drive
                </button>
              )}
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
          isOnlineHost={Boolean(onlineStatus.isHost)}
          onRetry={handleRestart}
          onNextRace={handleNextRace}
          onBackToOnlineLobby={handleBackToOnlineLobby}
          onOpenGarage={() => handleOpenGarage('overview')}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {screen === 'playing' && isPortraitMobile && !dismissPortraitTip && !stats.isGameOver && (
        <div className="portrait-rotate-overlay">
          <div className="portrait-rotate-card">
            <div className="rotate-phone-icon">📱↻</div>
            <h3>Landscape Mode Recommended</h3>
            <p>
              Rotate your phone sideways to steer with Tilt, Wheel, or Arrows smoothly!
            </p>
            <div className="pause-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={async () => {
                  await activateMobileLandscapeAndTilt();
                }}
              >
                Rotate & Lock Landscape
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setDismissPortraitTip(true)}
              >
                Continue in Portrait
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'online' && (
        <OnlineLobbyModal
          playerName={onlinePlayerName}
          onChangePlayerName={handleChangeOnlineName}
          selectedCar={initialCarSpec}
          onlineStatus={onlineStatus}
          roomState={onlineRoomState}
          localPlayerId={onlineClientRef.current?.playerId || ''}
          onCreateRoom={handleCreateOnlineRoom}
          onJoinRoom={handleJoinOnlineRoom}
          onUpdateHostConfig={(cfg) => onlineClientRef.current?.updateHostSettings(cfg)}
          onHostGo={() => onlineClientRef.current?.hostStartRace()}
          onLeaveRoom={handleLeaveOnlineRoom}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'missions' && (
        <MissionsModal
          saveData={saveData}
          onSelectMission={handleSelectMission}
          onStartMissionMode={handleStartMissionMode}
          onClose={() => setActiveModal(null)}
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

      {activeModal === 'install' && (
        <div className="pause-backdrop">
          <div className="menu-modal">
            <div className="modal-header-row">
              <h2>Install Racing-CarX</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setActiveModal(null)}
              >
                ✕
              </button>
            </div>
            <p className="modal-subtitle">
              Add <strong>Racing-CarX</strong> to your phone or desktop as a full-screen app:
            </p>
            <div className="settings-list">
              <div className="setting-row">
                <div>
                  <div className="setting-title">Android (Chrome / Edge)</div>
                  <div className="setting-desc">Tap menu (⋮) → Install app / Add to Home screen</div>
                </div>
              </div>
              <div className="setting-row">
                <div>
                  <div className="setting-title">iPhone / iPad (Safari)</div>
                  <div className="setting-desc">Tap Share (⎙) → Add to Home Screen</div>
                </div>
              </div>
              <div className="setting-row">
                <div>
                  <div className="setting-title">PC (Chrome / Edge)</div>
                  <div className="setting-desc">Click the Install icon (⊕) in the address bar</div>
                </div>
              </div>
            </div>
            <div className="modal-footer-actions">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setActiveModal(null)}
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
