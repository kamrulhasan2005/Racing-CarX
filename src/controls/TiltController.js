/**
 * Smooth 60Hz-interpolated DeviceOrientation (tilt/gyroscope) steering controller
 * with gimbal-flip protection, spike filtering, and smoothstep response curve.
 */
export class TiltController {
  constructor(onTiltChange) {
    this.onTiltChange = onTiltChange;
    this.enabled = false;
    this.targetAxis = 0;
    this.smoothedAxis = 0;
    this.zeroOffset = 0;
    this.lastRawDeg = 0;
    this.hasReading = false;
    this.permissionState = 'unknown';

    this.handleOrientation = this.handleOrientation.bind(this);
    this.handleScreenRotate = this.handleScreenRotate.bind(this);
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
    this.targetAxis = 0;
    this.smoothedAxis = 0;
    this.hasReading = false;
    window.addEventListener('deviceorientation', this.handleOrientation, true);
    window.addEventListener('orientationchange', this.handleScreenRotate);
  }

  stop() {
    if (!this.enabled) return;
    this.enabled = false;
    this.targetAxis = 0;
    this.smoothedAxis = 0;
    this.hasReading = false;
    window.removeEventListener('deviceorientation', this.handleOrientation, true);
    window.removeEventListener('orientationchange', this.handleScreenRotate);
    if (this.onTiltChange) {
      this.onTiltChange(0);
    }
  }

  handleScreenRotate() {
    this.zeroOffset = 0;
    this.targetAxis = 0;
    this.smoothedAxis = 0;
    this.hasReading = false;
  }

  calibrateCenter() {
    if (this.hasReading) {
      this.zeroOffset = this.lastRawDeg;
      this.targetAxis = 0;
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

    // Fold beta into [-90, 90] to prevent +/-180 gimbal jumps when held upright
    let safeBeta = beta ?? 0;
    if (safeBeta > 90) safeBeta = 180 - safeBeta;
    else if (safeBeta < -90) safeBeta = -180 - safeBeta;

    if (angle === 90) {
      rawDeg = safeBeta;
    } else if (angle === -90 || angle === 270) {
      rawDeg = -safeBeta;
    } else if (angle === 180) {
      rawDeg = -(gamma ?? 0);
    } else {
      rawDeg = gamma ?? 0;
    }

    // Reject single-frame sensor glitches (> 32 deg jump in one packet)
    if (this.hasReading && Math.abs(rawDeg - this.lastRawDeg) > 32) {
      return;
    }

    this.lastRawDeg = rawDeg;
    this.hasReading = true;

    const adjusted = rawDeg - this.zeroOffset;
    const deadzone = 2.2;
    const maxTiltDeg = 26;

    if (Math.abs(adjusted) <= deadzone) {
      this.targetAxis = 0;
      return;
    }

    const sign = Math.sign(adjusted);
    const t = Math.min(1, (Math.abs(adjusted) - deadzone) / (maxTiltDeg - deadzone));
    // Smoothstep S-curve for buttery center precision and smooth lock
    const smoothT = t * t * (3 - 2 * t);
    this.targetAxis = sign * smoothT;
  }

  /**
   * Called every rendered frame (60Hz) for ultra-smooth tilt steering regardless of sensor rate.
   */
  step(dt) {
    if (!this.enabled) return;
    const alpha = 1 - Math.exp(-9.5 * dt);
    this.smoothedAxis += (this.targetAxis - this.smoothedAxis) * alpha;
    if (Math.abs(this.smoothedAxis) < 0.008 && this.targetAxis === 0) {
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
