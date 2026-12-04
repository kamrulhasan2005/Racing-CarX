import { MISSIONS } from './missionsData';

export function MissionsModal({
  saveData,
  onSelectMission,
  onStartMissionMode,
  onClose,
}) {
  const completedIds = saveData.completedMissionIds || [];

  return (
    <div className="pause-backdrop">
      <div className="menu-modal wide-modal">
        <div className="modal-header-row">
          <h2>Missions ({completedIds.length}/{MISSIONS.length})</h2>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="modal-subtitle">
          Select an active mission and complete it during any race or in <strong>Mission Mode</strong> to earn bonus Coins and XP!
        </p>

        <div className="missions-list">
          {MISSIONS.map((mission) => {
            const done = completedIds.includes(mission.id);
            const active = saveData.activeMissionId === mission.id;

            return (
              <div
                key={mission.id}
                className={`mission-card ${active ? 'active' : ''} ${done ? 'done' : ''}`}
              >
                <div className="mission-card-main">
                  <div className="mission-title-row">
                    <strong>{mission.title}</strong>
                    {done ? (
                      <span className="mission-status-badge done">✓ COMPLETED</span>
                    ) : active ? (
                      <span className="mission-status-badge active">ACTIVE</span>
                    ) : null}
                  </div>
                  <p className="mission-desc">{mission.desc}</p>
                  <div className="mission-rewards-row">
                    <span>Reward: <strong>+${mission.rewardCoins}</strong> · <em>+{mission.rewardXp} XP</em></span>
                  </div>
                </div>

                <div className="mission-card-actions">
                  <button
                    type="button"
                    className={`opt-chip-btn ${active ? 'active' : ''}`}
                    onClick={() => onSelectMission(mission.id)}
                  >
                    {active ? 'Selected' : 'Track'}
                  </button>
                  <button
                    type="button"
                    className="upgrade-buy-btn"
                    onClick={() => onStartMissionMode(mission.id)}
                  >
                    Play
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="modal-footer-actions">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
