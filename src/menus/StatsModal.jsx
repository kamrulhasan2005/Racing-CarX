import { getLevelInfo } from '../storage/saveSystem';

export function StatsModal({ saveData, onClose }) {
  const levelInfo = getLevelInfo(saveData.xp);

  const items = [
    { label: 'PLAYER LEVEL', value: `Level ${levelInfo.level}` },
    { label: 'TOTAL XP', value: `${saveData.xp.toLocaleString()} XP` },
    { label: 'TOTAL COINS', value: `$${saveData.coins.toLocaleString()}` },
    { label: 'BEST DISTANCE', value: `${(saveData.bestDistanceMeters / 1000).toFixed(2)} km` },
    { label: 'TOTAL DISTANCE', value: `${(saveData.totalDistanceMeters / 1000).toFixed(2)} km` },
    { label: 'TOTAL SCORE', value: saveData.totalScore.toLocaleString() },
    { label: 'TOP SPEED', value: `${saveData.topSpeedKmh} km/h` },
    { label: 'NEAR MISSES', value: saveData.totalNearMisses.toLocaleString() },
    { label: 'RACES COMPLETED', value: saveData.totalRaces.toLocaleString() },
  ];

  return (
    <div className="pause-backdrop">
      <div className="menu-modal wide-modal">
        <div className="modal-header-row">
          <h2>Driver Statistics</h2>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="stats-grid">
          {items.map((item) => (
            <div key={item.label} className="gameover-stat">
              <span className="go-label">{item.label}</span>
              <span className="go-value">{item.value}</span>
            </div>
          ))}
        </div>

        <div className="modal-footer-actions">
          <button type="button" className="btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
