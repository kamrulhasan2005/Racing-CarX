import * as THREE from 'three';
import { getCarById } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';

/**
 * Player-controlled 3D car with spline-based circuit physics:
 * speed-dependent steering, tire grip, controlled drifting, centrifugal cornering,
 * body roll/pitch suspension, slope gravity, oil slip, and crash impact reactions.
 */
export class PlayerCar {
  constructor(scene, carSpec = getCarById('apex_gt'), customization = {}, upgrades = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.modelAssembly = null;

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

    // Spline-space & vehicle state
    this.trackS = 0;
    this.lateralOffset = 1.8;
    this.headingErr = 0;
    this.spinAngle = 0;
    this.spinVel = 0;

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

    this.forwardDir = new THREE.Vector3(0, 0, -1);
    this.rightDir = new THREE.Vector3(1, 0, 0);
    this.upDir = new THREE.Vector3(0, 1, 0);
    this._tmpQuat = new THREE.Quaternion();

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
    this.gripStat = THREE.MathUtils.clamp(0.72 + (carSpec.stats.handling / 100) * 0.34 + handlingLvl * 0.03, 0.7, 1.15);

    const massByShape = { suv: 2050, muscle: 1680, sedan: 1600, grandtourer: 1560 };
    this.massKg = massByShape[carSpec.shape] || 1380;
  }

