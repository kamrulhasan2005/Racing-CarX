import * as THREE from 'three';
import { getCarPBRTextures } from './pbrTextures';

const CAR_COLORS = ['#2563eb', '#e2e8f0', '#f97316', '#10b981', '#8b5cf6', '#475569'];

const VEHICLE_SPECS = {
  car: { width: 1.85, height: 1.35, length: 4.1, minSpeed: 68, maxSpeed: 102 },
  taxi: { width: 1.86, height: 1.45, length: 4.2, minSpeed: 65, maxSpeed: 92 },
  van: { width: 1.98, height: 1.85, length: 4.6, minSpeed: 58, maxSpeed: 84 },
  bus: { width: 2.35, height: 2.9, length: 8.6, minSpeed: 48, maxSpeed: 68 },
  truck: { width: 2.32, height: 3.1, length: 7.8, minSpeed: 50, maxSpeed: 72 },
  police: { width: 1.9, height: 1.48, length: 4.3, minSpeed: 78, maxSpeed: 112 },
};

const LANE_NORM_OFFSETS = [-0.70, -0.24, 0.24, 0.70];

/**
 * Pooled 3D AI Traffic Manager driving along curved 3D TrackSystem splines
 * (cars, taxis, vans, buses, heavy trucks, and police cruisers).
 */
