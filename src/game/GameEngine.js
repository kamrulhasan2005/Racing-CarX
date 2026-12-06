import * as THREE from 'three';
import { RoadManager } from './RoadManager';
import { CameraController } from './CameraController';
import { PlayerCar } from './PlayerCar';
import { TrafficManager } from './TrafficManager';
import { CoinManager } from './CoinManager';
import { CollisionSystem } from './CollisionSystem';
import { GarageStage } from './GarageStage';
import { RaceManager } from './RaceManager';
import { AudioManager } from './AudioManager';
import { ParticleFX } from './ParticleFX';
import { getAtmosphereConfig } from './EnvironmentManager';
import { getGameModeById } from './gameModes';
import { getMissionById, MISSIONS } from '../missions/missionsData';
import { InputController } from '../controls/InputController';
import { getCarById } from '../garage/carCatalog';

/**
 * Core 3D rendering and gameplay engine for Racing-CarX.
 * Step 11 integrates procedural Web Audio SFX and pooled 3D particle effects.
 */
export class GameEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onStatsUpdate = callbacks.onStatsUpdate;
    this.onGameOver = callbacks.onGameOver;
    this.animationFrameId = null;
    this.isDisposed = false;

    this.mode = 'menu'; // 'menu' | 'garage' | 'playing'
    this.gameMode = 'endless';
    this.activeMissionId = 'dist_2000';
    this.completedMissionIds = [];

    this.isPaused = false;
    this.isGameOver = false;
    this.runResultType = 'crash';
    this.lastTime = performance.now();
    this.fpsTimer = 0;
    this.frameCount = 0;
    this.menuOrbitAngle = 0;

    this.environmentId = callbacks.initialEnvironmentId || 'city';
    this.timeOfDay = callbacks.initialTimeOfDay || 'day';
    this.graphicsQuality = callbacks.graphicsQuality || 'high';
    this.lowFpsStreak = 0;

    this.distanceMeters = 0;
    this.elapsedSeconds = 0;
    this.timeTrialRemaining = 75;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.runCoins = 0;
    this.modeBonusCoins = 0;
    this.modeBonusXp = 0;
    this.missionBonusCoins = 0;
    this.missionBonusXp = 0;
    this.newlyCompletedMissionIds = [];
    this.maxSpeedKmh = 0;
    this.nearMisses = 0;
    this.crashShakeTimer = 0;
    this.bumpCooldown = 0;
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
      antialias: this.graphicsQuality !== 'low',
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
    this.raceManager = new RaceManager(this.scene);
    this.particleFX = new ParticleFX(this.scene);
    this.lastRacePos = 8;
    this.racePos = 8;
    this.audioManager = new AudioManager(callbacks.soundEnabled ?? true);

    this.inputController = new InputController(
      () => {
        if (this.mode === 'playing') this.togglePause();
      },
      () => {
        if (this.mode === 'playing') this.cycleCamera();
      }
    );
    this.steeringMode = callbacks.steeringMode || 'tilt';
    this.inputController.setSteeringMode(this.steeringMode, false);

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

  setSoundEnabled(enabled) {
    this.audioManager.setEnabled(enabled);
  }

  setSteeringMode(mode) {
    this.steeringMode = mode;
    this.inputController.setSteeringMode(mode, this.mode === 'playing' && !this.isPaused && !this.isGameOver);
  }

  setWheelSteerAxis(axis) {
    this.inputController.setWheelSteerAxis(axis);
  }

  async requestTiltPermission() {
    return this.inputController.requestTiltPermission();
  }

  calibrateTilt() {
    this.inputController.calibrateTilt();
  }

  playClickSound() {
    this.audioManager.playClick();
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
    document.body.classList.toggle('low-gfx', quality === 'low');

    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 0.85));
      this.renderer.shadowMap.enabled = false;
      this.camera.far = 175;
      this.camera.updateProjectionMatrix();
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.camera.far = 250;
      this.camera.updateProjectionMatrix();
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 1.75));
      this.renderer.shadowMap.enabled = true;
      this.camera.far = 320;
      this.camera.updateProjectionMatrix();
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
      this.scene.fog.near = 28;
      this.scene.fog.far = 125;
    } else if (quality === 'medium') {
      this.scene.fog.near = 38;
      this.scene.fog.far = 175;
    } else {
      this.scene.fog.near = 45;
      this.scene.fog.far = 220;
    }
  }

  setPlayerCarConfig(carSpec, customization = {}, upgrades = {}) {
    this.playerCar.setCarConfig(carSpec, customization, upgrades);
  }

  syncSavedOverview(totalCoins, bestDistanceMeters, completedMissionIds = []) {
    this.baseTotalCoins = totalCoins;
    this.bestDistanceMeters = bestDistanceMeters;
    this.completedMissionIds = completedMissionIds;
  }

  enterMenuPreview() {
    this.mode = 'menu';
    this.isPaused = false;
    this.isGameOver = false;
    this.inputController.setSteeringMode(this.steeringMode, false);
    this.audioManager.updateDrivingAudio({ active: false });
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
    this.trafficManager.reset();
    this.coinManager.reset();
    this.raceManager.stop();
    this.particleFX.reset();
    this.playerCar.reset();
    this.rebuildRoad();
    this.lastTime = performance.now();
  }

  enterGarage(carSpec, customization = {}) {
    this.mode = 'garage';
    this.isPaused = false;
    this.isGameOver = false;
    this.inputController.setSteeringMode(this.steeringMode, false);
    this.audioManager.updateDrivingAudio({ active: false });
    this.trafficManager.reset();
    this.coinManager.reset();
    this.raceManager.stop();
    this.particleFX.reset();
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

  startRace(gameMode = 'endless', activeMissionId = 'dist_2000', completedMissionIds = []) {
    this.audioManager.unlock();
    this.gameMode = gameMode;
    this.activeMissionId = activeMissionId;
    this.completedMissionIds = [...completedMissionIds];
    this.mode = 'playing';
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
    this.restartRun();
  }

  showBonusPopup(text) {
    this.bonusPopupId += 1;
    this.bonusPopup = { id: this.bonusPopupId, text };
    this.bonusPopupTimer = 1.4;
  }

  cycleCamera() {
    this.cameraController.cycleMode();
    this.audioManager.playClick();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  togglePause() {
    if (this.mode !== 'playing' || this.isGameOver) return;
    this.isPaused = !this.isPaused;
    this.audioManager.playClick();
    this.inputController.setSteeringMode(this.steeringMode, !this.isPaused);
    if (this.isPaused) {
      this.audioManager.updateDrivingAudio({ active: false });
    }
    this.lastTime = performance.now();
    this.emitTelemetry(60, this.getSnapshotCarState());
  }

  finishFreeDrive() {
    if (this.mode !== 'playing' || this.isGameOver) return;
    this.isPaused = false;
    this.triggerRunFinish('victory', 0, 20);
  }

  restartRun() {
    const modeSpec = getGameModeById(this.gameMode);
    this.mode = 'playing';
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
    this.isPaused = false;
    this.isGameOver = false;
    this.runResultType = 'crash';
    this.crashShakeTimer = 0;
    this.bumpCooldown = 0;
    this.distanceMeters = 0;
    this.elapsedSeconds = 0;
    this.timeTrialRemaining = modeSpec.timeLimitSec || 75;
    this.nextCoinMilestone = 100;
    this.scoreFloat = 0;
    this.runCoins = 0;
    this.modeBonusCoins = 0;
    this.modeBonusXp = 0;
    this.missionBonusCoins = 0;
    this.missionBonusXp = 0;
    this.newlyCompletedMissionIds = [];
    this.maxSpeedKmh = 0;
    this.nearMisses = 0;
    this.bonusPopup = null;
    this.bonusPopupTimer = 0;
    this.raceCountdown = this.gameMode === 'race' ? 3.0 : 0;
    this.lastCountdownDigit = 4;
    this.goBannerTimer = 0;

    this.playerCar.reset(this.gameMode === 'race' ? 0 : 45);
    this.trafficManager.reset();
    this.coinManager.reset();
    this.particleFX.reset();
    this.rebuildRoad();
    if (this.gameMode === 'race') {
      this.raceManager.start(modeSpec.targetDistanceMeters || 3000);
      this.racePos = 8;
      this.lastRacePos = 8;
    } else {
      this.raceManager.stop();
    }
    this.inputController.setSteeringMode(this.steeringMode, true);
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

  getMissionProgressInfo() {
    const mission = getMissionById(this.activeMissionId);
    const metrics = {
      distanceMeters: Math.round(this.distanceMeters),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      runCoins: this.runCoins,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      nearMisses: this.nearMisses,
      score: Math.floor(this.scoreFloat),
    };
    const current = Math.min(mission.target, metrics[mission.metric] || 0);
    const pct = Math.min(100, Math.round((current / mission.target) * 100));
    return {
      title: mission.title,
      current,
      target: mission.target,
      unit: mission.unit,
      pct,
    };
  }

  evaluateMissions() {
    const metrics = {
      distanceMeters: this.distanceMeters,
      maxSpeedKmh: this.maxSpeedKmh,
      runCoins: this.runCoins,
      elapsedSeconds: this.elapsedSeconds,
      nearMisses: this.nearMisses,
      score: this.scoreFloat,
    };

    for (const mission of MISSIONS) {
      const alreadyDone =
        this.completedMissionIds.includes(mission.id) ||
        this.newlyCompletedMissionIds.includes(mission.id);
      const val = metrics[mission.metric] || 0;

      if (val >= mission.target) {
        if (!alreadyDone) {
          this.newlyCompletedMissionIds.push(mission.id);
          this.missionBonusCoins += mission.rewardCoins;
          this.missionBonusXp += mission.rewardXp;
          this.showBonusPopup(`MISSION: ${mission.title.toUpperCase()} +$${mission.rewardCoins}`);
          this.audioManager.playVictory();
        }

        if (this.gameMode === 'mission' && mission.id === this.activeMissionId) {
          this.triggerRunFinish('victory', 0, 0);
          return;
        }
      }
    }
  }

  emitTelemetry(fps, carState) {
    if (!this.onStatsUpdate) return;
    this.onStatsUpdate({
      fps,
      gameMode: this.gameMode,
      speedKmh: Math.round(carState.speedKmh),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      timeTrialRemaining: Math.max(0, Math.ceil(this.timeTrialRemaining)),
      bestDistanceMeters: Math.round(Math.max(this.bestDistanceMeters, this.distanceMeters)),
      score: Math.floor(this.scoreFloat),
      coins:
        this.baseTotalCoins +
        this.runCoins +
        this.modeBonusCoins +
        this.missionBonusCoins,
      runCoins: this.runCoins + this.modeBonusCoins + this.missionBonusCoins,
      nearMisses: this.nearMisses,
      nitro: Math.round(carState.nitro),
      isNitroActive: carState.isNitroActive,
      isBraking: carState.isBraking,
      isPaused: this.isPaused,
      isGameOver: this.isGameOver,
      runResultType: this.runResultType,
      racePos: this.racePos,
      countdownText:
        this.raceCountdown > 0
          ? String(Math.ceil(this.raceCountdown))
          : this.goBannerTimer > 0
          ? 'GO!'
          : null,
      cameraMode: this.cameraController.currentMode.label,
      tiltAxis: this.inputController.tiltSteerAxis,
      bonusPopup: this.bonusPopup,
      missionProgress: this.getMissionProgressInfo(),
    });
  }

  triggerRunFinish(resultType, bonusCoins = 0, bonusXp = 0) {
    if (this.isGameOver) return;
    this.isGameOver = true;
    this.runResultType = resultType;
    this.modeBonusCoins = bonusCoins;
    this.modeBonusXp = bonusXp;
    this.inputController.setSteeringMode(this.steeringMode, false);
    this.audioManager.updateDrivingAudio({ active: false });

    if (resultType === 'crash') {
      this.crashShakeTimer = 0.55;
      this.particleFX.emitCrashBurst(this.playerCar.position);
      this.audioManager.playCrash();
    } else if (resultType === 'victory') {
      this.audioManager.playVictory();
    } else {
      this.audioManager.playCrash();
    }

    const finalStats = {
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      score: Math.floor(this.scoreFloat),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      runCoins: this.runCoins,
      modeBonusCoins: this.modeBonusCoins,
      modeBonusXp: this.modeBonusXp,
      missionBonusCoins: this.missionBonusCoins,
      missionBonusXp: this.missionBonusXp,
      newlyCompletedMissionIds: [...this.newlyCompletedMissionIds],
      nearMisses: this.nearMisses,
      resultType,
    };

    this.bestDistanceMeters = Math.max(this.bestDistanceMeters, finalStats.distanceMeters);
    this.baseTotalCoins +=
      finalStats.runCoins + finalStats.modeBonusCoins + finalStats.missionBonusCoins;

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

    if (this.bumpCooldown > 0) {
      this.bumpCooldown -= dt;
    }

    if (this.goBannerTimer > 0) {
      this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
    }

    if (!this.isPaused && !this.isGameOver) {
      if (this.raceCountdown > 0) {
        this.raceCountdown -= dt;
        const digit = Math.ceil(this.raceCountdown);
        if (digit >= 1 && digit < this.lastCountdownDigit) {
          this.lastCountdownDigit = digit;
          this.audioManager.playCountdownBeep(false);
        }
        if (this.raceCountdown <= 0) {
          this.raceCountdown = 0;
          this.goBannerTimer = 0.85;
          this.audioManager.playCountdownBeep(true);
        }

        this.audioManager.updateDrivingAudio({
          active: true,
          speedKmh: 0,
          isNitroActive: false,
          isBraking: false,
        });
        this.sunLight.position.set(
          this.playerCar.position.x + 16,
          28,
          this.playerCar.position.z + 12
        );
        this.sunLight.target.position.copy(this.playerCar.position);
        this.cameraController.update(this.playerCar.position, 0, 0, dt);
      } else {
        this.inputController.step(dt);
        const input = this.inputController.getInput();
        carState = this.playerCar.update(input, dt);
        this.distanceMeters += carState.distanceDelta;
        this.elapsedSeconds += dt;
        this.maxSpeedKmh = Math.max(this.maxSpeedKmh, carState.speedKmh);

        const highSpeedBonus = carState.speedKmh >= 160 ? 1.6 : 1.0;
        this.scoreFloat += carState.distanceDelta * 1.5 * highSpeedBonus;

        while (this.distanceMeters >= this.nextCoinMilestone) {
          this.runCoins += carState.speedKmh >= 160 ? 10 : 5;
          this.nextCoinMilestone += 100;
        }

        this.roadManager.update(this.playerCar.position.z);
        const difficultyDistance =
          this.gameMode === 'freedrive'
            ? 0
            : this.gameMode === 'challenge'
            ? this.distanceMeters + 2500
            : this.gameMode === 'race'
            ? Math.min(1200, this.distanceMeters * 0.4)
            : this.distanceMeters;
        const trafficOpts =
          this.gameMode === 'race'
            ? { spawnIntervalScale: 2.6, maxActive: 5 }
            : this.gameMode === 'freedrive'
            ? { spawnIntervalScale: 1.5, maxActive: 9 }
            : { spawnIntervalScale: 1, maxActive: 16 };
        this.trafficManager.update(this.playerCar.position.z, difficultyDistance, dt, trafficOpts);
        const activeTraffic = this.trafficManager.getActiveVehicles();
        this.coinManager.update(this.playerCar.position.z, activeTraffic, dt);

        if (this.gameMode === 'race') {
          this.raceManager.update(this.playerCar.position.z, activeTraffic, dt);
          this.racePos = this.raceManager.getPlayerPosition(this.playerCar.position.z);
          if (this.racePos < this.lastRacePos) {
            this.showBonusPopup(`OVERTAKE! POS ${this.racePos}/8`);
            this.audioManager.playOvertake();
          }
          this.lastRacePos = this.racePos;

          const rivalBump = this.raceManager.checkRivalBumps(this.playerCar.position);
          if (rivalBump && this.bumpCooldown <= 0) {
            this.playerCar.speedKmh = Math.max(70, this.playerCar.speedKmh * 0.72);
            this.bumpCooldown = 0.75;
            this.particleFX.emitCrashBurst(this.playerCar.position);
            this.audioManager.playCrash();
          }
        }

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
          this.audioManager.playCoin();
        }

        if (collision.nearMissCount > 0) {
          this.nearMisses += collision.nearMissCount;
          this.runCoins += collision.nearMissCount * 5;
          this.scoreFloat += collision.nearMissCount * 150;
          this.showBonusPopup(`NEAR MISS! +${collision.nearMissCount * 5} COINS`);
          this.audioManager.playNearMiss();
        }

        if (collision.crashed) {
          if (this.gameMode === 'freedrive') {
            if (this.bumpCooldown <= 0) {
              this.playerCar.speedKmh = Math.max(40, this.playerCar.speedKmh * 0.45);
              this.bumpCooldown = 1.0;
              this.particleFX.emitCrashBurst(this.playerCar.position);
              this.audioManager.playCrash();
              this.showBonusPopup('FREE DRIVE BUMP — KEEP GOING!');
            }
          } else {
            this.triggerRunFinish('crash', 0, 0);
          }
        }

        if (!this.isGameOver) {
          const modeSpec = getGameModeById(this.gameMode);
          if (this.gameMode === 'race') {
            const targetDist = modeSpec.targetDistanceMeters || 3000;
            if (this.distanceMeters >= targetDist) {
              const finalPos = this.raceManager.getPlayerPosition(this.playerCar.position.z);
              this.racePos = finalPos;
              const podiumCoins = finalPos === 1 ? 800 : finalPos === 2 ? 500 : finalPos === 3 ? 350 : 150;
              const podiumXp = finalPos === 1 ? 250 : finalPos === 2 ? 160 : finalPos === 3 ? 110 : 60;
              this.triggerRunFinish('victory', podiumCoins, podiumXp);
            }
          } else if (this.gameMode === 'timetrial') {
            this.timeTrialRemaining -= dt;
            if (this.distanceMeters >= modeSpec.targetDistanceMeters) {
              this.triggerRunFinish('victory', modeSpec.rewardCoins, modeSpec.rewardXp);
            } else if (this.timeTrialRemaining <= 0) {
              this.triggerRunFinish('timeup', 0, 0);
            }
          } else if (this.gameMode === 'challenge') {
            if (this.scoreFloat >= modeSpec.targetScore) {
              this.triggerRunFinish('victory', modeSpec.rewardCoins, modeSpec.rewardXp);
            }
          }

          if (!this.isGameOver) {
            this.evaluateMissions();
          }
        }

        this.particleFX.update(this.playerCar.position, carState, dt);
        this.audioManager.updateDrivingAudio({
          active: !this.isGameOver,
          speedKmh: carState.speedKmh,
          isNitroActive: carState.isNitroActive,
          isBraking: carState.isBraking,
        });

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
    } else if (this.isGameOver) {
      this.particleFX.update(this.playerCar.position, carState, dt);
      if (this.crashShakeTimer > 0) {
        this.crashShakeTimer -= dt;
        const shake = this.crashShakeTimer * 0.45;
        this.camera.position.x += (Math.random() - 0.5) * shake;
        this.camera.position.y += (Math.random() - 0.5) * shake;
      }
    }

    this.frameCount += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.12) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;

      // Auto-adapt graphics quality downward on low-spec phones if FPS stays below 24
      if (!this.isPaused && !this.isGameOver && this.mode === 'playing') {
        if (fps < 24) {
          this.lowFpsStreak += 1;
          if (this.lowFpsStreak >= 8 && this.graphicsQuality !== 'low') {
            const nextQ = this.graphicsQuality === 'high' ? 'medium' : 'low';
            this.setGraphicsQuality(nextQ);
            this.lowFpsStreak = 0;
          }
        } else {
          this.lowFpsStreak = 0;
        }
      }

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
    this.audioManager.dispose();
    this.particleFX.dispose();
    this.inputController.dispose();
    this.playerCar.dispose();
    this.trafficManager.dispose();
    this.coinManager.dispose();
    this.raceManager.dispose();
    this.garageStage.dispose();
    this.roadManager.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
