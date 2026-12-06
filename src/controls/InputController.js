import { TiltController } from './TiltController';

/**
 * Unified input state manager for keyboard, touch pedals, virtual wheel, and tilt gyroscope.
 */
export class InputController {
  constructor(onPauseToggle, onCameraCycle) {
    this.onPauseToggle = onPauseToggle;
    this.onCameraCycle = onCameraCycle;

    this.keyState = {
      left: false,
      right: false,
      accelerate: false,
      brake: false,
      nitro: false,
    };

    this.touchState = {
      left: false,
      right: false,
      accelerate: false,
      brake: false,
      nitro: false,
    };

    this.wheelSteerAxis = 0;
    this.tiltSteerAxis = 0;
    this.steeringMode = 'tilt';

    this.tiltController = new TiltController((axis) => {
      this.tiltSteerAxis = axis;
    });

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  setSteeringMode(mode, activeInRace = false) {
    this.steeringMode = mode;
    this.wheelSteerAxis = 0;
    this.touchState.left = false;
    this.touchState.right = false;

    if (mode === 'tilt' && activeInRace) {
      this.tiltController.start();
    } else {
      this.tiltController.stop();
    }
  }

  async requestTiltPermission() {
    return this.tiltController.requestPermission();
  }

  calibrateTilt() {
    this.tiltController.calibrateCenter();
  }

  resetTouchControls() {
    for (const key of Object.keys(this.touchState)) {
      this.touchState[key] = false;
    }
    this.wheelSteerAxis = 0;
  }

  step(dt) {
    this.tiltController.step(dt);
  }

  mapKeyToControl(code, key) {
    const lowerKey = key.toLowerCase();
    if (code === 'ArrowLeft' || lowerKey === 'a') return 'left';
    if (code === 'ArrowRight' || lowerKey === 'd') return 'right';
    if (code === 'ArrowUp' || lowerKey === 'w') return 'accelerate';
    if (code === 'ArrowDown' || lowerKey === 's') return 'brake';
    if (code === 'Space' || key === ' ') return 'nitro';
    return null;
  }

  handleKeyDown(event) {
    if (event.code === 'Escape') {
      if (!event.repeat && this.onPauseToggle) {
        this.onPauseToggle();
      }
      return;
    }

    if (event.key.toLowerCase() === 'c') {
      if (!event.repeat && this.onCameraCycle) {
        this.onCameraCycle();
      }
      return;
    }

    const control = this.mapKeyToControl(event.code, event.key);
    if (!control) return;

    event.preventDefault();
    this.keyState[control] = true;
  }

  handleKeyUp(event) {
    const control = this.mapKeyToControl(event.code, event.key);
    if (!control) return;

    event.preventDefault();
    this.keyState[control] = false;
  }

  handleBlur() {
    // Only clear keyboard state on blur; keep touchState alive across fullscreen/orientation transitions
    for (const key of Object.keys(this.keyState)) {
      this.keyState[key] = false;
    }
  }

  handleVisibilityChange() {
    if (document.hidden) {
      for (const key of Object.keys(this.keyState)) {
        this.keyState[key] = false;
        this.touchState[key] = false;
      }
      this.wheelSteerAxis = 0;
    }
  }

  setTouchState(control, active) {
    if (control in this.touchState) {
      this.touchState[control] = Boolean(active);
    }
  }

  setWheelSteerAxis(axis) {
    this.wheelSteerAxis = Math.max(-1, Math.min(1, axis));
  }

  getInput() {
    const left = this.keyState.left || this.touchState.left;
    const right = this.keyState.right || this.touchState.right;

    let steerAxis = 0;
    if (this.keyState.left) steerAxis -= 1;
    if (this.keyState.right) steerAxis += 1;

    if (steerAxis === 0) {
      if (this.steeringMode === 'wheel' && this.wheelSteerAxis !== 0) {
        steerAxis = this.wheelSteerAxis;
      } else if (this.steeringMode === 'tilt' && this.tiltSteerAxis !== 0) {
        steerAxis = this.tiltSteerAxis;
      } else if (this.touchState.left || this.touchState.right) {
        steerAxis = (this.touchState.right ? 1 : 0) - (this.touchState.left ? 1 : 0);
      }
    }

    return {
      left,
      right,
      steerAxis,
      accelerate: this.keyState.accelerate || this.touchState.accelerate,
      brake: this.keyState.brake || this.touchState.brake,
      nitro: this.keyState.nitro || this.touchState.nitro,
    };
  }

  dispose() {
    this.tiltController.dispose();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }
}
