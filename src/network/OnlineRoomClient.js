import mqtt from 'mqtt';

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const TOPIC_PREFIX = 'racingcarx/v1/rooms';

export function generateRoomCode() {
  return String(100000 + Math.floor(Math.random() * 900000));
}

export function createPlayerId() {
  return `p_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

/**
 * Real-time online room & race synchronization over public MQTT-over-WSS.
 * Supports 6-digit numeric room creation by a Host, instant join-by-number
 * from any PC or mobile browser (localhost or Vercel), synchronized GO! launch,
 * and live 18 Hz car-position & leaderboard sync.
 */
export class OnlineRoomClient {
  constructor(callbacks = {}) {
    this.onLobbyUpdate = callbacks.onLobbyUpdate || (() => {});
    this.onStatusChange = callbacks.onStatusChange || (() => {});
    this.onRaceStart = callbacks.onRaceStart || (() => {});
    this.onRemoteState = callbacks.onRemoteState || (() => {});
    this.onBackToLobby = callbacks.onBackToLobby || (() => {});
    this.onError = callbacks.onError || (() => {});

    this.playerId = createPlayerId();
    this.client = null;
    this.roomCode = '';
    this.isHost = false;
    this.status = 'idle'; // 'idle' | 'connecting' | 'waiting' | 'racing' | 'error'
    this.localPlayer = null;
    this.roomState = null;
    this.heartbeatTimer = null;
    this.joinRetryTimer = null;
    this.brokerIndex = 0;
    this.raceStartedFired = false;
    this.disposed = false;
  }

  setStatus(nextStatus, message = '') {
    this.status = nextStatus;
    this.onStatusChange({ status: nextStatus, message, roomCode: this.roomCode, isHost: this.isHost });
  }

  topic(sub) {
    return `${TOPIC_PREFIX}/${this.roomCode}/${sub}`;
  }

  assignSlots(players) {
    return players.slice(0, 6).map((p, idx) => ({
      ...p,
      slotIndex: idx,
    }));
  }

  connectAndSubscribe(roomCode, isHost, localPlayer, initialConfig = {}) {
    this.disconnect(false);
    this.disposed = false;
    this.roomCode = String(roomCode).trim();
    this.isHost = isHost;
    this.localPlayer = { ...localPlayer, id: this.playerId, isHost };
    this.raceStartedFired = false;

    if (isHost) {
      this.roomState = {
        roomCode: this.roomCode,
        hostId: this.playerId,
        status: 'waiting',
        environmentId: initialConfig.environmentId || 'coastal',
        timeOfDay: initialConfig.timeOfDay || 'day',
        totalLaps: initialConfig.totalLaps || 2,
        fillBots: initialConfig.fillBots !== false,
        players: this.assignSlots([{ ...this.localPlayer, joinedAt: Date.now() }]),
        updatedAt: Date.now(),
      };
    } else {
      this.roomState = null;
    }

    this.connectBroker(0);
  }

  connectBroker(index) {
    if (this.disposed) return;
    this.brokerIndex = index % BROKERS.length;
    const url = BROKERS[this.brokerIndex];
    this.setStatus('connecting', 'Connecting to online server...');

    const willPayload = JSON.stringify({
      type: 'leave',
      playerId: this.playerId,
      roomCode: this.roomCode,
    });

    const client = mqtt.connect(url, {
      clientId: `rcx_${this.playerId}_${Math.floor(Math.random() * 999)}`,
      connectTimeout: 6500,
      keepalive: 20,
      reconnectPeriod: 2500,
      clean: true,
      will: {
        topic: this.topic('cmd'),
        payload: willPayload,
        qos: 0,
        retain: false,
      },
    });
    this.client = client;

    let connectedOnce = false;
    const failoverTimer = setTimeout(() => {
      if (!connectedOnce && this.client === client && !this.disposed) {
        try {
          client.end(true);
        } catch {
          // ignore
        }
        if (this.brokerIndex + 1 < BROKERS.length) {
          this.connectBroker(this.brokerIndex + 1);
        } else {
          this.setStatus('error', 'Could not reach online server. Check internet & retry.');
          this.onError('Could not connect to online room server.');
        }
      }
    }, 6800);

    client.on('connect', () => {
      if (this.client !== client || this.disposed) return;
      connectedOnce = true;
      clearTimeout(failoverTimer);

      const topics = [this.topic('lobby'), this.topic('cmd'), this.topic('state/+')];
      client.subscribe(topics, { qos: 0 }, (err) => {
        if (err) {
          this.setStatus('error', 'Failed to subscribe to room.');
          return;
        }

        if (this.isHost) {
          this.setStatus('waiting', `Room #${this.roomCode} ready! Share number with friends.`);
          this.publishLobbySnapshot();
          this.onLobbyUpdate(this.roomState);

          clearInterval(this.heartbeatTimer);
          this.heartbeatTimer = setInterval(() => {
            if (!this.isHost || !this.roomState || !this.client?.connected) return;
            this.publishLobbySnapshot();
          }, 1400);
        } else {
          this.setStatus('connecting', `Looking for Room #${this.roomCode}...`);
          this.sendJoinRequest();
          clearInterval(this.joinRetryTimer);
          let attempts = 0;
          this.joinRetryTimer = setInterval(() => {
            if (this.roomState || !this.client?.connected || this.disposed) {
              clearInterval(this.joinRetryTimer);
              return;
            }
            attempts += 1;
            if (attempts > 6) {
              clearInterval(this.joinRetryTimer);
              this.setStatus('error', `Room #${this.roomCode} not found or Host is offline.`);
              this.onError(`Room #${this.roomCode} not found. Check the 6-digit number.`);
              return;
            }
            this.sendJoinRequest();
          }, 1200);
        }
      });
    });

    client.on('message', (topic, payloadBuf) => {
      if (this.client !== client || this.disposed) return;
      let data = null;
      try {
        data = JSON.parse(payloadBuf.toString());
      } catch {
        return;
      }

      if (topic === this.topic('lobby')) {
        this.handleLobbyMessage(data);
      } else if (topic === this.topic('cmd')) {
        this.handleCmdMessage(data);
      } else if (topic.startsWith(this.topic('state/'))) {
        if (data?.id && data.id !== this.playerId) {
          this.onRemoteState(data);
        }
      }
    });

    client.on('error', () => {
      if (this.client !== client || connectedOnce || this.disposed) return;
      clearTimeout(failoverTimer);
      try {
        client.end(true);
      } catch {
        // ignore
      }
      if (this.brokerIndex + 1 < BROKERS.length) {
        this.connectBroker(this.brokerIndex + 1);
      } else {
        this.setStatus('error', 'Network error connecting to online server.');
      }
    });
  }

  sendJoinRequest() {
    if (!this.client?.connected || !this.localPlayer) return;
    this.client.publish(
      this.topic('cmd'),
      JSON.stringify({
        type: 'join_req',
        player: {
          ...this.localPlayer,
          id: this.playerId,
          isHost: false,
          joinedAt: Date.now(),
        },
      })
    );
  }

  updateLocalCar(carSpec, customization = {}, name = null) {
    if (!this.localPlayer) return;
    this.localPlayer = {
      ...this.localPlayer,
      name: name || this.localPlayer.name,
      carId: carSpec.id,
      carName: carSpec.name,
      paintColor: customization.paintColor || carSpec.defaultColor,
      spoilerStyle: customization.spoilerStyle || carSpec.spoilerStyle,
    };

    if (this.isHost && this.roomState) {
      this.roomState = {
        ...this.roomState,
        players: this.roomState.players.map((p) =>
          p.id === this.playerId ? { ...p, ...this.localPlayer } : p
        ),
        updatedAt: Date.now(),
      };
      this.publishLobbySnapshot();
      this.onLobbyUpdate(this.roomState);
    } else if (this.client?.connected) {
      this.sendJoinRequest();
    }
  }

  updateHostSettings(partialConfig) {
    if (!this.isHost || !this.roomState) return;
    this.roomState = {
      ...this.roomState,
      ...partialConfig,
      updatedAt: Date.now(),
    };
    this.publishLobbySnapshot();
    this.onLobbyUpdate(this.roomState);
  }

  publishLobbySnapshot() {
    if (!this.client?.connected || !this.roomState) return;
    this.client.publish(
      this.topic('lobby'),
      JSON.stringify({ ...this.roomState, updatedAt: Date.now() })
    );
  }

  handleLobbyMessage(snapshot) {
    if (!snapshot || snapshot.roomCode !== this.roomCode) return;

    // Ignore echoes of our own waiting snapshot on Host
    if (this.isHost) {
      return;
    }

    const amIncluded = snapshot.players?.some((p) => p.id === this.playerId);
    if (!amIncluded) {
      // Room exists, re-send join_req once if host missed us
      this.sendJoinRequest();
    }

    this.roomState = snapshot;
    clearInterval(this.joinRetryTimer);

    if (snapshot.status === 'racing') {
      this.setStatus('racing', 'Race Started!');
      this.onLobbyUpdate(snapshot);
      if (!this.raceStartedFired) {
        this.raceStartedFired = true;
        this.onRaceStart(snapshot);
      }
    } else {
      this.raceStartedFired = false;
      this.setStatus('waiting', `Joined Room #${this.roomCode}`);
      this.onLobbyUpdate(snapshot);
    }
  }

  handleCmdMessage(cmd) {
    if (!cmd) return;

    if (cmd.type === 'join_req' && this.isHost && this.roomState && cmd.player?.id) {
      const existingIdx = this.roomState.players.findIndex((p) => p.id === cmd.player.id);
      let nextPlayers;
      if (existingIdx >= 0) {
        nextPlayers = this.roomState.players.map((p, idx) =>
          idx === existingIdx ? { ...p, ...cmd.player, lastSeen: Date.now() } : p
        );
      } else if (this.roomState.players.length < 6) {
        nextPlayers = [
          ...this.roomState.players,
          { ...cmd.player, isHost: false, lastSeen: Date.now() },
        ];
      } else {
        return; // Room full (6/6)
      }
      this.roomState = {
        ...this.roomState,
        players: this.assignSlots(nextPlayers),
        updatedAt: Date.now(),
      };
      this.publishLobbySnapshot();
      this.onLobbyUpdate(this.roomState);
    } else if (cmd.type === 'leave' && this.isHost && this.roomState && cmd.playerId) {
      if (cmd.playerId === this.playerId) return;
      const filtered = this.roomState.players.filter((p) => p.id !== cmd.playerId);
      if (filtered.length !== this.roomState.players.length) {
        this.roomState = {
          ...this.roomState,
          players: this.assignSlots(filtered),
          updatedAt: Date.now(),
        };
        this.publishLobbySnapshot();
        this.onLobbyUpdate(this.roomState);
      }
    } else if (cmd.type === 'leave' && !this.isHost && this.roomState && cmd.playerId === this.roomState.hostId) {
      this.setStatus('error', 'Host closed the room.');
      this.onError('Host left the room.');
    } else if (cmd.type === 'start_race' && !this.isHost && cmd.snapshot) {
      this.roomState = cmd.snapshot;
      this.setStatus('racing', 'GO!');
      this.onLobbyUpdate(cmd.snapshot);
      if (!this.raceStartedFired) {
        this.raceStartedFired = true;
        this.onRaceStart(cmd.snapshot);
      }
    } else if (cmd.type === 'back_to_lobby' && !this.isHost && cmd.snapshot) {
      this.raceStartedFired = false;
      this.roomState = cmd.snapshot;
      this.setStatus('waiting', `Room #${this.roomCode}`);
      this.onLobbyUpdate(cmd.snapshot);
      this.onBackToLobby(cmd.snapshot);
    }
  }

  hostStartRace() {
    if (!this.isHost || !this.roomState || !this.client?.connected) return false;
    this.raceStartedFired = true;
    const launchSnapshot = {
      ...this.roomState,
      status: 'racing',
      startAtMs: Date.now() + 300,
      updatedAt: Date.now(),
    };
    this.roomState = launchSnapshot;
    this.setStatus('racing', 'GO!');
    this.client.publish(
      this.topic('cmd'),
      JSON.stringify({ type: 'start_race', snapshot: launchSnapshot })
    );
    this.publishLobbySnapshot();
    this.onLobbyUpdate(launchSnapshot);
    this.onRaceStart(launchSnapshot);
    return true;
  }

  hostReturnToLobby() {
    if (!this.isHost || !this.roomState || !this.client?.connected) return;
    this.raceStartedFired = false;
    const lobbySnapshot = {
      ...this.roomState,
      status: 'waiting',
      updatedAt: Date.now(),
    };
    this.roomState = lobbySnapshot;
    this.setStatus('waiting', `Room #${this.roomCode}`);
    this.client.publish(
      this.topic('cmd'),
      JSON.stringify({ type: 'back_to_lobby', snapshot: lobbySnapshot })
    );
    this.publishLobbySnapshot();
    this.onLobbyUpdate(lobbySnapshot);
    this.onBackToLobby(lobbySnapshot);
  }

  publishRaceState(state) {
    if (!this.client?.connected || !this.roomCode) return;
    this.client.publish(
      this.topic(`state/${this.playerId}`),
      JSON.stringify({
        id: this.playerId,
        name: this.localPlayer?.name || 'Racer',
        ...state,
        ts: Date.now(),
      })
    );
  }

  disconnect(notifyLeave = true) {
    clearInterval(this.heartbeatTimer);
    clearInterval(this.joinRetryTimer);
    this.heartbeatTimer = null;
    this.joinRetryTimer = null;

    if (notifyLeave && this.client?.connected && this.roomCode) {
      try {
        this.client.publish(
          this.topic('cmd'),
          JSON.stringify({ type: 'leave', playerId: this.playerId, roomCode: this.roomCode })
        );
      } catch {
        // ignore
      }
    }

    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        // ignore
      }
      this.client = null;
    }

    this.roomCode = '';
    this.isHost = false;
    this.roomState = null;
    this.raceStartedFired = false;
    this.setStatus('idle', '');
  }

  dispose() {
    this.disposed = true;
    this.disconnect(true);
  }
}
