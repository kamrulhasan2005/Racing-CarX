/**
 * Game Over screen displayed on traffic collision with full run summary and instant retry.
 */
export function GameOverModal({ stats, lastXpEarned, onRetry, onOpenGarage, onMainMenu }) {
  const xpEarned =
    lastXpEarned ?? Math.max(15, Math.round(stats.distanceMeters * 0.08 + stats.nearMisses * 20));
  const bestDistanceKm = (stats.bestDistanceMeters / 1000).toFixed(2);

  return (
    <div className="pause-backdrop">
      <div className="gameover-modal">
        <div className="gameover-badge">CRASH DETECTED</div>
        <h2>Race Over</h2>

        <div className="gameover-grid">
          <div className="gameover-stat">
            <span className="go-label">DISTANCE</span>
            <span className="go-value">{stats.distanceKm} km</span>
          </div>
          <div className="gameover-stat">
            <span className="go-label">FINAL SCORE</span>
            <span className="go-value gold">{stats.score.toLocaleString()}</span>
          </div>
          <div className="gameover-stat">
            <span className="go-label">TOP SPEED</span>
            <span className="go-value">{stats.maxSpeedKmh} km/h</span>
          </div>
          <div className="gameover-stat">
            <span className="go-label">COINS EARNED</span>
            <span className="go-value gold">+{stats.runCoins.toLocaleString()}</span>
          </div>
          <div className="gameover-stat">
            <span className="go-label">NEAR MISSES</span>
            <span className="go-value cyan">{stats.nearMisses}</span>
          </div>
          <div className="gameover-stat">
            <span className="go-label">BEST DISTANCE</span>
            <span className="go-value">{bestDistanceKm} km</span>
          </div>
        </div>

        <div className="xp-earned-strip">
          <span>XP Earned:</span>
          <strong>+{xpEarned} XP</strong>
        </div>

        <div className="pause-actions">
          <button type="button" className="btn-primary" onClick={onRetry}>
            Retry Race (R)
          </button>
          <button type="button" className="btn-secondary" onClick={onOpenGarage}>
            Open 3D Garage
          </button>
          <button type="button" className="btn-secondary" onClick={onMainMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
