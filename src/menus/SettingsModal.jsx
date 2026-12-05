import { useState } from 'react';

const STEERING_OPTIONS = [
  { id: 'tilt', label: 'Tilt (Default)' },
  { id: 'buttons', label: '< > Arrows' },
  { id: 'wheel', label: 'Wheel' },
];

export function SettingsModal({ settings, onUpdateSettings, onResetSave, onClose }) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="pause-backdrop">
      <div className="menu-modal">
        <div className="modal-header-row">
          <h2>Settings</h2>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="settings-list">
          <div className="setting-row">
            <div>
              <div className="setting-title">Steering Control</div>
              <div className="setting-desc">Tilt phone (default), Arrows, or Wheel</div>
            </div>
            <div className="segmented-control">
              {STEERING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`seg-btn ${(settings.steeringMode || 'tilt') === opt.id ? 'active' : ''}`}
                  onClick={() => onUpdateSettings({ steeringMode: opt.id })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-title">Graphics Quality</div>
              <div className="setting-desc">Adjusts shadows and render resolution</div>
            </div>
            <div className="segmented-control">
              {['low', 'medium', 'high'].map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`seg-btn ${settings.graphics === level ? 'active' : ''}`}
                  onClick={() => onUpdateSettings({ graphics: level })}
                >
                  {level.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-title">Touch Controls</div>
              <div className="setting-desc">On-screen pedals & steering controls</div>
            </div>
            <button
              type="button"
              className={`toggle-pill ${settings.showTouchControls ? 'on' : ''}`}
              onClick={() => onUpdateSettings({ showTouchControls: !settings.showTouchControls })}
            >
              {settings.showTouchControls ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="setting-row">
            <div>
              <div className="setting-title">Sound Effects</div>
              <div className="setting-desc">Engine synth, nitro, coins, and crash audio</div>
            </div>
            <button
              type="button"
              className={`toggle-pill ${settings.soundEnabled ? 'on' : ''}`}
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
            >
              {settings.soundEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="modal-footer-actions">
          {!confirmReset ? (
            <button
              type="button"
              className="btn-danger-outline"
              onClick={() => setConfirmReset(true)}
            >
              Reset Saved Progress
            </button>
          ) : (
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                onResetSave();
                setConfirmReset(false);
              }}
            >
              Confirm Reset All Progress
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