function createTrafficChassisGeo(length, width, noseH, beltH, tailH, wheelR) {
  const halfL = length * 0.5;
  const wheelZ = length * 0.31;
  const archR = wheelR + 0.08;
  const baseY = wheelR * 0.62;
  const shape = new THREE.Shape();
  shape.moveTo(-halfL + 0.08, baseY + 0.05);
  shape.lineTo(-halfL, baseY + 0.16);
  shape.quadraticCurveTo(-halfL + 0.08, noseH, -halfL + 0.6, beltH - 0.04);
  shape.lineTo(halfL - 0.35, beltH);
  shape.lineTo(halfL, tailH);
  shape.lineTo(halfL - 0.08, baseY + 0.14);
  shape.lineTo(wheelZ + archR, baseY);
  shape.absarc(wheelZ, wheelR * 0.92, archR, 0, Math.PI, false);
  shape.lineTo(-wheelZ + archR, baseY);
  shape.absarc(-wheelZ, wheelR * 0.92, archR, 0, Math.PI, false);
  shape.lineTo(-halfL + 0.08, baseY + 0.05);

  const extW = width - 0.14;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extW,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-extW * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function createTrafficCabinGeo(fZ, rZ, beltH, topH, width) {
  const len = rZ - fZ;
  const shape = new THREE.Shape();
  shape.moveTo(fZ, beltH);
  shape.lineTo(fZ + len * 0.28, topH);
  shape.lineTo(rZ - len * 0.24, topH);
  shape.lineTo(rZ, beltH);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-width * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

export class TrafficManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.poolSize = 18;
    this.spawnTimer = 0;
    this.policeFlashTime = 0;
    this._tmpQuat = new THREE.Quaternion();

    this.initSharedMaterials();
    this.initPool();
  }

  initSharedMaterials() {
    const cpbr = getCarPBRTextures();
    this.tireMat = new THREE.MeshStandardMaterial({
      color: '#18181b',
      normalMap: cpbr.tireNormalMap,
      roughnessMap: cpbr.tireRoughnessMap,
      roughness: 0.95,
    });
    this.rimMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      normalMap: cpbr.metalNormalMap,
      roughnessMap: cpbr.metalRoughnessMap,
      metalness: 0.88,
      roughness: 0.9,
    });
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      metalness: 0.9,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    this.tailLightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 0.2, 0.2),
      toneMapped: false,
    });
    this.headLightMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.0, 1.85, 1.28),
      toneMapped: false,
    });
    this.trimMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      normalMap: cpbr.carbonNormalMap,
      roughnessMap: cpbr.carbonRoughnessMap,
      roughness: 0.85,
    });
    this.taxiSignMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.85, 1.65, 0.55),
      toneMapped: false,
    });
    this.policeRedMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.6, 0.18, 0.18),
      toneMapped: false,
    });
    this.policeBlueMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.2, 0.65, 2.8),
      toneMapped: false,
    });
  }

  buildVehicleMesh(type, colorHex) {
    const group = new THREE.Group();
    const spec = VEHICLE_SPECS[type];
    const cpbr = getCarPBRTextures();
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      normalMap: cpbr.paintNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      metalness: type === 'bus' || type === 'truck' ? 0.3 : 0.7,
      roughness: type === 'bus' || type === 'truck' ? 0.45 : 0.22,
      clearcoat: type === 'bus' || type === 'truck' ? 0.45 : 0.92,
      clearcoatRoughness: 0.12,
    });

    if (type === 'bus') {
      const busShape = new THREE.Shape();
      busShape.moveTo(-4.15, 0.42);
      busShape.lineTo(-4.2, 1.35);
      busShape.quadraticCurveTo(-4.15, 2.55, -3.75, 2.75);
      busShape.lineTo(3.95, 2.75);
      busShape.lineTo(4.18, 2.55);
      busShape.lineTo(4.18, 0.45);
      busShape.closePath();
      const busGeo = new THREE.ExtrudeGeometry(busShape, {
        depth: 2.18,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 2,
      });
      busGeo.rotateY(Math.PI / 2);
      busGeo.translate(-1.09, 0, 0);
      const hull = new THREE.Mesh(busGeo, bodyMat);
      hull.castShadow = true;
      group.add(hull);

      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.95, 0.14), this.glassMat);
      frontGlass.position.set(0, 1.9, -4.16);
      frontGlass.rotation.x = 0.14;
      group.add(frontGlass);

      const windowBand = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.72, 7.2), this.glassMat);
      windowBand.position.set(0, 1.96, 0.1);
      group.add(windowBand);

      for (const acZ of [-1.4, 1.6]) {
        const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 1.45), this.trimMat);
        acPod.position.set(0, 2.9, acZ);
        group.add(acPod);
      }

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.33, 0.14, 8.2), this.trimMat);
      stripe.position.y = 1.28;
      group.add(stripe);
    } else if (type === 'truck') {
      const cabShape = new THREE.Shape();
      cabShape.moveTo(-3.8, 0.42);
      cabShape.lineTo(-3.82, 1.15);
      cabShape.lineTo(-3.55, 1.45);
      cabShape.lineTo(-3.2, 2.28);
      cabShape.lineTo(-1.65, 2.38);
      cabShape.lineTo(-1.65, 0.42);
      cabShape.closePath();
      const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
        depth: 2.02,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.05,
        bevelSegments: 2,
      });
      cabGeo.rotateY(Math.PI / 2);
      cabGeo.translate(-1.01, 0, 0);
      const cab = new THREE.Mesh(cabGeo, bodyMat);
      cab.castShadow = true;
      group.add(cab);

      const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.68, 0.14), this.glassMat);
      windshield.position.set(0, 1.8, -3.4);
      windshield.rotation.x = 0.25;
      group.add(windshield);

      for (const sx of [-1.02, 1.02]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 8), this.rimMat);
        stack.position.set(sx, 1.85, -1.72);
        group.add(stack);
      }

      const cargoMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.58 });
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.28, 2.48, 5.2), cargoMat);
      cargo.position.set(0, 1.68, 1.18);
      cargo.castShadow = true;
      group.add(cargo);

      const railUnder = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 4.9), this.trimMat);
      railUnder.position.set(0, 0.45, 1.1);
      group.add(railUnder);
    } else if (type === 'van') {
      const hull = new THREE.Mesh(
        createTrafficChassisGeo(spec.length, spec.width, 0.92, 1.28, 1.26, 0.36),
        bodyMat
      );
      hull.castShadow = true;
      group.add(hull);

      const cabin = new THREE.Mesh(
        createTrafficCabinGeo(-1.25, 1.95, 1.24, 1.82, 1.56),
        this.glassMat
      );
      group.add(cabin);

      const vanRoof = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 2.3), bodyMat);
      vanRoof.position.set(0, 1.85, 0.35);
      group.add(vanRoof);
    } else {
      const hull = new THREE.Mesh(
        createTrafficChassisGeo(spec.length, spec.width, 0.68, 0.88, 0.92, 0.34),
        bodyMat
      );
      hull.castShadow = true;
      group.add(hull);

      const cabin = new THREE.Mesh(
        createTrafficCabinGeo(-0.98, 1.15, 0.84, 1.32, 1.36),
        this.glassMat
      );
      cabin.castShadow = true;
      group.add(cabin);

      const cabinColorMat =
        type === 'police'
          ? new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.5, roughness: 0.3 })
          : bodyMat;

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.06, 1.05), cabinColorMat);
      roof.position.set(0, 1.34, 0.08);
      group.add(roof);

      for (const side of [-1, 1]) {
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), this.trimMat);
        mirror.position.set(side * 0.92, 0.92, -0.58);
        group.add(mirror);
      }

      if (type === 'taxi') {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.26), this.taxiSignMat);
        sign.position.set(0, 1.44, -0.02);
        group.add(sign);
      }

      if (type === 'police') {
        const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.1, 0.24), this.trimMat);
        barBase.position.set(0, 1.4, 0.05);
        group.add(barBase);

        const redBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.22), this.policeRedMat);
        redBeacon.position.set(-0.24, 1.45, 0.05);
        group.add(redBeacon);

        const blueBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.22), this.policeBlueMat);
        blueBeacon.position.set(0.24, 1.45, 0.05);
        group.add(blueBeacon);
      }
    }

    const rearZ = spec.length * 0.49;
    const frontZ = -spec.length * 0.49;
    const halfW = spec.width * 0.34;
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), this.tailLightMat);
      tail.position.set(side * halfW, 0.62, rearZ);
      group.add(tail);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), this.headLightMat);
      head.position.set(side * halfW, 0.56, frontZ);
      group.add(head);
    }

    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.255, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const wheelZ = spec.length * 0.31;
    const wheelX = spec.width * 0.48;
    for (const [wx, wz] of [
      [-wheelX, -wheelZ],
      [wheelX, -wheelZ],
      [-wheelX, wheelZ],
      [wheelX, wheelZ],
    ]) {
      const wheel = new THREE.Mesh(wheelGeo, this.tireMat);
      wheel.position.set(wx, 0.34, wz);
      group.add(wheel);

      const rim = new THREE.Mesh(rimGeo, this.rimMat);
      rim.position.set(wx, 0.34, wz);
      group.add(rim);
    }

    return group;
  }

  initPool() {
    const types = ['car', 'car', 'truck', 'taxi', 'van', 'bus', 'truck', 'police', 'car'];
    for (let i = 0; i < this.poolSize; i += 1) {
      const type = types[i % types.length];
      let color = CAR_COLORS[i % CAR_COLORS.length];
      if (type === 'taxi') color = '#facc15';
      if (type === 'bus') color = '#eab308';
      if (type === 'truck') color = '#dc2626';
      if (type === 'police') color = '#0f172a';
      if (type === 'van') color = i % 2 === 0 ? '#e2e8f0' : '#0284c7';

      const mesh = this.buildVehicleMesh(type, color);
      mesh.visible = false;
      this.scene.add(mesh);

      this.pool.push({
        type,
        spec: VEHICLE_SPECS[type],
        mesh,
        active: false,
        laneIndex: 0,
        trackS: 0,
        lateralOffset: 0,
        speedKmh: 75,
        nearMissAwarded: false,
        hitCooldown: 0,
      });
    }
  }

  reset() {
    this.spawnTimer = 0.25;
    for (const item of this.pool) {
      item.active = false;
      item.mesh.visible = false;
      item.nearMissAwarded = false;
      item.hitCooldown = 0;
    }
  }

  getActiveVehicles() {
    return this.pool.filter((v) => v.active);
  }

  spawnVehicle(playerS, distanceMeters, trackSystem) {
    const available = this.pool.filter((v) => !v.active);
    if (available.length === 0 || !trackSystem) return;

    const vehicle = available[Math.floor(Math.random() * available.length)];
    const spawnS = trackSystem.wrapS(playerS + 145 + Math.random() * 95);
    if (trackSystem.getGapAt(spawnS) || trackSystem.getGapAt(spawnS + 15)) return;

    const candidateLanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    let chosenLane = -1;

    const bandOccupiedLanes = new Set();
    for (const other of this.pool) {
      if (!other.active) continue;
      if (Math.abs(trackSystem.signedDeltaS(other.trackS, spawnS)) < 28) {
        bandOccupiedLanes.add(other.laneIndex);
      }
    }
    if (bandOccupiedLanes.size >= 2) return;

    for (const laneIdx of candidateLanes) {
      const hasOverlap = this.pool.some(
        (other) =>
          other.active &&
          other.laneIndex === laneIdx &&
          Math.abs(trackSystem.signedDeltaS(other.trackS, spawnS)) < 34
      );
      if (!hasOverlap) {
        chosenLane = laneIdx;
        break;
      }
    }

    if (chosenLane === -1) return;

    const speedRange = vehicle.spec.maxSpeed - vehicle.spec.minSpeed;
    const difficultyBoost = Math.min(distanceMeters / 6000, 1) * 14;
    vehicle.speedKmh = vehicle.spec.minSpeed + Math.random() * speedRange + difficultyBoost;
    vehicle.laneIndex = chosenLane;
    vehicle.trackS = spawnS;
    const frame = trackSystem.sampleAt(spawnS);
    vehicle.lateralOffset = LANE_NORM_OFFSETS[chosenLane] * Math.max(3.6, frame.halfWidth - 1.35);
    vehicle.nearMissAwarded = false;
    vehicle.hitCooldown = 0;
    vehicle.active = true;

    trackSystem.getWorldTransform(
      vehicle.trackS,
      vehicle.lateralOffset,
      0,
      vehicle.mesh.position,
      this._tmpQuat
    );
    vehicle.mesh.quaternion.copy(this._tmpQuat);
    vehicle.mesh.visible = true;
  }

  update(playerS, distanceMeters, dt, trackSystem, { spawnIntervalScale = 1, maxActive = 14, rampManager = null } = {}) {
    if (!trackSystem) return;

    const difficultyRatio = Math.min(distanceMeters / 5000, 1);
    const spawnInterval = (0.95 - difficultyRatio * 0.42) * spawnIntervalScale;
    const activeCount = this.pool.reduce((acc, v) => acc + (v.active ? 1 : 0), 0);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      if (activeCount < maxActive) {
        this.spawnVehicle(playerS, distanceMeters, trackSystem);
      }
      this.spawnTimer = spawnInterval * (0.75 + Math.random() * 0.5);
    }

    this.policeFlashTime += dt;
    const flashOn = Math.floor(this.policeFlashTime * 8) % 2 === 0;
    if (flashOn) {
      this.policeRedMat.color.setRGB(2.8, 0.18, 0.18);
      this.policeBlueMat.color.setRGB(0.12, 0.18, 0.45);
    } else {
      this.policeRedMat.color.setRGB(0.4, 0.06, 0.06);
      this.policeBlueMat.color.setRGB(0.22, 0.72, 3.0);
    }

    for (const item of this.pool) {
      if (!item.active) continue;
      if (item.hitCooldown > 0) item.hitCooldown = Math.max(0, item.hitCooldown - dt);

      let effectiveSpeed = item.speedKmh;
      for (const other of this.pool) {
        if (!other.active || other === item || other.laneIndex !== item.laneIndex) continue;
        const gap = trackSystem.signedDeltaS(item.trackS, other.trackS);
        if (gap > 0 && gap < 18) {
          effectiveSpeed = Math.min(effectiveSpeed, other.speedKmh * 0.95);
        }
      }

      const step = (effectiveSpeed / 3.6) * dt;
      item.trackS = trackSystem.wrapS(item.trackS + step);
      const gap = trackSystem.getGapAt(item.trackS);
      if (gap) {
        // Hide/skip smoothly across bridge jump gaps so traffic never floats in mid-air
        item.trackS = trackSystem.wrapS(gap.endS + 3);
      }
      const fr = trackSystem.sampleAt(item.trackS);
      let targetLat = LANE_NORM_OFFSETS[item.laneIndex] * Math.max(4.8, fr.halfWidth - 1.5);
      let rampLiftY = 0;

      // Never let traffic drive inside a ramp: dodge clear lane or ride on top of the ramp surface!
      if (rampManager) {
        const upcomingRamp = rampManager.getRamps('main').find((r) => {
          const ds = trackSystem.signedDeltaS(r.sStart - 16, item.trackS, 'main');
          return ds >= 0 && ds <= r.length + 18 && Math.abs(targetLat - r.latCenter) < r.halfWidth + 1.4;
        });
        if (upcomingRamp) {
          const altSide = targetLat >= upcomingRamp.latCenter ? 1 : -1;
          targetLat = THREE.MathUtils.clamp(
            upcomingRamp.latCenter + altSide * (upcomingRamp.halfWidth + 2.2),
            -(fr.halfWidth - 1.4),
            fr.halfWidth - 1.4
          );
        }
        const onRamp = rampManager.getRampAt(item.trackS, item.lateralOffset, trackSystem, 'main');
        if (onRamp) {
          rampLiftY = onRamp.surfaceY + 0.05;
        }
      }

      item.lateralOffset += (targetLat - item.lateralOffset) * (1 - Math.exp(-5.5 * dt));

      trackSystem.getWorldTransform(item.trackS, item.lateralOffset, 0, item.mesh.position, this._tmpQuat);
      if (rampLiftY > 0) {
        item.mesh.position.addScaledVector(fr.up, rampLiftY);
      }
      item.mesh.quaternion.copy(this._tmpQuat);

      // Recycle if behind camera or far ahead
      const relS = trackSystem.signedDeltaS(playerS, item.trackS);
      if (relS < -28 || relS > 300) {
        item.active = false;
        item.mesh.visible = false;
      }
    }
  }

  dispose() {
    for (const item of this.pool) {
      this.scene.remove(item.mesh);
    }
    this.pool = [];
  }
}
