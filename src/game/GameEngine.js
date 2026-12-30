import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ColorGradingShader } from './ColorGradingShader';
import { WeatherManager } from './WeatherManager';
import { RoadManager } from './RoadManager';
import { TrackSystem } from './TrackSystem';
import { RampManager } from './RampManager';
import { ObstacleManager } from './ObstacleManager';
import { CameraController } from './CameraController';
import { PlayerCar } from './PlayerCar';
import { TrafficManager } from './TrafficManager';
import { CoinManager } from './CoinManager';
import { CollisionSystem } from './CollisionSystem';
import { GarageStage } from './GarageStage';
import { RaceManager } from './RaceManager';
import { RemotePlayersManager } from './RemotePlayersManager';
import { AudioManager } from './AudioManager';
import { ParticleFX } from './ParticleFX';
import { getAtmosphereConfig } from './EnvironmentManager';
import { getGameModeById } from './gameModes';
import { getMissionById, MISSIONS } from '../missions/missionsData';
import { InputController } from '../controls/InputController';
import { getCarById } from '../garage/carCatalog';

/**
 * Core 3D rendering and circuit-racing gameplay engine for Racing-CarX.
 */
export class GameEngine {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.onStatsUpdate = callbacks.onStatsUpdate;
    this.onGameOver = callbacks.onGameOver;
    this.animationFrameId = null;
    this.isDisposed = false;

    this.mode = 'menu'; // 'menu' | 'garage' | 'playing'
    this.gameMode = 'race';
    this.activeMissionId = 'dist_2000';
    this.completedMissionIds = [];

    this.isPaused = false;
    this.isGameOver = false;
    this.runResultType = 'crash';
    this.lastTime = performance.now();
    this.fpsTimer = 0;
    this.frameCount = 0;
    this.menuOrbitAngle = 0;

    this.environmentId = callbacks.initialEnvironmentId || 'coastal';
    this.timeOfDay = callbacks.initialTimeOfDay || 'day';
    this.weather = callbacks.initialWeather || 'clear';
    this.graphicsQuality = callbacks.graphicsQuality || 'high';
    this.isMobileDevice =
      typeof navigator !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
        Boolean(typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)')?.matches));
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
    this.crashFlashTimer = 0;
    this.bumpCooldown = 0;
    this.bonusPopup = null;
    this.bonusPopupTimer = 0;
    this.bonusPopupId = 0;
    this.baseTotalCoins = callbacks.initialCoins || 0;
    this.bestDistanceMeters = callbacks.initialBestDistance || 0;

