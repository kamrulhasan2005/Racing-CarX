import * as THREE from 'three';

/**
 * Core 3D rendering engine for Racing-CarX.
 * Step 1 initializes the WebGL renderer, lighting, camera, and a live 3D test stage.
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

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#09101f');
    this.scene.fog = new THREE.Fog('#09101f', 18, 65);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(55, width / height, 0.1, 200);
    this.camera.position.set(0, 3.2, 7.5);
    this.camera.lookAt(0, 0.7, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;

    this.container.appendChild(this.renderer.domElement);

    this.setupLighting();
    this.setupPreviewStage();

    this.handleResize = this.handleResize.bind(this);
    window.addEventListener('resize', this.handleResize);

    this.animate = this.animate.bind(this);
    this.animationFrameId = requestAnimationFrame(this.animate);
  }

  setupLighting() {
    const ambientLight = new THREE.AmbientLight('#94a3b8', 0.8);
    this.scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight('#38bdf8', '#0f172a', 0.7);
    this.scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#ffffff', 2.2);
    dirLight.position.set(6, 12, 8);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 35;
    this.scene.add(dirLight);

    const rimLight = new THREE.PointLight('#38bdf8', 3.5, 20);
    rimLight.position.set(-4, 3, -4);
    this.scene.add(rimLight);
  }

  setupPreviewStage() {
    // Dark asphalt floor
    const floorGeo = new THREE.PlaneGeometry(80, 80);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.7,
      metalness: 0.2,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Glowing racing turntable ring
    const ringGeo = new THREE.RingGeometry(2.6, 2.75, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);

    // Subtle ground grid
    const grid = new THREE.GridHelper(60, 40, '#1e3a5f', '#132038');
    grid.position.y = 0.01;
    this.scene.add(grid);

    // Starter 3D silhouette car placeholder for Step 1 verification
    this.previewCarGroup = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#e11d48',
      metalness: 0.65,
      roughness: 0.22,
    });
    const cabinMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.9,
      roughness: 0.1,
    });
    const wheelMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      roughness: 0.6,
      metalness: 0.3,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 4.1), bodyMat);
    chassis.position.y = 0.52;
    chassis.castShadow = true;
    this.previewCarGroup.add(chassis);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 2.0), cabinMat);
    cabin.position.set(0, 0.98, -0.15);
    cabin.castShadow = true;
    this.previewCarGroup.add(cabin);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 24);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelOffsets = [
      [-0.95, 0.36, 1.25],
      [0.95, 0.36, 1.25],
      [-0.95, 0.36, -1.25],
      [0.95, 0.36, -1.25],
    ];
    for (const [wx, wy, wz] of wheelOffsets) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wx, wy, wz);
      wheel.castShadow = true;
      this.previewCarGroup.add(wheel);
    }

    this.scene.add(this.previewCarGroup);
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

    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    if (this.previewCarGroup) {
      this.previewCarGroup.rotation.y += dt * 0.55;
    }

    this.frameCount += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      const fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
      if (this.onStatsUpdate) {
        this.onStatsUpdate({ fps });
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
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
