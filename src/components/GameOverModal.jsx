import { formatRaceTime } from './GameplayHUD';

/**
 * Race End / Results Modal showing Final Position, Total Race Time, Best Lap Time,
 * Coins, XP Earned, Retry, Next Race, Garage, and Main Menu actions.
 */
export function GameOverModal({
  stats,
  lastXpEarned,
  onRetry,
  onNextRace,
  onOpenGarage,
  onMainMenu,
}) {
  const isVictory = stats.runResultType === 'victory';
  const isTimeUp = stats.runResultType === 'timeup';
  const isRaceVictory = stats.gameMode === 'race' && isVictory;

  const posLabels = { 1: '1ST PLACE', 2: '2ND PLACE', 3: '3RD PLACE' };
  const badgeText = isRaceVictory
    ? posLabels[stats.racePos] || `FINISHED ${stats.racePos}/6`
    : isVictory
    ? 'OBJECTIVE COMPLETE'
    : isTimeUp
    ? 'TIME EXPIRED'
    : 'CRASH DETECTED';
  const titleText = isRaceVictory
    ? stats.racePos === 1
      ? 'Champion!'
      : `Finished #${stats.racePos} / 6`
    : isVictory
    ? 'Victory!'
    : isTimeUp
    ? 'Time Up!'
    : 'Race Over';

  const xpEarned =
    lastXpEarned ?? Math.max(15, Math.round(stats.distanceMeters * 0.08 + stats.nearMisses * 20));
  const bestDistanceKm = (stats.bestDistanceMeters / 1000).toFixed(2);
  const totalTimeStr = formatRaceTime(stats.elapsedMs || (stats.elapsedSeconds || 0) * 1000);
  const bestLapStr =
    typeof stats.bestLapSeconds === 'number'
      ? formatRaceTime(stats.bestLapSeconds * 1000)
      : totalTimeStr;

  return (
    <div className="pause-backdrop">
      <div className={`gameover-modal ${isVictory ? 'victory' : ''}`}>
        <div className={`gameover-badge ${isVictory ? 'victory' : ''}`}>{badgeText}</div>
        <h2>{titleText}</h2>
        {stats.trackName && <p className="gameover-track-sub">{stats.trackName}</p>}

        <div className="gameover-grid">
          {stats.gameMode === 'race' ? (
            <>
              <div className="gameover-stat">
                <span className="go-label">FINAL POSITION</span>
                <span className="go-value cyan">#{stats.racePos || 6} / 6</span>
              </div>
              <div className="gameover-stat">
                <span className="go-label">TOTAL RACE TIME</span>
                <span className="go-value">{totalTimeStr}</span>
              </div>
              <div className="gameover-stat">
                <span className="go-label">BEST LAP TIME</span>
                <span className="go-value">{bestLapStr}</span>
              </div>
              <div className="gameover-stat">
                <span className="go-label">TOP SPEED</span>
                <span className="go-value">{stats.maxSpeedKmh} km/h</span>
              </div>
            </>
          ) : (
            <>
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
                <span className="go-label">BEST DISTANCE</span>
                <span className="go-value">{bestDistanceKm} km</span>
              </div>
            </>
          )}

          <div className="gameover-stat">
            <span className="go-label">COINS EARNED</span>
            <span className="go-value gold">+{stats.runCoins.toLocaleString()}</span>
          </div>
          <div className="gameover-stat">
            <span className="go-label">NEAR MISSES</span>
            <span className="go-value cyan">{stats.nearMisses}</span>
          </div>
        </div>

        <div className="xp-earned-strip">
          <span>XP Earned:</span>
          <strong>+{xpEarned} XP</strong>
        </div>

        <div className="pause-actions">
          {stats.gameMode === 'race' && onNextRace && (
            <button type="button" className="btn-primary" onClick={onNextRace}>
              Next Race →
            </button>
          )}
          <button
            type="button"
            className={stats.gameMode === 'race' ? 'btn-secondary' : 'btn-primary'}
            onClick={onRetry}
          >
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