  reset(initialSpeedKmh = 45, initialLateral = 1.8, initialS = 0) {
    this.trackS = initialS;
    this.lateralOffset = initialLateral;
    this.headingErr = 0;
    this.spinAngle = 0;
    this.spinVel = 0;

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
      this._tmpQuat
    );
    this.group.position.addScaledVector(frame.up, Math.max(-0.08, this.suspBounceY));
    this.group.quaternion.copy(this._tmpQuat);
    this.forwardDir.copy(frame.forward);
    this.rightDir.copy(frame.right);
    this.upDir.copy(frame.up);
    return frame;
  }

  update(input, dt, trackSystem = null) {
    if (this.instabilityTimer > 0) this.instabilityTimer = Math.max(0, this.instabilityTimer - dt);
    if (this.oilSlipTimer > 0) this.oilSlipTimer = Math.max(0, this.oilSlipTimer - dt);
    if (this.barrierCooldown > 0) this.barrierCooldown = Math.max(0, this.barrierCooldown - dt);

    const frame = trackSystem ? trackSystem.sampleAt(this.trackS) : null;
    const curvature = frame ? frame.curvature : 0;
    const bankAngle = frame ? frame.bankAngle : 0;
    const slope = frame ? frame.forward.y : 0;
    const halfWidth = frame ? frame.halfWidth : 7.2;

    const canUseNitro = input.nitro && this.nitro > 1 && this.speedKmh > 15 && !input.brake;
    this.isNitroActive = canUseNitro;
    if (this.isNitroActive) {
      this.nitro = Math.max(0, this.nitro - 24 * dt);
    } else {
      // Drifting recharges nitro faster!
      const regenRate = this.isDrifting ? 18.5 : 8.5;
      this.nitro = Math.min(100, this.nitro + regenRate * dt);
    }

    this.isBraking = input.brake && this.speedKmh > 0.5;
    const topSpeed = this.isNitroActive ? this.nitroTopSpeedKmh : this.baseTopSpeedKmh;

    let targetPitch = 0;
    if (input.brake) {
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

    // Uphill/downhill slope gravity influence
    if (this.speedKmh > 5) {
      this.speedKmh = Math.max(0, this.speedKmh - slope * 26 * dt);
    }

    let rawSteer = 0;
    if (typeof input.steerAxis === 'number' && input.steerAxis !== 0) {
      rawSteer = Math.max(-1, Math.min(1, input.steerAxis));
    } else {
      if (input.left) rawSteer -= 1;
      if (input.right) rawSteer += 1;
    }

    // Wobble steering slightly during crash instability or oil spill
    if (this.instabilityTimer > 0) {
      const wobble = Math.sin(performance.now() * 0.028) * 0.28 * Math.min(1, this.instabilityTimer * 1.5);
      rawSteer = THREE.MathUtils.clamp(rawSteer * 0.65 + wobble, -1, 1);
    }

    const steerLerp = 1 - Math.exp(-8.5 * dt);
    this.steerFactor = THREE.MathUtils.lerp(this.steerFactor, rawSteer, steerLerp);

    const speedMs = this.speedKmh / 3.6;
    const speedRatio = Math.min(this.speedKmh / 150, 1);
    const highSpeedDamp = 1 - Math.max(0, (this.speedKmh - 190) / 360) * 0.28;
    const minSteerAuthority = this.speedKmh > 2 ? 0.36 : 0;

    // Controlled Drifting when steering hard on high speed / curves / braking
    const curveLoad = Math.abs(curvature) * speedMs;
    this.isDrifting =
      this.speedKmh > 95 &&
      Math.abs(this.steerFactor) > 0.52 &&
      (this.isBraking || curveLoad > 0.35 || this.oilSlipTimer > 0);

    const effectiveGrip =
      this.gripStat * (this.oilSlipTimer > 0 ? 0.38 : this.isDrifting ? 0.82 : 1.0) * (this.instabilityTimer > 0 ? 0.65 : 1.0);

    // Driver steering lateral velocity + real centrifugal curve push balanced by track banking
    const steerAuthority = (minSteerAuthority + speedRatio * 0.85) * this.handlingSpeed * highSpeedDamp * effectiveGrip;
    const targetDriverLat = this.steerFactor * steerAuthority;

    // Curvature > 0 = turning right -> centrifugal pushes LEFT (-right); banking pushes INWARD (+right)
    const centrifugalAccel =
      -curvature * speedMs * speedMs * 0.165 + Math.sin(bankAngle) * 7.5;

    const latFollow = 1 - Math.exp(-(this.oilSlipTimer > 0 ? 3.2 : this.isDrifting ? 6.0 : 10.5) * dt);
    this.lateralVelocity = THREE.MathUtils.lerp(this.lateralVelocity, targetDriverLat, latFollow);
    this.lateralVelocity += centrifugalAccel * dt;
    this.lateralVelocity = THREE.MathUtils.clamp(this.lateralVelocity, -24, 24);

    // Slight corner scrubbing when drifting fast
    if (this.isDrifting && !this.isNitroActive) {
      this.speedKmh = Math.max(45, this.speedKmh - Math.abs(this.steerFactor) * 8.5 * dt);
    }

    this.lateralOffset += this.lateralVelocity * dt;

    // Spin recovery & heading alignment along track tangent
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
      -this.steerFactor * 0.095 * (0.2 + speedRatio * 0.8) + driftSlipYaw,
      -0.36,
      0.36
    );
    this.headingErr = THREE.MathUtils.lerp(this.headingErr, desiredHeading, 1 - Math.exp(-7.5 * dt));

    // Track Boundary / Guardrail Collision Response
    const maxLat = Math.max(2.6, halfWidth - 1.15);
    let hitBarrier = null;
    if (Math.abs(this.lateralOffset) > maxLat) {
      const side = Math.sign(this.lateralOffset);
      const wallSpeed = Math.abs(this.lateralVelocity);
      this.lateralOffset = side * maxLat;
      this.lateralVelocity = -side * Math.max(1.8, wallSpeed * 0.42);
      this.steerFactor = side > 0 ? Math.min(0, this.steerFactor) : Math.max(0, this.steerFactor);

      if (this.barrierCooldown <= 0 && this.speedKmh > 50) {
        this.barrierCooldown = 0.35;
        const severity = wallSpeed > 7.5 || this.speedKmh > 190 ? 'medium' : 'light';
        this.speedKmh = Math.max(35, this.speedKmh * (severity === 'medium' ? 0.84 : 0.94));
        this.headingErr = THREE.MathUtils.clamp(this.headingErr + side * 0.09, -0.38, 0.38);
        this.damageLevel = Math.min(100, this.damageLevel + (severity === 'medium' ? 7 : 3));
        hitBarrier = { side, severity, speedKmh: this.speedKmh };
      }
    }

    // Advance along closed spline track
    const forwardStep = speedMs * dt;
    if (trackSystem) {
      this.trackS = trackSystem.wrapS(this.trackS + forwardStep);
      this.syncToTrack(trackSystem);
    } else {
      this.group.position.x = this.lateralOffset;
      this.group.position.z -= forwardStep;
      this.group.rotation.y = this.headingErr + this.spinAngle;
    }

    // Suspension bounce & body roll/pitch
    this.suspVelY += (-this.suspBounceY * 140 - this.suspVelY * 14) * dt;
    this.suspBounceY += this.suspVelY * dt;
    if (Math.abs(this.suspBounceY) < 0.001 && Math.abs(this.suspVelY) < 0.01) {
      this.suspBounceY = 0;
      this.suspVelY = 0;
    }

    const lateralG = (this.steerFactor * speedRatio + curvature * speedMs * 0.25);
    const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.068, -0.1, 0.1);
    this.rollAngle = THREE.MathUtils.lerp(this.rollAngle, targetRoll, 1 - Math.exp(-8 * dt));
    this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, targetPitch, 1 - Math.exp(-8.5 * dt));

    this.modelAssembly.chassisGroup.rotation.z = this.rollAngle;
    this.modelAssembly.chassisGroup.rotation.x = this.pitchAngle;

    const wheelSteerRad = -this.steerFactor * 0.34;
    for (const pivot of this.modelAssembly.frontWheelSteerPivots) {
      pivot.rotation.y = wheelSteerRad;
    }

    const wheelSpinDelta = forwardStep / this.modelAssembly.wheelRadius;
    for (const spinMesh of this.modelAssembly.allWheelSpinMeshes) {
      spinMesh.rotation.x -= wheelSpinDelta;
    }

    this.modelAssembly.tailLightMat.color.setHex(this.isBraking ? 0xff2222 : 0x991b1b);

    for (const flame of this.modelAssembly.nitroFlames) {
      flame.visible = this.isNitroActive;
      if (this.isNitroActive) {
        const flicker = 0.85 + Math.random() * 0.6;
        flame.scale.set(1, 1, flicker);
      }
    }

    return {
      distanceDelta: forwardStep,
      trackS: this.trackS,
      lateralOffset: this.lateralOffset,
      speedKmh: this.speedKmh,
      nitro: this.nitro,
      isNitroActive: this.isNitroActive,
      isBraking: this.isBraking,
      isDrifting: this.isDrifting,
      steerFactor: this.steerFactor,
      damageLevel: this.damageLevel,
      oilSlip: this.oilSlipTimer > 0,
      hitBarrier,
    };
  }

  get position() {
    return this.group.position;
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
