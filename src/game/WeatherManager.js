import * as THREE from 'three';

const RAIN_COUNT = 820;
const SPLASH_COUNT = 160;
const VOLUME_W = 54;
const VOLUME_H = 22;
const VOLUME_D = 68;

/**
 * Dynamic 3D Rain Storm & Road Splash System:
 * - Falling angled rain streaks following the player camera volume
 * - Speed-responsive streak tilt so 250 km/h driving stretches rain past the car
 * - Road splash spray particles dancing near tires
 */
export class WeatherManager {
  constructor(scene) {
    this.scene = scene;
    this.weather = 'clear'; // 'clear' | 'rain'
    this.enabledByQuality = true;
    this.group = new THREE.Group();
    this.group.visible = false;

    this.rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
    this.rainOffsets = new Float32Array(RAIN_COUNT * 3);
    this.rainSpeeds = new Float32Array(RAIN_COUNT);

    for (let i = 0; i < RAIN_COUNT; i += 1) {
      this.rainOffsets[i * 3] = (Math.random() - 0.5) * VOLUME_W;
      this.rainOffsets[i * 3 + 1] = Math.random() * VOLUME_H;
      this.rainOffsets[i * 3 + 2] = (Math.random() - 0.5) * VOLUME_D;
      this.rainSpeeds[i] = 24 + Math.random() * 14;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: '#bae6fd',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.group.add(this.rainLines);

    // Road splash spray specks near car surface
    this.splashPositions = new Float32Array(SPLASH_COUNT * 3);
    this.splashPhases = new Float32Array(SPLASH_COUNT);
    this.splashCoords = new Float32Array(SPLASH_COUNT * 2);
    for (let i = 0; i < SPLASH_COUNT; i += 1) {
      this.splashCoords[i * 2] = (Math.random() - 0.5) * 26;
      this.splashCoords[i * 2 + 1] = -Math.random() * 44;
      this.splashPhases[i] = Math.random();
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(this.splashPositions, 3));
    this.splashMat = new THREE.PointsMaterial({
      color: '#e0f2fe',
      size: 0.34,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.splashPoints = new THREE.Points(splashGeo, this.splashMat);
    this.splashPoints.frustumCulled = false;
    this.group.add(this.splashPoints);

    this.scene.add(this.group);
  }

  setWeather(weather = 'clear') {
    this.weather = weather === 'rain' ? 'rain' : 'clear';
    this.syncVisibility();
  }

  setQuality(quality = 'high') {
    this.enabledByQuality = quality !== 'low';
    this.syncVisibility();
  }

  syncVisibility() {
    this.group.visible = this.weather === 'rain' && this.enabledByQuality;
  }

  update(dt, playerCar, speedKmh = 0, forwardDir = null) {
    if (!this.group.visible || !playerCar) return;

    const basePos = playerCar.position;
    const fx = forwardDir ? forwardDir.x : 0;
    const fz = forwardDir ? forwardDir.z : -1;
    const streakLen = 1.45 + Math.min(2.4, speedKmh * 0.011);
    const tiltFactor = Math.min(1.8, speedKmh * 0.0085);

    for (let i = 0; i < RAIN_COUNT; i += 1) {
      const idx = i * 3;
      this.rainOffsets[idx + 1] -= this.rainSpeeds[i] * dt;
      if (this.rainOffsets[idx + 1] < -2) {
        this.rainOffsets[idx + 1] = VOLUME_H;
        this.rainOffsets[idx] = (Math.random() - 0.5) * VOLUME_W;
        this.rainOffsets[idx + 2] = (Math.random() - 0.5) * VOLUME_D;
      }

      const wx = basePos.x + this.rainOffsets[idx];
      const wy = basePos.y + this.rainOffsets[idx + 1];
      const wz = basePos.z + this.rainOffsets[idx + 2];

      const pIdx = i * 6;
      this.rainPositions[pIdx] = wx;
      this.rainPositions[pIdx + 1] = wy;
      this.rainPositions[pIdx + 2] = wz;

      this.rainPositions[pIdx + 3] = wx - fx * tiltFactor;
      this.rainPositions[pIdx + 4] = wy - streakLen;
      this.rainPositions[pIdx + 5] = wz - fz * tiltFactor;
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;

    for (let i = 0; i < SPLASH_COUNT; i += 1) {
      this.splashPhases[i] = (this.splashPhases[i] + dt * 3.8) % 1;
      const sx = this.splashCoords[i * 2];
      const sz = this.splashCoords[i * 2 + 1];
      const lift = Math.sin(this.splashPhases[i] * Math.PI) * 0.42;

      const sIdx = i * 3;
      this.splashPositions[sIdx] = basePos.x + sx;
      this.splashPositions[sIdx + 1] = basePos.y + 0.08 + lift;
      this.splashPositions[sIdx + 2] = basePos.z + fz * sz + fx * (sx * 0.15);
    }
    this.splashPoints.geometry.attributes.position.needsUpdate = true;
  }

  dispose() {
    this.rainLines.geometry.dispose();
    this.rainMat.dispose();
    this.splashPoints.geometry.dispose();
    this.splashMat.dispose();
    this.scene.remove(this.group);
  }
}
