import * as THREE from 'three';
import { TrackSystem } from './TrackSystem';

export const ROAD_CONFIG = {
  laneCount: 4,
  laneWidth: 3.6,
  get roadWidth() {
    return this.laneCount * this.laneWidth;
  },
  segmentLength: 60,
  segmentCount: 8,
};

function createAsphaltTexture(environmentId) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = environmentId === 'bridge' ? '#2c3340' : '#252a34';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 2400; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const shade = 28 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 7})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const lanePx = canvas.width / ROAD_CONFIG.laneCount;
  for (let lane = 0; lane < ROAD_CONFIG.laneCount; lane += 1) {
    const cx = lanePx * (lane + 0.5);
    const grad = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    grad.addColorStop(0, 'rgba(12, 15, 22, 0)');
    grad.addColorStop(0.5, 'rgba(12, 15, 22, 0.25)');
    grad.addColorStop(1, 'rgba(12, 15, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 28, 0, 56, canvas.height);
  }

  ctx.fillStyle = environmentId === 'circuit' ? '#f8fafc' : '#facc15';
  ctx.fillRect(7, 0, 6, canvas.height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(canvas.width - 13, 0, 6, canvas.height);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  const dashCount = 4;
  const dashStep = canvas.height / dashCount;
  const dashLength = dashStep * 0.48;
  for (let lane = 1; lane < ROAD_CONFIG.laneCount; lane += 1) {
    const lineX = lane * lanePx - 2.5;
    for (let d = 0; d < dashCount; d += 1) {
      ctx.fillRect(lineX, d * dashStep + 9, 5, dashLength);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurbTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 64, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChevronTexture(dir) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (dir > 0) {
    ctx.moveTo(42, 26);
    ctx.lineTo(88, 64);
    ctx.lineTo(42, 102);
  } else {
    ctx.moveTo(86, 26);
    ctx.lineTo(40, 64);
    ctx.lineTo(86, 102);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredBannerTexture(labelText = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const sq = 32;
  for (let y = 0; y < canvas.height; y += sq) {
    for (let x = 0; x < canvas.width; x += sq) {
      const dark = (x / sq + y / sq) % 2 === 0;
      ctx.fillStyle = dark ? '#0f172a' : '#f8fafc';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  if (labelText) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(96, 20, 320, 88);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(96, 20, 320, 88);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, 256, 65);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckpointBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, 'rgba(6, 182, 212, 0.25)');
  grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.95)');
  grad.addColorStop(1, 'rgba(6, 182, 212, 0.25)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 12, 512, 104);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 12, 496, 104);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHECKPOINT', 256, 66);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an indexed ribbon BufferGeometry along consecutive track rings.
 */
function buildStripGeometry(rings, getLeftRightFn, uvScaleU = 1, uvScaleV = 0.05, skipQuadFn = null) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < rings.length; i += 1) {
    const r = rings[i];
    const { left, right, up } = getLeftRightFn(r, i);
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    normals.push(up.x, up.y, up.z, up.x, up.y, up.z);
    uvs.push(0, r.s * uvScaleV, uvScaleU, r.s * uvScaleV);
  }

  for (let i = 0; i < rings.length - 1; i += 1) {
    if (skipQuadFn && skipQuadFn(rings[i], rings[i + 1])) continue;
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    indices.push(a, b, d);
    indices.push(a, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Builds the entire 3D spline circuit road, shoulders, curbs, guardrails, bridges,
 * tunnels, checkpoints, turn chevrons, sky clouds, and rich environment props.
 */
export class RoadManager {
  constructor(scene, maxAnisotropy = 4, environmentId = 'coastal', timeOfDay = 'day', trackSystem = null) {
    this.scene = scene;
    this.environmentId = environmentId;
    this.timeOfDay = timeOfDay;
    this.track = trackSystem || new TrackSystem(environmentId);

    this.rootGroup = new THREE.Group();
    this.segments = [this.rootGroup];
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.sharedTextures = [];

    this.roadTexture = createAsphaltTexture(environmentId);
    this.roadTexture.anisotropy = maxAnisotropy;
    this.sharedTextures.push(this.roadTexture);

    this.initMaterials();
    this.buildGroundAndSky();
    this.buildTrackMeshes();
    this.buildStructuresAndScenery();

    this.scene.add(this.rootGroup);
  }

  trackGeo(geo) {
    this.sharedGeometries.push(geo);
    return geo;
  }

  trackMat(mat) {
    this.sharedMaterials.push(mat);
    return mat;
  }

  trackTex(tex) {
    this.sharedTextures.push(tex);
    return tex;
  }

  initMaterials() {
    const isEvening = this.timeOfDay === 'evening';
    this.roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.roadTexture,
        roughness: isEvening ? 0.52 : 0.78,
        metalness: isEvening ? 0.22 : 0.08,
      })
    );

    const curbTex = this.trackTex(createCurbTexture());
    this.curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: curbTex,
        roughness: 0.75,
      })
    );

    this.shoulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: this.environmentId === 'city' ? '#475569' : '#26303d',
        roughness: 0.9,
      })
    );

    this.railMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: this.environmentId === 'bridge' ? '#991b1b' : '#cbd5e1',
        metalness: 0.65,
        roughness: 0.35,
      })
    );

    this.poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.65, roughness: 0.38 })
    );
    this.lampMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: isEvening ? '#fde047' : '#fef9c3' })
    );
    this.buildingMatA = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 }));
    this.buildingMatB = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }));
    this.windowGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: isEvening ? '#fde047' : '#bae6fd' })
    );
    this.treeTrunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 }));
    this.treeCrownMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 }));
    this.palmLeafMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 }));
    this.rockMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 }));
    this.snowMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.85 }));
    this.barnMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.8 }));
    this.steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.3 }));
    this.tunnelWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9, side: THREE.DoubleSide })
    );
    this.waterfallMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: '#bae6fd',
        transparent: true,
        opacity: 0.85,
      })
    );
    this.chevronLeftTex = this.trackTex(createChevronTexture(-1));
    this.chevronRightTex = this.trackTex(createChevronTexture(1));
    this.chevronLeftMat = this.trackMat(new THREE.MeshBasicMaterial({ map: this.chevronLeftTex }));
    this.chevronRightMat = this.trackMat(new THREE.MeshBasicMaterial({ map: this.chevronRightTex }));
  }

  buildGroundAndSky() {
    const isEvening = this.timeOfDay === 'evening';
    const groundColors = {
      city: '#1e293b',
      countryside: '#22543d',
      bridge: isEvening ? '#082f49' : '#0284c7',
      coastal: isEvening ? '#0c4a6e' : '#0369a1',
      mountain: '#2f3d4f',
      circuit: '#1f4d36',
    };

    const groundGeo = this.trackGeo(new THREE.PlaneGeometry(1600, 1600));
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: groundColors[this.environmentId] || '#1e293b',
        roughness: this.environmentId === 'bridge' || this.environmentId === 'coastal' ? 0.32 : 0.94,
        metalness: this.environmentId === 'bridge' || this.environmentId === 'coastal' ? 0.32 : 0.0,
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(100, -5.8, -40);
    ground.receiveShadow = true;
    this.rootGroup.add(ground);

    if (this.environmentId === 'coastal' || this.environmentId === 'mountain' || this.environmentId === 'countryside') {
      const grassPatchGeo = this.trackGeo(new THREE.CircleGeometry(240, 32));
      grassPatchGeo.rotateX(-Math.PI / 2);
      const patchMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: this.environmentId === 'coastal' ? '#d4a359' : '#1b4332',
          roughness: 0.95,
        })
      );
      const patch = new THREE.Mesh(grassPatchGeo, patchMat);
      patch.position.set(125, -5.5, -55);
      this.rootGroup.add(patch);
    }

    const cloudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isEvening ? '#fda4af' : '#f8fafc',
        transparent: true,
        opacity: isEvening ? 0.45 : 0.72,
      })
    );
    const puffGeo = this.trackGeo(new THREE.SphereGeometry(14, 8, 6));
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 290 + (i % 3) * 65;
      const cloud = new THREE.Group();
      for (let p = 0; p < 3; p += 1) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - 1) * 14, p === 1 ? 4 : 0, (p % 2) * 5);
        puff.scale.set(1.4, 0.55, 0.9);
        cloud.add(puff);
      }
      cloud.position.set(100 + Math.cos(angle) * dist, 95 + (i % 4) * 12, -50 + Math.sin(angle) * dist);
      this.rootGroup.add(cloud);
    }
  }

  buildTrackMeshes() {
    const ringCount = 320;
    const rings = [];
    for (let i = 0; i <= ringCount; i += 1) {
      const s = (i / ringCount) * this.track.totalLength;
      const fr = this.track.sampleAt(s);
      rings.push({
        s,
        center: fr.center.clone(),
        right: fr.right.clone(),
        up: fr.up.clone(),
        halfWidth: fr.halfWidth,
        curvature: fr.curvature,
        zone: fr.zone,
      });
    }

    const skipGapQuad = (r0, r1) => Boolean(this.track.getGapAt((r0.s + r1.s) * 0.5));

    const chunkSize = 32;
    for (let start = 0; start < ringCount; start += chunkSize) {
      const end = Math.min(ringCount, start + chunkSize);
      const chunkRings = rings.slice(start, end + 1);
      const sectorGroup = new THREE.Group();

      const roadGeo = this.trackGeo(
        buildStripGeometry(
          chunkRings,
          (r) => ({
            left: r.center.clone().addScaledVector(r.right, -r.halfWidth).addScaledVector(r.up, 0.03),
            right: r.center.clone().addScaledVector(r.right, r.halfWidth).addScaledVector(r.up, 0.03),
            up: r.up,
          }),
          1,
          0.055,
          skipGapQuad
        )
      );
      const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
      roadMesh.receiveShadow = true;
      sectorGroup.add(roadMesh);

      for (const side of [-1, 1]) {
        const curbGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const inner = side < 0 ? -(r.halfWidth + 0.65) : r.halfWidth;
              const outer = side < 0 ? -r.halfWidth : r.halfWidth + 0.65;
              return {
                left: r.center.clone().addScaledVector(r.right, inner).addScaledVector(r.up, 0.025),
                right: r.center.clone().addScaledVector(r.right, outer).addScaledVector(r.up, 0.025),
                up: r.up,
              };
            },
            1,
            0.35,
            skipGapQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(curbGeo, this.curbMat));

        const shoulderGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const inner = side < 0 ? -(r.halfWidth + 2.8) : r.halfWidth + 0.65;
              const outer = side < 0 ? -(r.halfWidth + 0.65) : r.halfWidth + 2.8;
              return {
                left: r.center.clone().addScaledVector(r.right, inner).addScaledVector(r.up, -0.02),
                right: r.center.clone().addScaledVector(r.right, outer).addScaledVector(r.up, -0.02),
                up: r.up,
              };
            },
            1,
            0.05,
            skipGapQuad
          )
        );
        const shoulderMesh = new THREE.Mesh(shoulderGeo, this.shoulderMat);
        shoulderMesh.receiveShadow = true;
        sectorGroup.add(shoulderMesh);

        const railGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const edgeDist = side * (r.halfWidth + 0.85);
              const base = r.center.clone().addScaledVector(r.right, edgeDist);
              const bot = base.clone();
              const top = base.clone().addScaledVector(r.up, 0.72);
              const inward = r.right.clone().multiplyScalar(-side);
              return side < 0
                ? { left: top, right: bot, up: inward }
                : { left: bot, right: top, up: inward };
            },
            1,
            0.2,
            skipGapQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(railGeo, this.railMat));
      }

      this.rootGroup.add(sectorGroup);
    }
  }

  buildStructuresAndScenery() {
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();

    this.buildArchAt(0, 'START / FINISH', false);
    for (const cp of this.track.checkpoints) {
      this.buildArchAt(cp.s, 'CHECKPOINT', true);
    }

    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 6));
    const signGeo = this.trackGeo(new THREE.BoxGeometry(1.75, 1.45, 0.14));
    for (const ts of this.track.turnSigns) {
      const frame = this.track.getWorldTransform(ts.s, 0, 0, tmpPos, tmpQuat);
      const signSide = ts.dir > 0 ? -1 : 1;
      const signGroup = new THREE.Group();
      signGroup.position.copy(frame.center).addScaledVector(frame.right, signSide * (frame.halfWidth + 1.55));
      signGroup.quaternion.copy(tmpQuat);

      const post = new THREE.Mesh(postGeo, this.poleMat);
      post.position.y = 1.5;
      signGroup.add(post);

      const board = new THREE.Mesh(
        signGeo,
        ts.dir > 0 ? this.chevronRightMat : this.chevronLeftMat
      );
      board.position.y = 2.6;
      signGroup.add(board);

      this.rootGroup.add(signGroup);
    }

    const stepM = 28;
    const totalSteps = Math.floor(this.track.totalLength / stepM);
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 6.0, 6));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.12, 0.25));
    const tunnelStripGeo = this.trackGeo(new THREE.BoxGeometry(3.4, 0.15, 3.0));
    const pylonGeo = this.trackGeo(new THREE.BoxGeometry(1.8, 16, 2.2));
    const beamGeo = this.trackGeo(new THREE.BoxGeometry(16, 0.85, 2.2));

    for (let i = 0; i < totalSteps; i += 1) {
      const s = i * stepM;
      if (this.track.getGapAt(s)) continue;
      const frame = this.track.getWorldTransform(s, 0, 0, tmpPos, tmpQuat);
      const propGroup = new THREE.Group();
      propGroup.position.copy(frame.center);
      propGroup.quaternion.copy(tmpQuat);

      if (frame.zone === 'tunnel') {
        const wallH = 6.2;
        const spanW = frame.halfWidth * 2 + 3.2;
        const wallGeo = this.trackGeo(new THREE.BoxGeometry(1.6, wallH, stepM + 1.5));
        for (const side of [-1, 1]) {
          const wall = new THREE.Mesh(wallGeo, this.tunnelWallMat);
          wall.position.set(side * (frame.halfWidth + 1.4), wallH / 2 - 0.1, 0);
          propGroup.add(wall);
        }
        const roof = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spanW, 1.4, stepM + 1.5)),
          this.tunnelWallMat
        );
        roof.position.set(0, wallH + 0.3, 0);
        propGroup.add(roof);

        const strip = new THREE.Mesh(tunnelStripGeo, this.lampMat);
        strip.position.set(0, wallH - 0.45, 0);
        propGroup.add(strip);
      } else if (frame.zone === 'bridge') {
        const nearGap = this.track.getGapAt(s + stepM * 0.45) || this.track.getGapAt(s - stepM * 0.45);
        if (!nearGap) {
          const deck = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(frame.halfWidth * 2 + 2.8, 0.75, stepM + 1.2)),
            this.poleMat
          );
          deck.position.set(0, -0.45, 0);
          propGroup.add(deck);
        }

        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const pier = new THREE.Mesh(pylonGeo, this.rockMat);
            pier.position.set(side * (frame.halfWidth + 0.6), -8.2, 0);
            propGroup.add(pier);
          }
          if (i % 4 === 0) {
            for (const side of [-1, 1]) {
              const tower = new THREE.Mesh(
                this.trackGeo(new THREE.BoxGeometry(0.95, 19, 1.2)),
                this.steelMat
              );
              tower.position.set(side * (frame.halfWidth + 1.5), 9.0, 0);
              propGroup.add(tower);
            }
            const cross = new THREE.Mesh(beamGeo, this.steelMat);
            cross.position.set(0, 17.5, 0);
            propGroup.add(cross);
          }
        }
      } else if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const pole = new THREE.Mesh(poleGeo, this.poleMat);
          pole.position.set(side * (frame.halfWidth + 2.0), 3.0, 0);
          propGroup.add(pole);

          const lamp = new THREE.Mesh(lampGeo, this.lampMat);
          lamp.position.set(side * (frame.halfWidth + 1.2), 5.95, 0);
          propGroup.add(lamp);
        }
      }

      if (frame.zone !== 'tunnel') {
        this.addEnvironmentProp(propGroup, i, frame.halfWidth);
      }

      this.rootGroup.add(propGroup);
    }

    if (this.environmentId === 'coastal') {
      const lh = new THREE.Group();
      const base = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(2.2, 3.2, 18, 10)),
        this.snowMat
      );
      base.position.y = 9;
      lh.add(base);
      const band = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(2.45, 2.7, 5, 10)),
        this.barnMat
      );
      band.position.y = 10;
      lh.add(band);
      const lantern = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(1.8, 1.8, 3.0, 10)),
        this.lampMat
      );
      lantern.position.y = 19.5;
      lh.add(lantern);
      lh.position.set(220, 4, 240);
      this.rootGroup.add(lh);
    }
  }

  addEnvironmentProp(group, idx, halfWidth) {
    const env = this.environmentId;
    const side = idx % 2 === 0 ? -1 : 1;
    const clearX = halfWidth + 9 + (idx % 4) * 3.5;

    if (env === 'city') {
      const h = 16 + ((idx * 17) % 28);
      const w = 9 + (idx % 4) * 2;
      const bldg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, h, 12)),
        idx % 2 === 0 ? this.buildingMatA : this.buildingMatB
      );
      bldg.position.set(side * (clearX + w * 0.4), h * 0.48 - 1.5, 0);
      group.add(bldg);

      const win = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.3, h * 0.68, 8.5)),
        this.windowGlowMat
      );
      win.position.set(side * (clearX - 0.5), h * 0.5 - 1.5, 0);
      group.add(win);
    } else if (env === 'coastal') {
      const palmTrunk = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, 5.5, 6)),
        this.treeTrunkMat
      );
      palmTrunk.position.set(side * (halfWidth + 4.5), 2.7, 0);
      palmTrunk.rotation.z = side * -0.14;
      group.add(palmTrunk);

      const fronds = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(2.3, 1.3, 6)),
        this.palmLeafMat
      );
      fronds.position.set(side * (halfWidth + 4.5) + side * 0.45, 5.5, 0);
      group.add(fronds);

      if (idx % 3 === 0) {
        const cliffH = 14 + (idx % 12);
        const cliff = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(9, cliffH, 5)),
          this.rockMat
        );
        cliff.position.set(-(halfWidth + 14), cliffH * 0.42 - 1.5, 0);
        group.add(cliff);

        if (idx % 9 === 0) {
          const fall = new THREE.Mesh(
            this.trackGeo(new THREE.PlaneGeometry(3.2, cliffH * 0.8)),
            this.waterfallMat
          );
          fall.position.set(-(halfWidth + 8.5), cliffH * 0.38 - 1.0, 0);
          fall.rotation.y = Math.PI / 2;
          group.add(fall);
        }
      }
    } else if (env === 'mountain') {
      for (const s of [-1, 1]) {
        const h = 16 + ((idx * 13 + (s > 0 ? 7 : 3)) % 22);
        const peak = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(11, h, 5)),
          this.rockMat
        );
        peak.position.set(s * (halfWidth + 13), h * 0.42 - 2.0, 0);
        group.add(peak);

        if (h > 26) {
          const cap = new THREE.Mesh(
            this.trackGeo(new THREE.ConeGeometry(5, h * 0.35, 5)),
            this.snowMat
          );
          cap.position.set(s * (halfWidth + 13), h * 0.72 - 2.0, 0);
          group.add(cap);
        }
      }
    } else if (env === 'countryside') {
      for (const s of [-1, 1]) {
        const trunk = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 6)),
          this.treeTrunkMat
        );
        trunk.position.set(s * (halfWidth + 6.5 + (idx % 5) * 2), 1.0, 0);
        group.add(trunk);

        const crown = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(1.9, 4.6, 6)),
          this.treeCrownMat
        );
        crown.position.set(s * (halfWidth + 6.5 + (idx % 5) * 2), 4.0, 0);
        group.add(crown);
      }

      if (idx % 6 === 2) {
        const barn = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(7.5, 4.2, 9.5)),
          this.barnMat
        );
        barn.position.set(side * (halfWidth + 17), 2.0, 0);
        group.add(barn);
      }
    } else if (env === 'circuit') {
      if (idx % 4 === 1) {
        const stand = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(7, 5.5, 18)),
          this.buildingMatA
        );
        stand.position.set(side * (halfWidth + 9), 2.6, 0);
        group.add(stand);

        const canopy = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(8, 0.5, 18.5)),
          this.steelMat
        );
        canopy.position.set(side * (halfWidth + 8.5), 6.2, 0);
        group.add(canopy);
      }
    }
  }

  buildArchAt(s, labelText, isCheckpoint) {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const frame = this.track.getWorldTransform(s, 0, 0, pos, quat);
    const roadW = frame.halfWidth * 2;

    const arch = new THREE.Group();
    arch.position.copy(pos);
    arch.quaternion.copy(quat);

    const pillarMat = isCheckpoint
      ? this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#22d3ee',
            transparent: true,
            opacity: 0.78,
          })
        )
      : this.poleMat;

    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.65, 7.6, 0.65));
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(side * (frame.halfWidth + 0.5), 3.8, 0);
      arch.add(p);
    }

    const tex = this.trackTex(
      isCheckpoint ? createCheckpointBannerTexture() : createCheckeredBannerTexture(labelText)
    );
    const bannerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: isCheckpoint,
        opacity: isCheckpoint ? 0.92 : 1.0,
      })
    );
    const banner = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(roadW + 1.8, 1.85, 0.45)),
      bannerMat
    );
    banner.position.set(0, 6.9, 0);
    arch.add(banner);

    if (!isCheckpoint) {
      const strip = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(roadW, 2.4)),
        this.trackMat(new THREE.MeshBasicMaterial({ map: tex }))
      );
      strip.rotation.x = -Math.PI / 2;
      strip.position.y = 0.05;
      arch.add(strip);
    }

    this.rootGroup.add(arch);
  }

  update() {
    // Static closed-loop 3D spline road built upfront
  }

  dispose() {
    this.scene.remove(this.rootGroup);
    for (const geo of this.sharedGeometries) geo.dispose();
    for (const mat of this.sharedMaterials) mat.dispose();
    for (const tex of this.sharedTextures) tex.dispose();
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.sharedTextures = [];
  }
}
