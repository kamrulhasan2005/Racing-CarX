import * as THREE from 'three';
import { RoadManager } from './RoadManager';
import { CameraController } from './CameraController';

/**
 * Core 3D rendering engine for Racing-CarX.
 * Step 2 integrates the endless 3D highway road and third-person chase camera.
 */
export class GameEngine {
  constructor(container, onStatsUpdate) {
    this.container = container;
    this.onStatsUpdate = onStatsUpdate;
    this.animationFrameId = null;
    this.isDisposed = false;
    this.lastTime = performance.now();
    this.fpsTimer = 0;
    this.frameCount = 0;

    // Scene & bright daytime highway sky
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

    this.setupLighting();
    this.setupPreviewCar();

    // Preview cruise state (interactive controls come in Step 3)
    this.cruiseSpeedKmh = 95;
    this.distanceMeters = 0;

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

  setupPreviewCar() {
    this.carGroup = new THREE.Group();
    this.wheels = [];

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      metalness: 0.72,
      roughness: 0.2,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.5,
      roughness: 0.4,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#020617',
      metalness: 0.95,
      roughness: 0.08,
    });
    const tailLightMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.75 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 });

    // Lower body
    const baseBody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.5, 4.3), bodyMat);
    baseBody.position.y = 0.48;
    baseBody.castShadow = true;
    this.carGroup.add(baseBody);

    // Front hood slope
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 1.4), bodyMat);
    hood.position.set(0, 0.72, -1.2);
    hood.rotation.x = 0.08;
    hood.castShadow = true;
    this.carGroup.add(hood);

    // Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 1.95), glassMat);
    cabin.position.set(0, 0.94, 0.12);
    cabin.castShadow = true;
    this.carGroup.add(cabin);

    // Rear spoiler
    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.07, 0.34), trimMat);
    spoilerWing.position.set(0, 1.02, 1.96);
    spoilerWing.castShadow = true;
    this.carGroup.add(spoilerWing);

    // Rear diffuser & taillights
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 0.14), trimMat);
    diffuser.position.set(0, 0.3, 2.13);
    this.carGroup.add(diffuser);

    for (const side of [-0.66, 0.66]) {
      const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), tailLightMat);
      tailLight.position.set(side, 0.58, 2.15);
      this.carGroup.add(tailLight);
    }

    // Wheels
    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.29, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const wheelCoords = [
      [-0.95, 0.36, -1.32],
      [0.95, 0.36, -1.32],
      [-0.95, 0.36, 1.32],
      [0.95, 0.36, 1.32],
    ];
    for (const [wx, wy, wz] of wheelCoords) {
      const wheelWrap = new THREE.Group();
      wheelWrap.position.set(wx, wy, wz);
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      wheelWrap.add(tire, rim);
      this.carGroup.add(wheelWrap);
      this.wheels.push(wheelWrap);
    }

    // Start in center-right lane
    this.carGroup.position.set(1.8, 0, 0);
    this.scene.add(this.carGroup);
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

    // Move car forward along -Z at preview cruise speed
    const speedMs = this.cruiseSpeedKmh / 3.6;
    const moveStep = speedMs * dt;
    this.carGroup.position.z -= moveStep;
    this.distanceMeters += moveStep;

    // Spin wheels realistically
    const wheelRadius = 0.36;
    const angularDelta = moveStep / wheelRadius;
    for (const wheel of this.wheels) {
      wheel.rotation.x -= angularDelta;
    }

    // Recycle endless road segments
    this.roadManager.update(this.carGroup.position.z);

    // Move sun light & target with the player so shadows stay crisp forever
    this.sunLight.position.set(
      this.carGroup.position.x + 16,
      28,
      this.carGroup.position.z + 12
    );
    this.sunLight.target.position.copy(this.carGroup.position);

    // Update third-person rear chase camera
    this.cameraController.update(this.carGroup.position, this.cruiseSpeedKmh, 0, dt);

    // Report FPS & telemetry at ~5Hz for lightweight UI updates
    this.frameCount += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.2) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
      if (this.onStatsUpdate) {
        this.onStatsUpdate({
          fps,
          speedKmh: Math.round(this.cruiseSpeedKmh),
          distanceKm: (this.distanceMeters / 1000).toFixed(2),
        });
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.isDisposed = true;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.handleResize);
    this.roadManager.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