    // Lap & checkpoint state
    this.currentLap = 1;
    this.totalLaps = 2;
    this.completedLaps = 0;
    this.lapStartTime = 0;
    this.bestLapSeconds = null;
    this.nextCheckpointIdx = 0;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#7dd3fc');
    this.scene.fog = new THREE.FogExp2('#bae6fd', 0.0019);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);

    this.camera = new THREE.PerspectiveCamera(aspect < 1 ? 68 : 58, aspect, 0.1, 680);

    this.renderer = new THREE.WebGLRenderer({
      antialias: this.isMobileDevice || this.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isMobileDevice ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.isMobileDevice ? 1.08 : 1.12;
    if ('outputColorSpace' in this.renderer && THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    this.container.appendChild(this.renderer.domElement);

    // Selective HDR Emissive Bloom post-processing pipeline (desktop high only).
    // Mobile GPUs use direct antialiased ACES rendering for crisp edges, accurate colors & smooth FPS.
    this.composer = null;
    this.renderPass = null;
    this.bloomPass = null;
    this.colorGradePass = null;
    this.outputPass = null;
    if (!this.isMobileDevice) {
      this.composer = new EffectComposer(this.renderer);
      this.renderPass = new RenderPass(this.scene, this.camera);
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
        0.38,
        0.52,
        0.95
      );
      this.colorGradePass = new ShaderPass(ColorGradingShader);
      this.outputPass = new OutputPass();
      this.composer.addPass(this.renderPass);
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(this.colorGradePass);
      this.composer.addPass(this.outputPass);
    }

    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), this.isMobileDevice ? 4 : 8);
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremEnvRT = null;
    this.trackSystem = new TrackSystem(this.environmentId);
    this.roadManager = new RoadManager(
      this.scene,
      maxAnisotropy,
      this.environmentId,
      this.timeOfDay,
      this.trackSystem
    );
    this.obstacleManager = new ObstacleManager(this.scene);
    this.rampManager = new RampManager(this.scene);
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
    this.remotePlayersManager = new RemotePlayersManager(this.scene);
    this.weatherManager = new WeatherManager(this.scene);
    this.weatherManager.setWeather(this.weather);
    this.particleFX = new ParticleFX(this.scene);
    this.onlineContext = null;
    this.onlinePublishAccum = 0;
    this.raceTotalRacers = 6;
    this.onlineStandings = [];
    this.lastRacePos = 6;
    this.racePos = 6;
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
    this.playerCar.syncToTrack(this.trackSystem);
    this.cameraController.resetToTrack(this.playerCar, this.trackSystem);

    this.handleResize = this.handleResize.bind(this);
    this.handleOrientationResize = () => {
      this.handleResize();
      window.setTimeout(() => this.handleResize(), 120);
      window.setTimeout(() => this.handleResize(), 320);
    };
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleOrientationResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this.handleResize);
    }

    this.animate = this.animate.bind(this);
    this.animationFrameId = requestAnimationFrame(this.animate);
  }

  setupLighting() {
    this.ambientLight = new THREE.AmbientLight('#e2e8f0', 0.65);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#334155', 0.8);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff7ed', 2.45);
    this.sunLight.position.set(16, 28, 12);
    this.sunLight.castShadow = true;
    const shadowSize = this.isMobileDevice ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 96;
    const shadowBound = 28;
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
    this.inputController.setSteeringMode(
      mode,
      this.mode === 'playing' && !this.isPaused && !this.isGameOver
    );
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
    this.obstacleManager.rootGroup.visible = visible;
    this.rampManager.rootGroup.visible = visible;
    this.playerCar.group.visible = visible;
    if (this.playerCar.airShadow) this.playerCar.airShadow.visible = visible;
  }

  rebuildRoad() {
    this.roadManager.dispose();
    const maxAnisotropy = Math.min(this.renderer.capabilities.getMaxAnisotropy(), this.isMobileDevice ? 4 : 8);
    this.trackSystem = new TrackSystem(this.environmentId);
    this.roadManager = new RoadManager(
      this.scene,
      maxAnisotropy,
      this.environmentId,
      this.timeOfDay,
      this.trackSystem
    );
    this.roadManager.setReflectorsQuality(this.isMobileDevice ? 'low' : this.graphicsQuality);
    this.roadManager.setWeather(this.weather);
    this.rampManager.populateForTrack(this.trackSystem);
    this.obstacleManager.populateForTrack(
      this.trackSystem,
      this.mode === 'playing' ? this.gameMode : 'freedrive',
      this.rampManager
    );
    this.roadManager.rootGroup.visible = this.mode !== 'garage';
    this.rampManager.rootGroup.visible = this.mode !== 'garage';
    this.obstacleManager.rootGroup.visible = this.mode === 'playing';
    this.playerCar.syncToTrack(this.trackSystem);
  }

  setEnvironment(environmentId, timeOfDay) {
    if (this.environmentId === environmentId && this.timeOfDay === timeOfDay) return;
    this.environmentId = environmentId;
    this.timeOfDay = timeOfDay;
    this.rebuildRoad();
    this.applySceneAtmosphere(this.graphicsQuality);
  }

  setWeather(weather = 'clear') {
    const nextWeather = weather === 'rain' ? 'rain' : 'clear';
    if (this.weather === nextWeather) return;
    this.weather = nextWeather;
    this.weatherManager?.setWeather(nextWeather);
    this.roadManager?.setWeather(nextWeather);
    this.applySceneAtmosphere(this.graphicsQuality);
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality;
    const dpr = window.devicePixelRatio || 1;
    document.body.classList.toggle('low-gfx', quality === 'low');

    if (quality === 'low') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.0));
      this.renderer.shadowMap.enabled = false;
      this.camera.far = 360;
      this.camera.updateProjectionMatrix();
    } else if (quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, this.isMobileDevice ? 1.25 : 1.5));
      this.renderer.shadowMap.enabled = !this.isMobileDevice;
      this.camera.far = 480;
      this.camera.updateProjectionMatrix();
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, this.isMobileDevice ? 1.5 : 1.75));
      this.renderer.shadowMap.enabled = true;
      this.camera.far = 680;
      this.camera.updateProjectionMatrix();
    }
    this.applySceneAtmosphere(quality);
    this.roadManager?.setReflectorsQuality(this.isMobileDevice ? 'low' : quality);
    this.weatherManager?.setQuality(this.isMobileDevice && quality === 'high' ? 'medium' : quality);
    this.garageStage?.setReflectorsEnabled(!this.isMobileDevice && quality !== 'low');
    this.handleResize();
  }

  applySceneAtmosphere(quality = this.graphicsQuality) {
    if (this.mode === 'garage') {
      this.scene.background.set('#080d1a');
      this.scene.fog.color.set('#080d1a');
      this.scene.fog.density = 0.022;
      this.ambientLight.color.set('#cbd5e1');
      this.ambientLight.intensity = 0.7;
      this.sunLight.color.set('#ffffff');
      this.sunLight.intensity = 1.1;
      this.updateEnvironmentReflection({
        sky: '#38bdf8',
        hemiSky: '#cbd5e1',
        sunColor: '#ffffff',
        hemiGround: '#0f172a',
      });
      if (this.bloomPass) {
        this.bloomPass.strength = 0.36;
        this.bloomPass.threshold = 0.98;
        this.bloomPass.radius = 0.44;
      }
      if (this.colorGradePass) {
        this.colorGradePass.uniforms.uSaturation.value = 1.12;
        this.colorGradePass.uniforms.uContrast.value = 1.09;
        this.colorGradePass.uniforms.uVignette.value = 0.2;
        this.colorGradePass.uniforms.uShadowTint.value.set('#1e3a5f');
        this.colorGradePass.uniforms.uHighlightTint.value.set('#e0f2fe');
        this.colorGradePass.uniforms.uSplitStrength.value = 0.05;
      }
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

    const isEvening = this.timeOfDay === 'evening';
    const isRain = this.weather === 'rain';
    if (isRain) {
      this.sunLight.intensity = atmo.sunInt * 0.62;
      this.ambientLight.intensity = atmo.ambientInt * 0.82;
      this.scene.fog.color.lerp(new THREE.Color(isEvening ? '#1e293b' : '#64748b'), 0.48);
    }
    if (quality === 'low') {
      this.scene.fog.density = isRain ? 0.0028 : isEvening ? 0.0024 : 0.0017;
    } else if (quality === 'medium') {
      this.scene.fog.density = isRain ? 0.0026 : isEvening ? 0.0022 : 0.0016;
    } else {
      this.scene.fog.density = isRain ? 0.0025 : isEvening ? 0.0021 : 0.0014;
    }

    if (this.colorGradePass) {
      if (isRain) {
        this.colorGradePass.uniforms.uSaturation.value = 0.96;
        this.colorGradePass.uniforms.uContrast.value = 1.13;
        this.colorGradePass.uniforms.uVignette.value = 0.34;
        this.colorGradePass.uniforms.uShadowTint.value.set('#0f3d56');
        this.colorGradePass.uniforms.uHighlightTint.value.set('#bae6fd');
        this.colorGradePass.uniforms.uSplitStrength.value = 0.18;
      } else if (isEvening) {
        this.colorGradePass.uniforms.uSaturation.value = 1.16;
        this.colorGradePass.uniforms.uContrast.value = 1.1;
        this.colorGradePass.uniforms.uVignette.value = 0.3;
        this.colorGradePass.uniforms.uShadowTint.value.set('#312e81');
        this.colorGradePass.uniforms.uHighlightTint.value.set('#fde68a');
        this.colorGradePass.uniforms.uSplitStrength.value = 0.18;
      } else {
        this.colorGradePass.uniforms.uSaturation.value = 1.14;
        this.colorGradePass.uniforms.uContrast.value = 1.08;
        this.colorGradePass.uniforms.uVignette.value = 0.18;
        this.colorGradePass.uniforms.uShadowTint.value.set('#1e3a5f');
        this.colorGradePass.uniforms.uHighlightTint.value.set('#fef9c3');
        this.colorGradePass.uniforms.uSplitStrength.value = 0.06;
      }
    }

    if (this.bloomPass) {
      if (quality === 'medium') {
        this.bloomPass.strength = isEvening ? 0.32 : 0.2;
        this.bloomPass.threshold = isEvening ? 1.0 : 1.18;
        this.bloomPass.radius = 0.4;
      } else {
        this.bloomPass.strength = isEvening ? 0.44 : 0.26;
        this.bloomPass.threshold = isEvening ? 0.96 : 1.15;
        this.bloomPass.radius = 0.46;
      }
    }

    this.updateEnvironmentReflection(atmo);
  }

  updateEnvironmentReflection(atmo) {
    if (!this.pmremGenerator) return;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, atmo.sky || '#38bdf8');
    grad.addColorStop(0.48, atmo.hemiSky || '#bae6fd');
    grad.addColorStop(0.54, atmo.sunColor || '#fff7ed');
    grad.addColorStop(1, atmo.hemiGround || '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const nextRT = this.pmremGenerator.fromEquirectangular(tex);
    tex.dispose();
    if (this.pmremEnvRT) this.pmremEnvRT.dispose();
    this.pmremEnvRT = nextRT;
    this.scene.environment = nextRT.texture;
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
    this.obstacleManager.rootGroup.visible = false;
    this.applySceneAtmosphere();
    this.trafficManager.reset();
    this.coinManager.reset();
    this.raceManager.stop();
    this.remotePlayersManager.clear();
    this.onlineContext = null;
    this.particleFX.reset();
    this.playerCar.reset(72, 0, 0);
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
    this.remotePlayersManager.clear();
    this.onlineContext = null;
    this.particleFX.reset();
    this.setHighwayVisible(false);
    this.garageStage.setVehicle(carSpec, customization);
    this.garageStage.setVisible(true);
    this.camera.fov = 48;
    this.camera.up.set(0, 1, 0);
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

  startRace(gameMode = 'race', activeMissionId = 'dist_2000', completedMissionIds = []) {
    this.onlineContext = null;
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

  startOnlineRace(roomSnapshot, localPlayerId, onPublishState) {
    this.audioManager.unlock();
    this.environmentId = roomSnapshot.environmentId || this.environmentId;
    this.timeOfDay = roomSnapshot.timeOfDay || this.timeOfDay;
    this.onlineContext = {
      roomCode: roomSnapshot.roomCode,
      localPlayerId,
      players: roomSnapshot.players || [],
      totalLaps: roomSnapshot.totalLaps || 2,
      fillBots: roomSnapshot.fillBots !== false,
      onPublishState,
    };
    this.gameMode = 'race';
    this.mode = 'playing';
    this.garageStage.setVisible(false);
    this.setHighwayVisible(true);
    this.applySceneAtmosphere();
    this.restartRun();
  }

  ingestOnlinePlayerState(packet) {
    this.remotePlayersManager.ingestState(packet);
  }

  publishOnlineTelemetry(playerTotalProg, finished = false) {
    if (!this.onlineContext?.onPublishState) return;
    this.onlineContext.onPublishState({
      s: Number(this.playerCar.trackS.toFixed(2)),
      lat: Number(this.playerCar.lateralOffset.toFixed(2)),
      seg: this.playerCar.segmentId || 'main',
      airY: Number((this.playerCar.airY || 0).toFixed(2)),
      pitch: Number((this.playerCar.airPitch || 0).toFixed(3)),
      roll: Number((this.playerCar.airRoll || 0).toFixed(3)),
      spd: Math.round(this.playerCar.speedKmh || 0),
      nitro: Boolean(this.playerCar.isNitroActive),
      prog: Number((playerTotalProg || 0).toFixed(4)),
      lap: this.currentLap,
      fin: Boolean(finished),
      finMs: finished ? Math.round(this.elapsedSeconds * 1000) : null,
    });
  }

  updateOnlineStandings(playerTotalProg) {
    if (!this.onlineContext) return 1;
    const players = this.onlineContext.players || [];
    const me = players.find((p) => p.id === this.onlineContext.localPlayerId);
    const localFinished = this.isGameOver && this.runResultType === 'victory';

    const entries = [
      {
        id: this.onlineContext.localPlayerId,
        name: me?.name || 'You',
        isLocal: true,
        isBot: false,
        progress: playerTotalProg,
        finished: localFinished,
        finishMs: localFinished ? Math.round(this.elapsedSeconds * 1000) : null,
        color: '#22c55e',
      },
      ...this.remotePlayersManager.getRacersForLeaderboard(),
      ...this.raceManager.getActiveBotRacersForLeaderboard(),
    ];

    entries.sort((a, b) => {
      if (a.finished && b.finished && a.finishMs !== null && b.finishMs !== null) {
        return a.finishMs - b.finishMs;
      }
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.progress - a.progress;
    });

    this.remotePlayersManager.updateRankTags(entries);
    this.onlineStandings = entries.map((e, idx) => ({
      rank: idx + 1,
      id: e.id,
      name: e.name,
      isLocal: e.isLocal,
      isBot: e.isBot,
      finished: e.finished,
      finishMs: e.finishMs,
      color: e.color,
    }));

    const myIdx = entries.findIndex((e) => e.isLocal);
    return myIdx >= 0 ? myIdx + 1 : 1;
  }

  showBonusPopup(text) {
    this.bonusPopupId += 1;
    this.bonusPopup = { id: this.bonusPopupId, text };
    this.bonusPopupTimer = 1.45;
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
    this.crashFlashTimer = 0;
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

    this.rebuildRoad();

    this.currentLap = 1;
    this.completedLaps = 0;
    this.totalLaps = this.onlineContext
      ? this.onlineContext.totalLaps || 2
      : this.gameMode === 'race'
      ? modeSpec.targetLaps || this.trackSystem.defaultLaps
      : 1;
    this.lapStartTime = 0;
    this.bestLapSeconds = null;
    this.nextCheckpointIdx = 0;
    this.onlinePublishAccum = 0;
    this.onlineStandings = [];

    const gridSlots = [
      { sOffset: 24, lat: -2.4 },
      { sOffset: 24, lat: 2.4 },
      { sOffset: 12, lat: -2.4 },
      { sOffset: 12, lat: 2.4 },
      { sOffset: 0, lat: -2.4 },
      { sOffset: 0, lat: 2.4 },
    ];

    if (this.onlineContext) {
      const players = this.onlineContext.players || [];
      const me = players.find((p) => p.id === this.onlineContext.localPlayerId);
      const mySlot = me?.slotIndex ?? 0;
      const startSlot = gridSlots[mySlot % gridSlots.length];
      this.playerCar.reset(0, startSlot.lat, startSlot.sOffset);
      this.playerCar.syncToTrack(this.trackSystem);
      this.cameraController.resetToTrack(this.playerCar, this.trackSystem);

      this.remotePlayersManager.start(this.trackSystem, players, this.onlineContext.localPlayerId);
      const occupiedSlots = players.map((p) => p.slotIndex ?? 0);
      const botCount = this.onlineContext.fillBots ? Math.max(0, 6 - players.length) : 0;
      this.raceManager.start(this.trackSystem, this.totalLaps, botCount, occupiedSlots);
      this.raceTotalRacers = Math.max(1, players.length + botCount);
      this.racePos = mySlot + 1;
      this.lastRacePos = this.racePos;
      this.updateOnlineStandings(0);
    } else {
      this.remotePlayersManager.clear();
      this.playerCar.reset(this.gameMode === 'race' ? 0 : 52, this.gameMode === 'race' ? 2.4 : 0, 0);
      this.playerCar.syncToTrack(this.trackSystem);
      this.cameraController.resetToTrack(this.playerCar, this.trackSystem);

      if (this.gameMode === 'race') {
        this.raceManager.start(this.trackSystem, this.totalLaps, 5, [5]);
        this.raceTotalRacers = 6;
        this.racePos = 6;
        this.lastRacePos = 6;
      } else {
        this.raceManager.stop();
        this.raceTotalRacers = 1;
        this.racePos = 1;
        this.lastRacePos = 1;
      }
    }

    this.trafficManager.reset();
    this.coinManager.reset();
    this.obstacleManager.reset();
    this.particleFX.reset();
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
      isDrifting: this.playerCar.isDrifting,
      isAirborne: this.playerCar.isAirborne,
      isFlipped: this.playerCar.isFlipped,
      airTime: this.playerCar.airTime,
      barrelRolls: this.playerCar.barrelRolls,
      steerFactor: this.playerCar.steerFactor,
      damageLevel: this.playerCar.damageLevel,
      oilSlip: this.playerCar.oilSlipTimer > 0,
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

  handleImpact(severity, pushDir, soundMode = severity) {
    this.particleFX.emitCrashBurst(this.playerCar.position, severity);
    this.audioManager.playImpact(soundMode);

    if (severity === 'light') {
      this.cameraController.triggerShake(0.22, 0.22);
      this.playerCar.applyImpact({
        speedMultiplier: 0.88,
        minSpeedKmh: 40,
        lateralImpulse: pushDir * 4.8,
        yawKick: pushDir * 0.12,
        instabilitySec: 0.3,
        damageAdd: 6,
        bounceUp: 0.7,
      });
    } else if (severity === 'medium') {
      this.cameraController.triggerShake(0.5, 0.38);
      this.crashFlashTimer = 0.28;
      this.playerCar.applyImpact({
        speedMultiplier: 0.62,
        minSpeedKmh: 32,
        lateralImpulse: pushDir * 8.5,
        yawKick: pushDir * 0.25,
        instabilitySec: 0.6,
        damageAdd: 18,
        bounceUp: 1.5,
      });
    } else {
      // Heavy collision: dramatic speed drop, camera shake, spin impulse & smoke
      this.cameraController.triggerShake(0.85, 0.55);
      this.crashFlashTimer = 0.48;
      this.playerCar.applyImpact({
        speedMultiplier: 0.34,
        minSpeedKmh: 28,
        lateralImpulse: pushDir * 11,
        yawKick: pushDir * 0.36,
        spinImpulse: pushDir * 7.2,
        instabilitySec: 0.95,
        damageAdd: 30,
        bounceUp: 2.3,
      });
    }
  }

  emitTelemetry(fps, carState) {
    if (!this.onStatsUpdate) return;
    const playerMinimap = this.trackSystem
      ? this.trackSystem.projectToMinimap(this.playerCar.position.x, this.playerCar.position.z)
      : { x: 0.5, y: 0.5 };
    const fwd = this.playerCar.forwardDir;
    const playerHeadingRad = Math.atan2(fwd.x, -fwd.z);

    this.onStatsUpdate({
      fps,
      gameMode: this.gameMode,
      environmentId: this.environmentId,
      trackName: this.trackSystem?.name || 'Circuit',
      speedKmh: Math.round(carState.speedKmh),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      elapsedMs: Math.round(this.elapsedSeconds * 1000),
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
      isDrifting: carState.isDrifting,
      isAirborne: Boolean(carState.isAirborne),
      isFlipped: Boolean(carState.isFlipped),
      airTime: Number((carState.airTime || 0).toFixed(2)),
      barrelRolls: carState.barrelRolls || 0,
      damageLevel: Math.round(carState.damageLevel || 0),
      oilSlip: Boolean(carState.oilSlip),
      crashFlash: this.crashFlashTimer > 0,
      isPaused: this.isPaused,
      isGameOver: this.isGameOver,
      runResultType: this.runResultType,
      isOnline: Boolean(this.onlineContext),
      onlineRoomCode: this.onlineContext?.roomCode || null,
      racePos: this.racePos,
      raceTotalRacers: this.raceTotalRacers,
      onlineStandings: this.onlineStandings,
      currentLap: this.currentLap,
      totalLaps: this.totalLaps,
      bestLapSeconds: this.bestLapSeconds,
      trackLength: Math.round(this.trackSystem?.totalLength || 1800),
      turnWarning:
        this.trackSystem?.getUpcomingTurnWarning(
          this.playerCar.trackS,
          this.playerCar.segmentId
        ) || null,
      minimap: this.trackSystem
        ? {
            points: this.trackSystem.minimapPoints,
            branches: this.trackSystem.minimapBranches || [],
            start: this.trackSystem.minimapStart,
            checkpoints: this.trackSystem.minimapCheckpoints,
            playerSegment: this.playerCar.segmentId,
            player: { ...playerMinimap, angle: playerHeadingRad },
            rivals:
              this.gameMode === 'race'
                ? [...this.raceManager.getMinimapRacers(), ...this.remotePlayersManager.getMinimapPeers()]
                : [],
          }
        : null,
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
      this.particleFX.emitCrashBurst(this.playerCar.position, 'heavy');
      this.audioManager.playCrash();
    } else if (resultType === 'victory') {
      this.audioManager.playVictory();
    } else {
      this.audioManager.playCrash();
    }

    const curProgFrac = this.trackSystem
      ? this.trackSystem.getProgressFraction(this.playerCar.segmentId, this.playerCar.trackS)
      : 0;
    const playerTotalProg = this.completedLaps + curProgFrac;
    if (this.onlineContext) {
      this.updateOnlineStandings(playerTotalProg);
      this.publishOnlineTelemetry(playerTotalProg, resultType === 'victory');
    }

    const finalStats = {
      distanceMeters: Math.round(this.distanceMeters),
      distanceKm: (this.distanceMeters / 1000).toFixed(2),
      elapsedMs: Math.round(this.elapsedSeconds * 1000),
      bestLapSeconds: this.bestLapSeconds,
      racePos: this.racePos,
      raceTotalRacers: this.raceTotalRacers,
      isOnline: Boolean(this.onlineContext),
      onlineStandings: this.onlineStandings,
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
    const vv = window.visualViewport;
    const width = Math.max(1, Math.round(this.container.clientWidth || vv?.width || window.innerWidth));
    const height = Math.max(1, Math.round(this.container.clientHeight || vv?.height || window.innerHeight));
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 1 ? 68 : 58;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, true);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(
        Math.max(1, Math.floor(width * 0.5)),
        Math.max(1, Math.floor(height * 0.5))
      );
    }
  }

  renderFrame() {
    if (this.composer && this.graphicsQuality === 'high' && !this.isMobileDevice) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  animate(now) {
    if (this.isDisposed) return;
    this.animationFrameId = requestAnimationFrame(this.animate);

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (this.mode === 'garage') {
      this.garageStage.update(this.camera, dt);
      this.renderFrame();
      return;
    }

    if (this.mode === 'menu') {
      const cruiseInput = { left: false, right: false, accelerate: true, brake: false, nitro: false };
      this.playerCar.speedKmh = 78;
      this.playerCar.update(cruiseInput, dt, this.trackSystem);

      const frame = this.trackSystem.sampleAt(this.playerCar.trackS, null, this.playerCar.segmentId);
      this.menuOrbitAngle += dt * 0.25;
      const behind = frame.forward.clone().multiplyScalar(-6.8);
      const side = frame.right.clone().multiplyScalar(Math.sin(this.menuOrbitAngle) * 4.2);
      this.camera.position
        .copy(this.playerCar.position)
        .add(behind)
        .add(side)
        .addScaledVector(frame.up, 2.7 + Math.cos(this.menuOrbitAngle) * 0.4);
      this.camera.up.copy(frame.up);
      this.camera.lookAt(
        this.playerCar.position.clone().addScaledVector(frame.forward, 6).addScaledVector(frame.up, 0.9)
      );

      this.sunLight.position.set(
        this.playerCar.position.x + 16,
        this.playerCar.position.y + 28,
        this.playerCar.position.z + 12
      );
      this.sunLight.target.position.copy(this.playerCar.position);
      this.roadManager.update(dt, this.playerCar);
      this.weatherManager.update(dt, this.playerCar, this.playerCar.speedKmh, frame.forward);
      this.renderFrame();
      return;
    }

    let carState = this.getSnapshotCarState();

    if (this.bonusPopupTimer > 0) {
      this.bonusPopupTimer -= dt;
      if (this.bonusPopupTimer <= 0) this.bonusPopup = null;
    }
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (this.crashFlashTimer > 0) this.crashFlashTimer = Math.max(0, this.crashFlashTimer - dt);
    if (this.goBannerTimer > 0) this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);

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
        const frame = this.trackSystem.sampleAt(this.playerCar.trackS, null, this.playerCar.segmentId);
        this.sunLight.position.set(
          this.playerCar.position.x + 16,
          this.playerCar.position.y + 28,
          this.playerCar.position.z + 12
        );
        this.sunLight.target.position.copy(this.playerCar.position);
        this.cameraController.update(this.playerCar.position, 0, 0, dt, frame, false);
      } else {
        const prevS = this.playerCar.trackS;
        const prevSegId = this.playerCar.segmentId;
        this.inputController.step(dt);
        const input = this.inputController.getInput();
        carState = this.playerCar.update(input, dt, this.trackSystem, this.rampManager);
        const L = this.trackSystem.totalLength;
        const frame = this.trackSystem.sampleAt(this.playerCar.trackS, null, this.playerCar.segmentId);

        if (carState.routeChanged) {
          const segLabel = this.trackSystem.getSegment(carState.routeChanged)?.label;
          this.showBonusPopup(
            carState.routeChanged !== 'main'
              ? `${(segLabel || 'EXPRESS OVERBRIDGE').toUpperCase()}!`
              : 'MERGED TO MAIN HIGHWAY'
          );
        }

        // Ramp launch, landing & gap recovery events
        if (carState.jumpLaunched) {
          this.audioManager.playJumpLaunch(carState.jumpLaunched.isBarrelRoll);
          this.particleFX.emitCrashBurst(this.playerCar.position, 'light');
          if (carState.jumpLaunched.isBarrelRoll) {
            this.showBonusPopup('BARREL ROLL LAUNCH!');
          }
        }
        if (carState.landingInfo) {
          const {
            airTime,
            barrelRolls,
            isPerfect,
            impactSpeed,
            landedOnTunnelRoof,
            landedUpsideDown,
            switchedLevel,
          } = carState.landingInfo;
          this.particleFX.emitLandingDust(this.playerCar.position, impactSpeed);
          this.audioManager.playLanding(isPerfect);
          this.cameraController.triggerShake(
            landedUpsideDown ? 0.72 : isPerfect ? 0.18 : 0.46,
            landedUpsideDown ? 0.45 : 0.25
          );
          if (landedUpsideDown) {
            this.particleFX.emitCrashBurst(this.playerCar.position, 'heavy');
            this.audioManager.playImpact('heavy');
            this.crashFlashTimer = 0.42;
            this.showBonusPopup('CAR FLIPPED! AUTO-RECOVERING...');
          } else if (switchedLevel) {
            const bonus = switchedLevel === 'upper_branch' ? 300 : 150;
            this.scoreFloat += bonus;
            this.runCoins += switchedLevel === 'upper_branch' ? 20 : 10;
            this.showBonusPopup(
              switchedLevel === 'upper_branch'
                ? `UPPER DECK JUMP! +${bonus}`
                : `LOWER ROAD DROP! +${bonus}`
            );
          } else if (landedOnTunnelRoof) {
            this.scoreFloat += 220;
            this.showBonusPopup('TUNNEL ROOF RUN! +220');
          } else if (barrelRolls > 0) {
            const pts = barrelRolls * 300;
            this.scoreFloat += pts;
            this.runCoins += barrelRolls * 25;
            this.showBonusPopup(`BARREL ROLL ×${barrelRolls} · +${pts}`);
          } else if (isPerfect && airTime > 0.4) {
            const pts = Math.round(airTime * 180);
            this.scoreFloat += pts;
            this.showBonusPopup(`AIR TIME ${airTime.toFixed(2)}s · PERFECT!`);
          } else if (!isPerfect) {
            this.crashFlashTimer = 0.2;
            this.showBonusPopup('HARD LANDING!');
          }
        }
        if (carState.justRecoveredFlip) {
          this.showBonusPopup('RECOVERED! BACK ON WHEELS');
        }
        if (carState.fellInGap) {
          this.particleFX.emitCrashBurst(this.playerCar.position, 'heavy');
          this.audioManager.playImpact('heavy');
          this.cameraController.triggerShake(0.65, 0.45);
          this.crashFlashTimer = 0.35;
          this.showBonusPopup('GAP MISSED — RECOVERING!');
        }

        this.distanceMeters += carState.distanceDelta;
        this.elapsedSeconds += dt;
        this.maxSpeedKmh = Math.max(this.maxSpeedKmh, carState.speedKmh);

        const highSpeedBonus = carState.speedKmh >= 160 ? 1.6 : carState.isDrifting ? 1.35 : 1.0;
        this.scoreFloat += carState.distanceDelta * 1.5 * highSpeedBonus;

        while (this.distanceMeters >= this.nextCoinMilestone) {
          this.runCoins += carState.speedKmh >= 160 ? 10 : 5;
          this.nextCoinMilestone += 100;
        }

        // Checkpoints & Lap transitions (progress-normalized across multi-level routes)
        const prevProgFrac = this.trackSystem.getProgressFraction(prevSegId, prevS);
        const curProgFrac = this.trackSystem.getProgressFraction(
          this.playerCar.segmentId,
          this.playerCar.trackS
        );
        const cps = this.trackSystem.checkpoints;
        if (this.nextCheckpointIdx < cps.length) {
          const cp = cps[this.nextCheckpointIdx];
          const cpFrac = cp.s / Math.max(1, L);
          if (prevProgFrac < cpFrac && curProgFrac >= cpFrac) {
            this.nextCheckpointIdx += 1;
            this.playerCar.nitro = Math.min(100, this.playerCar.nitro + 14);
            this.showBonusPopup(`CHECKPOINT ${this.nextCheckpointIdx}/${cps.length} · +NITRO`);
            this.audioManager.playCheckpoint();
          }
        }

        if (
          this.playerCar.segmentId === 'main' &&
          prevSegId === 'main' &&
          prevS > L * 0.75 &&
          this.playerCar.trackS < L * 0.25
        ) {
          const lapTime = this.elapsedSeconds - this.lapStartTime;
          if (lapTime > 5) {
            this.bestLapSeconds =
              this.bestLapSeconds === null ? lapTime : Math.min(this.bestLapSeconds, lapTime);
          }
          this.lapStartTime = this.elapsedSeconds;
          this.completedLaps += 1;
          this.nextCheckpointIdx = 0;

          if (this.gameMode === 'race') {
            if (this.completedLaps >= this.totalLaps) {
              const playerProg = this.completedLaps + curProgFrac;
              const finalPos = this.onlineContext
                ? this.updateOnlineStandings(playerProg)
                : this.raceManager.getPlayerPosition(playerProg);
              this.racePos = finalPos;
              const podiumCoins = finalPos === 1 ? 850 : finalPos === 2 ? 550 : finalPos === 3 ? 380 : 180;
              const podiumXp = finalPos === 1 ? 260 : finalPos === 2 ? 170 : finalPos === 3 ? 120 : 70;
              this.triggerRunFinish('victory', podiumCoins, podiumXp);
            } else {
              this.currentLap = this.completedLaps + 1;
              this.playerCar.triggerLapLaneSwitch(this.currentLap);
              this.raceManager.rotateRoutesForNewLap(this.currentLap);
              this.showBonusPopup(
                this.currentLap === this.totalLaps
                  ? 'FINAL LAP · LANES SWITCHED!'
                  : `LAP ${this.currentLap}/${this.totalLaps} · LANES SWITCHED!`
              );
              this.audioManager.playLap();
            }
          } else {
            this.currentLap = this.completedLaps + 1;
            this.playerCar.triggerLapLaneSwitch(this.currentLap);
            this.showBonusPopup(`LAP ${this.currentLap} · LANE SWITCHED! +NITRO`);
            this.audioManager.playLap();
          }
        }

        // Barrier scrape / collision response
        if (carState.hitBarrier) {
          this.particleFX.emitCrashBurst(this.playerCar.position, carState.hitBarrier.severity);
          this.cameraController.triggerShake(
            carState.hitBarrier.severity === 'medium' ? 0.36 : 0.16,
            0.22
          );
          this.audioManager.playImpact(carState.hitBarrier.severity);
          if (carState.hitBarrier.severity === 'medium') {
            this.crashFlashTimer = 0.2;
          }
        }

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
            ? { spawnIntervalScale: 2.5, maxActive: 4 }
            : this.gameMode === 'freedrive'
            ? { spawnIntervalScale: 1.5, maxActive: 8 }
            : { spawnIntervalScale: 1.05, maxActive: 14 };

        const equivMainS = curProgFrac * L;
        this.trafficManager.update(
          equivMainS,
          difficultyDistance,
          dt,
          this.trackSystem,
          { ...trafficOpts, rampManager: this.rampManager }
        );
        const activeTraffic = this.trafficManager.getActiveVehicles();
        const activeObstacles = this.obstacleManager.getActiveObstacles();
        this.obstacleManager.update(dt);
        this.coinManager.update(equivMainS, activeTraffic, dt, this.trackSystem);

        if (this.gameMode === 'race' && !this.isGameOver) {
          const playerTotalProg = this.completedLaps + curProgFrac;
          this.raceManager.update(
            playerTotalProg,
            this.playerCar.segmentId,
            this.playerCar.trackS,
            this.playerCar.lateralOffset,
            activeTraffic,
            activeObstacles,
            dt,
            this.rampManager
          );
          if (this.onlineContext) {
            this.remotePlayersManager.update(dt);
            this.racePos = this.updateOnlineStandings(playerTotalProg);
            const peerHit = this.remotePlayersManager.checkPlayerBump(
              this.playerCar.segmentId,
              this.playerCar.position,
              this.playerCar.trackS,
              this.playerCar.lateralOffset,
              this.playerCar.airY
            );
            if (peerHit && this.bumpCooldown <= 0) {
              this.bumpCooldown = 0.5;
              this.handleImpact('light', peerHit.pushDir);
            }
            this.onlinePublishAccum += dt;
            if (this.onlinePublishAccum >= 0.055) {
              this.onlinePublishAccum = 0;
              this.publishOnlineTelemetry(playerTotalProg, false);
            }
          } else {
            this.racePos = this.raceManager.getPlayerPosition(playerTotalProg);
          }
          if (this.racePos < this.lastRacePos) {
            this.showBonusPopup(`OVERTAKE! POS ${this.racePos}/${this.raceTotalRacers}`);
            this.audioManager.playOvertake();
          }
          this.lastRacePos = this.racePos;

          const rivalHit = this.raceManager.checkRivalCollision(
            this.playerCar.segmentId,
            this.playerCar.position,
            this.playerCar.trackS,
            this.playerCar.lateralOffset,
            this.playerCar.airY,
            carState.speedKmh,
            carState.isNitroActive
          );
          if (rivalHit && this.bumpCooldown <= 0) {
            this.bumpCooldown = 0.5;
            if (rivalHit.isTakedown) {
              this.runCoins += 40;
              this.scoreFloat += 250;
              this.playerCar.nitro = Math.min(100, this.playerCar.nitro + 22);
              this.particleFX.emitCrashBurst(rivalHit.rival.assembly.root.position, 'heavy');
              this.cameraController.triggerShake(0.45, 0.35);
              this.audioManager.playTakedown();
              this.showBonusPopup(`TAKEDOWN! ${rivalHit.rival.name.toUpperCase()} +$40`);
              this.playerCar.applyImpact({
                speedMultiplier: 0.9,
                minSpeedKmh: 55,
                lateralImpulse: rivalHit.pushDir * 3.5,
                instabilitySec: 0.22,
                damageAdd: 4,
              });
            } else {
              this.handleImpact(rivalHit.severity, rivalHit.pushDir);
            }
          }
        }

        const activeCoins = this.coinManager.getActiveCoins();
        const collision = this.collisionSystem.check({
          playerSegmentId: this.playerCar.segmentId,
          playerWorldPos: this.playerCar.position,
          playerS: this.playerCar.trackS,
          playerLat: this.playerCar.lateralOffset,
          playerAirY: this.playerCar.airY,
          playerSpeedKmh: carState.speedKmh,
          trackSystem: this.trackSystem,
          trafficVehicles: activeTraffic,
          obstacles: activeObstacles,
          coins: activeCoins,
          onCoinCollect: (coin) => this.coinManager.collect(coin),
        });

        if (collision.coinsPicked > 0) {
          this.runCoins += collision.coinsPicked * 10;
          this.scoreFloat += collision.coinsPicked * 50;
          this.audioManager.playCoin();
        }

        if (collision.nearMissCount > 0) {
          this.nearMisses += collision.nearMissCount;
          this.runCoins += collision.nearMissCount * 5;
          this.scoreFloat += collision.nearMissCount * 150;
          this.playerCar.nitro = Math.min(100, this.playerCar.nitro + 8);
          this.showBonusPopup(`NEAR MISS! +${collision.nearMissCount * 5} COINS`);
          this.audioManager.playNearMiss();
        }

        if (collision.oilHit) {
          this.playerCar.applyOilSlip();
          this.audioManager.playImpact('light');
          this.showBonusPopup('OIL SPILL! HOLD STEERING');
        }

        for (const hit of collision.obstacleHits) {
          if (hit.obstacle.type === 'cone' || hit.obstacle.type === 'crate') {
            this.obstacleManager.knockObstacle(
              hit.obstacle,
              this.playerCar.forwardDir,
              this.playerCar.rightDir,
              hit.pushDir,
              carState.speedKmh / 3.6
            );
          }
          if (this.bumpCooldown <= 0) {
            this.bumpCooldown = hit.severity === 'light' ? 0.18 : 0.45;
            this.handleImpact(hit.severity, hit.pushDir);
            if (hit.severity === 'heavy') {
              this.showBonusPopup('HEAVY IMPACT!');
            }
          }
        }

        if (collision.trafficHit) {
          const { severity, pushDir } = collision.trafficHit;
          if (severity === 'heavy' && this.gameMode !== 'race' && this.gameMode !== 'freedrive') {
            this.triggerRunFinish('crash', 0, 0);
          } else if (this.bumpCooldown <= 0) {
            this.bumpCooldown = 0.6;
            this.handleImpact(severity, pushDir);
            if (severity === 'heavy') {
              this.showBonusPopup('HEAVY CRASH — RECOVERING!');
            } else if (severity === 'medium') {
              this.showBonusPopup('TRAFFIC IMPACT!');
            }
          }
        }

        if (!this.isGameOver) {
          const modeSpec = getGameModeById(this.gameMode);
          if (this.gameMode === 'timetrial') {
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

        this.particleFX.update(this.playerCar, carState, dt);
        this.roadManager.update(dt, this.playerCar);
        this.weatherManager.update(dt, this.playerCar, carState.speedKmh, frame?.forward);
        this.audioManager.updateDrivingAudio({
          active: !this.isGameOver,
          speedKmh: carState.speedKmh,
          isNitroActive: carState.isNitroActive,
          isBraking: carState.isBraking,
          isDrifting: carState.isDrifting || carState.oilSlip,
        });

        this.sunLight.position.set(
          this.playerCar.position.x + 16,
          this.playerCar.position.y + 28,
          this.playerCar.position.z + 12
        );
        this.sunLight.target.position.copy(this.playerCar.position);

        this.cameraController.update(
          this.playerCar.position,
          carState.speedKmh,
          carState.steerFactor,
          dt,
          frame,
          carState.isNitroActive
        );
      }
    } else if (this.isGameOver) {
      if (this.onlineContext) {
        this.remotePlayersManager.update(dt);
        this.updateOnlineStandings(this.completedLaps + 1);
      }
      this.particleFX.update(this.playerCar, carState, dt);
      if (this.crashShakeTimer > 0) {
        this.crashShakeTimer -= dt;
        const shake = this.crashShakeTimer * 0.45;
        this.camera.position.x += (Math.random() - 0.5) * shake;
        this.camera.position.y += (Math.random() - 0.5) * shake;
      }
    }

    this.frameCount += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.1) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;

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

    this.renderFrame();
  }

  dispose() {
    this.isDisposed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.handleResize);
    if (this.handleOrientationResize) {
      window.removeEventListener('orientationchange', this.handleOrientationResize);
    }
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', this.handleResize);
    }
    this.audioManager.dispose();
    this.particleFX.dispose();
    this.inputController.dispose();
    this.playerCar.dispose();
    this.trafficManager.dispose();
    this.obstacleManager.dispose();
    this.rampManager.dispose();
    this.coinManager.dispose();
    this.raceManager.dispose();
    this.remotePlayersManager.dispose();
    this.garageStage.dispose();
    this.weatherManager.dispose();
    this.roadManager.dispose();
    if (this.pmremEnvRT) this.pmremEnvRT.dispose();
    if (this.pmremGenerator) this.pmremGenerator.dispose();
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
