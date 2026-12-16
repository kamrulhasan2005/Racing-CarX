import * as THREE from 'three';

const LANE_NORM_OFFSETS = [-0.66, -0.22, 0.22, 0.66];

/**
 * Pooled collectible 3D gold coins spawned along curved 3D circuit lines.
 */
export class CoinManager {
  constructor(scene) {
    this.scene = scene;
    this.pool = [];
    this.poolSize = 24;
    this.spawnTimer = 0.8;
    this._tmpQuat = new THREE.Quaternion();

    this.coinGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.14, 16);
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
      this.pool.push({ mesh, active: false, trackS: 0, lateralOffset: 0, spinAngle: 0 });
    }
  }

  reset() {
    this.spawnTimer = 0.8;
    for (const coin of this.pool) {
      coin.active = false;
      coin.mesh.visible = false;
    }
  }

  spawnLine(playerS, trafficVehicles, trackSystem) {
    if (!trackSystem) return;
    const laneIdx = Math.floor(Math.random() * 4);
    const startS = trackSystem.wrapS(playerS + 105 + Math.random() * 65);

    const blocked = trafficVehicles.some(
      (v) => v.laneIndex === laneIdx && Math.abs(trackSystem.signedDeltaS(v.trackS, startS)) < 20
    );
    if (blocked) return;

    const count = 3 + Math.floor(Math.random() * 3);
    let spawned = 0;
    for (const coin of this.pool) {
      if (coin.active) continue;
      const coinS = trackSystem.wrapS(startS + spawned * 6.5);
      const fr = trackSystem.sampleAt(coinS);
      const lat = LANE_NORM_OFFSETS[laneIdx] * Math.max(3.4, fr.halfWidth - 1.4);

      coin.active = true;
      coin.trackS = coinS;
      coin.lateralOffset = lat;
      coin.spinAngle = spawned * 0.4;

      trackSystem.getWorldTransform(coinS, lat, coin.spinAngle, coin.mesh.position, this._tmpQuat);
      coin.mesh.position.addScaledVector(fr.up, 0.78);
      coin.mesh.quaternion.copy(this._tmpQuat);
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

  update(playerS, trafficVehicles, dt, trackSystem) {
    if (!trackSystem) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnLine(playerS, trafficVehicles, trackSystem);
      this.spawnTimer = 1.9 + Math.random() * 1.4;
    }

    for (const coin of this.pool) {
      if (!coin.active) continue;
      coin.spinAngle += dt * 3.4;
      const fr = trackSystem.getWorldTransform(
        coin.trackS,
        coin.lateralOffset,
        coin.spinAngle,
        coin.mesh.position,
        this._tmpQuat
      );
      coin.mesh.position.addScaledVector(fr.up, 0.78);
      coin.mesh.quaternion.copy(this._tmpQuat);

      if (trackSystem.signedDeltaS(playerS, coin.trackS) < -14) {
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
