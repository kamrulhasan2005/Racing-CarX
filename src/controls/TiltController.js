/**
 * Smooth DeviceOrientation (tilt/gyroscope) steering controller
 * with exponential frame-independent damping and progressive response curve.
 */
export class TiltController {
  constructor(onTiltChange) {
    this.onTiltChange = onTiltChange;
    this.enabled = false;
    this.smoothedAxis = 0;
    this.zeroOffset = 0;
    this.lastRawDeg = 0;
    this.lastTimestamp = 0;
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
    this.smoothedAxis = 0;
    this.lastTimestamp = performance.now();
    window.addEventListener('deviceorientation', this.handleOrientation, true);
    window.addEventListener('orientationchange', this.handleScreenRotate);
  }

  stop() {
    if (!this.enabled) return;
    this.enabled = false;
    this.smoothedAxis = 0;
    window.removeEventListener('deviceorientation', this.handleOrientation, true);
    window.removeEventListener('orientationchange', this.handleScreenRotate);
    if (this.onTiltChange) {
      this.onTiltChange(0);
    }
  }

  handleScreenRotate() {
    // Reset smoothing smoothly when screen switches portrait <-> landscape
    this.zeroOffset = 0;
    this.smoothedAxis = 0;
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

    if (angle === 90) {
      rawDeg = beta ?? 0;
    } else if (angle === -90 || angle === 270) {
      rawDeg = -(beta ?? 0);
    } else if (angle === 180) {
      rawDeg = -(gamma ?? 0);
    } else {
      rawDeg = gamma ?? 0;
    }

    this.lastRawDeg = rawDeg;
    this.hasReading = true;

    const adjusted = rawDeg - this.zeroOffset;
    const deadzone = 2.8;
    const maxTiltDeg = 28;

    let targetAxis = 0;
    if (Math.abs(adjusted) > deadzone) {
      const sign = Math.sign(adjusted);
      const linear = Math.min(1, (Math.abs(adjusted) - deadzone) / (maxTiltDeg - deadzone));
      // Progressive curve: gentle fine control near center, full turn on deeper tilt
      targetAxis = sign * Math.pow(linear, 1.35);
    }

    const now = performance.now();
    const dt = Math.min(Math.max((now - this.lastTimestamp) / 1000, 0.004), 0.05);
    this.lastTimestamp = now;

    // Frame-rate-independent exponential smoothing
    const smoothFactor = 1 - Math.exp(-10 * dt);
    this.smoothedAxis += (targetAxis - this.smoothedAxis) * smoothFactor;
    if (Math.abs(this.smoothedAxis) < 0.01) {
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
