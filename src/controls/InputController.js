/**
 * Unified input state manager for keyboard and touch/pointer controls.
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

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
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
    for (const key of Object.keys(this.keyState)) {
      this.keyState[key] = false;
      this.touchState[key] = false;
    }
  }

  setTouchState(control, active) {
    if (control in this.touchState) {
      this.touchState[control] = active;
    }
  }

  getInput() {
    return {
      left: this.keyState.left || this.touchState.left,
      right: this.keyState.right || this.touchState.right,
      accelerate: this.keyState.accelerate || this.touchState.accelerate,
      brake: this.keyState.brake || this.touchState.brake,
      nitro: this.keyState.nitro || this.touchState.nitro,
    };
  }

  dispose() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
