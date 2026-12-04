import { useState } from 'react';
import {
  PAINT_OPTIONS,
  RIM_COLOR_OPTIONS,
  RIM_DESIGN_OPTIONS,
  SPOILER_OPTIONS,
  UNDERGLOW_OPTIONS,
  WINDOW_TINT_OPTIONS,
} from './upgradeConfig';

/**
 * Live 3D vehicle customization panel: body paint, rim color/design, tint, spoiler, neon underglow.
 */
export function CustomizationPanel({ carSpec, customization, coins, isOwned, onApply }) {
  const [feedback, setFeedback] = useState('');

  const currentPaint = customization.paintColor || carSpec.defaultColor;
  const currentRimColor = customization.rimColor || '#cbd5e1';
  const currentRimDesign = customization.rimDesign || 'sport5';
  const currentTint = customization.windowTint ?? 0.92;
  const currentSpoiler = customization.spoilerStyle || carSpec.spoilerStyle;
  const currentGlow = customization.underglowColor || null;

  const triggerApply = (patch, cost) => {
    if (!isOwned) {
      setFeedback('Buy this car first to customize it!');
      return;
    }
    const result = onApply(carSpec.id, patch, cost);
    if (!result.ok && result.reason) {
      setFeedback(result.reason);
    } else {
      setFeedback('');
    }
  };

  return (
    <div className="custom-panel">
      <div className="panel-section-title">CAR CUSTOMIZATION</div>
      {!isOwned && (
        <div className="unlock-req-badge">Purchase this car to apply customizations</div>
      )}
      {feedback && <div className="buy-feedback">{feedback}</div>}

      {/* Body Paint */}
      <div className="custom-group">
        <div className="custom-label-row">
          <span>Body Paint</span>
          <small>Live 3D Preview</small>
        </div>
        <div className="swatch-row">
          {PAINT_OPTIONS.map((opt) => {
            const active = currentPaint.toLowerCase() === opt.color.toLowerCase();
            return (
              <button
                key={opt.color}
                type="button"
                className={`color-swatch-btn ${active ? 'active' : ''}`}
                style={{ backgroundColor: opt.color }}
                title={`${opt.label} (${opt.cost ? `$${opt.cost}` : 'Free'})`}
                disabled={!isOwned || active}
                onClick={() => triggerApply({ paintColor: opt.color }, active ? 0 : opt.cost)}
              />
            );
          })}
        </div>
      </div>

      {/* Rim Color */}
      <div className="custom-group">
        <div className="custom-label-row">
          <span>Wheel Color</span>
        </div>
        <div className="swatch-row">
          {RIM_COLOR_OPTIONS.map((opt) => {
            const active = currentRimColor.toLowerCase() === opt.color.toLowerCase();
            return (
              <button
                key={opt.color}
                type="button"
                className={`color-swatch-btn ${active ? 'active' : ''}`}
                style={{ backgroundColor: opt.color }}
                title={`${opt.label} (${opt.cost ? `$${opt.cost}` : 'Free'})`}
                disabled={!isOwned || active}
                onClick={() => triggerApply({ rimColor: opt.color }, active ? 0 : opt.cost)}
              />
            );
          })}
        </div>
      </div>

      {/* Rim Design */}
      <div className="custom-group">
        <div className="custom-label-row">
          <span>Rim Design</span>
        </div>
        <div className="chip-btn-row">
          {RIM_DESIGN_OPTIONS.map((opt) => {
            const active = currentRimDesign === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`opt-chip-btn ${active ? 'active' : ''}`}
                disabled={!isOwned || active || (!active && coins < opt.cost)}
                onClick={() => triggerApply({ rimDesign: opt.id }, opt.cost)}
              >
                {opt.label} {opt.cost > 0 && !active ? `($${opt.cost})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Window Tint */}
      <div className="custom-group">
        <div className="custom-label-row">
          <span>Window Tint</span>
        </div>
        <div className="chip-btn-row">
          {WINDOW_TINT_OPTIONS.map((opt) => {
            const active = Math.abs(currentTint - opt.value) < 0.05;
            return (
              <button
                key={opt.label}
                type="button"
                className={`opt-chip-btn ${active ? 'active' : ''}`}
                disabled={!isOwned || active || (!active && coins < opt.cost)}
                onClick={() => triggerApply({ windowTint: opt.value }, opt.cost)}
              >
                {opt.label} {opt.cost > 0 && !active ? `($${opt.cost})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Spoiler */}
      <div className="custom-group">
        <div className="custom-label-row">
          <span>Spoiler</span>
        </div>
        <div className="chip-btn-row">
          {SPOILER_OPTIONS.map((opt) => {
            const active = currentSpoiler === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`opt-chip-btn ${active ? 'active' : ''}`}
                disabled={!isOwned || active || (!active && coins < opt.cost)}
                onClick={() => triggerApply({ spoilerStyle: opt.id }, opt.cost)}
              >
                {opt.label} {opt.cost > 0 && !active ? `($${opt.cost})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Neon Underglow */}
      <div className="custom-group">
        <div className="custom-label-row">
          <span>Neon Underglow</span>
        </div>
        <div className="chip-btn-row">
          {UNDERGLOW_OPTIONS.map((opt) => {
            const active = currentGlow === opt.color;
            return (
              <button
                key={opt.label}
                type="button"
                className={`opt-chip-btn ${active ? 'active' : ''}`}
                disabled={!isOwned || active || (!active && coins < opt.cost)}
                onClick={() => triggerApply({ underglowColor: opt.color }, opt.cost)}
              >
                {opt.label} {opt.cost > 0 && !active ? `($${opt.cost})` : ''}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
