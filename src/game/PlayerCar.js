import * as THREE from 'three';
import { getCarById } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';
import { TUNNEL_ROOF_Y } from './TrackSystem';

const GRAVITY = 19.8;

/**
 * Player-controlled 3D car with spline circuit handling, 7-ramp jump launch physics,
 * gravity, limited air steering, barrel rolls, airborne shadow, and suspension landing physics.
 */
export class PlayerCar {
  constructor(scene, carSpec = getCarById('apex_gt'), customization = {}, upgrades = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.modelAssembly = null;

    // Grounded shadow projection beneath the car (scales/fades when airborne)
    const shadowGeo = new THREE.CircleGeometry(1.4, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: '#020617',
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    this.airShadow = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.airShadow.scale.set(0.95, 1, 1.9);
    this.scene.add(this.airShadow);

    // Performance stats (updated by setCarConfig)
    this.speedKmh = 45;
    this.minSpeedKmh = 0;
    this.baseTopSpeedKmh = 235;
    this.nitroTopSpeedKmh = 310;
    this.accelRate = 68;
    this.nitroAccelRate = 125;
    this.brakeRate = 145;
    this.coastDragRate = 22;
    this.handlingSpeed = 11.5;
    this.gripStat = 0.85;
    this.massKg = 1450;

    // Spline-space & multi-level track state
    this.segmentId = 'main';
    this.trackS = 0;
    this.lateralOffset = 1.8;
    this.headingErr = 0;
    this.spinAngle = 0;
    this.spinVel = 0;

    // Jump & Airborne Physics state
    this.airY = 0;
    this.verticalVel = 0;
    this.isAirborne = false;
    this.airTime = 0;
    this.airPitch = 0;
    this.airRoll = 0;
    this.airRollVel = 0;
    this.barrelRolls = 0;
    this.activeRamp = null;
    this.wasOverGap = false;
    this.onTunnelRoof = false;

    this.nitro = 100;
    this.isNitroActive = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.steerFactor = 0;
    this.lateralVelocity = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;
    this.suspBounceY = 0;
    this.suspVelY = 0;

    // Impact, damage & hazard state
    this.instabilityTimer = 0;
    this.oilSlipTimer = 0;
    this.damageLevel = 0; // 0..100
    this.barrierCooldown = 0;
    this.lapSwitchTimer = 0;
    this.lapSwitchTargetLat = 0;
    this.isFlipped = false;
    this.flipTimer = 0;
    this.flipDir = 1;

    this.forwardDir = new THREE.Vector3(0, 0, -1);
    this.rightDir = new THREE.Vector3(1, 0, 0);
    this.upDir = new THREE.Vector3(0, 1, 0);
    this._tmpQuat = new THREE.Quaternion();
    this._shadowPos = new THREE.Vector3();
    this._shadowQuat = new THREE.Quaternion();

    this.setCarConfig(carSpec, customization, upgrades);
    this.reset();
    this.scene.add(this.group);
  }

  setCarConfig(carSpec, customization = {}, upgrades = {}) {
    if (this.modelAssembly) {
      this.group.remove(this.modelAssembly.root);
    }

    this.carSpec = carSpec;
    this.modelAssembly = buildCarModel(carSpec, customization);
    this.group.add(this.modelAssembly.root);

    const engineLvl = upgrades.engine || 0;
    const turboLvl = upgrades.turbo || 0;
    const handlingLvl = upgrades.handling || 0;
    const brakesLvl = upgrades.brakes || 0;

    this.baseTopSpeedKmh = carSpec.stats.topSpeed + engineLvl * 10;
    this.nitroTopSpeedKmh = this.baseTopSpeedKmh + 68 + turboLvl * 10;
    this.accelRate = 42 + carSpec.stats.acceleration * 0.44 + engineLvl * 5 + turboLvl * 4;
    this.nitroAccelRate = this.accelRate + 58 + turboLvl * 8;
    this.handlingSpeed = 7.6 + (carSpec.stats.handling / 100) * 6.0 + handlingLvl * 0.72;
    this.brakeRate = 98 + carSpec.stats.braking * 0.74 + brakesLvl * 12;
    this.gripStat = THREE.MathUtils.clamp(
      0.72 + (carSpec.stats.handling / 100) * 0.34 + handlingLvl * 0.03,
      0.7,
      1.15
    );

    const massByShape = { suv: 2050, muscle: 1680, sedan: 1600, grandtourer: 1560 };
    this.massKg = massByShape[carSpec.shape] || 1380;
  }

  reset(initialSpeedKmh = 45, initialLateral = 1.8, initialS = 0, initialSegmentId = 'main') {
    this.segmentId = initialSegmentId;
    this.trackS = initialS;
    this.lateralOffset = initialLateral;
    this.headingErr = 0;
    this.spinAngle = 0;
    this.spinVel = 0;

    this.airY = 0;
    this.verticalVel = 0;
    this.isAirborne = false;
    this.airTime = 0;
    this.airPitch = 0;
    this.airRoll = 0;
    this.airRollVel = 0;
    this.barrelRolls = 0;
    this.activeRamp = null;
    this.wasOverGap = false;
    this.onTunnelRoof = false;

    this.group.position.set(initialLateral, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.quaternion.identity();

    this.speedKmh = initialSpeedKmh;
    this.nitro = 100;
    this.isNitroActive = false;
    this.isBraking = false;
    this.isDrifting = false;
    this.steerFactor = 0;
    this.lateralVelocity = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;
    this.suspBounceY = 0;
    this.suspVelY = 0;
    this.instabilityTimer = 0;
    this.oilSlipTimer = 0;
    this.damageLevel = 0;
    this.barrierCooldown = 0;
    this.lapSwitchTimer = 0;
    this.lapSwitchTargetLat = 0;
    this.isFlipped = false;
    this.flipTimer = 0;
    this.flipDir = 1;
    this.updateDamageVisuals(0);
  }

  triggerLapLaneSwitch() {
    this.nitro = Math.min(100, this.nitro + 24);
  }

  applyImpact({
    speedMultiplier = 0.75,
    minSpeedKmh = 25,
    lateralImpulse = 0,
    yawKick = 0,
    spinImpulse = 0,
    instabilitySec = 0.5,
    damageAdd = 15,
    bounceUp = 1.2,
  }) {
    const massScale = 1450 / this.massKg;
    this.speedKmh = Math.max(minSpeedKmh, this.speedKmh * speedMultiplier);
    this.lateralVelocity += lateralImpulse * massScale;
    this.headingErr = THREE.MathUtils.clamp(this.headingErr + yawKick * massScale, -0.55, 0.55);
    this.spinVel += spinImpulse * massScale;
    this.instabilityTimer = Math.max(this.instabilityTimer, instabilitySec);
    this.damageLevel = Math.min(100, this.damageLevel + damageAdd);
    this.suspVelY += bounceUp;

    // Heavy high-speed collisions launch & roll the car so it can flip upside down!
    if (damageAdd >= 22 && bounceUp >= 1.8 && !this.isFlipped) {
      this.isAirborne = true;
      this.airTime = Math.max(this.airTime, 0.05);
      this.verticalVel = Math.max(this.verticalVel, 5.6);
      this.airRollVel = (lateralImpulse >= 0 ? -1 : 1) * 5.9;
    }
    this.updateDamageVisuals(0);
  }

  updateDamageVisuals(dt = 0) {
    const m = this.modelAssembly;
    if (!m) return;
    const d = THREE.MathUtils.clamp(this.damageLevel / 100, 0, 1);

    if (m.paintMat && m.basePaintHex) {
      const base = new THREE.Color(m.basePaintHex);
      const burnt = new THREE.Color('#1f2937');
      m.paintMat.color.copy(base).lerp(burnt, d * 0.55);
      m.paintMat.roughness = 0.18 + d * 0.62;
      m.paintMat.metalness = 0.78 - d * 0.55;
    }
    if (m.hood) {
      const rattle = d > 0.35 && dt > 0 ? Math.sin(performance.now() * 0.045) * 0.03 * d : 0;
      m.hood.rotation.x = (m.hood.userData.baseRotX ?? 0.08) - d * 0.25 + rattle;
      m.hood.rotation.z = d * 0.085;
      m.hood.position.y = (m.hood.userData.baseY ?? 0.7) + d * 0.07;
    }
    if (m.splitter) {
      m.splitter.rotation.z = -d * 0.09;
      m.splitter.rotation.x = d * 0.12;
    }
    if (m.spoilerGroup) {
      m.spoilerGroup.rotation.z = d * 0.13;
      m.spoilerGroup.rotation.x = -d * 0.11;
    }
    if (m.headLightMat) {
      if (d > 0.55) {
        const flickerOn = Math.sin(performance.now() * 0.035) > -0.25;
        if (flickerOn) {
          m.headLightMat.color.setRGB(2.0, 1.65, 0.55);
        } else {
          m.headLightMat.color.setRGB(0.28, 0.34, 0.42);
        }
      } else {
        m.headLightMat.color.setRGB(2.2, 2.05, 1.45);
      }
    }
  }

  applyOilSlip() {
    this.oilSlipTimer = Math.max(this.oilSlipTimer, 1.25);
    const kickDir = Math.random() > 0.5 ? 1 : -1;
    this.lateralVelocity += kickDir * 4.5;
    this.headingErr = THREE.MathUtils.clamp(this.headingErr + kickDir * 0.16, -0.45, 0.45);
    this.instabilityTimer = Math.max(this.instabilityTimer, 0.65);
  }

  syncToTrack(trackSystem) {
    if (!trackSystem) return null;
    const frame = trackSystem.getWorldTransform(
      this.trackS,
      this.lateralOffset,
      this.headingErr + this.spinAngle,
      this.group.position,
      this._tmpQuat,
      this.segmentId
    );
    // Keep tires seated flush ON TOP of the +0.03 road deck without sinking
    const verticalOffset = 0.04 + this.airY + Math.max(-0.08, this.suspBounceY);
    this.group.position.addScaledVector(frame.up, verticalOffset);
    this.group.quaternion.copy(this._tmpQuat);
    this.forwardDir.copy(frame.forward);
    this.rightDir.copy(frame.right);
    this.upDir.copy(frame.up);

    // Update projected ground shadow beneath the car (on active road or on top of tunnel roof)
    const overGap = Boolean(trackSystem.getGapAt(this.trackS, this.segmentId));
    const tunnelHere = trackSystem.getTunnelAt(this.trackS, this.segmentId);
    const roofShadow = Boolean(tunnelHere && (this.onTunnelRoof || this.airY >= TUNNEL_ROOF_Y - 1.2));
    if (this.airShadow) {
      this.airShadow.visible = this.group.visible && !overGap;
      if (this.airShadow.visible) {
        trackSystem.getWorldTransform(
          this.trackS,
          this.lateralOffset,
          this.headingErr + this.spinAngle,
          this._shadowPos,
          this._shadowQuat,
          this.segmentId
        );
        const shadowBaseY = roofShadow ? TUNNEL_ROOF_Y + 0.06 : 0.06;
        this.airShadow.position.copy(this._shadowPos).addScaledVector(frame.up, shadowBaseY);
        this.airShadow.quaternion.copy(this._shadowQuat);
        const h = Math.max(0, this.airY - (shadowBaseY - 0.06));
        const sScale = Math.max(0.45, 1 - h * 0.055);
        this.airShadow.scale.set(0.95 * sScale, 1, 1.9 * sScale);
        this.shadowMat.opacity = Math.max(0.16, 0.52 - h * 0.045);
      }
    }

    return frame;
  }

  update(input, dt, trackSystem = null, rampManager = null) {
    if (this.instabilityTimer > 0) this.instabilityTimer = Math.max(0, this.instabilityTimer - dt);
    if (this.oilSlipTimer > 0) this.oilSlipTimer = Math.max(0, this.oilSlipTimer - dt);
    if (this.barrierCooldown > 0) this.barrierCooldown = Math.max(0, this.barrierCooldown - dt);

    const frame = trackSystem ? trackSystem.sampleAt(this.trackS, null, this.segmentId) : null;
    const curvature = frame ? frame.curvature : 0;
    const bankAngle = frame ? frame.bankAngle : 0;
    const slope = frame ? frame.forward.y : 0;
    const halfWidth = frame ? frame.halfWidth : 7.2;

    const canUseNitro = input.nitro && this.nitro > 1 && this.speedKmh > 15 && !input.brake;
    this.isNitroActive = canUseNitro;
    if (this.isNitroActive) {
      this.nitro = Math.max(0, this.nitro - 24 * dt);
    } else {
      const regenRate = this.isDrifting ? 18.5 : 8.5;
      this.nitro = Math.min(100, this.nitro + regenRate * dt);
    }

    this.isBraking = !this.isAirborne && input.brake && this.speedKmh > 0.5;
    const dmgSpeedPenalty = 1 - Math.max(0, (this.damageLevel - 40) / 60) * 0.16;
    const topSpeed = (this.isNitroActive ? this.nitroTopSpeedKmh : this.baseTopSpeedKmh) * dmgSpeedPenalty;

    let targetPitch = 0;
    if (this.isFlipped) {
      // Skidding upside down on roof: heavy friction drag until auto-recovery
      this.speedKmh = Math.max(12, this.speedKmh - 62 * dt);
      this.isNitroActive = false;
      this.isBraking = false;
    } else if (this.isAirborne) {
      // Preserve forward speed in air; nitro still accelerates forward!
      if (this.isNitroActive) {
        this.speedKmh = Math.min(topSpeed + 14, this.speedKmh + this.nitroAccelRate * 0.72 * dt);
      } else {
        this.speedKmh = Math.max(25, this.speedKmh - 3.5 * dt);
      }
    } else if (input.brake) {
      this.speedKmh = Math.max(this.minSpeedKmh, this.speedKmh - this.brakeRate * dt);
      targetPitch = -0.028;
    } else if (this.isNitroActive) {
      this.speedKmh = Math.min(topSpeed, this.speedKmh + this.nitroAccelRate * dt);
      targetPitch = 0.036;
    } else if (input.accelerate) {
      if (this.speedKmh > topSpeed) {
        this.speedKmh = Math.max(topSpeed, this.speedKmh - this.coastDragRate * 1.4 * dt);
      } else {
        this.speedKmh = Math.min(topSpeed, this.speedKmh + this.accelRate * dt);
      }
      targetPitch = 0.018;
    } else {
      this.speedKmh = Math.max(this.minSpeedKmh, this.speedKmh - this.coastDragRate * dt);
    }

    if (!this.isAirborne && this.speedKmh > 5) {
      const gentleSlope = THREE.MathUtils.clamp(slope, -0.18, 0.18);
      this.speedKmh = Math.max(0, Math.min(topSpeed + 12, this.speedKmh - gentleSlope * 14 * dt));
    }

    let rawSteer = 0;
    if (typeof input.steerAxis === 'number' && input.steerAxis !== 0) {
      rawSteer = Math.max(-1, Math.min(1, input.steerAxis));
    } else {
      if (input.left) rawSteer -= 1;
      if (input.right) rawSteer += 1;
    }

    if (this.instabilityTimer > 0 && !this.isAirborne) {
      const wobble = Math.sin(performance.now() * 0.028) * 0.28 * Math.min(1, this.instabilityTimer * 1.5);
      rawSteer = THREE.MathUtils.clamp(rawSteer * 0.65 + wobble, -1, 1);
    }

    const steerLerp = 1 - Math.exp(-8.5 * dt);
    this.steerFactor = THREE.MathUtils.lerp(this.steerFactor, rawSteer, steerLerp);

    const speedMs = this.speedKmh / 3.6;
    const speedRatio = Math.min(this.speedKmh / 150, 1);
    const highSpeedDamp = 1 - Math.max(0, (this.speedKmh - 190) / 360) * 0.28;
    const minSteerAuthority = this.speedKmh > 2 ? 0.36 : 0;

    // Limited air steering when airborne; minimal steering while upside down
    const airControlScale = this.isFlipped ? 0.12 : this.isAirborne ? 0.42 : 1.0;

    const curveLoad = Math.abs(curvature) * speedMs;
    this.isDrifting =
      !this.isAirborne &&
      this.speedKmh > 95 &&
      Math.abs(this.steerFactor) > 0.52 &&
      (this.isBraking || curveLoad > 0.35 || this.oilSlipTimer > 0);

    const effectiveGrip =
      this.gripStat *
      (this.oilSlipTimer > 0 ? 0.38 : this.isDrifting ? 0.82 : 1.0) *
      (this.instabilityTimer > 0 ? 0.65 : 1.0);

    const steerAuthority =
      (minSteerAuthority + speedRatio * 0.85) *
      this.handlingSpeed *
      highSpeedDamp *
      effectiveGrip *
      airControlScale;
    const targetDriverLat = this.steerFactor * steerAuthority;

    const centrifugalAccel = this.isAirborne
      ? 0
      : -curvature * speedMs * speedMs * 0.072 + Math.sin(bankAngle) * 4.5;

    const latFollow = 1 - Math.exp(-(this.isAirborne ? 4.5 : this.oilSlipTimer > 0 ? 3.2 : this.isDrifting ? 7.5 : 12.5) * dt);
    this.lateralVelocity = THREE.MathUtils.lerp(this.lateralVelocity, targetDriverLat, latFollow);
    this.lateralVelocity += centrifugalAccel * dt;
    this.lateralVelocity = THREE.MathUtils.clamp(this.lateralVelocity, -24, 24);

    if (this.isDrifting && !this.isNitroActive) {
      this.speedKmh = Math.max(45, this.speedKmh - Math.abs(this.steerFactor) * 8.5 * dt);
    }

    this.lateralOffset += this.lateralVelocity * dt;

    if (Math.abs(this.spinVel) > 0.05 || Math.abs(this.spinAngle) > 0.01) {
      this.spinAngle += this.spinVel * dt;
      this.spinVel *= Math.exp(-3.8 * dt);
      if (Math.abs(this.spinVel) < 0.6) {
        this.spinAngle = THREE.MathUtils.lerp(this.spinAngle, 0, 1 - Math.exp(-5.5 * dt));
      }
    } else {
      this.spinAngle = 0;
    }

    const driftSlipYaw = this.isDrifting ? -this.steerFactor * 0.16 : 0;
    const desiredHeading = THREE.MathUtils.clamp(
      -this.steerFactor * 0.095 * (0.2 + speedRatio * 0.8) * (this.isAirborne ? 0.55 : 1) + driftSlipYaw,
      -0.36,
      0.36
    );
    this.headingErr = THREE.MathUtils.lerp(this.headingErr, desiredHeading, 1 - Math.exp(-7.5 * dt));

    // Guardrail boundary collision
    const maxLat = Math.max(2.6, halfWidth - 1.15);
    let hitBarrier = null;
    if (Math.abs(this.lateralOffset) > maxLat) {
      const side = Math.sign(this.lateralOffset);
      const wallSpeed = Math.abs(this.lateralVelocity);
      this.lateralOffset = side * maxLat;
      this.lateralVelocity = -side * Math.max(1.8, wallSpeed * 0.42);
      this.steerFactor = side > 0 ? Math.min(0, this.steerFactor) : Math.max(0, this.steerFactor);

      if (!this.isAirborne && this.barrierCooldown <= 0 && this.speedKmh > 50) {
        this.barrierCooldown = 0.35;
        const severity = wallSpeed > 7.5 || this.speedKmh > 190 ? 'medium' : 'light';
        this.speedKmh = Math.max(35, this.speedKmh * (severity === 'medium' ? 0.84 : 0.94));
        this.headingErr = THREE.MathUtils.clamp(this.headingErr + side * 0.09, -0.38, 0.38);
        this.damageLevel = Math.min(100, this.damageLevel + (severity === 'medium' ? 7 : 3));
        hitBarrier = { side, severity, speedKmh: this.speedKmh };
      }
    }

    // Match true 3D forward velocity smoothly around curved inner/outer lanes without corner speed warps
    const arcFactor = THREE.MathUtils.clamp(
      1 / Math.max(0.7, 1 - curvature * this.lateralOffset * 0.75),
      0.84,
      1.18
    );
    const forwardStep = speedMs * dt * arcFactor;
    let routeChanged = null;
    if (trackSystem) {
      this.trackS = trackSystem.wrapS(this.trackS + forwardStep, this.segmentId);
      if (!this.isAirborne && !this.onTunnelRoof) {
        const fork = trackSystem.checkForkOrMerge(this.segmentId, this.trackS, this.lateralOffset);
        if (fork && fork.segmentId !== this.segmentId) {
          this.segmentId = fork.segmentId;
          this.trackS = fork.s;
          this.lateralOffset = fork.lateralOffset;
          routeChanged = fork.segmentId;
        }
      }
    } else {
      this.group.position.z -= forwardStep;
    }

    // --- JUMP RAMP, AIRBORNE & MULTI-LEVEL 3D LANDING PHYSICS ---
    let jumpLaunched = null;
    let landingInfo = null;
    let fellInGap = null;
    let justRecoveredFlip = false;

    const gapHere = trackSystem ? trackSystem.getGapAt(this.trackS, this.segmentId) : null;
    const tunnelHere = trackSystem ? trackSystem.getTunnelAt(this.trackS, this.segmentId) : null;
    const rampHit =
      trackSystem && rampManager
        ? rampManager.getRampAt(this.trackS, this.lateralOffset, trackSystem, this.segmentId)
        : null;

    if (this.isFlipped) {
      // Slide upside down on roof (~1.2s), then roll smoothly back upright over 0.45s!
      this.flipTimer -= dt;
      if (this.flipTimer > 0.45) {
        this.airRoll = Math.PI;
        this.airY = 0.16;
      } else if (this.flipTimer > 0) {
        const recT = 1 - this.flipTimer / 0.45;
        const eased = recT * recT * (3 - 2 * recT);
        this.airRoll = Math.PI + this.flipDir * Math.PI * eased;
        this.airY = 0.16 + Math.sin(recT * Math.PI) * 0.58;
        this.speedKmh = Math.max(this.speedKmh, 74);
      } else {
        this.isFlipped = false;
        this.flipTimer = 0;
        this.airRoll = 0;
        this.airY = 0;
        this.suspVelY = -4.2;
        this.speedKmh = Math.max(this.speedKmh, 82);
        this.instabilityTimer = 0.35;
        justRecoveredFlip = true;
      }
    } else if (!this.isAirborne) {
      if (this.onTunnelRoof) {
        if (tunnelHere) {
          this.airY = TUNNEL_ROOF_Y;
          this.airPitch = THREE.MathUtils.lerp(this.airPitch, 0, 1 - Math.exp(-12 * dt));
          this.airRoll = THREE.MathUtils.lerp(this.airRoll, 0, 1 - Math.exp(-12 * dt));
        } else {
          // Drove off the end of the tunnel roof -> drop/launch back toward the highway!
          this.onTunnelRoof = false;
          this.isAirborne = true;
          this.verticalVel = 1.6;
          this.airTime = 0;
        }
      } else if (rampHit) {
        const isSideWallStrike =
          this.activeRamp !== rampHit.ramp &&
          rampHit.u > 0.24 &&
          this.airY < rampHit.surfaceY - 0.65;

        if (isSideWallStrike) {
          // Solid ramp side-wall deflection: push outside ramp edge instead of clipping inside ramp mesh!
          const sideOut = this.lateralOffset >= rampHit.ramp.latCenter ? 1 : -1;
          this.lateralOffset = rampHit.ramp.latCenter + sideOut * (rampHit.ramp.halfWidth + 1.05);
          this.lateralVelocity = sideOut * 5.2;
          if (this.barrierCooldown <= 0 && this.speedKmh > 55) {
            this.barrierCooldown = 0.35;
            this.speedKmh = Math.max(40, this.speedKmh * 0.85);
            this.damageLevel = Math.min(100, this.damageLevel + 10);
            this.instabilityTimer = 0.32;
            hitBarrier = { side: sideOut, severity: 'medium', speedKmh: this.speedKmh };
          }
        } else {
          this.airY = Math.max(this.airY, rampHit.surfaceY + 0.04);
          this.activeRamp = rampHit.ramp;
          this.airPitch = rampHit.slopeAngle * 0.85;
          this.airRoll = rampHit.ramp.barrelRollDir !== 0
            ? rampHit.u * rampHit.ramp.barrelRollDir * 0.35
            : 0;

          if (rampHit.u >= 0.94 && this.speedKmh >= 48) {
            this.launchFromRamp(rampHit.ramp, speedMs, rawSteer);
            jumpLaunched = {
              rampType: rampHit.ramp.type,
              isBarrelRoll: Math.abs(this.airRollVel) > 1,
            };
          }
        }
      } else if (this.activeRamp) {
        const ramp = this.activeRamp;
        if (this.speedKmh >= 48) {
          this.launchFromRamp(ramp, speedMs, rawSteer);
          jumpLaunched = {
            rampType: ramp.type,
            isBarrelRoll: Math.abs(this.airRollVel) > 1,
          };
        } else {
          this.airY = 0;
          this.activeRamp = null;
        }
      } else if (gapHere) {
        this.isAirborne = true;
        this.verticalVel = -1.5;
        this.airTime = 0;
      } else {
        this.airY = THREE.MathUtils.lerp(this.airY, 0, 1 - Math.exp(-18 * dt));
        this.airPitch = THREE.MathUtils.lerp(this.airPitch, 0, 1 - Math.exp(-12 * dt));
        this.airRoll = THREE.MathUtils.lerp(this.airRoll, 0, 1 - Math.exp(-12 * dt));
      }
    } else {
      // In-Air Trajectory
      this.verticalVel -= GRAVITY * dt;
      this.airY += this.verticalVel * dt;
      this.airTime += dt;

      // Prevent jumping straight upward through a tunnel ceiling from inside
      if (!this.onTunnelRoof && tunnelHere && this.airY > 4.6 && this.airY < TUNNEL_ROOF_Y - 1.2 && this.verticalVel > 0) {
        this.airY = 4.6;
        this.verticalVel = -Math.abs(this.verticalVel) * 0.45;
      }

      const targetAirPitch = THREE.MathUtils.clamp(this.verticalVel * 0.032, -0.34, 0.48);
      this.airPitch = THREE.MathUtils.lerp(this.airPitch, targetAirPitch, 1 - Math.exp(-6 * dt));

      if (Math.abs(this.airRollVel) > 0.1) {
        const steerRoll = !this.isFlipped && Math.abs(rawSteer) > 0.45 ? rawSteer * 2.4 : 0;
        this.airRoll += (this.airRollVel + steerRoll) * dt;
        this.barrelRolls = Math.max(
          this.barrelRolls,
          Math.floor((Math.abs(this.airRoll) + 0.45) / (Math.PI * 2))
        );
        const twoPi = Math.PI * 2;
        const nRoll = ((this.airRoll % twoPi) + twoPi) % twoPi;
        const rErr = Math.min(nRoll, twoPi - nRoll);
        const roofHeightRef = tunnelHere && this.airY >= TUNNEL_ROOF_Y - 1.2 ? TUNNEL_ROOF_Y : 0;
        if (this.airY - roofHeightRef < 1.2 && this.verticalVel < 0 && rErr < 0.65) {
          const nearestTurn = Math.round(this.airRoll / twoPi) * twoPi;
          this.airRoll = THREE.MathUtils.lerp(this.airRoll, nearestTurn, 1 - Math.exp(-10 * dt));
        }
      } else if (Math.abs(this.steerFactor) > 0.25) {
        this.airRoll = THREE.MathUtils.lerp(
          this.airRoll,
          -this.steerFactor * 0.22,
          1 - Math.exp(-6 * dt)
        );
      }

      // Check true 3D multi-level landing surface across lower roads, upper flyovers & tunnel roofs
      const curFr = trackSystem ? trackSystem.sampleAt(this.trackS, null, this.segmentId) : null;
      let multiSurface = null;
      if (trackSystem && curFr && this.airTime > 0.16 && this.verticalVel <= 1.5) {
        const predWorldPos = curFr.center
          .clone()
          .addScaledVector(curFr.right, this.lateralOffset)
          .addScaledVector(curFr.up, this.airY);
        multiSurface = trackSystem.findLandingSurface3D(
          predWorldPos,
          this.segmentId,
          this.trackS,
          this.airY,
          rampManager
        );
      }

      const roofFloor =
        tunnelHere && (this.onTunnelRoof || this.airY >= TUNNEL_ROOF_Y - 1.2)
          ? TUNNEL_ROOF_Y
          : 0;
      const groundFloor = gapHere ? -4.5 : Math.max(roofFloor, rampHit ? rampHit.surfaceY : 0);

      if (multiSurface && multiSurface.switchedLevel) {
        // Road-to-road transfer (e.g. lower ramp -> upper elevated highway or upper -> lower road)!
        const impactSpeed = Math.abs(this.verticalVel);
        this.suspVelY = -Math.min(7.5, impactSpeed * 0.45);
        this.suspBounceY = -0.2;
        this.segmentId = multiSurface.segmentId;
        this.trackS = multiSurface.s;
        this.lateralOffset = multiSurface.lateralOffset;
        this.onTunnelRoof = multiSurface.onTunnelRoof;
        this.nitro = Math.min(100, this.nitro + 18);
        landingInfo = {
          airTime: this.airTime,
          barrelRolls: this.barrelRolls,
          isPerfect: true,
          impactSpeed,
          landedOnTunnelRoof: multiSurface.onTunnelRoof,
          switchedLevel: multiSurface.segmentId,
        };
        this.airY = multiSurface.relAirY;
        this.verticalVel = 0;
        this.isAirborne = false;
        this.airTime = 0;
        this.airPitch = 0;
        this.airRoll = 0;
        this.airRollVel = 0;
        this.barrelRolls = 0;
        this.activeRamp = null;
      } else if (gapHere && this.airY <= -1.8) {
        fellInGap = { gap: gapHere };
        this.trackS = trackSystem.wrapS(gapHere.endS + 4.5, this.segmentId);
        this.airY = 0.2;
        this.verticalVel = 0;
        this.isAirborne = false;
        this.onTunnelRoof = false;
        this.airTime = 0;
        this.airPitch = 0;
        this.airRoll = 0;
        this.airRollVel = 0;
        this.barrelRolls = 0;
        this.speedKmh = Math.max(55, this.speedKmh * 0.55);
        this.instabilityTimer = 0.55;
        this.damageLevel = Math.min(100, this.damageLevel + 16);
      } else if (!gapHere && this.airY <= groundFloor) {
        const impactSpeed = Math.abs(this.verticalVel);
        const twoPi = Math.PI * 2;
        const normRoll = ((this.airRoll % twoPi) + twoPi) % twoPi;
        const rollErr = Math.min(normRoll, twoPi - normRoll);
        const landedUpsideDown = rollErr > 1.48;
        const isPerfect = !landedUpsideDown && rollErr < 0.7 && impactSpeed < 16.5;

        this.suspVelY = -Math.min(7.8, impactSpeed * 0.48);
        this.suspBounceY = -0.22;

        if (landedUpsideDown) {
          this.isFlipped = true;
          this.flipTimer = 1.65;
          this.flipDir = normRoll >= Math.PI ? -1 : 1;
          this.airRoll = Math.PI;
          this.speedKmh = Math.max(25, this.speedKmh * 0.48);
          this.instabilityTimer = 0.85;
          this.damageLevel = Math.min(100, this.damageLevel + 24);
        } else if (isPerfect) {
          this.speedKmh = Math.max(40, this.speedKmh * 0.98);
          if (this.airTime > 0.35) {
            this.nitro = Math.min(100, this.nitro + (this.barrelRolls > 0 ? 22 : 12));
          }
        } else {
          const lossFactor = THREE.MathUtils.clamp(0.92 - Math.max(0, impactSpeed - 12) * 0.018, 0.72, 0.9);
          this.speedKmh = Math.max(35, this.speedKmh * lossFactor);
          this.instabilityTimer = Math.max(this.instabilityTimer, 0.35);
          this.damageLevel = Math.min(100, this.damageLevel + 8);
        }

        const landedOnTunnelRoof = Boolean(tunnelHere && groundFloor >= TUNNEL_ROOF_Y - 0.1);
        this.onTunnelRoof = landedOnTunnelRoof && !landedUpsideDown;

        if (this.airTime > 0.16 || landedUpsideDown) {
          landingInfo = {
            airTime: this.airTime,
            barrelRolls: this.barrelRolls,
            isPerfect,
            impactSpeed,
            landedOnTunnelRoof: this.onTunnelRoof,
            landedUpsideDown,
          };
        }

        this.airY = landedUpsideDown ? 0.16 : groundFloor;
        this.verticalVel = 0;
        this.isAirborne = false;
        this.airTime = 0;
        this.airPitch = 0;
        if (!landedUpsideDown) {
          this.airRoll = 0;
        }
        this.airRollVel = 0;
        this.barrelRolls = 0;
        this.activeRamp = null;
      }
    }

    if (trackSystem) {
      this.syncToTrack(trackSystem);
    }

    // Suspension spring & body roll/pitch + airborne pitch/roll
    this.suspVelY += (-this.suspBounceY * 140 - this.suspVelY * 13) * dt;
    this.suspBounceY += this.suspVelY * dt;
    if (Math.abs(this.suspBounceY) < 0.001 && Math.abs(this.suspVelY) < 0.01) {
      this.suspBounceY = 0;
      this.suspVelY = 0;
    }

    const lateralG = this.isAirborne ? 0 : this.steerFactor * speedRatio + curvature * speedMs * 0.25;
    const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.068, -0.1, 0.1);
    this.rollAngle = THREE.MathUtils.lerp(this.rollAngle, targetRoll, 1 - Math.exp(-8 * dt));
    this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, targetPitch, 1 - Math.exp(-8.5 * dt));

    // Grounded chassis suspension roll/pitch; whole car (body + wheels) rotates on bodyGroup
    this.modelAssembly.chassisGroup.rotation.z = this.rollAngle;
    this.modelAssembly.chassisGroup.rotation.x = this.pitchAngle;
    if (this.modelAssembly.bodyGroup) {
      this.modelAssembly.bodyGroup.rotation.z = this.airRoll;
      this.modelAssembly.bodyGroup.rotation.x = this.airPitch;
    }

    const wheelSteerRad = -this.steerFactor * 0.34;
    for (const pivot of this.modelAssembly.frontWheelSteerPivots) {
      pivot.rotation.y = wheelSteerRad;
    }

    this.updateDamageVisuals(dt);

    const wheelSpinDelta = this.isFlipped ? 0 : forwardStep / this.modelAssembly.wheelRadius;
    for (const spinMesh of this.modelAssembly.allWheelSpinMeshes) {
      spinMesh.rotation.x -= wheelSpinDelta;
    }

    if (this.isBraking) {
      this.modelAssembly.tailLightMat.color.setRGB(3.1, 0.16, 0.16);
    } else {
      this.modelAssembly.tailLightMat.color.setRGB(1.05, 0.12, 0.12);
    }

    for (const flame of this.modelAssembly.nitroFlames) {
      flame.visible = this.isNitroActive && !this.isFlipped;
      if (flame.visible) {
        const flicker = 0.85 + Math.random() * 0.6;
        flame.scale.set(1, 1, flicker);
      }
    }

    return {
      distanceDelta: forwardStep,
      segmentId: this.segmentId,
      routeChanged,
      trackS: this.trackS,
      lateralOffset: this.lateralOffset,
      airY: this.airY,
      isAirborne: this.isAirborne,
      isFlipped: this.isFlipped,
      justRecoveredFlip,
      airTime: this.airTime,
      barrelRolls: this.barrelRolls,
      speedKmh: this.speedKmh,
      nitro: this.nitro,
      isNitroActive: this.isNitroActive,
      isBraking: this.isBraking,
      isDrifting: this.isDrifting,
      steerFactor: this.steerFactor,
      damageLevel: this.damageLevel,
      oilSlip: this.oilSlipTimer > 0,
      hitBarrier,
      jumpLaunched,
      landingInfo,
      fellInGap,
    };
  }

  launchFromRamp(ramp, speedMs, rawSteer) {
    this.isAirborne = true;
    this.activeRamp = null;
    this.airTime = 0;
    this.barrelRolls = 0;
    this.airY = Math.max(this.airY, ramp.height);

    const upVel = THREE.MathUtils.clamp(
      speedMs * Math.sin(ramp.slopeAngle) * ramp.boost + 3.4,
      5.5,
      22.0
    );
    this.verticalVel = upVel;
    this.airPitch = ramp.slopeAngle * 1.05;

    if (ramp.barrelRollDir !== 0) {
      this.airRollVel = ramp.barrelRollDir * 7.45;
    } else if (
      Math.abs(rawSteer) > 0.72 &&
      this.speedKmh > 155 &&
      (ramp.type === 'mega' || ramp.type === 'cliff' || ramp.type === 'bridge')
    ) {
      this.airRollVel = Math.sign(rawSteer) * 6.1;
    } else {
      this.airRollVel = 0;
    }
  }

  get position() {
    return this.group.position;
  }

  dispose() {
    this.scene.remove(this.group);
    this.scene.remove(this.airShadow);
    this.airShadow.geometry.dispose();
    this.shadowMat.dispose();
  }
}
