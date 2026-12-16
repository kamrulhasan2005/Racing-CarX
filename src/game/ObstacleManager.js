import * as THREE from 'three';

function createStripedTexture(colorA, colorB) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = colorB;
  for (let x = -64; x < 160; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x - 14, 64);
    ctx.lineTo(x - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Strategic, fair circuit obstacle manager:
 * road barriers, knockable traffic cones, construction sawhorses, oil spills, and fallen crates.
 */
export class ObstacleManager {
  constructor(scene) {
    this.scene = scene;
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.obstacles = [];
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.sharedTextures = [];

    this.initAssets();
  }

  trackGeo(geo) {
    this.sharedGeometries.push(geo);
    return geo;
  }

  trackMat(mat) {
    this.sharedMaterials.push(mat);
    return mat;
  }

  initAssets() {
    const hazardTex = createStripedTexture('#facc15', '#111827');
    const barrierTex = createStripedTexture('#ef4444', '#f8fafc');
    this.sharedTextures.push(hazardTex, barrierTex);

    this.coneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 }));
    this.coneStripeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
    this.coneBaseMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.8 }));

    this.constructionMat = this.trackMat(new THREE.MeshBasicMaterial({ map: hazardTex }));
    this.roadblockMat = this.trackMat(new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.7 }));
    this.concreteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 }));
    this.crateMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.88 }));
    this.containerMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#0369a1', metalness: 0.35, roughness: 0.6 }));
    this.oilMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#090d16',
        metalness: 0.9,
        roughness: 0.12,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.beaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#fbbf24' }));

    this.coneBodyGeo = this.trackGeo(new THREE.ConeGeometry(0.28, 0.78, 10));
    this.coneBandGeo = this.trackGeo(new THREE.CylinderGeometry(0.15, 0.21, 0.18, 10));
    this.coneBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.62, 0.08, 0.62));

    this.constrBoardGeo = this.trackGeo(new THREE.BoxGeometry(2.35, 0.55, 0.18));
    this.constrLegGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 1.0, 0.7));
    this.beaconGeo = this.trackGeo(new THREE.SphereGeometry(0.12, 8, 8));

    this.roadblockGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 0.95, 0.75));
    this.crateGeo = this.trackGeo(new THREE.BoxGeometry(1.35, 1.15, 1.35));
    this.containerGeo = this.trackGeo(new THREE.BoxGeometry(2.45, 2.35, 5.4));
    this.oilGeo = this.trackGeo(new THREE.CircleGeometry(1.55, 16));
    this.oilGeo.rotateX(-Math.PI / 2);
  }

  createObstacleMesh(type) {
    const group = new THREE.Group();
    if (type === 'cone') {
      const base = new THREE.Mesh(this.coneBaseGeo, this.coneBaseMat);
      base.position.y = 0.04;
      group.add(base);
      const body = new THREE.Mesh(this.coneBodyGeo, this.coneMat);
      body.position.y = 0.43;
      body.castShadow = true;
      group.add(body);
      const band = new THREE.Mesh(this.coneBandGeo, this.coneStripeMat);
      band.position.y = 0.52;
      group.add(band);
    } else if (type === 'construction') {
      const board = new THREE.Mesh(this.constrBoardGeo, this.constructionMat);
      board.position.y = 0.78;
      board.castShadow = true;
      group.add(board);
      for (const sx of [-0.95, 0.95]) {
        const leg = new THREE.Mesh(this.constrLegGeo, this.concreteMat);
        leg.position.set(sx, 0.5, 0);
        group.add(leg);
      }
      const light = new THREE.Mesh(this.beaconGeo, this.beaconMat);
      light.position.set(0, 1.15, 0);
      group.add(light);
    } else if (type === 'roadblock') {
      const block = new THREE.Mesh(this.roadblockGeo, this.roadblockMat);
      block.position.y = 0.48;
      block.castShadow = true;
      group.add(block);
    } else if (type === 'crate') {
      const crate = new THREE.Mesh(this.crateGeo, this.crateMat);
      crate.position.y = 0.58;
      crate.castShadow = true;
      group.add(crate);
    } else if (type === 'container') {
      const box = new THREE.Mesh(this.containerGeo, this.containerMat);
      box.position.y = 1.18;
      box.castShadow = true;
      group.add(box);
    } else if (type === 'oil') {
      const puddle = new THREE.Mesh(this.oilGeo, this.oilMat);
      puddle.position.y = 0.06;
      puddle.scale.set(1.0, 1, 1.45);
      group.add(puddle);
    }
    return group;
  }

  populateForTrack(trackSystem, gameMode = 'race', rampManager = null) {
    this.clearObstacles();
    if (!trackSystem || gameMode === 'freedrive') return;

    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const spacing = gameMode === 'race' ? 92 : 115;

    for (const seg of Object.values(trackSystem.segments)) {
      let index = 0;
      const startS = seg.id === 'main' ? 145 : 70;
      const endS = seg.totalLength - (seg.id === 'main' ? 95 : 55);

      for (let s = startS; s < endS; s += spacing) {
        if (
          seg.id === 'main' &&
          (trackSystem.getGapAt(s, 'main') ||
            trackSystem.getGapAt(s + 14, 'main') ||
            trackSystem.getGapAt(s - 18, 'main'))
        ) {
          continue;
        }
        if (
          rampManager &&
          rampManager
            .getRamps(seg.id)
            .some((r) => Math.abs(trackSystem.signedDeltaS(r.sStart, s, seg.id)) < r.length + 14)
        ) {
          continue;
        }
        const branches = trackSystem.getBranches ? trackSystem.getBranches() : [];
        if (seg.id === 'main') {
          const nearAnyForkOrMerge = branches.some(
            (br) =>
              Math.abs(trackSystem.signedDeltaS(br.splitS, s, 'main')) < 46 ||
              Math.abs(trackSystem.signedDeltaS(br.mergeS, s, 'main')) < 46
          );
          if (nearAnyForkOrMerge) continue;
        } else if (!seg.isLoop && (s < 46 || s > seg.totalLength - 46)) {
          continue;
        }
        const frame = trackSystem.getWorldTransform(s, 0, 0, tmpPos, tmpQuat, seg.id);
        const maxOffset = Math.max(1.5, frame.halfWidth - 2.1);

        const isSharp = Math.abs(frame.curvature) > 0.012;
        const sideSign = index % 2 === 0 ? 1 : -1;

        if (isSharp) {
          const outerLat = (frame.curvature > 0 ? -1 : 1) * (frame.halfWidth - 1.6);
          this.spawnObstacle('cone', s, outerLat, trackSystem, seg.id);
          this.spawnObstacle('cone', s + 4.5, outerLat * 0.92, trackSystem, seg.id);
          if (index % 3 === 0) {
            this.spawnObstacle('oil', s + 16, sideSign * maxOffset * 0.45, trackSystem, seg.id);
          }
        } else if (frame.zone === 'narrow' || frame.zone === 'bridge' || frame.zone === 'overpass') {
          const lat = sideSign * (frame.halfWidth - 1.75);
          this.spawnObstacle(index % 2 === 0 ? 'construction' : 'cone', s, lat, trackSystem, seg.id);
        } else {
          const roll = index % 6;
          if (roll === 0) {
            const lat = sideSign * (maxOffset * 0.65);
            this.spawnObstacle('construction', s, lat, trackSystem, seg.id);
            this.spawnObstacle('cone', s - 3.5, lat - sideSign * 1.1, trackSystem, seg.id);
          } else if (roll === 1) {
            this.spawnObstacle('oil', s, sideSign * (maxOffset * 0.35), trackSystem, seg.id);
          } else if (roll === 2) {
            this.spawnObstacle('roadblock', s, sideSign * (maxOffset * 0.68), trackSystem, seg.id);
          } else if (roll === 3) {
            this.spawnObstacle('crate', s, sideSign * (maxOffset * 0.5), trackSystem, seg.id);
          } else if (roll === 4 && seg.id === 'main') {
            this.spawnObstacle('container', s, sideSign * (maxOffset * 0.72), trackSystem, seg.id);
          } else {
            const baseLat = sideSign * (maxOffset * 0.6);
            this.spawnObstacle('cone', s, baseLat, trackSystem, seg.id);
            this.spawnObstacle('cone', s + 5, baseLat - sideSign * 0.6, trackSystem, seg.id);
          }
        }

        index += 1;
      }
    }
  }

  spawnObstacle(type, s, lateralOffset, trackSystem, segmentId = 'main') {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const wrappedS = trackSystem.wrapS(s, segmentId);
    trackSystem.getWorldTransform(wrappedS, lateralOffset, 0, pos, quat, segmentId);

    const mesh = this.createObstacleMesh(type);
    mesh.position.copy(pos);
    mesh.quaternion.copy(quat);
    this.rootGroup.add(mesh);

    const sizes = {
      cone: { halfW: 0.42, halfL: 0.42 },
      construction: { halfW: 1.15, halfL: 0.45 },
      roadblock: { halfW: 1.32, halfL: 0.55 },
      crate: { halfW: 0.72, halfL: 0.72 },
      container: { halfW: 1.25, halfL: 2.7 },
      oil: { halfW: 1.45, halfL: 2.0 },
    };

    this.obstacles.push({
      segmentId,
      type,
      s: wrappedS,
      lateralOffset,
      basePos: pos.clone(),
      baseQuat: quat.clone(),
      mesh,
      halfW: sizes[type].halfW,
      halfL: sizes[type].halfL,
      hitCooldown: 0,
      knocked: false,
      vx: 0,
      vy: 0,
      vz: 0,
      spinX: 0,
      spinZ: 0,
      hideTimer: 0,
    });
  }

  knockObstacle(obs, forwardDir, rightDir, impactSide, speedMs) {
    obs.knocked = true;
    obs.hideTimer = 1.6;
    const kick = Math.max(8, speedMs * 0.45);
    obs.vx = forwardDir.x * kick + rightDir.x * impactSide * 5;
    obs.vy = 4.5 + Math.random() * 4.5;
    obs.vz = forwardDir.z * kick + rightDir.z * impactSide * 5;
    obs.spinX = (Math.random() - 0.5) * 14;
    obs.spinZ = (Math.random() - 0.5) * 14;
  }

  reset() {
    for (const obs of this.obstacles) {
      obs.knocked = false;
      obs.hitCooldown = 0;
      obs.hideTimer = 0;
      obs.mesh.position.copy(obs.basePos);
      obs.mesh.quaternion.copy(obs.baseQuat);
      obs.mesh.visible = true;
    }
  }

  clearObstacles() {
    for (const obs of this.obstacles) {
      this.rootGroup.remove(obs.mesh);
    }
    this.obstacles = [];
  }

  getActiveObstacles() {
    return this.obstacles;
  }

  update(dt) {
    for (const obs of this.obstacles) {
      if (obs.hitCooldown > 0) {
        obs.hitCooldown = Math.max(0, obs.hitCooldown - dt);
      }
      if (obs.knocked && obs.mesh.visible) {
        obs.hideTimer -= dt;
        obs.mesh.position.x += obs.vx * dt;
        obs.mesh.position.y += obs.vy * dt;
        obs.mesh.position.z += obs.vz * dt;
        obs.vy -= 18 * dt;
        obs.mesh.rotation.x += obs.spinX * dt;
        obs.mesh.rotation.z += obs.spinZ * dt;
        if (obs.hideTimer <= 0) {
          obs.mesh.visible = false;
        }
      }
    }
  }

  dispose() {
    this.clearObstacles();
    this.scene.remove(this.rootGroup);
    for (const geo of this.sharedGeometries) geo.dispose();
    for (const mat of this.sharedMaterials) mat.dispose();
    for (const tex of this.sharedTextures) tex.dispose();
  }
}
