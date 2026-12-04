import * as THREE from 'three';
import { RoadManager } from './RoadManager';
import { CameraController } from './CameraController';
import { PlayerCar } from './PlayerCar';
import { InputController } from '../controls/InputController';

/**
 * Core 3D rendering and gameplay engine for Racing-CarX.
 * Step 4 adds camera mode cycling, live score/coin accumulation, and touch control hooks.
 */
export class GameEngine {
  constructor(container, onStatsUpdate) {
    this.container = container;
    this.onStatsUpdate = onStatsUpdate;
    this.animationFrameId = null;
    this.isDisposed = false;
    this.isPaused = false;
    this.lastTime = performance.now();
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.distanceMeters = 0;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.coins = 0;
    this.maxSpeedKmh = 0;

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

  cycleCamera() {
    this.cameraController.cycleMode();
    this.emitTelemetry(60, {
      speedKmh: this.playerCar.speedKmh,
      nitro: this.playerCar.nitro,
      isNitroActive: this.playerCar.isNitroActive,
      isBraking: this.playerCar.isBraking,
    });
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    this.lastTime = performance.now();
    this.emitTelemetry(60, {
      speedKmh: this.playerCar.speedKmh,
      nitro: this.playerCar.nitro,
      isNitroActive: false,
      isBraking: false,
    });
  }

  restartRun() {
    this.isPaused = false;
    this.distanceMeters = 0;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.coins = 0;
    this.maxSpeedKmh = 0;
    this.playerCar.reset();
    this.roadManager.dispose();
    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.roadManager = new RoadManager(this.scene, maxAnisotropy);
    this.lastTime = performance.now();
    this.emitTelemetry(60, {
      speedKmh: this.playerCar.speedKmh,
      nitro: this.playerCar.nitro,
      isNitroActive: false,
      isBraking: false,
    });
  }

  setTouchControl(control, active) {
    this.inputController.setTouchState(control, active);
  }

  emitTelemetry(fps, carState) {
    if (!this.onStatsUpdate) return;
    this.onStatsUpdate({
      fps,
      speedKmh: Math.round(carState.speedKmh),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      score: Math.floor(this.scoreFloat),
      coins: this.coins,
      nitro: Math.round(carState.nitro),
      isNitroActive: carState.isNitroActive,
      isBraking: carState.isBraking,
      isPaused: this.isPaused,
      cameraMode: this.cameraController.currentMode.label,
    });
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

    let carState = {
      speedKmh: this.playerCar.speedKmh,
      nitro: this.playerCar.nitro,
      isNitroActive: this.playerCar.isNitroActive,
      isBraking: this.playerCar.isBraking,
      steerFactor: this.playerCar.steerFactor,
    };

    if (!this.isPaused) {
      const input = this.inputController.getInput();
      carState = this.playerCar.update(input, dt);
      this.distanceMeters += carState.distanceDelta;
      this.maxSpeedKmh = Math.max(this.maxSpeedKmh, carState.speedKmh);

      // High-speed bonus multiplier for score
      const highSpeedBonus = carState.speedKmh >= 160 ? 1.6 : 1.0;
      this.scoreFloat += carState.distanceDelta * 1.5 * highSpeedBonus;

      // Award coins every 100m driven
      while (this.distanceMeters >= this.nextCoinMilestone) {
        this.coins += carState.speedKmh >= 160 ? 10 : 5;
        this.nextCoinMilestone += 100;
      }

      this.roadManager.update(this.playerCar.position.z);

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
    this.roadManager.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
