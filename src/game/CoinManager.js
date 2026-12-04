import * as THREE from 'three';
import { ROAD_CONFIG } from './RoadManager';

const LANE_CENTERS = Array.from({ length: ROAD_CONFIG.laneCount }, (_, i) => {
  const half = ROAD_CONFIG.roadWidth / 2;
  return -half + ROAD_CONFIG.laneWidth * (i + 0.5);
});

/**
 * Pooled collectible 3D gold coins spawned along clear highway lanes.
 */
export class CoinManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.poolSize = 20;
    this.spawnTimer = 0.8;

    this.coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 18);
    this.coinGeo.rotateX(Math.PI / 2);
    this.coinMat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#a16207',
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });

    for (let i = 0; i < this.poolSize; i += 1) {
      const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
      mesh.visible = false;
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.pool.push({ mesh, active: false });
    }
  }

  reset() {
    this.spawnTimer = 0.8;
    for (const coin of this.pool) {
      coin.active = false;
      coin.mesh.visible = false;
    }
  }

  spawnLine(playerZ, trafficVehicles) {
    const laneIdx = Math.floor(Math.random() * ROAD_CONFIG.laneCount);
    const laneX = LANE_CENTERS[laneIdx];
    const startZ = playerZ - (110 + Math.random() * 60);

    // Avoid spawning inside a traffic vehicle
    const blocked = trafficVehicles.some(
      (v) => v.laneIndex === laneIdx && Math.abs(v.mesh.position.z - startZ) < 20
    );
    if (blocked) return;

    const count = 3 + Math.floor(Math.random() * 3);
    let spawned = 0;
    for (const coin of this.pool) {
      if (coin.active) continue;
      coin.active = true;
      coin.mesh.position.set(laneX, 0.75, startZ - spawned * 6.5);
      coin.mesh.rotation.y = spawned * 0.4;
      coin.mesh.visible = true;
      spawned += 1;
      if (spawned >= count) break;
    }
  }

  getActiveCoins() {
    return this.pool.filter((c) => c.active);
  }

  collect(coin) {
    coin.active = false;
    coin.mesh.visible = false;
  }

  update(playerZ, trafficVehicles, dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnLine(playerZ, trafficVehicles);
      this.spawnTimer = 2.1 + Math.random() * 1.4;
    }

    for (const coin of this.pool) {
      if (!coin.active) continue;
      coin.mesh.rotation.y += dt * 3.4;

      if (coin.mesh.position.z > playerZ + 14) {
        coin.active = false;
        coin.mesh.visible = false;
      }
    }
  }

  dispose() {
    for (const coin of this.pool) {
      this.scene.remove(coin.mesh);
    }
    this.pool = [];
    this.coinGeo.dispose();
    this.coinMat.dispose();
  }
}
