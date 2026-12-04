import * as THREE from 'three';
import { RoadManager } from './RoadManager';
import { CameraController } from './CameraController';
import { PlayerCar } from './PlayerCar';
import { TrafficManager } from './TrafficManager';
import { CoinManager } from './CoinManager';
import { CollisionSystem } from './CollisionSystem';
import { GarageStage } from './GarageStage';
import { getAtmosphereConfig } from './EnvironmentManager';
import { InputController } from '../controls/InputController';
import { getCarById } from '../garage/carCatalog';

/**
 * Core 3D rendering and gameplay engine for Racing-CarX.
 * Step 9 integrates 5 distinct 3D Environments with Day/Evening atmosphere presets.
 */
export class GameEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onStatsUpdate = callbacks.onStatsUpdate;
    this.onGameOver = callbacks.onGameOver;
    this.animationFrameId = null;
    this.isDisposed = false;

    this.mode = 'menu'; // 'menu' | 'garage' | 'playing'
    this.isPaused = false;
    this.isGameOver = false;
    this.lastTime = performance.now();
    this.fpsTimer = 0;
    this.frameCount = 0;
    this.menuOrbitAngle = 0;

    this.environmentId = callbacks.initialEnvironmentId || 'city';
    this.timeOfDay = callbacks.initialTimeOfDay || 'day';
    this.graphicsQuality = callbacks.graphicsQuality || 'high';

    this.distanceMeters = 0;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.runCoins = 0;
    this.maxSpeedKmh = 0;
    this.nearMisses = 0;
    this.crashShakeTimer = 0;
    this.bonusPopup = null;
    this.bonusPopupTimer = 0;
    this.bonusPopupId = 0;
    this.baseTotalCoins = callbacks.initialCoins || 0;
    this.bestDistanceMeters = callbacks.initialBestDistance || 0;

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
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.container.appendChild(this.renderer.domElement);

    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.roadManager = new RoadManager(
      this.scene,
      maxAnisotropy,
      this.environmentId,
      this.timeOfDay
    );
    this.cameraController = new CameraController(this.camera);
    this.playerCar = new PlayerCar(
      this.scene,
      callbacks.initialCarSpec || getCarById('apex_gt'),
      callbacks.initialCustomization || {},
      callbacks.initialUpgrades || {}
    );
    this.trafficManager = new TrafficManager(this.scene);
    this.coinManager = new CoinManager(this.scene);
    this.collisionSystem = new CollisionSystem();
    this.garageStage = new GarageStage(this.scene);
    this.inputController = new InputController(
      () => {
        if (this.mode === 'playing') this.togglePause();
      },
      () => {
        if (this.mode === 'playing') this.cycleCamera();
      }
    );

    this.setupLighting();
    this.setGraphicsQuality(this.graphicsQuality);

    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);

    this.animate = this.animate.bind(this);
    this.animationFrameId = requestAnimationFrame(this.animate);
  }

  setupLighting() {
    this.ambientLight = new THREE.AmbientLight('#e2e8f0', 0.65);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#334155', 0.8);
    this.scene.add(this.hemiLight);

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

  setHighwayVisible(visible) {
    for (const seg of this.roadManager.segments) {
      seg.visible = visible;
    }
    this.playerCar.group.visible = visible;
  }

  rebuildRoad() {
    this.roadManager.dispose();
    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), 8);
    this.roadManager = new RoadManager(
      this.scene,
      maxAnisotropy,
      this.environmentId,
      this.timeOfDay
    );
    // Align road segments around player's current Z
    const baseSegmentZ = Math.round(this.playerCar.position.z / 60) * 60;
    this.roadManager.segments.forEach((seg, idx) => {
      seg.position.z = baseSegmentZ - idx * 60;
      seg.visible = this.mode !== 'garage';
    });
  }

  setEnvironment(environmentId, timeOfDay) {
    if (this.environmentId === environmentId && this.timeOfDay === timeOfDay) return;
    this.environmentId = environmentId;
    this.timeOfDay = timeOfDay;
    this.rebuildRoad();
    this.applySceneAtmosphere(this.graphicsQuality);
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality;
    const dpr = window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1));
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
    }
    this.applySceneAtmosphere(quality);
    this.handleResize();
  }

  applySceneAtmosphere(quality = this.graphicsQuality) {
    if (this.mode === 'garage') {
      this.scene.background.set('#080d1a');
      this.scene.fog.color.set('#080d1a');
      this.scene.fog.near = 14;
      this.scene.fog.far = 42;
      this.ambientLight.color.set('#cbd5e1');
      this.ambientLight.intensity = 0.7;
      this.sunLight.color.set('#ffffff');
      this.sunLight.intensity = 1.1;
      return;
    }

    const atmo = getAtmosphereConfig(this.environmentId, this.timeOfDay);
    this.scene.background.set(atmo.sky);
    this.scene.fog.color.set(atmo.fog);
    this.ambientLight.color.set(atmo.ambient);
    this.ambientLight.intensity = atmo.ambientInt;
    this.hemiLight.color.set(atmo.hemiSky);
    this.hemiLight.groundColor.set(atmo.hemiGround);
    this.sunLight.color.set(atmo.sunColor);
    this.sunLight.intensity = atmo.sunInt;

    if (quality === 'low') {
      this.scene.fog.near = 35;
      this.scene.fog.far = 165;
    } else if (quality === 'medium') {
      this.scene.fog.near = 42;
      this.scene.fog.far = 195;
    } else {
      this.scene.fog.near = 45;
      this.scene.fog.far = 220;
    }
  }

  setPlayerCarConfig(carSpec, customization = {}, upgrades = {}) {
    this.playerCar.setCarConfig(carSpec, customization, upgrades);
  }

  syncSavedOverview(totalCoins, bestDistanceMeters) {
    this.baseTotalCoins = totalCoins;
    this.bestDistanceMeters = bestDistanceMeters;
  }

  enterMenuPreview() {
    this.mode = 'menu';
    this.isPaused = false;
    this.isGameOver = false;
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
    this.trafficManager.reset();
    this.coinManager.reset();
    this.playerCar.reset();
    this.rebuildRoad();
    this.lastTime = performance.now();
  }

  enterGarage(carSpec, customization = {}) {
    this.mode = 'garage';
    this.isPaused = false;
    this.isGameOver = false;
    this.trafficManager.reset();
    this.coinManager.reset();
    this.setHighwayVisible(false);
    this.garageStage.setVehicle(carSpec, customization);
    this.garageStage.setVisible(true);
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.applySceneAtmosphere();
    this.lastTime = performance.now();
  }

  previewGarageCar(carSpec, customization = {}) {
    this.garageStage.setVehicle(carSpec, customization);
  }

  setGarageDragging(dragging) {
    this.garageStage.isDragging = dragging;
  }

  orbitGarage(deltaX, deltaY) {
    this.garageStage.orbitBy(deltaX, deltaY);
  }

  startRace() {
    this.mode = 'playing';
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
    this.restartRun();
  }

  showBonusPopup(text) {
    this.bonusPopupId += 1;
    this.bonusPopup = { id: this.bonusPopupId, text };
    this.bonusPopupTimer = 1.3;
  }

  cycleCamera() {
    this.cameraController.cycleMode();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  togglePause() {
    if (this.mode !== 'playing' || this.isGameOver) return;
    this.isPaused = !this.isPaused;
    this.lastTime = performance.now();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  restartRun() {
    this.mode = 'playing';
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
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
    this.rebuildRoad();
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
      bestDistanceMeters: Math.round(Math.max(this.bestDistanceMeters, this.distanceMeters)),
      score: Math.floor(this.scoreFloat),
      coins: this.baseTotalCoins + this.runCoins,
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
    const finalStats = {
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      score: Math.floor(this.scoreFloat),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      runCoins: this.runCoins,
      nearMisses: this.nearMisses,
    };
    this.bestDistanceMeters = Math.max(this.bestDistanceMeters, finalStats.distanceMeters);
    this.baseTotalCoins += this.runCoins;
    if (this.onGameOver) {
      this.onGameOver(finalStats);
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

    if (this.mode === 'garage') {
      this.garageStage.update(this.camera, dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'menu') {
      const cruiseInput = { left: false, right: false, accelerate: false, brake: false, nitro: false };
      this.playerCar.speedKmh = 72;
      this.playerCar.update(cruiseInput, dt);
      this.roadManager.update(this.playerCar.position.z);

      this.menuOrbitAngle += dt * 0.25;
      const camX = this.playerCar.position.x + Math.sin(this.menuOrbitAngle) * 4.5;
      const camZ = this.playerCar.position.z + 5.8 + Math.cos(this.menuOrbitAngle) * 1.4;
      this.camera.position.set(camX, 2.5, camZ);
      this.camera.lookAt(
        this.playerCar.position.x,
        0.9,
        this.playerCar.position.z - 2.5
      );

      this.sunLight.position.set(
        this.playerCar.position.x + 16,
        28,
        this.playerCar.position.z + 12
      );
      this.sunLight.target.position.copy(this.playerCar.position);
      this.renderer.render(this.scene, this.camera);
      return;
    }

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
        this.runCoins += carState.speedKmh >= 160 ? 10 : 5;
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
        this.runCoins += collision.coinsPicked * 10;
        this.scoreFloat += collision.coinsPicked * 50;
      }

      if (collision.nearMissCount > 0) {
        this.nearMisses += collision.nearMissCount;
        this.runCoins += collision.nearMissCount * 5;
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
    this.garageStage.dispose();
    this.roadManager.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
