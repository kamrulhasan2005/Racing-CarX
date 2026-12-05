/**
 * Procedural Web Audio API sound engine for Racing-CarX.
 * Features a warm 6-gear sports-car engine synthesizer, turbo blow-off,
 * smooth gear shifts, tire screech, and crisp racing SFX.
 */
export class AudioManager {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.isInitialized = false;

    // Engine voice nodes
    this.engineOscA = null;
    this.engineOscB = null;
    this.engineSubOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.nitroGain = null;
    this.brakeGain = null;

    this.lastGear = 1;
    this.shiftDipTimer = 0;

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

  createWarmDriveCurve(amount = 18) {
    const samples = 1024;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i += 1) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  initContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    // Gentle compressor keeps engine + SFX punchy without clipping
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.42 : 0;
    this.masterGain.connect(this.compressor);

    // 1.5s white noise buffer for nitro, skid, and crash
    const sampleRate = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, Math.floor(sampleRate * 1.5), sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    // Warm 3-oscillator V8/Supercar engine voice
    this.engineOscA = this.ctx.createOscillator();
    this.engineOscA.type = 'sawtooth';
    this.engineOscA.frequency.value = 52;

    this.engineOscB = this.ctx.createOscillator();
    this.engineOscB.type = 'triangle';
    this.engineOscB.frequency.value = 104;
    this.engineOscB.detune.value = 7;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'sine';
    this.engineSubOsc.frequency.value = 34;

    const oscAGain = this.ctx.createGain();
    oscAGain.gain.value = 0.28;
    const oscBGain = this.ctx.createGain();
    oscBGain.gain.value = 0.45;
    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.55;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.createWarmDriveCurve(12);
    shaper.oversample = '2x';

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 240;
    this.engineFilter.Q.value = 1.6;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOscA.connect(oscAGain);
    this.engineOscB.connect(oscBGain);
    this.engineSubOsc.connect(subGain);
    oscAGain.connect(shaper);
    oscBGain.connect(shaper);
    subGain.connect(shaper);
    shaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOscA.start();
    this.engineOscB.start();
    this.engineSubOsc.start();

    // Smooth Nitro Turbine Layer
    const nitroSrc = this.ctx.createBufferSource();
    nitroSrc.buffer = this.noiseBuffer;
    nitroSrc.loop = true;
    const nitroFilter = this.ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 720;
    nitroFilter.Q.value = 1.8;
    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;
    nitroSrc.connect(nitroFilter);
    nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    nitroSrc.start();

    // Tire Skid Layer
    const brakeSrc = this.ctx.createBufferSource();
    brakeSrc.buffer = this.noiseBuffer;
    brakeSrc.loop = true;
    const brakeFilter = this.ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 1750;
    brakeFilter.Q.value = 6.5;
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
      this.masterGain.gain.setTargetAtTime(enabled ? 0.42 : 0, this.ctx.currentTime, 0.04);
    }
    if (enabled && !this.isInitialized) {
      this.unlock();
    }
  }

  /**
   * Computes realistic 6-gear RPM curve from current speed (km/h).
   */
  computeGearAndRpm(speedKmh) {
    const gearThresholds = [0, 52, 98, 148, 200, 255, 360];
    let gear = 1;
    for (let g = 1; g <= 6; g += 1) {
      if (speedKmh <= gearThresholds[g]) {
        gear = g;
        break;
      }
      gear = 6;
    }
    const low = gearThresholds[gear - 1];
    const high = gearThresholds[gear];
    const span = Math.max(1, high - low);
    const rpmNorm = Math.min(1, Math.max(0.18, (speedKmh - low) / span * 0.78 + 0.22));
    return { gear, rpmNorm };
  }

  playGearShiftPop() {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    // Subtle exhaust pop + turbo chirp on upshift
    this.playTone(135, 62, 0.08, 'triangle', 0.14);
  }

  updateDrivingAudio({ active, speedKmh, isNitroActive, isBraking }) {
    if (!this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.07);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.05);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.05);
      this.lastGear = 1;
      return;
    }

    const { gear, rpmNorm } = this.computeGearAndRpm(speedKmh);
    if (gear > this.lastGear && speedKmh > 40) {
      this.playGearShiftPop();
      this.shiftDipTimer = 0.09;
    }
    this.lastGear = gear;

    if (this.shiftDipTimer > 0) {
      this.shiftDipTimer = Math.max(0, this.shiftDipTimer - 0.016);
    }

    const baseFreq = 38 + rpmNorm * 78 + (isNitroActive ? 16 : 0);
    const dipScale = this.shiftDipTimer > 0 ? 0.78 : 1.0;

    this.engineOscA.frequency.setTargetAtTime(baseFreq * dipScale, now, 0.045);
    this.engineOscB.frequency.setTargetAtTime(baseFreq * 1.99 * dipScale, now, 0.045);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);

    const filterCutoff = 190 + rpmNorm * 580 + (isNitroActive ? 240 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterCutoff, now, 0.05);

    const engineVol = (0.13 + rpmNorm * 0.13) * (this.shiftDipTimer > 0 ? 0.72 : 1);
    this.engineGain.gain.setTargetAtTime(engineVol, now, 0.05);

    this.nitroGain.gain.setTargetAtTime(isNitroActive ? 0.2 : 0, now, 0.04);
    this.brakeGain.gain.setTargetAtTime(isBraking && speedKmh > 55 ? 0.11 : 0, now, 0.04);
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.25) {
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
    this.playTone(580, 410, 0.045, 'sine', 0.12);
  }

  playCoin() {
    this.playTone(987.77, 1318.51, 0.11, 'sine', 0.2);
  }

  playNearMiss() {
    this.playTone(420, 840, 0.13, 'triangle', 0.18);
  }

  playOvertake() {
    this.playTone(520, 780, 0.12, 'sine', 0.2);
  }

  playCrash() {
    if (!this.enabled || !this.isInitialized || !this.ctx || !this.noiseBuffer) return;
    this.playTone(115, 28, 0.4, 'triangle', 0.45);

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.42);
  }

  playVictory() {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, freq * 1.01, 0.18, 'triangle', 0.22);
      }, idx * 85);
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
