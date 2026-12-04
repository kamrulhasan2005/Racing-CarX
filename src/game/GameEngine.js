import * as THREE from 'three';
import { RoadManager } from './RoadManager';
import { CameraController } from './CameraController';
import { PlayerCar } from './PlayerCar';
import { TrafficManager } from './TrafficManager';
import { CoinManager } from './CoinManager';
import { CollisionSystem } from './CollisionSystem';
import { InputController } from '../controls/InputController';

const BEST_DIST_KEY = 'racing_carx_best_distance_m';
const TOTAL_COINS_KEY = 'racing_carx_total_coins';

function readNumberStorage(key, fallback = 0) {
  try {
    const val = Number(localStorage.getItem(key));
    return Number.isFinite(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

function writeNumberStorage(key, val) {
  try {
    localStorage.setItem(key, String(Math.floor(val)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Core 3D rendering and gameplay engine for Racing-CarX.
 * Step 5 integrates TrafficManager, CoinManager, CollisionSystem, Near Misses, and Crash/Game Over.
 */
export class GameEngine {
  constructor(container, onStatsUpdate) {
    this.container = container;
    this.onStatsUpdate = onStatsUpdate;
    this.animationFrameId = null;
    this.isDisposed = false;
    this.isPaused = false;
    this.isGameOver = false;
    this.lastTime = performance.now();
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.distanceMeters = 0;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.runCoins = 0;
    this.totalCoins = readNumberStorage(TOTAL_COINS_KEY, 0);
    this.bestDistanceMeters = readNumberStorage(BEST_DIST_KEY, 0);
    this.maxSpeedKmh = 0;
    this.nearMisses = 0;
    this.crashShakeTimer = 0;
    this.bonusPopup = null;
    this.bonusPopupTimer = 0;
    this.bonusPopupId = 0;

    // Scene & daytime sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7dd3fc');
    this.scene.fog = new THREE.Fog('#bae6fd', 45, 220);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 320);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.appendChild(this.renderer.domElement);

    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.roadManager = new RoadManager(this.scene, maxAnisotropy);
    this.cameraController = new CameraController(this.camera);
    this.playerCar = new PlayerCar(this.scene);
    this.trafficManager = new TrafficManager(this.scene);
    this.coinManager = new CoinManager(this.scene);
    this.collisionSystem = new CollisionSystem();
    this.inputController = new InputController(
      () => this.togglePause(),
      () => this.cycleCamera()
    );

    this.setupLighting();

    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);

    this.animate = this.animate.bind(this);
    this.animationFrameId = requestAnimationFrame(this.animate);
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight('#e2e8f0', 0.65);
    this.scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#334155', 0.8);
    this.scene.add(hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff7ed', 2.4);
    this.sunLight.position.set(16, 28, 12);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    const shadowBound = 24;
    this.sunLight.shadow.camera.left = -shadowBound;
    this.sunLight.shadow.camera.right = shadowBound;
    this.sunLight.shadow.camera.top = shadowBound;
    this.sunLight.shadow.camera.bottom = -shadowBound;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  showBonusPopup(text) {
    this.bonusPopupId += 1;
    this.bonusPopup = { id: this.bonusPopupId, text };
    this.bonusPopupTimer = 1.3;
  }

  addCoins(amount) {
    this.runCoins += amount;
    this.totalCoins += amount;
    writeNumberStorage(TOTAL_COINS_KEY, this.totalCoins);
  }

  cycleCamera() {
    this.cameraController.cycleMode();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  togglePause() {
    if (this.isGameOver) return;
    this.isPaused = !this.isPaused;
    this.lastTime = performance.now();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  restartRun() {
    this.isPaused = false;
    this.isGameOver = false;
    this.crashShakeTimer = 0;
    this.distanceMeters = 0;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.runCoins = 0;
    this.maxSpeedKmh = 0;
    this.nearMisses = 0;
    this.bonusPopup = null;
    this.bonusPopupTimer = 0;

    this.playerCar.reset();
    this.trafficManager.reset();
    this.coinManager.reset();
    this.roadManager.dispose();
    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.roadManager = new RoadManager(this.scene, maxAnisotropy);
    this.lastTime = performance.now();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  setTouchControl(control, active) {
    this.inputController.setTouchState(control, active);
  }

  getSnapshotCarState() {
    return {
      speedKmh: this.playerCar.speedKmh,
      nitro: this.playerCar.nitro,
      isNitroActive: this.playerCar.isNitroActive,
      isBraking: this.playerCar.isBraking,
      steerFactor: this.playerCar.steerFactor,
    };
  }

  emitTelemetry(fps, carState) {
    if (!this.onStatsUpdate) return;
    this.onStatsUpdate({
      fps,
      speedKmh: Math.round(carState.speedKmh),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      bestDistanceMeters: Math.round(this.bestDistanceMeters),
      score: Math.floor(this.scoreFloat),
      coins: this.totalCoins,
      runCoins: this.runCoins,
      nearMisses: this.nearMisses,
      nitro: Math.round(carState.nitro),
      isNitroActive: carState.isNitroActive,
      isBraking: carState.isBraking,
      isPaused: this.isPaused,
      isGameOver: this.isGameOver,
      cameraMode: this.cameraController.currentMode.label,
      bonusPopup: this.bonusPopup,
    });
  }

  triggerCrash() {
    this.isGameOver = true;
    this.crashShakeTimer = 0.55;
    if (this.distanceMeters > this.bestDistanceMeters) {
      this.bestDistanceMeters = this.distanceMeters;
      writeNumberStorage(BEST_DIST_KEY, this.bestDistanceMeters);
    }
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  handleResize() {
    if (this.isDisposed || !this.container) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  animate(now) {
    if (this.isDisposed) return;
    this.animationFrameId = requestAnimationFrame(this.animate);

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    let carState = this.getSnapshotCarState();

    if (this.bonusPopupTimer > 0) {
      this.bonusPopupTimer -= dt;
      if (this.bonusPopupTimer <= 0) {
        this.bonusPopup = null;
      }
    }

    if (!this.isPaused && !this.isGameOver) {
      const input = this.inputController.getInput();
      carState = this.playerCar.update(input, dt);
      this.distanceMeters += carState.distanceDelta;
      this.maxSpeedKmh = Math.max(this.maxSpeedKmh, carState.speedKmh);

      const highSpeedBonus = carState.speedKmh >= 160 ? 1.6 : 1.0;
      this.scoreFloat += carState.distanceDelta * 1.5 * highSpeedBonus;

      while (this.distanceMeters >= this.nextCoinMilestone) {
        this.addCoins(carState.speedKmh >= 160 ? 10 : 5);
        this.nextCoinMilestone += 100;
      }

      this.roadManager.update(this.playerCar.position.z);
      this.trafficManager.update(this.playerCar.position.z, this.distanceMeters, dt);
      const activeTraffic = this.trafficManager.getActiveVehicles();
      this.coinManager.update(this.playerCar.position.z, activeTraffic, dt);

      const activeCoins = this.coinManager.getActiveCoins();
      const collision = this.collisionSystem.check(
        this.playerCar.position,
        carState.speedKmh,
        activeTraffic,
        activeCoins,
        (coin) => this.coinManager.collect(coin)
      );

      if (collision.coinsPicked > 0) {
        this.addCoins(collision.coinsPicked * 10);
        this.scoreFloat += collision.coinsPicked * 50;
      }

      if (collision.nearMissCount > 0) {
        this.nearMisses += collision.nearMissCount;
        this.addCoins(collision.nearMissCount * 5);
        this.scoreFloat += collision.nearMissCount * 150;
        this.showBonusPopup(`NEAR MISS! +${collision.nearMissCount * 5} COINS`);
      }

      if (collision.crashed) {
        this.triggerCrash();
      }

      this.sunLight.position.set(
        this.playerCar.position.x + 16,
        28,
        this.playerCar.position.z + 12
      );
      this.sunLight.target.position.copy(this.playerCar.position);

      this.cameraController.update(
        this.playerCar.position,
        carState.speedKmh,
        carState.steerFactor,
        dt
      );
    } else if (this.isGameOver && this.crashShakeTimer > 0) {
      this.crashShakeTimer -= dt;
      const shake = this.crashShakeTimer * 0.45;
      this.camera.position.x += (Math.random() - 0.5) * shake;
      this.camera.position.y += (Math.random() - 0.5) * shake;
    }

    this.frameCount += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.08) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
      this.emitTelemetry(fps, carState);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.isDisposed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.handleResize);
    this.inputController.dispose();
    this.playerCar.dispose();
    this.trafficManager.dispose();
    this.coinManager.dispose();
    this.roadManager.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
