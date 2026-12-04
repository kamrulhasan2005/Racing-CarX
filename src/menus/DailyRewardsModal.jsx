import {
  canClaimDailyReward,
  DAILY_REWARD_AMOUNTS,
} from '../storage/saveSystem';

export function DailyRewardsModal({ saveData, onClaim, onClose }) {
  const claimable = canClaimDailyReward(saveData);
  const currentDayIndex = saveData.dailyStreak % DAILY_REWARD_AMOUNTS.length;

  return (
    <div className="pause-backdrop">
      <div className="menu-modal wide-modal">
        <div className="modal-header-row">
          <h2>Daily Rewards</h2>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <p className="modal-subtitle">
          Log in daily to earn bonus coins and +50 XP! Current Streak: <strong>{saveData.dailyStreak} Days</strong>
        </p>

        <div className="daily-grid">
          {DAILY_REWARD_AMOUNTS.map((amount, idx) => {
            const isClaimedToday = !claimable && idx === (saveData.dailyStreak - 1 + DAILY_REWARD_AMOUNTS.length) % DAILY_REWARD_AMOUNTS.length;
            const isPast = idx < currentDayIndex;
            const isToday = claimable && idx === currentDayIndex;

            return (
              <div
                key={idx}
                className={`daily-card ${isToday ? 'today' : ''} ${isPast || isClaimedToday ? 'claimed' : ''}`}
              >
                <span className="daily-day">DAY {idx + 1}</span>
                <span className="daily-amount">${amount}</span>
                <span className="daily-status">
                  {isToday ? 'READY' : isPast || isClaimedToday ? 'CLAIMED' : 'LOCKED'}
                </span>
              </div>
            );
          })}
        </div>

        <div className="modal-footer-actions">
          {claimable ? (
            <button type="button" className="btn-primary" onClick={onClaim}>
              Claim +${DAILY_REWARD_AMOUNTS[currentDayIndex]} & +50 XP
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={onClose}>
              Already Claimed Today — Come Back Tomorrow
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
