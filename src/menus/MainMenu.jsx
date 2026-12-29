import { getCarById } from '../garage/carCatalog';
import { canClaimDailyReward, getLevelInfo } from '../storage/saveSystem';
import { getEffectiveCarStats } from '../upgrades/upgradeConfig';
import {
  ENVIRONMENTS,
  getEnvironmentById,
  TIME_VARIATIONS,
} from '../game/EnvironmentManager';
import { GAME_MODES, getGameModeById } from '../game/gameModes';
import { MISSIONS } from '../missions/missionsData';
import { APP_VERSION, forceRefreshApp } from '../version';

/**
 * Scrollable, mobile-first Main Menu with prominent central/top PLAY button.
 */
export function MainMenu({
  saveData,
  isInstalledApp,
  onInstallApp,
  onPlay,
  onOpenOnline,
  onOpenGarage,
  onOpenUpgrades,
  onOpenMissions,
  onOpenDailyRewards,
  onOpenStats,
  onOpenSettings,
  onSelectEnvironment,
  onSelectTimeOfDay,
  onSelectWeather,
  onSelectGameMode,
}) {
  const levelInfo = getLevelInfo(saveData.xp);
  const selectedCar = getCarById(saveData.selectedCarId);
  const effectiveStats = getEffectiveCarStats(selectedCar, saveData.carUpgrades[selectedCar.id] || {});
  const rewardReady = canClaimDailyReward(saveData);
  const bestDistKm = (saveData.bestDistanceMeters / 1000).toFixed(2);
  const activeEnv = getEnvironmentById(saveData.selectedEnvironmentId);
  const activeMode = getGameModeById(saveData.selectedGameMode);
  const completedCount = (saveData.completedMissionIds || []).length;

  return (
    <div className="main-menu-overlay">
      {/* Top Status Bar */}
      <header className="menu-top-bar">
        <div className="menu-brand-block">
          <img src="/icon-192.png" alt="Racing-CarX Logo" className="menu-app-logo" />
          <div>
            <h1 className="menu-game-title">RACING-CARX</h1>
            <p className="menu-game-sub">3D CIRCUIT RACING · v{APP_VERSION}</p>
          </div>
        </div>

        <div className="menu-player-chips">
          <button
            type="button"
            className="menu-chip version-chip"
            title="Check & Refresh Latest Update"
            onClick={() => forceRefreshApp()}
          >
            <span>↻</span>
            <span>v{APP_VERSION}</span>
          </button>
          {!isInstalledApp && (
            <button type="button" className="install-app-btn" onClick={onInstallApp}>
              📲 Install App
            </button>
          )}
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

      {/* Center Content: PLAY & Mode Actions positioned high/middle for instant access */}
      <div className="menu-center-grid">
        <nav className="menu-actions-panel">
          <button type="button" className="menu-play-btn" onClick={onPlay}>
            <div className="play-btn-row">
              <span>▶ PLAY {activeMode.shortName.toUpperCase()}</span>
              <span className="play-env-pill">{activeEnv.icon} {activeEnv.name.split(' ')[0]}</span>
            </div>
            <small>{selectedCar.name} · {saveData.selectedTimeOfDay === 'day' ? 'Daylight' : 'Evening Sunset'}</small>
          </button>

          <button type="button" className="menu-online-btn" onClick={onOpenOnline}>
            <div className="play-btn-row">
              <span>🌐 ONLINE RACE (FRIENDS)</span>
              <span className="play-env-pill">ROOM #</span>
            </div>
            <small>Host gets a 6-digit number · Friends type number to join & race live</small>
          </button>

          <div className="menu-secondary-grid menu-three-grid">
            <button type="button" className="menu-tile-btn" onClick={onOpenGarage}>
              <span className="tile-icon">🏎️</span>
              <span className="tile-title">Garage</span>
              <span className="tile-sub">{saveData.ownedCarIds.length}/10 Cars</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenUpgrades}>
              <span className="tile-icon">🔧</span>
              <span className="tile-title">Upgrade</span>
              <span className="tile-sub">Tune & Paint</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenMissions}>
              <span className="tile-icon">🎯</span>
              <span className="tile-title">Missions</span>
              <span className="tile-sub">{completedCount}/{MISSIONS.length} Done</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenDailyRewards}>
              {rewardReady && <span className="notify-dot" />}
              <span className="tile-icon">🎁</span>
              <span className="tile-title">Rewards</span>
              <span className="tile-sub">{rewardReady ? 'Claim!' : 'Claimed'}</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenStats}>
              <span className="tile-icon">📊</span>
              <span className="tile-title">Stats</span>
              <span className="tile-sub">{saveData.totalRaces} Races</span>
            </button>

            <button type="button" className="menu-tile-btn" onClick={onOpenSettings}>
              <span className="tile-icon">⚙️</span>
              <span className="tile-title">Settings</span>
              <span className="tile-sub">{saveData.settings.graphics.toUpperCase()}</span>
            </button>
          </div>

          {/* Game Mode Selector */}
          <div className="env-selector-card">
            <div className="env-selector-head">
              <div>
                <span className="env-kicker">GAME MODE</span>
                <div className="env-active-name">{activeMode.icon} {activeMode.name}</div>
              </div>
              <small className="mode-desc-mini">{activeMode.desc}</small>
            </div>

            <div className="env-chips-row mode-chips-row">
              {GAME_MODES.map((m) => {
                const active = saveData.selectedGameMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`env-chip-btn ${active ? 'active' : ''}`}
                    title={m.desc}
                    onClick={() => onSelectGameMode(m.id)}
                  >
                    <span>{m.icon}</span>
                    <span>{m.shortName}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Environment & Time of Day Selector */}
          <div className="env-selector-card">
            <div className="env-selector-head">
              <div>
                <span className="env-kicker">HIGHWAY WORLD</span>
                <div className="env-active-name">{activeEnv.icon} {activeEnv.name}</div>
              </div>

              <div className="time-toggle-pill">
                {TIME_VARIATIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`time-btn ${saveData.selectedTimeOfDay === t.id ? 'active' : ''}`}
                    onClick={() => onSelectTimeOfDay(t.id)}
                  >
                    {t.icon} {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`time-btn ${(saveData.selectedWeather || 'clear') === 'rain' ? 'active' : ''}`}
                  onClick={() =>
                    onSelectWeather?.(
                      (saveData.selectedWeather || 'clear') === 'rain' ? 'clear' : 'rain'
                    )
                  }
                >
                  {(saveData.selectedWeather || 'clear') === 'rain' ? '🌧️ Rain' : '☁️ Clear'}
                </button>
              </div>
            </div>

            <div className="env-chips-row">
              {ENVIRONMENTS.map((env) => {
                const active = saveData.selectedEnvironmentId === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    className={`env-chip-btn ${active ? 'active' : ''}`}
                    title={env.subtitle}
                    onClick={() => onSelectEnvironment(env.id)}
                  >
                    <span>{env.icon}</span>
                    <span>{env.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <section className="menu-car-card">
          <div className="menu-banner-wrap">
            <img src="/logo-banner.jpg" alt="Racing-CarX" className="menu-hero-banner" />
          </div>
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
      </div>
    </div>
  );
}
