import { useState } from 'react';
import { ENVIRONMENTS, getEnvironmentById, TIME_VARIATIONS } from '../game/EnvironmentManager';

/**
 * Online Multiplayer Room Modal:
 * - Host gets a 6-digit numeric Room Number to share with friends
 * - Friends enter the 6-digit Room Number to join the live room roster
 * - Host picks track/time/laps and clicks "GO! START RACE" to launch everyone together
 */
export function OnlineLobbyModal({
  playerName,
  onChangePlayerName,
  selectedCar,
  onlineStatus,
  roomState,
  localPlayerId,
  onCreateRoom,
  onJoinRoom,
  onUpdateHostConfig,
  onHostGo,
  onLeaveRoom,
  onClose,
}) {
  const [tab, setTab] = useState(roomState?.roomCode && !onlineStatus.isHost ? 'join' : 'host');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const inRoom = Boolean(roomState?.roomCode);
  const isHost = Boolean(onlineStatus.isHost);
  const isConnecting = onlineStatus.status === 'connecting';
  const isError = onlineStatus.status === 'error';
  const players = roomState?.players || [];
  const activeEnv = getEnvironmentById(roomState?.environmentId || 'coastal');

  const handleCopyCode = async () => {
    if (!roomState?.roomCode) return;
    try {
      await navigator.clipboard.writeText(roomState.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="pause-backdrop">
      <div className="menu-modal wide-modal online-modal">
        <div className="modal-header-row">
          <div>
            <span className="env-kicker">MULTIPLAYER LIVE LOBBY</span>
            <h2>🌐 Online Race Room</h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={() => {
              onLeaveRoom();
              onClose();
            }}
          >
            ✕
          </button>
        </div>

        {/* Driver Nickname & Car */}
        <div className="online-profile-strip">
          <div className="online-name-box">
            <label htmlFor="online-driver-name">YOUR NAME</label>
            <input
              id="online-driver-name"
              type="text"
              maxLength={14}
              value={playerName}
              placeholder="Enter Driver Name"
              onChange={(e) => onChangePlayerName(e.target.value)}
            />
          </div>
          <div className="online-car-badge">
            <span>GARAGE CAR</span>
            <strong>🏎️ {selectedCar.name}</strong>
          </div>
        </div>

        {/* Mode Switcher when not actively inside a room */}
        {!inRoom && (
          <div className="online-mode-tabs">
            <button
              type="button"
              className={`online-tab-btn ${tab === 'host' ? 'active' : ''}`}
              onClick={() => setTab('host')}
            >
              🏠 Host Room (Get Number)
            </button>
            <button
              type="button"
              className={`online-tab-btn ${tab === 'join' ? 'active' : ''}`}
              onClick={() => setTab('join')}
            >
              🔗 Join Room (Enter Number)
            </button>
          </div>
        )}

        {/* Status Banner */}
        {onlineStatus.message && (
          <div className={`online-status-pill ${isError ? 'err' : onlineStatus.status === 'waiting' ? 'ok' : ''}`}>
            <span>{isError ? '⚠️' : onlineStatus.status === 'waiting' ? '🟢' : '⏳'}</span>
            <span>{onlineStatus.message}</span>
          </div>
        )}

        {/* HOST SETUP OR ACTIVE HOST ROOM */}
        {(!inRoom && tab === 'host') && (
          <div className="online-action-box">
            <p className="modal-subtitle">
              Create a live room to get a <strong>6-digit Room Number</strong>. Share the number with your friends — once they join, tap <strong>GO!</strong> to race together!
            </p>
            <button
              type="button"
              className="btn-primary online-big-btn"
              disabled={isConnecting}
              onClick={() => onCreateRoom()}
            >
              {isConnecting ? 'Creating Online Room...' : '🎲 Create Room & Get Number'}
            </button>
          </div>
        )}

        {/* JOIN BY NUMBER VIEW */}
        {(!inRoom && tab === 'join') && (
          <div className="online-action-box">
            <p className="modal-subtitle">
              Enter the <strong>6-digit Room Number</strong> shared by your Host to join their live grid:
            </p>
            <div className="online-join-row">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                className="room-code-input"
                placeholder="6-DIGIT CODE"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <button
                type="button"
                className="btn-primary"
                disabled={joinCodeInput.length < 4 || isConnecting}
                onClick={() => onJoinRoom(joinCodeInput)}
              >
                {isConnecting ? 'Joining...' : 'Join Room →'}
              </button>
            </div>
          </div>
        )}

        {/* INSIDE ACTIVE ROOM (HOST OR GUEST) */}
        {inRoom && (
          <div className="online-room-panel">
            <div className="room-code-hero">
              <div>
                <span className="env-kicker">ROOM NUMBER (SHARE WITH FRIENDS)</span>
                <div className="room-code-digits">{roomState.roomCode}</div>
              </div>
              <button type="button" className="btn-secondary copy-code-btn" onClick={handleCopyCode}>
                {copied ? '✓ Copied!' : '📋 Copy'}
              </button>
            </div>

            {/* Host Race Config vs Guest Preview */}
            {isHost ? (
              <div className="host-config-box">
                <div className="host-config-row">
                  <span className="setting-title">Track</span>
                  <div className="host-chips-mini">
                    {ENVIRONMENTS.map((env) => (
                      <button
                        key={env.id}
                        type="button"
                        className={`time-btn ${roomState.environmentId === env.id ? 'active' : ''}`}
                        onClick={() => onUpdateHostConfig({ environmentId: env.id })}
                      >
                        {env.icon} {env.name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="host-config-row split-row">
                  <div className="host-chips-mini">
                    {TIME_VARIATIONS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`time-btn ${roomState.timeOfDay === t.id ? 'active' : ''}`}
                        onClick={() => onUpdateHostConfig({ timeOfDay: t.id })}
                      >
                        {t.icon} {t.label}
                      </button>
                    ))}
                  </div>

                  <div className="host-chips-mini">
                    {[1, 2, 3].map((laps) => (
                      <button
                        key={laps}
                        type="button"
                        className={`time-btn ${roomState.totalLaps === laps ? 'active' : ''}`}
                        onClick={() => onUpdateHostConfig({ totalLaps: laps })}
                      >
                        {laps} {laps === 1 ? 'Lap' : 'Laps'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className={`time-btn ${roomState.fillBots ? 'active' : ''}`}
                    onClick={() => onUpdateHostConfig({ fillBots: !roomState.fillBots })}
                  >
                    🤖 {roomState.fillBots ? 'AI Bots: ON' : 'Friends Only'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="guest-track-summary">
                <span>{activeEnv.icon} <strong>{activeEnv.name}</strong></span>
                <span>{roomState.timeOfDay === 'day' ? '☀️ Day' : '🌅 Evening'}</span>
                <span>🏁 {roomState.totalLaps} {roomState.totalLaps === 1 ? 'Lap' : 'Laps'}</span>
                <span>{roomState.fillBots ? '🤖 +AI Grid' : '👥 PvP Only'}</span>
              </div>
            )}

            {/* Live Joined Players List */}
            <div className="online-roster-box">
              <div className="roster-header">
                <span>RACERS IN ROOM ({players.length} / 6)</span>
                <span>{roomState.fillBots && players.length < 6 ? `+${6 - players.length} AI Bots` : 'Full Grid'}</span>
              </div>
              <div className="online-roster-list">
                {players.map((p, idx) => {
                  const isMe = p.id === localPlayerId;
                  return (
                    <div key={p.id} className={`roster-row ${isMe ? 'me' : ''}`}>
                      <span className="roster-slot">#{idx + 1}</span>
                      <span
                        className="roster-dot"
                        style={{ backgroundColor: p.paintColor || '#38bdf8' }}
                      />
                      <div className="roster-meta">
                        <strong>
                          {p.name || 'Racer'} {isMe ? '(You)' : ''} {p.isHost ? '👑' : ''}
                        </strong>
                        <small>{p.carName || 'Apex GT-R'}</small>
                      </div>
                      <span className="roster-ready">READY</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Controls: Host GO! or Guest Waiting */}
            <div className="online-footer-actions">
              {isHost ? (
                <button
                  type="button"
                  className="btn-primary online-go-btn"
                  disabled={onlineStatus.status !== 'waiting'}
                  onClick={onHostGo}
                >
                  🚀 GO! START RACE ({players.length} {players.length === 1 ? 'Player' : 'Players'})
                </button>
              ) : (
                <div className="guest-waiting-bar">
                  ⏳ Waiting for Host to tap <strong>GO!</strong> ...
                </div>
              )}

              <button
                type="button"
                className="btn-secondary"
                onClick={onLeaveRoom}
              >
                Leave Room
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
