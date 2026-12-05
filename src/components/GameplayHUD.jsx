import { getGameModeById } from '../game/gameModes';

const STEER_BADGE = {
  tilt: { icon: '📱', label: 'TILT' },
  buttons: { icon: '◀▶', label: 'ARROWS' },
  wheel: { icon: '🎡', label: 'WHEEL' },
};

/**
 * Racing Gameplay HUD showing Mode objective, Mission progress, Steering switcher, Distance, Score, Speed, and Nitro.
 */
export function GameplayHUD({
  stats,
  steeringMode = 'tilt',
  onPauseToggle,
  onCameraCycle,
  onCycleSteeringMode,
  showTouchControls,
  onToggleTouchControls,
}) {
  const modeSpec = getGameModeById(stats.gameMode);
  const steerMeta = STEER_BADGE[steeringMode] || STEER_BADGE.tilt;

  let objectiveLabel = `${stats.missionProgress?.title || 'Mission'}`;
  let objectivePct = stats.missionProgress?.pct || 0;
  let objectiveDetail = `${stats.missionProgress?.current || 0}/${stats.missionProgress?.target || 0} ${stats.missionProgress?.unit || ''}`;

  if (stats.gameMode === 'race') {
    const target = modeSpec.targetDistanceMeters || 3000;
    objectivePct = Math.min(100, Math.round((stats.distanceMeters / target) * 100));
    objectiveLabel = `POS ${stats.racePos || 8}/8`;
    objectiveDetail = `${objectivePct}% · 3.00 km`;
  } else if (stats.gameMode === 'timetrial') {
    const target = modeSpec.targetDistanceMeters;
    objectivePct = Math.min(100, Math.round((stats.distanceMeters / target) * 100));
    objectiveLabel = `TIME LEFT: ${stats.timeTrialRemaining}s`;
    objectiveDetail = `${stats.distanceKm} / 2.50 km`;
  } else if (stats.gameMode === 'challenge') {
    const target = modeSpec.targetScore;
    objectivePct = Math.min(100, Math.round((stats.score / target) * 100));
    objectiveLabel = 'TARGET SCORE';
    objectiveDetail = `${stats.score.toLocaleString()} / ${target.toLocaleString()}`;
  } else if (stats.gameMode === 'freedrive') {
    objectiveLabel = 'FREE DRIVE · NO CRASH';
    objectivePct = 100;
    objectiveDetail = `${stats.elapsedSeconds}s`;
  }

  return (
    <>
      <div className="hud-top-bar">
        {/* Top Left Cluster */}
        <div className="hud-top-left">
          <div className="hud-action-row">
            <button
              type="button"
              className="hud-icon-btn"
              onClick={onPauseToggle}
              title="Pause (ESC)"
            >
              {stats.isPaused ? '▶' : '❚❚'}
            </button>

            <button
              type="button"
              className="hud-icon-btn hud-cam-btn"
              onClick={onCameraCycle}
              title="Switch Camera (C)"
            >
              <span>📷</span>
              <span className="hud-cam-label">{stats.cameraMode}</span>
            </button>

            <button
              type="button"
              className="hud-icon-btn hud-cam-btn"
              onClick={onCycleSteeringMode}
              title="Switch Steering Mode (Tilt / Arrows / Wheel)"
            >
              <span>{steerMeta.icon}</span>
              <span className="hud-cam-label">{steerMeta.label}</span>
            </button>

            <button
              type="button"
              className={`hud-icon-btn hud-touch-toggle ${showTouchControls ? 'active' : ''}`}
              onClick={onToggleTouchControls}
              title="Toggle On-Screen Controls"
            >
              🎮
            </button>

            <div className="hud-coin-pill">
              <span className="coin-dot">$</span>
              <span>{stats.coins.toLocaleString()}</span>
            </div>
          </div>

          <div className="hud-panel hud-dist-panel">
            <div className="hud-stat-row">
              <span className="hud-label">{modeSpec.icon} {modeSpec.shortName.toUpperCase()}</span>
              <span className="hud-value">{stats.distanceKm} <small>KM</small></span>
            </div>
            <div className="mission-progress-wrap">
              <div className="mission-header">
                <span>{objectiveLabel}</span>
                <span>{objectiveDetail}</span>
              </div>
              <div className="mission-bar-track">
                <div className="mission-bar-fill" style={{ width: `${objectivePct}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Top Right Cluster */}
        <div className="hud-top-right">
          <div className="hud-panel hud-score-panel">
            <div className="hud-stat-row">
              <span className="hud-label">SCORE</span>
              <span className="hud-value score-val">{stats.score.toLocaleString()}</span>
            </div>
            <div className="hud-speed-row">
              <span className={`speed-big ${stats.isNitroActive ? 'nitro-text' : ''}`}>
                {stats.speedKmh}
              </span>
              <div className="speed-unit-col">
                <span className="speed-unit">KM/H</span>
                <span className="fps-mini">{stats.fps} FPS</span>
              </div>
            </div>
            <div className="nitro-hud-row">
              <span className="hud-label">NITRO</span>
              <div className="nitro-bar-track">
                <div
                  className={`nitro-bar-fill ${stats.isNitroActive ? 'active' : ''}`}
                  style={{ width: `${stats.nitro}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {stats.countdownText && (
        <div
          className={`race-countdown-banner ${stats.countdownText === 'GO!' ? 'go' : ''}`}
          key={stats.countdownText}
        >
          {stats.countdownText}
        </div>
      )}

      {stats.bonusPopup && (
        <div className="hud-bonus-toast" key={stats.bonusPopup.id}>
          {stats.bonusPopup.text}
        </div>
      )}
    </>
  );
}
