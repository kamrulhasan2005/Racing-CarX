import * as THREE from 'three';

const CAMERA_MODES = [
  { id: 'chase', label: 'Chase', height: 3.25, distance: 7.2, lookAhead: 16, baseFov: 58 },
  { id: 'far', label: 'Wide', height: 4.3, distance: 9.6, lookAhead: 20, baseFov: 62 },
  { id: 'hood', label: 'Hood', height: 1.48, distance: -0.45, lookAhead: 28, baseFov: 66 },
];

/**
 * 3D Spline-aware Chase & Hood Camera Controller with impact shake,
 * speed FOV scaling, and smooth corner banking.
 */
export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.modeIndex = 0;
    this.maxFovBoost = 18;

    const mode = this.currentMode;
    this.currentPos = new THREE.Vector3(0, mode.height, mode.distance);
    this.lookTarget = new THREE.Vector3(0, 1.0, -mode.lookAhead);
    this.smoothSteer = 0;
    this.smoothForward = new THREE.Vector3(0, 0, -1);
    this.smoothRight = new THREE.Vector3(1, 0, 0);
    this.smoothUp = new THREE.Vector3(0, 1, 0);
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this._desiredPos = new THREE.Vector3();
    this._desiredLook = new THREE.Vector3();
  }

  get currentMode() {
    return CAMERA_MODES[this.modeIndex];
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return this.currentMode;
  }

  triggerShake(intensity = 0.35, duration = 0.35) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  resetToTrack(playerCar, trackSystem) {
    const mode = this.currentMode;
    const frame = trackSystem ? trackSystem.sampleAt(playerCar.trackS) : null;
    if (frame) {
      this.smoothForward.copy(frame.forward);
      this.smoothRight.copy(frame.right);
      this.smoothUp.copy(frame.up);
    } else {
      this.smoothForward.set(0, 0, -1);
      this.smoothRight.set(1, 0, 0);
      this.smoothUp.set(0, 1, 0);
    }
    this.currentPos
      .copy(playerCar.position)
      .addScaledVector(this.smoothForward, -mode.distance)
      .addScaledVector(this.smoothUp, mode.height);
    this.lookTarget
      .copy(playerCar.position)
      .addScaledVector(this.smoothForward, mode.lookAhead)
      .addScaledVector(this.smoothUp, 1.1);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.lookTarget);
  }

  update(targetPos, speedKmh, steerAngle, dt, frame = null, isNitroActive = false) {
    const mode = this.currentMode;
    const speedRatio = Math.min(Math.max(speedKmh / 250, 0), 1);

    this.smoothSteer = THREE.MathUtils.lerp(this.smoothSteer, steerAngle, 1 - Math.exp(-7 * dt));

    const fwdTarget = frame ? frame.forward : new THREE.Vector3(0, 0, -1);
    const rightTarget = frame ? frame.right : new THREE.Vector3(1, 0, 0);
    const upTarget = frame ? frame.up : new THREE.Vector3(0, 1, 0);

    const basisLerp = mode.id === 'hood' ? 1 - Math.exp(-22 * dt) : 1 - Math.exp(-15 * dt);
    this.smoothForward.lerp(fwdTarget, basisLerp).normalize();
    this.smoothRight.lerp(rightTarget, basisLerp).normalize();
    const steadyUp = new THREE.Vector3(0, 1, 0).lerp(upTarget, 0.42).normalize();
    this.smoothUp.lerp(steadyUp, basisLerp).normalize();

    const desiredDistance =
      mode.id === 'hood' ? mode.distance : mode.distance + speedRatio * 1.15 + (isNitroActive ? 0.5 : 0);
    const desiredHeight =
      mode.id === 'hood' ? mode.height : mode.height - speedRatio * 0.25;
    const steerSideOffset = mode.id === 'hood' ? 0 : this.smoothSteer * 0.25;

    this._desiredPos
      .copy(targetPos)
      .addScaledVector(this.smoothForward, -desiredDistance)
      .addScaledVector(this.smoothUp, desiredHeight)
      .addScaledVector(this.smoothRight, steerSideOffset);

    const posLerp = mode.id === 'hood' ? 1 : 1 - Math.exp(-20 * dt);
    this.currentPos.lerp(this._desiredPos, posLerp);

    // Subtle impact shake
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const decay = this.shakeTimer * 2.5;
      const amt = this.shakeIntensity * Math.min(1, decay);
      this.camera.position
        .copy(this.currentPos)
        .addScaledVector(this.smoothRight, (Math.random() - 0.5) * amt * 1.4)
        .addScaledVector(this.smoothUp, (Math.random() - 0.5) * amt);
      if (this.shakeTimer <= 0) this.shakeIntensity = 0;
    } else {
      this.camera.position.copy(this.currentPos);
    }

    this._desiredLook
      .copy(targetPos)
      .addScaledVector(this.smoothForward, mode.lookAhead)
      .addScaledVector(this.smoothUp, mode.id === 'hood' ? 1.25 : 1.15)
      .addScaledVector(this.smoothRight, mode.id === 'hood' ? 0 : this.smoothSteer * 0.18);

    const lookLerp = mode.id === 'hood' ? 1 : 1 - Math.exp(-18 * dt);
    this.lookTarget.lerp(this._desiredLook, lookLerp);

    this.camera.up.lerp(this.smoothUp, 1 - Math.exp(-12 * dt)).normalize();
    this.camera.lookAt(this.lookTarget);

    const targetFov = mode.baseFov + speedRatio * this.maxFovBoost + (isNitroActive ? 7.5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-5.5 * dt));
      this.camera.updateProjectionMatrix();
    }
  }
}
