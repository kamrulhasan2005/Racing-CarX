import * as THREE from 'three';

const CAMERA_MODES = [
  { id: 'chase', label: 'Chase', height: 3.35, distance: 7.4, lookAhead: 16, baseFov: 58 },
  { id: 'far', label: 'Wide', height: 4.4, distance: 9.8, lookAhead: 20, baseFov: 62 },
  { id: 'hood', label: 'Hood', height: 1.48, distance: 0.45, lookAhead: 28, baseFov: 66 },
];

/**
 * Third-person & hood camera controller with damped follow, smooth lateral banking, and speed FOV.
 */
export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.modeIndex = 0;
    this.maxFovBoost = 16;

    const mode = this.currentMode;
    this.currentPos = new THREE.Vector3(0, mode.height, mode.distance);
    this.lookTarget = new THREE.Vector3(0, 1.0, -mode.lookAhead);
    this.smoothSteer = 0;
  }

  get currentMode() {
    return CAMERA_MODES[this.modeIndex];
  }

  cycleMode() {
    this.modeIndex = (this.modeIndex + 1) % CAMERA_MODES.length;
    return this.currentMode;
  }

  update(targetPos, speedKmh, steerAngle, dt) {
    const mode = this.currentMode;
    const speedRatio = Math.min(Math.max(speedKmh / 240, 0), 1);

    this.smoothSteer = THREE.MathUtils.lerp(
      this.smoothSteer,
      steerAngle,
      1 - Math.exp(-7 * dt)
    );

    const desiredDistance = mode.id === 'hood'
      ? mode.distance
      : mode.distance + speedRatio * 1.1;
    const desiredHeight = mode.id === 'hood'
      ? mode.height
      : mode.height - speedRatio * 0.28;

    const lateralScale = mode.id === 'hood' ? 1.0 : 0.85;
    const steerOffset = mode.id === 'hood' ? 0 : this.smoothSteer * 0.42;

    const desiredX = targetPos.x * lateralScale + steerOffset;
    const desiredY = targetPos.y + desiredHeight;
    const desiredZ = targetPos.z + desiredDistance;

    const followLerp = 1 - Math.exp(-8.5 * dt);
    const lateralLerp = mode.id === 'hood' ? 1 : 1 - Math.exp(-9 * dt);

    this.currentPos.x = THREE.MathUtils.lerp(this.currentPos.x, desiredX, lateralLerp);
    this.currentPos.y = THREE.MathUtils.lerp(this.currentPos.y, desiredY, followLerp);
    this.currentPos.z = desiredZ;

    this.camera.position.copy(this.currentPos);

    this.lookTarget.set(
      targetPos.x * (mode.id === 'hood' ? 1.0 : 0.92),
      targetPos.y + (mode.id === 'hood' ? 1.15 : 1.05),
      targetPos.z - mode.lookAhead
    );
    this.camera.lookAt(this.lookTarget);

    // Subtle smooth camera roll when carving lanes
    this.camera.rotation.z = THREE.MathUtils.lerp(
      this.camera.rotation.z,
      -this.smoothSteer * 0.024,
      1 - Math.exp(-8 * dt)
    );

    const targetFov = mode.baseFov + speedRatio * this.maxFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-5.5 * dt));
      this.camera.updateProjectionMatrix();
    }
  }
}
