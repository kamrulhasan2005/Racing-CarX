import * as THREE from 'three';
import { ROAD_CONFIG } from './RoadManager';
import { getCarById } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';

/**
 * Player-controlled 3D car using the selected car model and real performance stats.
 */
export class PlayerCar {
  constructor(scene, carSpec = getCarById('apex_gt'), customization = {}, upgrades = {}) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.modelAssembly = null;

    // Driving physics parameters (updated by setCarConfig)
    this.speedKmh = 45;
    this.minSpeedKmh = 0;
    this.baseTopSpeedKmh = 235;
    this.nitroTopSpeedKmh = 310;
    this.accelRate = 68;
    this.nitroAccelRate = 125;
    this.brakeRate = 145;
    this.coastDragRate = 22;
    this.handlingSpeed = 11.5;

    this.nitro = 100;
    this.isNitroActive = false;
    this.isBraking = false;
    this.steerFactor = 0;
    this.lateralVelocity = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;

    this.maxLateralOffset = ROAD_CONFIG.roadWidth / 2 - 1.15;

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

    // Apply real performance stats + upgrade bonuses (for Step 8)
    const engineLvl = upgrades.engine || 0;
    const turboLvl = upgrades.turbo || 0;
    const handlingLvl = upgrades.handling || 0;
    const brakesLvl = upgrades.brakes || 0;

    this.baseTopSpeedKmh = carSpec.stats.topSpeed + engineLvl * 10;
    this.nitroTopSpeedKmh = this.baseTopSpeedKmh + 65 + turboLvl * 10;
    this.accelRate = 42 + carSpec.stats.acceleration * 0.42 + engineLvl * 5 + turboLvl * 4;
    this.nitroAccelRate = this.accelRate + 55 + turboLvl * 8;
    this.handlingSpeed = 7.5 + (carSpec.stats.handling / 100) * 5.8 + handlingLvl * 0.7;
    this.brakeRate = 95 + carSpec.stats.braking * 0.72 + brakesLvl * 12;
  }

  reset(initialSpeedKmh = 45) {
    this.group.position.set(1.8, 0, 0);
    this.group.rotation.y = 0;
    this.speedKmh = initialSpeedKmh;
    this.nitro = 100;
    this.isNitroActive = false;
    this.isBraking = false;
    this.steerFactor = 0;
    this.lateralVelocity = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;
  }

  update(input, dt) {
    const canUseNitro = input.nitro && this.nitro > 1 && this.speedKmh > 15 && !input.brake;
    this.isNitroActive = canUseNitro;
    if (this.isNitroActive) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 8.5 * dt);
    }

    this.isBraking = input.brake && this.speedKmh > 0.5;
    const topSpeed = this.isNitroActive ? this.nitroTopSpeedKmh : this.baseTopSpeedKmh;

    let targetPitch = 0;
    if (input.brake) {
      this.speedKmh = Math.max(this.minSpeedKmh, this.speedKmh - this.brakeRate * dt);
      targetPitch = -0.025;
    } else if (this.isNitroActive) {
      this.speedKmh = Math.min(topSpeed, this.speedKmh + this.nitroAccelRate * dt);
      targetPitch = 0.032;
    } else if (input.accelerate) {
      if (this.speedKmh > topSpeed) {
        this.speedKmh = Math.max(topSpeed, this.speedKmh - this.coastDragRate * 1.5 * dt);
      } else {
        this.speedKmh = Math.min(topSpeed, this.speedKmh + this.accelRate * dt);
      }
      targetPitch = 0.016;
    } else {
      this.speedKmh = Math.max(this.minSpeedKmh, this.speedKmh - this.coastDragRate * dt);
    }

    let rawSteer = 0;
    if (typeof input.steerAxis === 'number' && input.steerAxis !== 0) {
      rawSteer = Math.max(-1, Math.min(1, input.steerAxis));
    } else {
      if (input.left) rawSteer -= 1;
      if (input.right) rawSteer += 1;
    }

    const steerLerp = 1 - Math.exp(-8.5 * dt);
    this.steerFactor = THREE.MathUtils.lerp(this.steerFactor, rawSteer, steerLerp);

    const speedRatio = Math.min(this.speedKmh / 140, 1);
    const minSteerAuthority = this.speedKmh > 2 ? 0.35 : 0;
    const lateralSpeed = (minSteerAuthority + speedRatio * 0.85) * this.handlingSpeed;

    const targetLatVel = this.steerFactor * lateralSpeed;
    this.lateralVelocity = THREE.MathUtils.lerp(
      this.lateralVelocity,
      targetLatVel,
      1 - Math.exp(-11 * dt)
    );
    this.group.position.x += this.lateralVelocity * dt;

    if (this.group.position.x < -this.maxLateralOffset) {
      this.group.position.x = -this.maxLateralOffset;
      this.steerFactor = Math.max(0, this.steerFactor);
      this.lateralVelocity = Math.max(0, this.lateralVelocity);
    } else if (this.group.position.x > this.maxLateralOffset) {
      this.group.position.x = this.maxLateralOffset;
      this.steerFactor = Math.min(0, this.steerFactor);
      this.lateralVelocity = Math.min(0, this.lateralVelocity);
    }

    const speedMs = this.speedKmh / 3.6;
    const forwardStep = speedMs * dt;
    this.group.position.z -= forwardStep;

    const targetRoll = -this.steerFactor * 0.058 * (0.3 + speedRatio * 0.7);
    this.rollAngle = THREE.MathUtils.lerp(this.rollAngle, targetRoll, 1 - Math.exp(-7.5 * dt));
    this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, targetPitch, 1 - Math.exp(-8 * dt));

    this.modelAssembly.chassisGroup.rotation.z = this.rollAngle;
    this.modelAssembly.chassisGroup.rotation.x = this.pitchAngle;
    const targetYaw = -this.steerFactor * 0.095 * (0.2 + speedRatio * 0.8);
    this.group.rotation.y = THREE.MathUtils.lerp(
      this.group.rotation.y,
      targetYaw,
      1 - Math.exp(-9 * dt)
    );

    const wheelSteerRad = -this.steerFactor * 0.32;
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
        const flicker = 0.85 + Math.random() * 0.55;
        flame.scale.set(1, 1, flicker);
      }
    }

    return {
      distanceDelta: forwardStep,
      speedKmh: this.speedKmh,
      nitro: this.nitro,
      isNitroActive: this.isNitroActive,
      isBraking: this.isBraking,
      steerFactor: this.steerFactor,
    };
  }

  get position() {
    return this.group.position;
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
