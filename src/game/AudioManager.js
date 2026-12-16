/**
 * Procedural Web Audio API sound engine for Racing-CarX.
 * Uses warm sine/triangle harmonics + brown-noise exhaust rumble (no harsh sawtooth buzz)
 * with realistic 6-gear RPM shifting and race countdown tones.
 */
export class AudioManager {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.noiseBuffer = null;
    this.brownBuffer = null;
    this.isInitialized = false;

    this.engineFundOsc = null;
    this.engineHarmOsc = null;
    this.engineThirdOsc = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.rumbleGain = null;
    this.rumbleFilter = null;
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

  initContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();

    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.connect(this.ctx.destination);

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? 0.45 : 0;
    this.masterGain.connect(this.compressor);

    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 2);

    // White noise for nitro / brake / crash
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const white = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      white[i] = Math.random() * 2 - 1;
    }

    // Smooth Brown noise for deep exhaust rumble
    this.brownBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const brown = this.brownBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i += 1) {
      const w = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * w) / 1.03;
      brown[i] = lastOut * 3.2;
    }

    // Warm 3-harmonic engine voice (smooth sine + triangle, zero harsh buzz)
    this.engineFundOsc = this.ctx.createOscillator();
    this.engineFundOsc.type = 'sine';
    this.engineFundOsc.frequency.value = 58;

    this.engineHarmOsc = this.ctx.createOscillator();
    this.engineHarmOsc.type = 'triangle';
    this.engineHarmOsc.frequency.value = 116;

    this.engineThirdOsc = this.ctx.createOscillator();
    this.engineThirdOsc.type = 'sine';
    this.engineThirdOsc.frequency.value = 174;

    const fundGain = this.ctx.createGain();
    fundGain.gain.value = 0.65;
    const harmGain = this.ctx.createGain();
    harmGain.gain.value = 0.28;
    const thirdGain = this.ctx.createGain();
    thirdGain.gain.value = 0.12;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 280;
    this.engineFilter.Q.value = 0.9;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineFundOsc.connect(fundGain);
    this.engineHarmOsc.connect(harmGain);
    this.engineThirdOsc.connect(thirdGain);
    fundGain.connect(this.engineFilter);
    harmGain.connect(this.engineFilter);
    thirdGain.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineFundOsc.start();
    this.engineHarmOsc.start();
    this.engineThirdOsc.start();

    // Exhaust rumble layer (brown noise)
    const rumbleSrc = this.ctx.createBufferSource();
    rumbleSrc.buffer = this.brownBuffer;
    rumbleSrc.loop = true;
    this.rumbleFilter = this.ctx.createBiquadFilter();
    this.rumbleFilter.type = 'lowpass';
    this.rumbleFilter.frequency.value = 210;
    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0;
    rumbleSrc.connect(this.rumbleFilter);
    this.rumbleFilter.connect(this.rumbleGain);
    this.rumbleGain.connect(this.masterGain);
    rumbleSrc.start();

    // Nitro turbine whoosh layer
    const nitroSrc = this.ctx.createBufferSource();
    nitroSrc.buffer = this.noiseBuffer;
    nitroSrc.loop = true;
    const nitroFilter = this.ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 650;
    nitroFilter.Q.value = 1.6;
    this.nitroGain = this.ctx.createGain();
    this.nitroGain.gain.value = 0;
    nitroSrc.connect(nitroFilter);
    nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    nitroSrc.start();

    // Brake tire skid layer
    const brakeSrc = this.ctx.createBufferSource();
    brakeSrc.buffer = this.noiseBuffer;
    brakeSrc.loop = true;
    const brakeFilter = this.ctx.createBiquadFilter();
    brakeFilter.type = 'bandpass';
    brakeFilter.frequency.value = 1650;
    brakeFilter.Q.value = 6.0;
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
      this.masterGain.gain.setTargetAtTime(enabled ? 0.45 : 0, this.ctx.currentTime, 0.04);
    }
    if (enabled && !this.isInitialized) {
      this.unlock();
    }
  }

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
    const rpmNorm = Math.min(1, Math.max(0.15, ((speedKmh - low) / span) * 0.8 + 0.2));
    return { gear, rpmNorm };
  }

  updateDrivingAudio({ active, speedKmh, isNitroActive, isBraking, isDrifting = false }) {
    if (!this.isInitialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!active || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.rumbleGain.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.05);
      this.brakeGain.gain.setTargetAtTime(0, now, 0.05);
      this.lastGear = 1;
      return;
    }

    const { gear, rpmNorm } = this.computeGearAndRpm(speedKmh);
    if (gear > this.lastGear && speedKmh > 38) {
      this.shiftDipTimer = 0.085;
    }
    this.lastGear = gear;

    if (this.shiftDipTimer > 0) {
      this.shiftDipTimer = Math.max(0, this.shiftDipTimer - 0.016);
    }

    const baseFreq = 52 + rpmNorm * 82 + (isNitroActive ? 18 : 0);
    const dip = this.shiftDipTimer > 0 ? 0.8 : 1.0;

    this.engineFundOsc.frequency.setTargetAtTime(baseFreq * dip, now, 0.05);
    this.engineHarmOsc.frequency.setTargetAtTime(baseFreq * 2 * dip, now, 0.05);
    this.engineThirdOsc.frequency.setTargetAtTime(baseFreq * 3 * dip, now, 0.05);

    this.engineFilter.frequency.setTargetAtTime(220 + rpmNorm * 320 + (isNitroActive ? 140 : 0), now, 0.06);
    this.rumbleFilter.frequency.setTargetAtTime(160 + rpmNorm * 180, now, 0.06);

    const idleOrDriveVol = speedKmh < 2 ? 0.07 : 0.14 + rpmNorm * 0.11;
    const vol = idleOrDriveVol * (this.shiftDipTimer > 0 ? 0.72 : 1.0);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.06);
    this.rumbleGain.gain.setTargetAtTime(0.08 + rpmNorm * 0.09, now, 0.06);

    this.nitroGain.gain.setTargetAtTime(isNitroActive ? 0.15 : 0, now, 0.05);
    const tireSkid = (isBraking && speedKmh > 55) || (isDrifting && speedKmh > 80);
    this.brakeGain.gain.setTargetAtTime(tireSkid ? 0.095 : 0, now, 0.05);
  }

  playTone(freqStart, freqEnd, duration, type = 'sine', volume = 0.24) {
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

  playCountdownBeep(isGo = false) {
    if (isGo) {
      this.playTone(880, 1046.5, 0.28, 'triangle', 0.3);
    } else {
      this.playTone(440, 440, 0.14, 'sine', 0.24);
    }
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

  playCheckpoint() {
    this.playTone(660, 990, 0.14, 'triangle', 0.2);
  }

  playLap() {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    [587.33, 739.99, 880].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.15, 'triangle', 0.22), idx * 70);
    });
  }

  playTakedown() {
    this.playImpact('medium');
    setTimeout(() => this.playTone(720, 1080, 0.16, 'triangle', 0.22), 70);
  }

  playJumpLaunch(isBarrelRoll = false) {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    this.playTone(220, isBarrelRoll ? 780 : 540, 0.22, 'triangle', 0.2);
  }

  playLanding(isPerfect = true) {
    if (!this.enabled || !this.isInitialized || !this.ctx) return;
    this.playTone(isPerfect ? 130 : 105, 42, isPerfect ? 0.18 : 0.26, 'sine', isPerfect ? 0.26 : 0.36);
    if (isPerfect) {
      setTimeout(() => this.playTone(620, 930, 0.12, 'triangle', 0.16), 60);
    }
  }

  playImpact(severity = 'medium') {
    if (!this.enabled || !this.isInitialized || !this.ctx || !this.noiseBuffer) return;
    if (severity === 'light') {
      this.playTone(185, 85, 0.11, 'triangle', 0.2);
      return;
    }

    const vol = severity === 'heavy' ? 0.48 : 0.3;
    const dur = severity === 'heavy' ? 0.4 : 0.24;
    this.playTone(severity === 'heavy' ? 115 : 140, 32, dur, 'sine', vol);

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = severity === 'heavy' ? 620 : 450;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur);
  }

  playCrash() {
    this.playImpact('heavy');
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
