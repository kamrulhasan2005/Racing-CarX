/**
 * Racing Gameplay HUD inspired by the reference screenshots:
 * Top-left: Pause, Camera, Coins, Distance & Mission Progress.
 * Top-right: Score, Speed (KM/H), Nitro Meter, FPS.
 * Center toast: Near Miss / Coin streak alert.
 */
export function GameplayHUD({
  stats,
  onPauseToggle,
  onCameraCycle,
  showTouchControls,
  onToggleTouchControls,
}) {
  const missionTargetMeters = 2000;
  const missionPct = Math.min(100, Math.round((stats.distanceMeters / missionTargetMeters) * 100));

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
              <span className="hud-label">DISTANCE</span>
              <span className="hud-value">{stats.distanceKm} <small>KM</small></span>
            </div>
            <div className="mission-progress-wrap">
              <div className="mission-header">
                <span>MISSION: 2.00 KM</span>
                <span>{missionPct}%</span>
              </div>
              <div className="mission-bar-track">
                <div className="mission-bar-fill" style={{ width: `${missionPct}%` }} />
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

      {stats.bonusPopup && (
        <div className="hud-bonus-toast" key={stats.bonusPopup.id}>
          {stats.bonusPopup.text}
        </div>
      )}
    </>
  );
}
