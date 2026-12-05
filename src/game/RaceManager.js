import * as THREE from 'three';
import { ROAD_CONFIG } from './RoadManager';
import { CAR_CATALOG } from '../garage/carCatalog';
import { buildCarModel } from './CarBuilder';

const LANE_CENTERS = Array.from({ length: ROAD_CONFIG.laneCount }, (_, i) => {
  const half = ROAD_CONFIG.roadWidth / 2;
  return -half + ROAD_CONFIG.laneWidth * (i + 0.5);
});

const RIVAL_PAINTS = ['#2563eb', '#eab308', '#10b981', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4'];

function createCheckeredBannerTexture(labelText = '') {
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
  if (labelText) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(140, 22, 232, 84);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(140, 22, 232, 84);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRivalBadgeTexture(rankNumber, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // Pill background
  ctx.fillStyle = 'rgba(10, 17, 32, 0.92)';
  ctx.beginPath();
  ctx.roundRect(24, 10, 208, 92, 26);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Rank number (#1..#8)
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${rankNumber}`, 128, 58);

  // Downward pointer triangle
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(106, 106);
  ctx.lineTo(150, 106);
  ctx.lineTo(128, 146);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages 7 AI rival racers with floating #1..#8 number badges,
 * simultaneous 8-car starting grid, and 3D Start/Finish checkered arches.
 */
export class RaceManager {
  constructor(scene) {
    this.scene = scene;
    this.rivals = [];
    this.active = false;
    this.raceDistanceMeters = 3000;
    this.startArch = null;
    this.finishArch = null;
    this.rankBadgeTextures = [];

    // Pre-generate #1..#8 textures for zero-allocation rank updates
    for (let r = 1; r <= 8; r += 1) {
      const color = r === 1 ? '#facc15' : r <= 3 ? '#38bdf8' : '#f97316';
      this.rankBadgeTextures.push(createRivalBadgeTexture(r, color));
    }

    this.buildRivals();
    this.buildArches();
  }

  buildRivals() {
    for (let i = 0; i < 7; i += 1) {
      const spec = CAR_CATALOG[(i + 1) % CAR_CATALOG.length];
      const paint = RIVAL_PAINTS[i % RIVAL_PAINTS.length];
      const assembly = buildCarModel(spec, {
        paintColor: paint,
        spoilerStyle: i % 2 === 0 ? 'gt' : 'active',
      });

      const spriteMat = new THREE.SpriteMaterial({
        map: this.rankBadgeTextures[i],
        transparent: true,
        depthTest: false,
      });
      const badgeSprite = new THREE.Sprite(spriteMat);
      badgeSprite.position.set(0, 2.35, 0);
      badgeSprite.scale.set(1.75, 1.1, 1);
      badgeSprite.renderOrder = 10;
      assembly.root.add(badgeSprite);

      assembly.root.visible = false;
      this.scene.add(assembly.root);

      this.rivals.push({
        id: i,
        name: spec.name,
        assembly,
        badgeSprite,
        laneIndex: 0,
        targetX: 0,
        baseSpeedKmh: 162 + i * 8,
        currentSpeedKmh: 0,
        laneCooldown: 0,
        lastDisplayedRank: i + 1,
      });
    }
  }

  createArchMesh(labelText) {
    const arch = new THREE.Group();
    const roadW = ROAD_CONFIG.roadWidth;
    const halfW = roadW / 2;

    const pillarGeo = new THREE.BoxGeometry(0.9, 8.5, 0.9);
    const pillarMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7, roughness: 0.3 });

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(side * (halfW + 0.6), 4.25, 0);
      arch.add(pillar);
    }

    const bannerTex = createCheckeredBannerTexture(labelText);
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(roadW + 2.2, 2.1, 0.6),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    banner.position.set(0, 7.6, 0);
    arch.add(banner);

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(roadW, 2.4),
      new THREE.MeshBasicMaterial({ map: bannerTex })
    );
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.03;
    arch.add(line);

    arch.visible = false;
    this.scene.add(arch);
    return { arch, bannerTex };
  }

  buildArches() {
    const startObj = this.createArchMesh('START');
    this.startArch = startObj.arch;
    this.startTex = startObj.bannerTex;

    const finishObj = this.createArchMesh('FINISH');
    this.finishArch = finishObj.arch;
    this.finishTex = finishObj.bannerTex;
  }

  start(raceDistanceMeters = 3000) {
    this.active = true;
    this.raceDistanceMeters = raceDistanceMeters;

    // Simultaneous 2-row x 4-lane Starting Grid (Player is in Lane 2, Row 2 at z=0)
    const gridSlots = [
      { lane: 0, z: -10 },
      { lane: 1, z: -10 },
      { lane: 2, z: -10 },
      { lane: 3, z: -10 },
      { lane: 0, z: 0 },
      { lane: 1, z: 0 },
      { lane: 3, z: 0 },
    ];

    this.rivals.forEach((rival, idx) => {
      const slot = gridSlots[idx];
      rival.laneIndex = slot.lane;
      rival.targetX = LANE_CENTERS[slot.lane];
      rival.currentSpeedKmh = 0; // Launch together on GO!
      rival.laneCooldown = 1.2 + idx * 0.25;

      rival.assembly.root.position.set(rival.targetX, 0, slot.z);
      rival.assembly.root.rotation.y = 0;
      rival.assembly.root.visible = true;
    });

    this.startArch.position.set(0, 0, -18);
    this.startArch.visible = true;

    this.finishArch.position.set(0, 0, -raceDistanceMeters);
    this.finishArch.visible = true;

    this.updateRankBadges(0);
  }

  stop() {
    this.active = false;
    for (const rival of this.rivals) {
      rival.assembly.root.visible = false;
    }
    if (this.startArch) this.startArch.visible = false;
    if (this.finishArch) this.finishArch.visible = false;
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

  updateRankBadges(playerZ) {
    // Sort all 8 racers by Z (more negative = further ahead = Rank 1)
    const entries = [{ isPlayer: true, z: playerZ }];
    for (const rival of this.rivals) {
      entries.push({ isPlayer: false, rival, z: rival.assembly.root.position.z });
    }
    entries.sort((a, b) => a.z - b.z);

    entries.forEach((entry, idx) => {
      if (entry.isPlayer) return;
      const rank = idx + 1;
      if (entry.rival.lastDisplayedRank !== rank) {
        entry.rival.lastDisplayedRank = rank;
        entry.rival.badgeSprite.material.map = this.rankBadgeTextures[rank - 1];
        entry.rival.badgeSprite.material.needsUpdate = true;
      }
    });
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

      const gapToPlayer = playerZ - pos.z;
      let targetSpeed = rival.baseSpeedKmh;
      if (gapToPlayer > 130) {
        targetSpeed -= 24;
      } else if (gapToPlayer < -70) {
        targetSpeed += 42;
      }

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
          rival.laneCooldown = 1.3;
        } else {
          targetSpeed = Math.min(targetSpeed, 85);
        }
      }

      // Smooth launch acceleration from 0 km/h on GO!
      const accelRate = rival.currentSpeedKmh < targetSpeed ? 1.85 : 2.6;
      rival.currentSpeedKmh += (targetSpeed - rival.currentSpeedKmh) * (1 - Math.exp(-accelRate * dt));
      const step = (rival.currentSpeedKmh / 3.6) * dt;
      pos.z -= step;

      const dx = rival.targetX - pos.x;
      pos.x += dx * (1 - Math.exp(-5.5 * dt));
      rival.assembly.root.rotation.y = THREE.MathUtils.clamp(-dx * 0.08, -0.14, 0.14);

      const wheelDelta = step / rival.assembly.wheelRadius;
      for (const w of rival.assembly.allWheelSpinMeshes) {
        w.rotation.x -= wheelDelta;
      }
    }

    this.updateRankBadges(playerZ);
  }

  dispose() {
    for (const rival of this.rivals) {
      rival.badgeSprite.material.dispose();
      this.scene.remove(rival.assembly.root);
    }
    this.rivals = [];
    for (const tex of this.rankBadgeTextures) tex.dispose();
    if (this.startArch) this.scene.remove(this.startArch);
    if (this.finishArch) this.scene.remove(this.finishArch);
    if (this.startTex) this.startTex.dispose();
    if (this.finishTex) this.finishTex.dispose();
  }
}
