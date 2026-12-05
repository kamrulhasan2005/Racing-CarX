/**
 * Handles mobile DeviceOrientation (gyroscope/accelerometer) tilt steering
 * across Landscape-Primary, Landscape-Secondary, and Portrait orientations.
 */
export class TiltController {
  constructor(onTiltChange) {
    this.onTiltChange = onTiltChange;
    this.enabled = false;
    this.smoothedAxis = 0;
    this.zeroOffset = 0;
    this.lastRawDeg = 0;
    this.hasReading = false;
    this.permissionState = 'unknown'; // 'unknown' | 'granted' | 'denied'

    this.handleOrientation = this.handleOrientation.bind(this);
  }

  static isPermissionRequired() {
    return (
      typeof window !== 'undefined' &&
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission === 'function'
    );
  }

  async requestPermission() {
    if (!TiltController.isPermissionRequired()) {
      this.permissionState = 'granted';
      return 'granted';
    }
    try {
      const result = await window.DeviceOrientationEvent.requestPermission();
      this.permissionState = result === 'granted' ? 'granted' : 'denied';
      return this.permissionState;
    } catch {
      this.permissionState = 'denied';
      return 'denied';
    }
  }

  start() {
    if (this.enabled) return;
    this.enabled = true;
    this.smoothedAxis = 0;
    window.addEventListener('deviceorientation', this.handleOrientation, true);
  }

  stop() {
    if (!this.enabled) return;
    this.enabled = false;
    this.smoothedAxis = 0;
    window.removeEventListener('deviceorientation', this.handleOrientation, true);
    if (this.onTiltChange) {
      this.onTiltChange(0);
    }
  }

  calibrateCenter() {
    if (this.hasReading) {
      this.zeroOffset = this.lastRawDeg;
      this.smoothedAxis = 0;
      if (this.onTiltChange) this.onTiltChange(0);
    }
  }

  getScreenAngle() {
    if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
      return window.screen.orientation.angle;
    }
    if (typeof window.orientation === 'number') {
      return window.orientation;
    }
    return 0;
  }

  handleOrientation(event) {
    if (!this.enabled) return;
    const { beta, gamma } = event;
    if (beta === null && gamma === null) return;

    const angle = this.getScreenAngle();
    let rawDeg = 0;

    // Map physical left/right phone tilt according to screen orientation
    if (angle === 90) {
      // Landscape-primary (rotated left): tilting left/right maps to +beta/-beta
      rawDeg = beta ?? 0;
    } else if (angle === -90 || angle === 270) {
      // Landscape-secondary (rotated right)
      rawDeg = -(beta ?? 0);
    } else if (angle === 180) {
      rawDeg = -(gamma ?? 0);
    } else {
      // Portrait (0 deg)
      rawDeg = gamma ?? 0;
    }

    this.lastRawDeg = rawDeg;
    this.hasReading = true;

    const adjusted = rawDeg - this.zeroOffset;
    const deadzone = 2.5;
    const maxTiltDeg = 25;

    let targetAxis = 0;
    if (Math.abs(adjusted) > deadzone) {
      const sign = Math.sign(adjusted);
      const effective = Math.abs(adjusted) - deadzone;
      targetAxis = sign * Math.min(1, effective / (maxTiltDeg - deadzone));
    }

    // Low-pass smoothing for steady highway steering
    this.smoothedAxis = this.smoothedAxis * 0.62 + targetAxis * 0.38;
    if (Math.abs(this.smoothedAxis) < 0.015) {
      this.smoothedAxis = 0;
    }

    if (this.onTiltChange) {
      this.onTiltChange(this.smoothedAxis);
    }
  }

  dispose() {
    this.stop();
  }
}
