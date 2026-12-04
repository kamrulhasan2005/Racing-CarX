import { getCarById } from '../garage/carCatalog';
import { canClaimDailyReward, getLevelInfo } from '../storage/saveSystem';
import { getEffectiveCarStats } from '../upgrades/upgradeConfig';

/**
 * Premium racing Main Menu rendered over the live 3D background.
 */
export function MainMenu({
  saveData,
  onPlay,
  onOpenGarage,
  onOpenUpgrades,
  onOpenDailyRewards,
  onOpenStats,
  onOpenSettings,
}) {
  const levelInfo = getLevelInfo(saveData.xp);
  const selectedCar = getCarById(saveData.selectedCarId);
  const effectiveStats = getEffectiveCarStats(selectedCar, saveData.carUpgrades[selectedCar.id] || {});
  const rewardReady = canClaimDailyReward(saveData);
  const bestDistKm = (saveData.bestDistanceMeters / 1000).toFixed(2);

  return (
    <div className="main-menu-overlay">
      {/* Top Status Bar */}
      <header className="menu-top-bar">
        <div className="menu-brand-block">
          <span className="brand-logo-mark" />
          <div>
            <h1 className="menu-game-title">RACING-CARX</h1>
            <p className="menu-game-sub">3D ULTIMATE TRAFFIC RACER</p>
          </div>
        </div>

        <div className="menu-player-chips">
          <div className="menu-chip level-chip">
            <span className="chip-tag">LVL {levelInfo.level}</span>
            <div className="xp-mini-track">
              <div className="xp-mini-fill" style={{ width: `${levelInfo.progressPct}%` }} />
            </div>
          </div>

          <div className="menu-chip">
            <span className="chip-label">BEST</span>
            <span className="chip-val">{bestDistKm} km</span>
          </div>

          <div className="menu-chip">
            <span className="chip-label">SCORE</span>
            <span className="chip-val">{saveData.totalScore.toLocaleString()}</span>
          </div>

          <div className="menu-chip coin-chip">
            <span className="coin-dot">$</span>
            <span>{saveData.coins.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* Center Content: Selected Car Card + Navigation */}
      <div className="menu-center-grid">
        <section className="menu-car-card">
          <div className="car-card-kicker">SELECTED VEHICLE · {selectedCar.category}</div>
          <h2 className="car-card-name">{selectedCar.name}</h2>

          <div className="car-stat-bars">
            <div className="stat-bar-row">
              <span>TOP SPEED</span>
              <div className="stat-track">
                <div
                  className="stat-fill"
                  style={{ width: `${Math.min(100, Math.round((effectiveStats.topSpeed / 400) * 100))}%` }}
                />
              </div>
              <strong>{effectiveStats.topSpeed}</strong>
            </div>

            <div className="stat-bar-row">
              <span>ACCEL</span>
              <div className="stat-track">
                <div className="stat-fill" style={{ width: `${effectiveStats.acceleration}%` }} />
              </div>
              <strong>{effectiveStats.acceleration}</strong>
            </div>

            <div className="stat-bar-row">
              <span>HANDLING</span>
              <div className="stat-track">
                <div className="stat-fill" style={{ width: `${effectiveStats.handling}%` }} />
              </div>
              <strong>{effectiveStats.handling}</strong>
            </div>

            <div className="stat-bar-row">
              <span>BRAKING</span>
              <div className="stat-track">
                <div className="stat-fill" style={{ width: `${effectiveStats.braking}%` }} />
              </div>
              <strong>{effectiveStats.braking}</strong>
            </div>
          </div>
        </section>

        <nav className="menu-actions-panel">
          <button type="button" className="menu-play-btn" onClick={onPlay}>
            <span>PLAY RACE</span>
            <small>Endless Highway · Traffic Rush</small>
          </button>

          <div className="menu-secondary-grid menu-four-grid">
            <button type="button" className="menu-tile-btn" onClick={onOpenGarage}>
              <span className="tile-icon">🏎️</span>
              <span className="tile-title">Garage</span>
              <span className="tile-sub">{saveData.ownedCarIds.length}/10 Cars</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenUpgrades}>
              <span className="tile-icon">🔧</span>
              <span className="tile-title">Car Upgrade</span>
              <span className="tile-sub">Tune & Paint</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenDailyRewards}>
              {rewardReady && <span className="notify-dot" />}
              <span className="tile-icon">🎁</span>
              <span className="tile-title">Daily Rewards</span>
              <span className="tile-sub">{rewardReady ? 'Claim Today!' : 'Claimed'}</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenStats}>
              <span className="tile-icon">📊</span>
              <span className="tile-title">Statistics</span>
              <span className="tile-sub">{saveData.totalRaces} Races</span>
            </button>

            <button type="button" className="menu-tile-btn menu-tile-wide" onClick={onOpenSettings}>
              <span className="tile-icon">⚙️</span>
              <span className="tile-title">Settings ({saveData.settings.graphics.toUpperCase()} GFX)</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
