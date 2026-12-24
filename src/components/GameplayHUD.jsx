import { getGameModeById } from '../game/gameModes';
import { MiniMap } from './MiniMap';

const STEER_BADGE = {
  tilt: { icon: '📱', label: 'TILT' },
  buttons: { icon: '◀▶', label: 'ARROWS' },
  wheel: { icon: '🎡', label: 'WHEEL' },
};

export function formatRaceTime(ms = 0) {
  const safeMs = Math.max(0, Math.floor(ms));
  const mins = Math.floor(safeMs / 60000);
  const secs = Math.floor((safeMs % 60000) / 1000);
  const remMs = safeMs % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(remMs).padStart(3, '0')}`;
}

/**
 * Arcade Racing HUD inspired by Asphalt racing layouts:
 * Top-left Position/Distance/Mini-Map, Top-center Speedometer + Nitro Bar + Turn Warning,
 * Top-right Lap counter, millisecond Race Timer, Coins/Score, and Camera/Steering controls.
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
  const isRace = stats.gameMode === 'race';

  let objectiveLabel = `${stats.missionProgress?.title || 'Mission'}`;
  let objectivePct = stats.missionProgress?.pct || 0;
  let objectiveDetail = `${stats.missionProgress?.current || 0}/${stats.missionProgress?.target || 0} ${stats.missionProgress?.unit || ''}`;

  if (isRace) {
    const totalRacers = stats.raceTotalRacers || 6;
    const totalLaps = stats.totalLaps || 2;
    const targetDist = (stats.trackLength || 1800) * totalLaps;
    objectivePct = Math.min(100, Math.round((stats.distanceMeters / targetDist) * 100));
    objectiveLabel = stats.isOnline
      ? `🌐 #${stats.onlineRoomCode} · POS ${stats.racePos || 1}/${totalRacers}`
      : `POS ${stats.racePos || 6}/${totalRacers}`;
    objectiveDetail = `LAP ${stats.currentLap || 1}/${totalLaps}`;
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
    objectiveLabel = 'FREE DRIVE · CIRCUIT';
    objectivePct = 100;
    objectiveDetail = `${stats.elapsedSeconds}s`;
  }

  return (
    <>
      {stats.crashFlash && <div className="crash-impact-vignette" />}

      <div className="hud-top-bar">
        {/* Top Left Cluster: Controls + Pos/Dist + Live Circuit Mini-Map */}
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
          </div>

          <div className="hud-left-telemetry">
            <MiniMap minimap={stats.minimap} />

            <div className="hud-panel hud-dist-panel">
              {isRace ? (
                <div className="hud-race-pos-row">
                  <div className="hud-pos-badge">
                    <span className="hud-label">POS.</span>
                    <strong className="hud-pos-val">
                      {stats.racePos || 6}<small>/{stats.raceTotalRacers || 6}</small>
                    </strong>
                  </div>
                  <div className="hud-pos-badge">
                    <span className="hud-label">DISTANCE</span>
                    <strong className="hud-dist-val">{stats.distanceMeters} m</strong>
                  </div>
                </div>
              ) : (
                <div className="hud-stat-row">
                  <span className="hud-label">{modeSpec.icon} {modeSpec.shortName.toUpperCase()}</span>
                  <span className="hud-value">{stats.distanceKm} <small>KM</small></span>
                </div>
              )}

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
        </div>

        {/* Top Center Cluster: Arcade Speedometer + Nitro Arc Bar + Turn Warning */}
        <div className="hud-top-center">
          <div className="hud-center-speed-card">
            <div className="hud-speed-row center-speed-row">
              <span className={`speed-big ${stats.isNitroActive ? 'nitro-text' : ''}`}>
                {stats.speedKmh}
              </span>
              <div className="speed-unit-col">
                <span className="speed-unit">km/h</span>
                <span className="fps-mini">{stats.fps} FPS</span>
              </div>
            </div>
            <div className="nitro-bar-track center-nitro-track">
              <div
                className={`nitro-bar-fill ${stats.isNitroActive ? 'active' : ''}`}
                style={{ width: `${stats.nitro}%` }}
              />
            </div>
            <div className="damage-hud-row">
              <span className="dmg-label">DMG</span>
              <div className="dmg-bar-track">
                <div
                  className={`dmg-bar-fill ${
                    (stats.damageLevel || 0) >= 75
                      ? 'critical'
                      : (stats.damageLevel || 0) >= 40
                      ? 'warn'
                      : ''
                  }`}
                  style={{ width: `${Math.min(100, stats.damageLevel || 0)}%` }}
                />
              </div>
              <span className="dmg-pct">{stats.damageLevel || 0}%</span>
            </div>
            {stats.isFlipped ? (
              <div className="drift-badge flipped-badge">FLIPPED · RECOVERING</div>
            ) : (
              stats.isDrifting && <div className="drift-badge">DRIFT +N₂O</div>
            )}
          </div>

          {stats.turnWarning && (
            <div className={`turn-warning-pill ${stats.turnWarning.severity}`}>
              <span>{stats.turnWarning.dir < 0 ? '◀◀' : '▶▶'}</span>
              <span>
                {stats.turnWarning.severity === 'hairpin' ? 'HAIRPIN' : 'SHARP TURN'}{' '}
                {stats.turnWarning.dist}m
              </span>
            </div>
          )}
        </div>

        {/* Top Right Cluster: Lap, Timer, Coins, Score, Camera */}
        <div className="hud-top-right">
          <div className="hud-right-actions">
            <div className="hud-coin-pill">
              <span className="coin-dot">$</span>
              <span>{stats.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              className="hud-icon-btn hud-cam-btn"
              onClick={onCameraCycle}
              title="Switch Camera (C)"
            >
              <span>📷</span>
              <span className="hud-cam-label">{stats.cameraMode}</span>
            </button>
          </div>

          <div className="hud-panel hud-score-panel">
            <div className="hud-stat-row">
              <span className="hud-label">LAP</span>
              <span className="hud-value">
                {stats.currentLap || 1}
                <small>/{stats.totalLaps || 1}</small>
              </span>
            </div>
            <div className="hud-timer-row">
              <span className="hud-label">TIME</span>
              <span className="hud-timer-val">{formatRaceTime(stats.elapsedMs || 0)}</span>
            </div>
            <div className="hud-stat-row">
              <span className="hud-label">SCORE</span>
              <span className="hud-value score-val">{stats.score.toLocaleString()}</span>
            </div>
          </div>

          {stats.isAirborne && (
            <div className="hud-air-stunt-stack">
              <div className="hud-stunt-pill">
                <span>AIR TIME:</span>
                <strong>{(stats.airTime || 0).toFixed(2)} s</strong>
              </div>
              {stats.barrelRolls > 0 && (
                <div className="hud-stunt-pill roll">
                  <span>BARREL ROLL</span>
                  <strong>×{stats.barrelRolls}</strong>
                </div>
              )}
            </div>
          )}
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
