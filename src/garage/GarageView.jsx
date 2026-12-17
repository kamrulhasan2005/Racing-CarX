import { useEffect, useRef, useState } from 'react';
import { CAR_CATALOG } from './carCatalog';
import { getLevelInfo } from '../storage/saveSystem';
import { getEffectiveCarStats } from '../upgrades/upgradeConfig';
import { CustomizationPanel } from '../upgrades/CustomizationPanel';
import { UpgradePanel } from '../upgrades/UpgradePanel';

/**
 * Interactive 3D Car Garage with Overview, Customize, and Upgrade tabs.
 */
export function GarageView({
  saveData,
  initialTab = 'overview',
  onPreviewCar,
  onSelectCar,
  onBuyCar,
  onUpgradePart,
  onApplyCustomization,
  onBack,
  onDragStart,
  onDragMove,
  onDragEnd,
}) {
  const initialIndex = Math.max(
    0,
    CAR_CATALOG.findIndex((c) => c.id === saveData.selectedCarId)
  );
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [activeTab, setActiveTab] = useState(initialTab); // 'overview' | 'customize' | 'upgrade'
  const [buyFeedback, setBuyFeedback] = useState('');
  const lastPointerRef = useRef(null);

  const activeCar = CAR_CATALOG[activeIndex];
  const isOwned = saveData.ownedCarIds.includes(activeCar.id);
  const isSelected = saveData.selectedCarId === activeCar.id;
  const { level } = getLevelInfo(saveData.xp);
  const levelLocked = !isOwned && level < activeCar.unlockLevel;
  const canAfford = saveData.coins >= activeCar.price;
  const carUpgrades = saveData.carUpgrades[activeCar.id] || {};
  const carCustom = saveData.carCustomizations[activeCar.id] || {};
  const effectiveStats = getEffectiveCarStats(activeCar, carUpgrades);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    onPreviewCar(activeCar, carCustom);
    setBuyFeedback('');
  }, [activeCar, carCustom, onPreviewCar]);

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + CAR_CATALOG.length) % CAR_CATALOG.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % CAR_CATALOG.length);
  };

  const handlePurchase = () => {
    const result = onBuyCar(activeCar);
    if (!result.ok && result.reason) {
      setBuyFeedback(result.reason);
    }
  };

  return (
    <div
      className="garage-overlay"
      onPointerDown={(e) => {
        if (
          e.target.closest('button, input, select, a, label') ||
          e.target.closest('.garage-carousel') ||
          e.target.closest('.garage-side-drawer') ||
          e.target.closest('.garage-stats-card') ||
          e.target.closest('.garage-action-card') ||
          e.target.closest('.garage-top-bar')
        ) {
          return;
        }
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        onDragStart();
      }}
      onPointerMove={(e) => {
        if (!lastPointerRef.current) return;
        const dx = e.clientX - lastPointerRef.current.x;
        const dy = e.clientY - lastPointerRef.current.y;
        lastPointerRef.current = { x: e.clientX, y: e.clientY };
        onDragMove(dx, dy);
      }}
      onPointerUp={() => {
        if (lastPointerRef.current) {
          lastPointerRef.current = null;
          onDragEnd();
        }
      }}
      onPointerCancel={() => {
        lastPointerRef.current = null;
        onDragEnd();
      }}
    >
      {/* Top Header */}
      <header className="garage-top-bar">
        <button type="button" className="hud-icon-btn garage-back-btn" onClick={onBack}>
          ← Back
        </button>

        <div className="garage-tabs-pill">
          <button
            type="button"
            className={`garage-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            className={`garage-tab-btn ${activeTab === 'customize' ? 'active' : ''}`}
            onClick={() => setActiveTab('customize')}
          >
            Customize
          </button>
          <button
            type="button"
            className={`garage-tab-btn ${activeTab === 'upgrade' ? 'active' : ''}`}
            onClick={() => setActiveTab('upgrade')}
          >
            Upgrade
          </button>
        </div>

        <div className="garage-top-chips">
          <div className="menu-chip">
            <span className="chip-tag">LVL {level}</span>
          </div>
          <div className="menu-chip coin-chip">
            <span className="coin-dot">$</span>
            <span>{saveData.coins.toLocaleString()}</span>
          </div>
        </div>
      </header>

      {/* Middle Row */}
      <div className="garage-middle-row">
        <div className="garage-stats-card">
          <div className="garage-kicker">{activeCar.category}</div>
          <h3 className="garage-car-heading">{activeCar.name}</h3>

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

          <div className="garage-quick-actions">
            {isOwned ? (
              <button
                type="button"
                className={`btn-primary ${isSelected ? 'selected-car-btn' : ''}`}
                disabled={isSelected}
                onClick={() => onSelectCar(activeCar.id)}
              >
                {isSelected ? '✓ Selected for Race' : 'Select Car'}
              </button>
            ) : (
              <>
                <div className="price-tag-row">
                  <span>PRICE</span>
                  <strong>${activeCar.price.toLocaleString()}</strong>
                </div>
                {levelLocked && (
                  <div className="unlock-req-badge">Requires Level {activeCar.unlockLevel}</div>
                )}
                <button
                  type="button"
                  className="btn-primary"
                  disabled={levelLocked || !canAfford}
                  onClick={handlePurchase}
                >
                  {levelLocked
                    ? `Locked (Lvl ${activeCar.unlockLevel})`
                    : canAfford
                    ? `Buy Car ($${activeCar.price.toLocaleString()})`
                    : 'Not Enough Coins'}
                </button>
                {buyFeedback && <div className="buy-feedback">{buyFeedback}</div>}
              </>
            )}
          </div>
        </div>

        <div className="garage-arrows-center">
          <button type="button" className="garage-arrow-btn" onClick={handlePrev} aria-label="Previous Car">
            ◀
          </button>
          <span className="garage-drag-hint">Drag to Rotate 360°</span>
          <button type="button" className="garage-arrow-btn" onClick={handleNext} aria-label="Next Car">
            ▶
          </button>
        </div>

        {/* Right Side Drawer for Customize or Upgrade */}
        {activeTab === 'customize' && (
          <div className="garage-side-drawer">
            <CustomizationPanel
              carSpec={activeCar}
              customization={carCustom}
              coins={saveData.coins}
              isOwned={isOwned}
              onApply={onApplyCustomization}
            />
          </div>
        )}

        {activeTab === 'upgrade' && (
          <div className="garage-side-drawer">
            <UpgradePanel
              carSpec={activeCar}
              upgrades={carUpgrades}
              coins={saveData.coins}
              isOwned={isOwned}
              onUpgrade={onUpgradePart}
            />
          </div>
        )}
      </div>

      {/* Bottom Carousel of all 10 vehicles */}
      <div className="garage-carousel">
        {CAR_CATALOG.map((car, idx) => {
          const owned = saveData.ownedCarIds.includes(car.id);
          const selected = saveData.selectedCarId === car.id;
          return (
            <button
              key={car.id}
              type="button"
              className={`garage-car-tile ${idx === activeIndex ? 'active' : ''} ${selected ? 'selected' : ''}`}
              onClick={() => setActiveIndex(idx)}
            >
              <span
                className="car-swatch-dot"
                style={{ backgroundColor: saveData.carCustomizations[car.id]?.paintColor || car.defaultColor }}
              />
              <div className="car-tile-meta">
                <span className="car-tile-cat">{car.category}</span>
                <span className="car-tile-name">{car.name}</span>
                <span className="car-tile-price">
                  {selected ? 'SELECTED' : owned ? 'OWNED' : `$${car.price.toLocaleString()}`}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
