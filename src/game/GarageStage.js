import * as THREE from 'three';
import { buildCarModel } from './CarBuilder';
import { createPlanarReflector, getCarPBRTextures, getWorldPBRTextures } from './pbrTextures';

/**
 * Interactive 3D Showroom turntable stage with silky-smooth inertial orbit camera.
 */
export class GarageStage {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.carMount = new THREE.Group();
    this.group.add(this.carMount);
    this.floorReflector = null;

    this.currentAssembly = null;
    this.orbitYaw = 0.65;
    this.orbitPitch = 0.24;
    this.targetYaw = 0.65;
    this.targetPitch = 0.24;
    this.orbitVelYaw = 0;
    this.orbitVelPitch = 0;
    this.orbitDistance = 6.2;
    this.isDragging = false;
    this.autoRotate = true;

    this.buildShowroom();
    this.scene.add(this.group);
  }

  buildShowroom() {
    const wpbr = getWorldPBRTextures();
    const cpbr = getCarPBRTextures();
    const floorGeo = new THREE.CylinderGeometry(18, 18, 0.2, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: wpbr.showroomFloorMap,
      normalMap: wpbr.showroomNormalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: wpbr.showroomRoughnessMap,
      metalness: 0.65,
      roughness: 0.9,
      envMapIntensity: 1.25,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.1;
    floor.receiveShadow = true;
    this.group.add(floor);

    const plinthGeo = new THREE.CylinderGeometry(2.85, 3.05, 0.14, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      normalMap: cpbr.metalNormalMap,
      roughnessMap: cpbr.metalRoughnessMap,
      metalness: 0.85,
      roughness: 0.85,
      envMapIntensity: 1.35,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.05;
    plinth.receiveShadow = true;
    this.group.add(plinth);

    const ringGeo = new THREE.RingGeometry(2.82, 2.94, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.25, 1.65, 2.65),
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    this.group.add(ring);

    // Real-time Planar Mirror Floor reflecting the car, alloy wheels, underglow & studio rim lights
    this.floorReflector = createPlanarReflector({
      geometry: new THREE.CircleGeometry(14.5, 48),
      color: '#cbd5e1',
      textureSize: 512,
      opacity: 0.46,
      radialFade: true,
    });
    this.floorReflector.rotation.x = -Math.PI / 2;
    this.floorReflector.position.y = 0.022;
    this.group.add(this.floorReflector);

    const keyLight = new THREE.SpotLight('#ffffff', 22, 28, Math.PI / 4, 0.85, 1.3);
    keyLight.position.set(4, 9, 5);
    keyLight.castShadow = true;
    this.group.add(keyLight);

    const rimBlue = new THREE.PointLight('#38bdf8', 10, 18);
    rimBlue.position.set(-4.5, 3, -4);
    this.group.add(rimBlue);

    const rimWarm = new THREE.PointLight('#facc15', 5, 15);
    rimWarm.position.set(4.5, 2.5, -3.5);
    this.group.add(rimWarm);

    this.carMount.position.y = 0.026;
  }

  setReflectorsEnabled(enabled) {
    if (this.floorReflector) {
      this.floorReflector.visible = Boolean(enabled);
    }
  }

  setVehicle(carSpec, customization = {}) {
    if (this.currentAssembly) {
      this.carMount.remove(this.currentAssembly.root);
    }
    this.currentAssembly = buildCarModel(carSpec, customization);
    this.carMount.add(this.currentAssembly.root);
  }

  setVisible(visible) {
    this.group.visible = visible;
    if (visible) {
      this.orbitYaw = 0.65;
      this.orbitPitch = 0.24;
      this.targetYaw = 0.65;
      this.targetPitch = 0.24;
      this.orbitVelYaw = 0;
      this.orbitVelPitch = 0;
    }
  }

  orbitBy(deltaX, deltaY) {
    const dyaw = -deltaX * 0.0075;
    const dpitch = deltaY * 0.0045;
    this.targetYaw += dyaw;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dpitch, 0.12, 0.72);
    this.orbitVelYaw = dyaw * 0.75;
    this.orbitVelPitch = dpitch * 0.6;
  }

  update(camera, dt) {
    if (!this.group.visible) return;
    if (!this.isDragging) {
      this.targetYaw += this.orbitVelYaw;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + this.orbitVelPitch, 0.12, 0.72);
      const decay = Math.exp(-5.5 * dt);
      this.orbitVelYaw *= decay;
      this.orbitVelPitch *= decay;

      if (this.autoRotate && Math.abs(this.orbitVelYaw) < 0.002) {
        this.targetYaw += dt * 0.32;
      }
    }

    const smooth = 1 - Math.exp(-12 * dt);
    this.orbitYaw = THREE.MathUtils.lerp(this.orbitYaw, this.targetYaw, smooth);
    this.orbitPitch = THREE.MathUtils.lerp(this.orbitPitch, this.targetPitch, smooth);

    const horizDist = Math.cos(this.orbitPitch) * this.orbitDistance;
    const camX = Math.sin(this.orbitYaw) * horizDist;
    const camY = Math.sin(this.orbitPitch) * this.orbitDistance + 0.7;
    const camZ = Math.cos(this.orbitYaw) * horizDist;

    camera.position.set(camX, camY, camZ);
    camera.lookAt(0, 0.75, 0);
  }

  dispose() {
    if (this.floorReflector) {
      this.floorReflector.geometry.dispose();
      this.floorReflector.dispose();
      this.floorReflector = null;
    }
    this.scene.remove(this.group);
  }
}
