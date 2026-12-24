import * as THREE from 'three';
import { getCarById } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';

function createPlayerTagTexture(nameText, rankText = '#1', accentHex = '#22d3ee') {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(10, 17, 32, 0.9)';
  ctx.beginPath();
  ctx.roundRect(14, 10, 292, 74, 20);
  ctx.fill();

  ctx.lineWidth = 5;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cleanName = String(nameText || 'Racer').slice(0, 11);
  ctx.fillText(`${cleanName} · ${rankText}`, 160, 48);

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(142, 86);
  ctx.lineTo(178, 86);
  ctx.lineTo(160, 118);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Renders & smoothly interpolates remote human opponents in 3D during an Online Race,
 * complete with custom cars, floating player name/rank tags, nitro flames,
 * spline dead-reckoning, and minimap dot projection.
 */
export class RemotePlayersManager {
  constructor(scene) {
    this.scene = scene;
    this.peers = new Map(); // playerId -> { meta, assembly, sprite, tagTex, ...state }
    this.track = null;
    this.active = false;
    this._tmpQuat = new THREE.Quaternion();
  }

  start(trackSystem, rosterPlayers = [], localPlayerId = '') {
    this.clear();
    this.track = trackSystem;
    this.active = true;

    const gridSlots = [
      { sOffset: 24, lat: -2.4 },
      { sOffset: 24, lat: 2.4 },
      { sOffset: 12, lat: -2.4 },
      { sOffset: 12, lat: 2.4 },
      { sOffset: 0, lat: -2.4 },
      { sOffset: 0, lat: 2.4 },
    ];

    for (const player of rosterPlayers) {
      if (!player || player.id === localPlayerId) continue;
      const spec = getCarById(player.carId || 'apex_gt');
      const assembly = buildCarModel(spec, {
        paintColor: player.paintColor || spec.defaultColor,
        spoilerStyle: player.spoilerStyle || spec.spoilerStyle,
      });

      const tagTex = createPlayerTagTexture(player.name, `#${(player.slotIndex || 0) + 1}`, '#38bdf8');
      const spriteMat = new THREE.SpriteMaterial({
        map: tagTex,
        transparent: true,
        depthTest: false,
      });
      const badgeSprite = new THREE.Sprite(spriteMat);
      badgeSprite.position.set(0, 2.45, 0);
      badgeSprite.scale.set(2.3, 0.92, 1);
      badgeSprite.renderOrder = 11;
      assembly.root.add(badgeSprite);

      const slot = gridSlots[(player.slotIndex || 0) % gridSlots.length];
      const peer = {
        id: player.id,
        name: player.name || 'Racer',
        paintColor: player.paintColor || spec.defaultColor,
        slotIndex: player.slotIndex || 0,
        assembly,
        badgeSprite,
        tagTex,
        trackS: slot.sOffset,
        targetS: slot.sOffset,
        segmentId: 'main',
        lateralOffset: slot.lat,
        targetLat: slot.lat,
        airY: 0,
        targetAirY: 0,
        pitch: 0,
        targetPitch: 0,
        roll: 0,
        targetRoll: 0,
        speedKmh: 0,
        isNitro: false,
        totalProgress: slot.sOffset / Math.max(1, trackSystem.totalLength),
        finished: false,
        finishMs: null,
        lastRankShown: (player.slotIndex || 0) + 1,
        bumpCooldown: 0,
        lastPacketMs: performance.now(),
      };

      trackSystem.getWorldTransform(
        peer.trackS,
        peer.lateralOffset,
        0,
        assembly.root.position,
        this._tmpQuat,
        'main'
      );
      assembly.root.quaternion.copy(this._tmpQuat);
      this.scene.add(assembly.root);
      this.peers.set(player.id, peer);
    }
  }

  ingestState(packet) {
    if (!this.active || !packet?.id) return;
    const peer = this.peers.get(packet.id);
    if (!peer) return;

    peer.targetS = Number.isFinite(packet.s) ? packet.s : peer.targetS;
    peer.targetLat = Number.isFinite(packet.lat) ? packet.lat : peer.targetLat;
    peer.segmentId = packet.seg || 'main';
    peer.targetAirY = Number.isFinite(packet.airY) ? packet.airY : 0;
    peer.targetPitch = Number.isFinite(packet.pitch) ? packet.pitch : 0;
    peer.targetRoll = Number.isFinite(packet.roll) ? packet.roll : 0;
    peer.speedKmh = Number.isFinite(packet.spd) ? packet.spd : peer.speedKmh;
    peer.isNitro = Boolean(packet.nitro);
    peer.totalProgress = Number.isFinite(packet.prog) ? packet.prog : peer.totalProgress;
    if (packet.fin) {
      peer.finished = true;
      peer.finishMs = packet.finMs ?? peer.finishMs;
    }
    peer.lastPacketMs = performance.now();
  }

  update(dt) {
    if (!this.active || !this.track) return;
    const smooth = 1 - Math.exp(-12 * dt);

    for (const peer of this.peers.values()) {
      if (peer.bumpCooldown > 0) peer.bumpCooldown = Math.max(0, peer.bumpCooldown - dt);

      // Smooth dead-reckoning between 18 Hz network updates
      const seg = this.track.getSegment(peer.segmentId);
      const segLen = seg.totalLength;
      if (!peer.finished) {
        const predictAdvance = (peer.speedKmh / 3.6) * dt * 0.45;
        peer.targetS = seg.isLoop
          ? (peer.targetS + predictAdvance) % segLen
          : Math.min(segLen, peer.targetS + predictAdvance);
      }

      const ds = this.track.signedDeltaS(peer.trackS, peer.targetS, peer.segmentId);
      peer.trackS = this.track.wrapS(peer.trackS + ds * smooth, peer.segmentId);
      peer.lateralOffset = THREE.MathUtils.lerp(peer.lateralOffset, peer.targetLat, smooth);
      peer.airY = THREE.MathUtils.lerp(peer.airY, peer.targetAirY, smooth);
      peer.pitch = THREE.MathUtils.lerp(peer.pitch, peer.targetPitch, smooth);
      peer.roll = THREE.MathUtils.lerp(peer.roll, peer.targetRoll, smooth);

      const fr = this.track.getWorldTransform(
        peer.trackS,
        peer.lateralOffset,
        0,
        peer.assembly.root.position,
        this._tmpQuat,
        peer.segmentId
      );
      peer.assembly.root.position.addScaledVector(fr.up, peer.airY);
      peer.assembly.root.quaternion.copy(this._tmpQuat);

      if (peer.assembly.bodyGroup) {
        peer.assembly.bodyGroup.rotation.x = peer.pitch;
        peer.assembly.bodyGroup.rotation.z = peer.roll;
      }
      if (peer.assembly.flameMeshes) {
        for (const f of peer.assembly.flameMeshes) {
          f.visible = peer.isNitro;
          if (peer.isNitro) {
            f.scale.set(1, 1, 0.8 + Math.random() * 0.7);
          }
        }
      }
      const wheelStep = ((peer.speedKmh / 3.6) * dt) / peer.assembly.wheelRadius;
      for (const w of peer.assembly.allWheelSpinMeshes) {
        w.rotation.x -= wheelStep;
      }
    }
  }

  checkPlayerBump(playerSegmentId, playerWorldPos, playerS, playerLat, playerAirY) {
    if (!this.active || !this.track) return null;
    for (const peer of this.peers.values()) {
      if (peer.bumpCooldown > 0 || peer.segmentId !== playerSegmentId) continue;
      if (playerWorldPos && Math.abs(playerWorldPos.y - peer.assembly.root.position.y) > 2.0) continue;
      if (Math.abs(playerAirY - peer.airY) > 1.7) continue;

      const ds = Math.abs(this.track.signedDeltaS(playerS, peer.trackS, playerSegmentId));
      const dl = playerLat - peer.lateralOffset;
      if (ds < 4.1 && Math.abs(dl) < 1.85) {
        peer.bumpCooldown = 0.55;
        return {
          peer,
          pushDir: dl >= 0 ? 1 : -1,
        };
      }
    }
    return null;
  }

  updateRankTags(entries) {
    entries.forEach((entry, idx) => {
      if (entry.isLocal || entry.isBot || !entry.peer) return;
      const rank = idx + 1;
      const peer = entry.peer;
      if (peer.lastRankShown !== rank) {
        peer.lastRankShown = rank;
        const accent = rank === 1 ? '#facc15' : '#38bdf8';
        const nextTex = createPlayerTagTexture(peer.name, `#${rank}`, accent);
        peer.badgeSprite.material.map = nextTex;
        peer.badgeSprite.material.needsUpdate = true;
        if (peer.tagTex) peer.tagTex.dispose();
        peer.tagTex = nextTex;
      }
    });
  }

  getRacersForLeaderboard() {
    return Array.from(this.peers.values()).map((p) => ({
      id: p.id,
      name: p.name,
      isLocal: false,
      isBot: false,
      peer: p,
      progress: p.totalProgress,
      finished: p.finished,
      finishMs: p.finishMs,
      color: p.paintColor,
    }));
  }

  getMinimapPeers() {
    if (!this.active || !this.track) return [];
    const list = [];
    for (const peer of this.peers.values()) {
      const pt = this.track.projectToMinimap(
        peer.assembly.root.position.x,
        peer.assembly.root.position.z
      );
      list.push({
        id: peer.id,
        x: pt.x,
        y: pt.y,
        color: '#22d3ee',
        segmentId: peer.segmentId,
        isHuman: true,
      });
    }
    return list;
  }

  clear() {
    this.active = false;
    for (const peer of this.peers.values()) {
      peer.badgeSprite.material.dispose();
      if (peer.tagTex) peer.tagTex.dispose();
      this.scene.remove(peer.assembly.root);
    }
    this.peers.clear();
  }

  dispose() {
    this.clear();
  }
}
