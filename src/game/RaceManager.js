import * as THREE from 'three';
import { CAR_CATALOG } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';
import { TUNNEL_ROOF_Y } from './TrackSystem';

const RIVAL_PROFILES = [
  { name: 'Apex Ace', color: '#2563eb', baseSpeed: 214, cornerSkill: 0.96, mistakeRate: 0.04, spoiler: 'gt' },
  { name: 'Turbo Nova', color: '#eab308', baseSpeed: 208, cornerSkill: 0.92, mistakeRate: 0.07, spoiler: 'active' },
  { name: 'Drift King', color: '#10b981', baseSpeed: 202, cornerSkill: 0.88, mistakeRate: 0.1, spoiler: 'gt' },
  { name: 'Vortex V8', color: '#f97316', baseSpeed: 196, cornerSkill: 0.85, mistakeRate: 0.13, spoiler: 'ducktail' },
  { name: 'Shadow GT', color: '#8b5cf6', baseSpeed: 190, cornerSkill: 0.82, mistakeRate: 0.15, spoiler: 'active' },
];

function createRivalBadgeTexture(rankNumber, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(10, 17, 32, 0.92)';
  ctx.beginPath();
  ctx.roundRect(24, 10, 208, 92, 26);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${rankNumber}`, 128, 58);

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(106, 106);
  ctx.lineTo(150, 106);
  ctx.lineTo(128, 146);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages 5 AI Racing Opponents (6-Car Championship Race) following the
 * closed-loop 3D spline track with corner lookahead braking, obstacle/car overtaking,
 * occasional realistic corner mistakes, takedown reactions, and live 1/6..6/6 positions.
 */
export class RaceManager {
  constructor(scene) {
    this.scene = scene;
    this.rivals = [];
    this.active = false;
    this.track = null;
    this.totalLaps = 2;
    this.rankBadgeTextures = [];
    this._tmpQuat = new THREE.Quaternion();

    for (let r = 1; r <= 6; r += 1) {
      const color = r === 1 ? '#facc15' : r <= 3 ? '#38bdf8' : '#f97316';
      this.rankBadgeTextures.push(createRivalBadgeTexture(r, color));
    }

    this.buildRivals();
  }

  buildRivals() {
    for (let i = 0; i < 5; i += 1) {
      const profile = RIVAL_PROFILES[i];
      const spec = CAR_CATALOG[(i * 2 + 1) % CAR_CATALOG.length];
      const assembly = buildCarModel(spec, {
        paintColor: profile.color,
        spoilerStyle: profile.spoiler,
      });

      const spriteMat = new THREE.SpriteMaterial({
        map: this.rankBadgeTextures[i],
        transparent: true,
        depthTest: false,
      });
      const badgeSprite = new THREE.Sprite(spriteMat);
      badgeSprite.position.set(0, 2.35, 0);
      badgeSprite.scale.set(1.75, 1.1, 1);
      badgeSprite.renderOrder = 10;
      assembly.root.add(badgeSprite);

      assembly.root.visible = false;
      this.scene.add(assembly.root);

      this.rivals.push({
        id: i,
        name: profile.name,
        profile,
        assembly,
        badgeSprite,
        enabled: true,
        trackS: 0,
        prevTrackS: 0,
        segmentId: 'main',
        preferUpperBranch: i % 2 === 0,
        completedLaps: 0,
        totalProgress: 0,
        lateralOffset: 0,
        targetLateral: 0,
        currentSpeedKmh: 0,
        decisionTimer: 0,
        mistakeTimer: 0,
        mistakeCheckCooldown: 3 + i,
        stunTimer: 0,
        bumpCooldown: 0,
        lastDisplayedRank: i + 1,
        airY: 0,
        verticalVel: 0,
        isAirborne: false,
        airPitch: 0,
        airRoll: 0,
        airRollVel: 0,
        activeRamp: null,
        onTunnelRoof: false,
      });
    }
  }

  start(trackSystem, totalLaps = 2, activeBotCount = 5, occupiedSlots = []) {
    this.track = trackSystem;
    this.totalLaps = totalLaps;

    if (activeBotCount <= 0) {
      this.stop();
      return;
    }

    this.active = true;
    const L = trackSystem.totalLength;

    // 2x3 Starting Grid ahead of finish line
    const gridSlots = [
      { sOffset: 24, lat: -2.4 },
      { sOffset: 24, lat: 2.4 },
      { sOffset: 12, lat: -2.4 },
      { sOffset: 12, lat: 2.4 },
      { sOffset: 0, lat: -2.4 },
      { sOffset: 0, lat: 2.4 },
    ];
    const openSlots = gridSlots.filter((_, idx) => !occupiedSlots.includes(idx));
    const slotsToUse = openSlots.length >= activeBotCount ? openSlots : gridSlots;

    this.rivals.forEach((rival, idx) => {
      rival.enabled = idx < activeBotCount;
      if (!rival.enabled) {
        rival.assembly.root.visible = false;
        rival.totalProgress = -1;
        return;
      }

      const slot = slotsToUse[idx % slotsToUse.length];
      rival.trackS = slot.sOffset;
      rival.prevTrackS = slot.sOffset;
      rival.segmentId = 'main';
      rival.completedLaps = 0;
      rival.totalProgress = slot.sOffset / Math.max(1, L);
      rival.lateralOffset = slot.lat;
      rival.targetLateral = slot.lat;
      rival.currentSpeedKmh = 0;
      rival.decisionTimer = 0.25 * idx;
      rival.preferUpperBranch = idx % 2 === 0;
      rival.preferRightFork = idx % 3 !== 1;
      rival.mistakeTimer = 0;
      rival.mistakeCheckCooldown = 4 + idx * 1.5;
      rival.stunTimer = 0;
      rival.bumpCooldown = 0;
      rival.airY = 0;
      rival.verticalVel = 0;
      rival.isAirborne = false;
      rival.airPitch = 0;
      rival.airRoll = 0;
      rival.airRollVel = 0;
      rival.activeRamp = null;
      rival.onTunnelRoof = false;

      trackSystem.getWorldTransform(
        rival.trackS,
        rival.lateralOffset,
        0,
        rival.assembly.root.position,
        this._tmpQuat
      );
      rival.assembly.root.quaternion.copy(this._tmpQuat);
      rival.assembly.root.visible = true;
    });

    this.updateRankBadges(0, L);
  }

  stop() {
    this.active = false;
    for (const rival of this.rivals) {
      rival.assembly.root.visible = false;
    }
  }

  rotateRoutesForNewLap(lapNumber = 2) {
    for (const rival of this.rivals) {
      rival.preferUpperBranch = !rival.preferUpperBranch;
      rival.preferRightFork = !rival.preferRightFork;
      const offsetShift = lapNumber % 2 === 0 ? 1 : -1;
      rival.targetLateral = THREE.MathUtils.clamp(
        -rival.targetLateral + offsetShift * 1.2,
        -6.5,
        6.5
      );
    }
  }

  getPlayerPosition(playerTotalProgress) {
    let aheadCount = 0;
    for (const rival of this.rivals) {
      if (!rival.enabled) continue;
      if (rival.totalProgress > playerTotalProgress) {
        aheadCount += 1;
      }
    }
    return aheadCount + 1;
  }

  getActiveBotRacersForLeaderboard() {
    if (!this.active) return [];
    return this.rivals
      .filter((r) => r.enabled)
      .map((r) => ({
        id: `bot_${r.id}`,
        name: `${r.name} (AI)`,
        isLocal: false,
        isBot: true,
        rival: r,
        progress: r.totalProgress,
        finished: r.completedLaps >= this.totalLaps,
        finishMs: null,
        color: r.profile.color,
      }));
  }

  updateRankBadges(playerTotalProgress) {
    const entries = [{ isPlayer: true, progress: playerTotalProgress }];
    for (const rival of this.rivals) {
      if (!rival.enabled) continue;
      entries.push({ isPlayer: false, rival, progress: rival.totalProgress });
    }
    entries.sort((a, b) => b.progress - a.progress);

    entries.forEach((entry, idx) => {
      if (entry.isPlayer) return;
      const rank = idx + 1;
      if (entry.rival.lastDisplayedRank !== rank) {
        entry.rival.lastDisplayedRank = rank;
        entry.rival.badgeSprite.material.map = this.rankBadgeTextures[rank - 1];
        entry.rival.badgeSprite.material.needsUpdate = true;
      }
    });
  }

  checkRivalCollision(playerSegmentId, playerWorldPos, playerS, playerLat, playerAirY, playerSpeedKmh, isNitroActive) {
    if (!this.track || !this.active) return null;

    for (const rival of this.rivals) {
      if (!rival.enabled || rival.bumpCooldown > 0) continue;
      if (rival.segmentId !== playerSegmentId) continue;
      if (playerWorldPos && Math.abs(playerWorldPos.y - rival.assembly.root.position.y) > 2.0) continue;

      const ds = this.track.signedDeltaS(playerS, rival.trackS, playerSegmentId);
      const dl = playerLat - rival.lateralOffset;
      const dy = Math.abs(playerAirY - (rival.airY || 0));

      if (Math.abs(dl) < 1.78 && Math.abs(ds) < 3.95 && dy < 1.35) {
        rival.bumpCooldown = 0.65;
        const relSpeed = playerSpeedKmh - rival.currentSpeedKmh;
        const pushDir = dl >= 0 ? 1 : -1;
        const isTakedown = (isNitroActive && relSpeed > 18) || relSpeed > 52;
        const severity = isTakedown ? 'takedown' : relSpeed > 38 ? 'medium' : 'light';

        // Knock the AI rival sideways & drop their speed
        rival.lateralOffset += -pushDir * (isTakedown ? 1.8 : 0.7);
        rival.targetLateral = rival.lateralOffset;
        rival.currentSpeedKmh = Math.max(55, rival.currentSpeedKmh * (isTakedown ? 0.52 : 0.85));
        if (isTakedown) {
          rival.stunTimer = 1.6;
        }

        return {
          rival,
          severity,
          isTakedown,
          pushDir,
          relSpeed,
        };
      }
    }
    return null;
  }

  getMinimapRacers() {
    if (!this.track || !this.active) return [];
    return this.rivals
      .filter((r) => r.enabled)
      .map((r) => {
        const pt = this.track.projectToMinimap(
          r.assembly.root.position.x,
          r.assembly.root.position.z
        );
        return {
          id: r.id,
          rank: r.lastDisplayedRank,
          x: pt.x,
          y: pt.y,
          color: r.profile.color,
        };
      });
  }

  update(playerTotalProgress, playerSegmentId, playerS, playerLat, trafficVehicles, obstacles, dt, rampManager = null) {
    if (!this.active || !this.track) return;
    const L = this.track.totalLength;
    const branch = this.track.segments.upper_branch;

    for (const rival of this.rivals) {
      if (!rival.enabled) continue;
      if (rival.bumpCooldown > 0) rival.bumpCooldown = Math.max(0, rival.bumpCooldown - dt);
      if (rival.stunTimer > 0) rival.stunTimer = Math.max(0, rival.stunTimer - dt);
      if (rival.mistakeTimer > 0) rival.mistakeTimer = Math.max(0, rival.mistakeTimer - dt);
      rival.decisionTimer -= dt;
      rival.mistakeCheckCooldown -= dt;

      const segId = rival.segmentId || 'main';
      const seg = this.track.getSegment(segId);
      const ramps = rampManager ? rampManager.getRamps(segId) : [];

      const curFrame = this.track.sampleAt(rival.trackS, null, segId);
      const maxLat = Math.max(2.2, curFrame.halfWidth - 1.35);

      const aheadNear = this.track.sampleAt(rival.trackS + 26, null, segId);
      const aheadFar = this.track.sampleAt(rival.trackS + 58, null, segId);
      const peakCurv = Math.max(
        Math.abs(curFrame.curvature),
        Math.abs(aheadNear.curvature),
        Math.abs(aheadFar.curvature)
      );

      let targetSpeed = rival.profile.baseSpeed;
      if (peakCurv > 0.008) {
        const cornerCap = Math.max(108, 228 - peakCurv * 6400) * rival.profile.cornerSkill;
        targetSpeed = Math.min(targetSpeed, cornerCap);
      }

      const progressGap = playerTotalProgress - rival.totalProgress;
      if (progressGap > 0.06) {
        targetSpeed += 26;
      } else if (progressGap < -0.06) {
        targetSpeed -= 18;
      }

      if (rival.mistakeCheckCooldown <= 0 && peakCurv > 0.011 && rival.stunTimer <= 0) {
        rival.mistakeCheckCooldown = 7 + Math.random() * 6;
        if (Math.random() < rival.profile.mistakeRate) {
          rival.mistakeTimer = 1.2;
          const driftSide = aheadNear.curvature > 0 ? -1 : 1;
          rival.targetLateral = THREE.MathUtils.clamp(driftSide * (maxLat * 0.85), -maxLat, maxLat);
        }
      }

      if (rival.mistakeTimer > 0) targetSpeed *= 0.78;
      if (rival.stunTimer > 0) targetSpeed = Math.min(targetSpeed, 85);

      if (rival.decisionTimer <= 0 && rival.mistakeTimer <= 0) {
        rival.decisionTimer = 0.28 + Math.random() * 0.14;

        let desiredLat =
          Math.abs(aheadNear.curvature) > 0.007
            ? Math.sign(aheadNear.curvature) * maxLat * 0.45
            : ((rival.id % 4) - 1.5) * 3.0;

        // Steer cleanly into upcoming Express Overbridge fork (LEFT or RIGHT) or Main Highway
        if (segId === 'main' && this.track.getBranches) {
          const branches = this.track.getBranches();
          for (const br of branches) {
            const distToSplit = this.track.signedDeltaS(rival.trackS, br.splitS, 'main');
            if (distToSplit > -18 && distToSplit < 58) {
              const side = br.side || 1;
              const takeBranch = side > 0 ? rival.preferUpperBranch : rival.preferRightFork;
              desiredLat = takeBranch ? side * maxLat * 0.65 : -side * maxLat * 0.55;
              break;
            }
          }
        }

        const upcomingRamp = ramps.find((r) => {
          const d = this.track.signedDeltaS(rival.trackS, r.sStart, segId);
          return d > 4 && d < 55 && (r.type === 'bridge' || r.type === 'upper' || (r.id + rival.id) % 2 === 0);
        });
        if (upcomingRamp) {
          desiredLat = upcomingRamp.latCenter;
          if (upcomingRamp.type === 'bridge' || upcomingRamp.type === 'upper') {
            targetSpeed = Math.max(targetSpeed, 188);
          }
        }

        // Only avoid obstacles, traffic, and rivals on the SAME 3D road segment!
        const hazards = [];
        for (const obs of obstacles) {
          if (obs.knocked || obs.type === 'cone' || obs.segmentId !== segId) continue;
          const ds = this.track.signedDeltaS(rival.trackS, obs.s, segId);
          if (ds > 2 && ds < 40) {
            hazards.push({ lat: obs.lateralOffset, w: obs.halfW + 1.35 });
          }
        }
        if (segId === 'main') {
          for (const v of trafficVehicles) {
            const ds = this.track.signedDeltaS(rival.trackS, v.trackS, 'main');
            if (ds > 2 && ds < 36) {
              hazards.push({ lat: v.lateralOffset, w: v.spec.width * 0.55 + 1.2 });
            }
          }
        }
        for (const other of this.rivals) {
          if (other === rival || other.segmentId !== segId) continue;
          const ds = this.track.signedDeltaS(rival.trackS, other.trackS, segId);
          if (ds > 1 && ds < 22) {
            hazards.push({ lat: other.lateralOffset, w: 2.3 });
          }
        }
        if (playerSegmentId === segId) {
          const playerDs = this.track.signedDeltaS(rival.trackS, playerS, segId);
          if (playerDs > 1 && playerDs < 18) {
            hazards.push({ lat: playerLat, w: 2.3 });
          }
        }

        const isClear = (candLat) => !hazards.some((h) => Math.abs(candLat - h.lat) < h.w);

        if (!isClear(desiredLat)) {
          const candidates = [-maxLat * 0.72, -maxLat * 0.25, 0, maxLat * 0.25, maxLat * 0.72];
          candidates.sort((a, b) => Math.abs(a - rival.lateralOffset) - Math.abs(b - rival.lateralOffset));
          const safe = candidates.find(isClear);
          if (safe !== undefined) {
            desiredLat = safe;
          } else {
            targetSpeed = Math.min(targetSpeed, 105);
          }
        }

        rival.targetLateral = THREE.MathUtils.clamp(desiredLat, -maxLat, maxLat);
      }

      rival.targetLateral = THREE.MathUtils.clamp(rival.targetLateral, -maxLat, maxLat);

      const accelRate = rival.currentSpeedKmh < targetSpeed ? 1.9 : 2.8;
      rival.currentSpeedKmh +=
        (targetSpeed - rival.currentSpeedKmh) * (1 - Math.exp(-accelRate * dt));
      const step = (rival.currentSpeedKmh / 3.6) * dt;

      const prevS = rival.trackS;
      rival.trackS = this.track.wrapS(rival.trackS + step, segId);
      if (seg.isLoop && prevS > L * 0.75 && rival.trackS < L * 0.25) {
        rival.completedLaps += 1;
      }

      if (!rival.isAirborne && !rival.onTunnelRoof) {
        const fork = this.track.checkForkOrMerge(rival.segmentId, rival.trackS, rival.lateralOffset);
        if (fork && fork.segmentId !== rival.segmentId) {
          rival.segmentId = fork.segmentId;
          rival.trackS = fork.s;
          rival.lateralOffset = fork.lateralOffset;
        }
      }

      rival.totalProgress =
        rival.completedLaps + this.track.getProgressFraction(rival.segmentId, rival.trackS);

      const dl = rival.targetLateral - rival.lateralOffset;
      rival.lateralOffset += dl * (1 - Math.exp(-4.6 * dt));
      rival.lateralOffset = THREE.MathUtils.clamp(rival.lateralOffset, -maxLat, maxLat);

      // AI Ramp Launch, Tunnel Roof Riding, Airborne Gravity & Multi-Level Landing Physics
      const activeSegId = rival.segmentId;
      const rampHit = rampManager
        ? rampManager.getRampAt(rival.trackS, rival.lateralOffset, this.track, activeSegId)
        : null;
      const gapHere = this.track.getGapAt(rival.trackS, activeSegId);
      const tunnelHere = this.track.getTunnelAt(rival.trackS, activeSegId);
      const speedMs = rival.currentSpeedKmh / 3.6;

      if (!rival.isAirborne) {
        if (rival.onTunnelRoof) {
          if (tunnelHere) {
            rival.airY = TUNNEL_ROOF_Y;
            rival.airPitch = THREE.MathUtils.lerp(rival.airPitch, 0, 1 - Math.exp(-10 * dt));
            rival.airRoll = THREE.MathUtils.lerp(rival.airRoll, 0, 1 - Math.exp(-10 * dt));
          } else {
            rival.onTunnelRoof = false;
            rival.isAirborne = true;
            rival.verticalVel = 1.4;
          }
        } else if (rampHit) {
          if (rival.activeRamp !== rampHit.ramp && rampHit.u > 0.24 && rival.airY < rampHit.surfaceY - 0.65) {
            const sideOut = rival.lateralOffset >= rampHit.ramp.latCenter ? 1 : -1;
            rival.lateralOffset = rampHit.ramp.latCenter + sideOut * (rampHit.ramp.halfWidth + 1.05);
            rival.targetLateral = rival.lateralOffset;
          } else {
            rival.airY = Math.max(rival.airY, rampHit.surfaceY + 0.04);
            rival.activeRamp = rampHit.ramp;
            rival.airPitch = rampHit.slopeAngle * 0.85;
            if (rampHit.u >= 0.94 && rival.currentSpeedKmh > 55) {
              rival.isAirborne = true;
              rival.verticalVel = THREE.MathUtils.clamp(
                speedMs * Math.sin(rampHit.slopeAngle) * rampHit.ramp.boost + 3.4,
                6.0,
                21.0
              );
              rival.airRollVel = rampHit.ramp.barrelRollDir * 6.3;
              rival.activeRamp = null;
            }
          }
        } else if (rival.activeRamp) {
          rival.isAirborne = true;
          rival.verticalVel = THREE.MathUtils.clamp(
            speedMs * Math.sin(rival.activeRamp.slopeAngle) * rival.activeRamp.boost + 3.4,
            6.0,
            21.0
          );
          rival.airRollVel = rival.activeRamp.barrelRollDir * 6.3;
          rival.activeRamp = null;
        } else {
          rival.airY = 0;
          rival.airPitch = THREE.MathUtils.lerp(rival.airPitch, 0, 1 - Math.exp(-10 * dt));
          rival.airRoll = THREE.MathUtils.lerp(rival.airRoll, 0, 1 - Math.exp(-10 * dt));
        }
      } else {
        rival.verticalVel -= 19.8 * dt;
        rival.airY += rival.verticalVel * dt;
        rival.airPitch = THREE.MathUtils.clamp(rival.verticalVel * 0.032, -0.32, 0.45);
        if (Math.abs(rival.airRollVel) > 0.1) {
          rival.airRoll += rival.airRollVel * dt;
          const roofRef = tunnelHere && rival.airY >= TUNNEL_ROOF_Y - 1.2 ? TUNNEL_ROOF_Y : 0;
          if (rival.airY - roofRef < 1.4 && rival.verticalVel < 0) {
            const nearestTurn = Math.round(rival.airRoll / (Math.PI * 2)) * (Math.PI * 2);
            rival.airRoll = THREE.MathUtils.lerp(rival.airRoll, nearestTurn, 1 - Math.exp(-10 * dt));
          }
        }

        const roofFloor =
          tunnelHere && (rival.onTunnelRoof || rival.airY >= TUNNEL_ROOF_Y - 1.2)
            ? TUNNEL_ROOF_Y
            : 0;
        const floorY = gapHere ? -4.0 : Math.max(roofFloor, rampHit ? rampHit.surfaceY : 0);

        if (!gapHere && rival.airY <= floorY) {
          rival.onTunnelRoof = Boolean(tunnelHere && floorY >= TUNNEL_ROOF_Y - 0.1);
          rival.airY = floorY;
          rival.verticalVel = 0;
          rival.isAirborne = false;
          rival.airPitch = 0;
          rival.airRoll = 0;
          rival.airRollVel = 0;
        } else if (gapHere && rival.airY <= -1.8) {
          rival.trackS = this.track.wrapS(gapHere.endS + 4, 'main');
          rival.airY = 0;
          rival.verticalVel = 0;
          rival.isAirborne = false;
          rival.onTunnelRoof = false;
        }
      }

      const yaw = THREE.MathUtils.clamp(-dl * 0.08 + (rival.mistakeTimer > 0 ? 0.14 : 0), -0.25, 0.25);
      const fr = this.track.getWorldTransform(
        rival.trackS,
        rival.lateralOffset,
        yaw,
        rival.assembly.root.position,
        this._tmpQuat,
        rival.segmentId
      );
      rival.assembly.root.position.addScaledVector(fr.up, rival.airY);
      rival.assembly.root.quaternion.copy(this._tmpQuat);
      rival.assembly.chassisGroup.rotation.z =
        THREE.MathUtils.clamp(-fr.curvature * (rival.currentSpeedKmh / 3.6) * 0.08, -0.08, 0.08);
      if (rival.assembly.bodyGroup) {
        rival.assembly.bodyGroup.rotation.z = rival.airRoll;
        rival.assembly.bodyGroup.rotation.x = rival.airPitch;
      }

      const wheelDelta = step / rival.assembly.wheelRadius;
      for (const w of rival.assembly.allWheelSpinMeshes) {
        w.rotation.x -= wheelDelta;
      }
    }

    this.updateRankBadges(playerTotalProgress);
  }

  dispose() {
    for (const rival of this.rivals) {
      rival.badgeSprite.material.dispose();
      this.scene.remove(rival.assembly.root);
    }
    this.rivals = [];
    for (const tex of this.rankBadgeTextures) tex.dispose();
  }
}
