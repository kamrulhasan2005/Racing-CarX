/**
 * Procedural Web Audio API sound engine for Racing-CarX.
 * Synthesizes engine hum, nitro whoosh, tire screech, coins, near-miss, crash, victory, and UI clicks.
 */
export class AudioManager {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.masterGain = null;
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.noiseBuffer = null;
    this.nitroGain = null;
    this.brakeGain = null;
    this.isInitialized = false;

    this.unlock = this.unlock.bind(this);
    window.addEventListener('pointerdown', this.unlock, { passive: true });
    window.addEventListener('keydown', this.unlock, { passive: true });
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.isInitialized) {
      this.initContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  initContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.35 : 0;
    this.masterGain.connect(this.ctx.destination);

    // Create shared white noise buffer (1 second)
    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleRate; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous Engine Synth
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 27.5;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(this.engineFilter);
    this.engineSubOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc.start();
    this.engineSubOsc.start();

    // Continuous Nitro Noise Layer
    const nitroSrc = this.ctx.createBufferSource();
    nitroSrc.buffer = this.noiseBuffer;
    nitroSrc.loop = true;
    const nitroFilter = this.ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 950;
    nitroFilter.Q.value = 1.2;
    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;
    nitroSrc.connect(nitroFilter);
    nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    nitroSrc.start();

    // Continuous Brake Skid Noise Layer
    const brakeSrc = this.ctx.createBufferSource();
    brakeSrc.buffer = this.noiseBuffer;
    brakeSrc.loop = true;
    const brakeFilter = this.ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 1850;
    brakeFilter.Q.value = 5.5;
    this.brakeGain = this.ctx.createGain();
    this.brakeGain.gain.value = 0;
    brakeSrc.connect(brakeFilter);
    brakeFilter.connect(this.brakeGain);
    this.brakeGain.connect(this.masterGain);
    brakeSrc.start();

    this.isInitialized = true;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? 0.35 : 0, this.ctx.currentTime, 0.04);
    }
    if (enabled && !this.isInitialized) {
      this.unlock();
    }
  }

  updateDrivingAudio({ active, speedKmh, isNitroActive, isBraking }) {
    if (!this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.05);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const speedRatio = Math.min(Math.max(speedKmh / 320, 0), 1);
    const freq = 48 + speedRatio * 135 + (isNitroActive ? 35 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(220 + speedRatio * 900, now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.14 + speedRatio * 0.14, now, 0.06);

    this.nitroGain.gain.setTargetAtTime(isNitroActive ? 0.24 : 0, now, 0.04);
    this.brakeGain.gain.setTargetAtTime(isBraking && speedKmh > 50 ? 0.14 : 0, now, 0.04);
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.28) {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  playClick() {
    this.playTone(620, 420, 0.05, 'triangle', 0.16);
  }

  playCoin() {
    this.playTone(880, 1320, 0.12, 'sine', 0.26);
  }

  playNearMiss() {
    this.playTone(520, 1040, 0.16, 'triangle', 0.24);
  }

  playCrash() {
    if (!this.enabled || !this.isInitialized || !this.ctx || !this.noiseBuffer) return;
    this.playTone(140, 32, 0.42, 'sawtooth', 0.45);

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 650;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.45);
  }

  playVictory() {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, freq * 1.02, 0.18, 'triangle', 0.28);
      }, idx * 90);
    });
  }

  dispose() {
    window.removeEventListener('pointerdown', this.unlock);
    window.removeEventListener('keydown', this.unlock);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
    }
  }
}
