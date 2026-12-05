import * as THREE from 'three';
import { ROAD_CONFIG } from './RoadManager';
import { CAR_CATALOG } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';

const LANE_CENTERS = Array.from({ length: ROAD_CONFIG.laneCount }, (_, i) => {
  const half = ROAD_CONFIG.roadWidth / 2;
  return -half + ROAD_CONFIG.laneWidth * (i + 0.5);
});

const RIVAL_PAINTS = ['#2563eb', '#eab308', '#10b981', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4'];

function createCheckeredBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < canvas.height; y += sq) {
    for (let x = 0; x < canvas.width; x += sq) {
      const dark = ((x / sq) + (y / sq)) % 2 === 0;
      ctx.fillStyle = dark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages 7 AI rival racers, lane-changing AI, live race position (1..8),
 * and the checkered 3D Finish Line arch for Championship Race mode.
 */
export class RaceManager {
  constructor(scene) {
    this.scene = scene;
    this.rivals = [];
    this.active = false;
    this.raceDistanceMeters = 3000;
    this.finishArch = null;

    this.buildRivals();
    this.buildFinishArch();
  }

  buildRivals() {
    for (let i = 0; i < 7; i += 1) {
      const spec = CAR_CATALOG[(i + 1) % CAR_CATALOG.length];
      const assembly = buildCarModel(spec, {
        paintColor: RIVAL_PAINTS[i % RIVAL_PAINTS.length],
        spoilerStyle: i % 2 === 0 ? 'gt' : 'active',
      });
      assembly.root.visible = false;
      this.scene.add(assembly.root);

      this.rivals.push({
        id: i,
        name: spec.name,
        assembly,
        laneIndex: i % ROAD_CONFIG.laneCount,
        targetX: LANE_CENTERS[i % ROAD_CONFIG.laneCount],
        baseSpeedKmh: 152 + i * 9,
        currentSpeedKmh: 152 + i * 9,
        laneCooldown: 0,
      });
    }
  }

  buildFinishArch() {
    this.finishArch = new THREE.Group();
    const roadW = ROAD_CONFIG.roadWidth;
    const halfW = roadW / 2;

    const pillarGeo = new THREE.BoxGeometry(0.9, 8.5, 0.9);
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.3 });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(side * (halfW + 0.6), 4.25, 0);
      this.finishArch.add(pillar);
    }

    this.bannerTex = createCheckeredBannerTexture();
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(roadW + 2.2, 2.0, 0.6),
      new THREE.MeshBasicMaterial({ map: this.bannerTex })
    );
    banner.position.set(0, 7.6, 0);
    this.finishArch.add(banner);

    // Checkered road strip
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(roadW, 2.4),
      new THREE.MeshBasicMaterial({ map: this.bannerTex })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.03;
    this.finishArch.add(line);

    this.finishArch.visible = false;
    this.scene.add(this.finishArch);
  }

  start(raceDistanceMeters = 3000) {
    this.active = true;
    this.raceDistanceMeters = raceDistanceMeters;

    this.rivals.forEach((rival, idx) => {
      const laneIdx = idx % ROAD_CONFIG.laneCount;
      rival.laneIndex = laneIdx;
      rival.targetX = LANE_CENTERS[laneIdx];
      rival.currentSpeedKmh = 148 + idx * 8;
      rival.laneCooldown = 1.0 + idx * 0.3;

      const startZ = -14 - idx * 14;
      rival.assembly.root.position.set(rival.targetX, 0, startZ);
      rival.assembly.root.rotation.y = 0;
      rival.assembly.root.visible = true;
    });

    this.finishArch.position.set(0, 0, -raceDistanceMeters);
    this.finishArch.visible = true;
  }

  stop() {
    this.active = false;
    for (const rival of this.rivals) {
      rival.assembly.root.visible = false;
    }
    if (this.finishArch) {
      this.finishArch.visible = false;
    }
  }

  getPlayerPosition(playerZ) {
    let aheadCount = 0;
    for (const rival of this.rivals) {
      if (rival.assembly.root.position.z < playerZ) {
        aheadCount += 1;
      }
    }
    return aheadCount + 1;
  }

  checkRivalBumps(playerPos) {
    for (const rival of this.rivals) {
      const rx = rival.assembly.root.position.x;
      const rz = rival.assembly.root.position.z;
      if (Math.abs(playerPos.x - rx) < 1.75 && Math.abs(playerPos.z - rz) < 3.9) {
        return rival;
      }
    }
    return null;
  }

  update(playerZ, trafficVehicles, dt) {
    if (!this.active) return;

    for (const rival of this.rivals) {
      const pos = rival.assembly.root.position;
      rival.laneCooldown -= dt;

      // Gentle rubber-banding so race stays competitive and fun
      const gapToPlayer = playerZ - pos.z; // positive = rival is ahead
      let targetSpeed = rival.baseSpeedKmh;
      if (gapToPlayer > 140) {
        targetSpeed -= 22;
      } else if (gapToPlayer < -75) {
        targetSpeed += 38;
      }

      // Check for traffic ahead in same lane and steer around smoothly
      const blockedAhead = trafficVehicles.some(
        (v) =>
          v.laneIndex === rival.laneIndex &&
          pos.z - v.mesh.position.z > 0 &&
          pos.z - v.mesh.position.z < 26
      );

      if (blockedAhead && rival.laneCooldown <= 0) {
        const candidates = [rival.laneIndex - 1, rival.laneIndex + 1].filter(
          (l) => l >= 0 && l < ROAD_CONFIG.laneCount
        );
        const safeLane = candidates.find(
          (l) =>
            !trafficVehicles.some(
              (v) => v.laneIndex === l && Math.abs(v.mesh.position.z - pos.z) < 22
            )
        );
        if (safeLane !== undefined) {
          rival.laneIndex = safeLane;
          rival.targetX = LANE_CENTERS[safeLane];
          rival.laneCooldown = 1.4;
        } else {
          targetSpeed = Math.min(targetSpeed, 85);
        }
      }

      rival.currentSpeedKmh += (targetSpeed - rival.currentSpeedKmh) * (1 - Math.exp(-2.8 * dt));
      const step = (rival.currentSpeedKmh / 3.6) * dt;
      pos.z -= step;

      // Smooth lane change X & subtle yaw
      const dx = rival.targetX - pos.x;
      pos.x += dx * (1 - Math.exp(-5.5 * dt));
      rival.assembly.root.rotation.y = THREE.MathUtils.clamp(-dx * 0.08, -0.14, 0.14);

      // Spin rival wheels
      const wheelDelta = step / rival.assembly.wheelRadius;
      for (const w of rival.assembly.allWheelSpinMeshes) {
        w.rotation.x -= wheelDelta;
      }
    }
  }

  dispose() {
    for (const rival of this.rivals) {
      this.scene.remove(rival.assembly.root);
    }
    this.rivals = [];
    if (this.finishArch) {
      this.scene.remove(this.finishArch);
    }
    if (this.bannerTex) {
      this.bannerTex.dispose();
    }
  }
}
