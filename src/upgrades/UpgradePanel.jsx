import { useState } from 'react';
import {
  getEffectiveCarStats,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  UPGRADE_CATEGORIES,
} from './upgradeConfig';

/**
 * Functional 4-part Vehicle Upgrade Panel showing before-and-after stats.
 */
export function UpgradePanel({ carSpec, upgrades, coins, isOwned, onUpgrade }) {
  const [hoveredPart, setHoveredPart] = useState(null);
  const [feedback, setFeedback] = useState('');

  const currentStats = getEffectiveCarStats(carSpec, upgrades);
  const previewUpgrades = hoveredPart
    ? { ...upgrades, [hoveredPart]: Math.min(MAX_UPGRADE_LEVEL, (upgrades[hoveredPart] || 0) + 1) }
    : upgrades;
  const nextStats = getEffectiveCarStats(carSpec, previewUpgrades);

  const handleUpgradeClick = (partKey) => {
    const res = onUpgrade(carSpec.id, partKey);
    if (!res.ok && res.reason) {
      setFeedback(res.reason);
    } else {
      setFeedback('');
    }
  };

  return (
    <div className="upgrade-panel">
      <div className="panel-section-title">PERFORMANCE UPGRADES</div>
      {!isOwned && (
        <div className="unlock-req-badge">Purchase this car to upgrade its parts</div>
      )}
      {feedback && <div className="buy-feedback">{feedback}</div>}

      {/* Before / After Stat Preview */}
      <div className="before-after-box">
        <div className="ba-row">
          <span>TOP SPEED</span>
          <strong>
            {currentStats.topSpeed}
            {nextStats.topSpeed > currentStats.topSpeed && (
              <em className="stat-delta"> → {nextStats.topSpeed} km/h</em>
            )}
          </strong>
        </div>
        <div className="ba-row">
          <span>ACCEL</span>
          <strong>
            {currentStats.acceleration}
            {nextStats.acceleration > currentStats.acceleration && (
              <em className="stat-delta"> → {nextStats.acceleration}</em>
            )}
          </strong>
        </div>
        <div className="ba-row">
          <span>HANDLING</span>
          <strong>
            {currentStats.handling}
            {nextStats.handling > currentStats.handling && (
              <em className="stat-delta"> → {nextStats.handling}</em>
            )}
          </strong>
        </div>
        <div className="ba-row">
          <span>BRAKING</span>
          <strong>
            {currentStats.braking}
            {nextStats.braking > currentStats.braking && (
              <em className="stat-delta"> → {nextStats.braking}</em>
            )}
          </strong>
        </div>
      </div>

      {/* 4 Upgrade Rows */}
      <div className="upgrade-rows">
        {UPGRADE_CATEGORIES.map((cat) => {
          const level = upgrades[cat.key] || 0;
          const cost = getUpgradeCost(cat, level);
          const isMax = cost === null;
          const canBuy = isOwned && !isMax && coins >= cost;

          return (
            <div
              key={cat.key}
              className="upgrade-item-card"
              onMouseEnter={() => setHoveredPart(cat.key)}
              onMouseLeave={() => setHoveredPart(null)}
            >
              <div className="upgrade-item-head">
                <div>
                  <div className="upgrade-name">{cat.label}</div>
                  <div className="upgrade-desc">{cat.desc}</div>
                </div>
                <span className="upgrade-lvl-badge">
                  LVL {level}/{MAX_UPGRADE_LEVEL}
                </span>
              </div>

              <div className="upgrade-pips-row">
                <div className="upgrade-pips">
                  {Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => (
                    <span key={i} className={`pip ${i < level ? 'filled' : ''}`} />
                  ))}
                </div>

                <button
                  type="button"
                  className="upgrade-buy-btn"
                  disabled={!canBuy}
                  onClick={() => handleUpgradeClick(cat.key)}
                >
                  {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
