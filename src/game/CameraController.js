import * as THREE from 'three';

/**
 * Third-person rear chase camera with smooth follow and speed-reactive FOV.
 */
export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.baseFov = 58;
    this.maxFovBoost = 16;
    this.baseHeight = 3.35;
    this.baseDistance = 7.4;

    this.currentPos = new THREE.Vector3(0, this.baseHeight, this.baseDistance);
    this.lookTarget = new THREE.Vector3(0, 1.0, -14);
  }

  /**
   * Updates camera position, look target, and FOV smoothly.
   * @param {THREE.Vector3} targetPos Player car world position
   * @param {number} speedKmh Current speed in km/h
   * @param {number} steerAngle Current lateral tilt/steer factor (-1 to 1)
   * @param {number} dt Frame delta in seconds
   */
  update(targetPos, speedKmh, steerAngle, dt) {
    const speedRatio = Math.min(Math.max(speedKmh / 240, 0), 1);

    // Dynamic pullback & slight lower crouch at high speed
    const desiredDistance = this.baseDistance + speedRatio * 1.1;
    const desiredHeight = this.baseHeight - speedRatio * 0.28;

    const desiredX = targetPos.x * 0.85 + steerAngle * 0.35;
    const desiredY = targetPos.y + desiredHeight;
    const desiredZ = targetPos.z + desiredDistance;

    const followLerp = 1 - Math.exp(-8.5 * dt);
    const lateralLerp = 1 - Math.exp(-10 * dt);

    this.currentPos.x = THREE.MathUtils.lerp(this.currentPos.x, desiredX, lateralLerp);
    this.currentPos.y = THREE.MathUtils.lerp(this.currentPos.y, desiredY, followLerp);
    this.currentPos.z = desiredZ; // Lock Z tightly so car never clips or drifts out of view

    this.camera.position.copy(this.currentPos);

    this.lookTarget.set(
      targetPos.x * 0.92,
      targetPos.y + 1.05,
      targetPos.z - 16
    );
    this.camera.lookAt(this.lookTarget);

    // Dynamic FOV boost for sense of speed
    const targetFov = this.baseFov + speedRatio * this.maxFovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    }
  }
}
