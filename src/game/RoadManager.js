import * as THREE from 'three';
import { TrackSystem, TUNNEL_ROOF_Y } from './TrackSystem';
import { createPlanarReflector, getCarPBRTextures, getWorldPBRTextures } from './pbrTextures';

export const ROAD_CONFIG = {
  laneCount: 4,
  laneWidth: 3.7,
  get roadWidth() {
    return this.laneCount * this.laneWidth;
  },
  segmentLength: 60,
  segmentCount: 8,
};

function createAsphaltTexture(environmentId) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = environmentId === 'bridge' ? '#262d38' : environmentId === 'circuit' ? '#232832' : '#20252f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle tonal asphalt aggregate patches
  for (let i = 0; i < 42; i += 1) {
    const px = ((i * 197) % 980);
    const py = ((i * 313) % 980);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(px, py, 64 + (i % 5) * 18, 88 + (i % 4) * 22);
  }

  // Fine stone aggregate grain
  for (let i = 0; i < 8500; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const shade = 24 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Twin realistic tire-wear tracks inside each of the 4 lanes
  const lanePx = canvas.width / ROAD_CONFIG.laneCount;
  for (let lane = 0; lane < ROAD_CONFIG.laneCount; lane += 1) {
    const cx = lanePx * (lane + 0.5);
    for (const tireOff of [-lanePx * 0.2, lanePx * 0.2]) {
      const grad = ctx.createLinearGradient(cx + tireOff - 22, 0, cx + tireOff + 22, 0);
      grad.addColorStop(0, 'rgba(8, 10, 16, 0)');
      grad.addColorStop(0.5, 'rgba(8, 10, 16, 0.28)');
      grad.addColorStop(1, 'rgba(8, 10, 16, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx + tireOff - 22, 0, 44, canvas.height);
    }
  }

  // Bitumen tar seam joints
  ctx.fillStyle = 'rgba(10, 12, 16, 0.45)';
  ctx.fillRect(0, 256, canvas.width, 3);
  ctx.fillRect(0, 768, canvas.width, 3);
  ctx.fillRect(canvas.width * 0.5 - 1, 0, 2, canvas.height);

  // Crisp outer highway edge lines
  ctx.fillStyle = environmentId === 'circuit' ? '#f8fafc' : '#facc15';
  ctx.fillRect(14, 0, 10, canvas.height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(canvas.width - 24, 0, 10, canvas.height);

  // Double-yellow highway center median between left 2 & right 2 lanes (or dashed on Pro GP Circuit)
  const centerX = canvas.width * 0.5;
  if (environmentId === 'circuit') {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
    for (let d = 0; d < 4; d += 1) {
      ctx.fillRect(centerX - 5, d * 256 + 22, 10, 128);
    }
  } else {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(centerX - 11, 0, 8, canvas.height);
    ctx.fillRect(centerX + 3, 0, 8, canvas.height);
  }

  // Inner dashed white lane dividers (lane 0|1 and lane 2|3)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  const dashCount = 4;
  const dashStep = canvas.height / dashCount;
  const dashLength = dashStep * 0.46;
  for (const lane of [1, 3]) {
    const lineX = lane * lanePx - 4;
    for (let d = 0; d < dashCount; d += 1) {
      ctx.fillRect(lineX, d * dashStep + 18, 8, dashLength);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAsphaltBumpTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i += 1) {
    const v = 90 + Math.floor(Math.random() * 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createConcreteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i += 1) {
    const s = 88 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgb(${s},${s + 3},${s + 8})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.fillRect(0, 126, 256, 4);
  ctx.fillRect(126, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBarrierTexture(accentHex = '#ef4444') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  // Concrete lower Jersey base + steel corrugated W-beam upper rail
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 64, 256, 64);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 24, 256, 12);
  ctx.fillRect(0, 56, 256, 8);
  // Highway safety cat-eye reflectors
  ctx.fillStyle = accentHex;
  ctx.fillRect(28, 12, 22, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(156, 12, 22, 10);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingFacadeTexture(isEvening) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = isEvening ? '#0f172a' : '#1e293b';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 6;
  const rows = 18;
  const cw = 256 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const lit = ((r * 7 + c * 13) % 5) !== 0;
      if (isEvening) {
        ctx.fillStyle = lit
          ? (r + c) % 3 === 0
            ? '#fde68a'
            : '#bae6fd'
          : '#1e293b';
      } else {
        ctx.fillStyle = lit ? '#7dd3fc' : '#334155';
      }
      ctx.fillRect(c * cw + 5, r * rh + 5, cw - 10, rh - 10);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDomeTexture(environmentId, timeOfDay) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const isEvening = timeOfDay === 'evening';
  const grad = ctx.createLinearGradient(0, 0, 0, 256);

  if (isEvening) {
    grad.addColorStop(0, '#090d26');
    grad.addColorStop(0.32, '#312e81');
    grad.addColorStop(0.54, environmentId === 'coastal' ? '#be123c' : '#c2410c');
    grad.addColorStop(0.68, '#fb923c');
    grad.addColorStop(1, '#1e293b');
  } else {
    grad.addColorStop(0, '#0369a1');
    grad.addColorStop(0.35, '#38bdf8');
    grad.addColorStop(0.58, '#bae6fd');
    grad.addColorStop(0.72, '#e0f2fe');
    grad.addColorStop(1, '#94a3b8');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTerrainTexture(environmentId, isEvening) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const isWater = environmentId === 'bridge' || environmentId === 'coastal';

  if (isWater) {
    ctx.fillStyle = isEvening ? '#082f49' : '#0369a1';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 8) {
      ctx.fillStyle = (y / 8) % 2 === 0 ? 'rgba(186,230,253,0.08)' : 'rgba(2,132,199,0.12)';
      ctx.fillRect(((y * 13) % 90), y, 380, 3);
    }
  } else if (environmentId === 'city') {
    ctx.fillStyle = '#182234';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.strokeRect(i, 0, 64, 512);
      ctx.strokeRect(0, i, 512, 64);
    }
  } else {
    ctx.fillStyle = environmentId === 'mountain' ? '#2c3d35' : '#1b4332';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 3600; i += 1) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(74, 222, 128, 0.14)' : 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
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

function createForkSignTexture(leftLabel, rightLabel) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.beginPath();
  ctx.moveTo(256, 10);
  ctx.lineTo(256, 118);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`↖ ${leftLabel}`, 128, 64);
  ctx.fillText(`${rightLabel} ↗`, 384, 64);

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
 * Multi-Level 3D Road & Environment Builder:
 * Renders all track segments ('main' + 'upper_branch'), concrete overpasses & piers,
 * suspension bridges, illuminated tunnels (with drivable roof top!), highway fork gantries,
 * checkpoints, chevron warnings, sky clouds, and city/mountain/coastal landmarks.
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
    this.waterReflector = null;
    this.roadReflector = null;
    this.reflectorsQuality = 'high';
    this.weather = 'clear';
    this._reflPos = new THREE.Vector3();
    this._reflQuat = new THREE.Quaternion();
    this._reflMat = new THREE.Matrix4();

    this.initMaterials();
    this.buildGroundAndSky();
    this.buildAllSegmentMeshes();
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
    const wpbr = getWorldPBRTextures();
    const cpbr = getCarPBRTextures();
    this.roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.roadTexture,
        normalMap: wpbr.asphaltNormalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: wpbr.asphaltRoughnessMap,
        roughness: isEvening ? 0.62 : 0.92,
        metalness: isEvening ? 0.28 : 0.08,
        envMapIntensity: isEvening ? 1.35 : 0.95,
      })
    );

    const curbTex = this.trackTex(createCurbTexture());
    this.curbMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: curbTex,
        normalMap: wpbr.concreteNormalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.78,
      })
    );

    this.shoulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: this.environmentId === 'city' ? '#334155' : '#26303d',
        normalMap: wpbr.asphaltNormalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.9,
      })
    );

    const barrierTex = this.trackTex(createBarrierTexture(this.environmentId === 'circuit' ? '#ef4444' : '#f59e0b'));
    this.railMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: barrierTex,
        normalMap: wpbr.barrierNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: wpbr.barrierRoughnessMap,
        color: this.environmentId === 'bridge' ? '#fca5a5' : '#ffffff',
        metalness: 0.6,
        roughness: 0.9,
      })
    );

    const concreteTex = this.trackTex(createConcreteTexture());
    this.concreteMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: concreteTex,
        normalMap: wpbr.concreteNormalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: wpbr.concreteRoughnessMap,
        color: '#94a3b8',
        roughness: 0.95,
        metalness: 0.1,
      })
    );
    this.poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#475569',
        normalMap: cpbr.metalNormalMap,
        roughnessMap: cpbr.metalRoughnessMap,
        metalness: 0.78,
        roughness: 0.85,
      })
    );
    this.lampMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isEvening ? new THREE.Color(2.5, 2.0, 0.85) : new THREE.Color(1.35, 1.25, 0.95),
        toneMapped: false,
      })
    );
    this.beaconMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.8, 0.2, 0.2),
        toneMapped: false,
      })
    );
    const facadeTex = this.trackTex(createBuildingFacadeTexture(isEvening));
    this.buildingMatA = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: facadeTex,
        roughnessMap: wpbr.facadeRoughnessMap,
        color: '#cbd5e1',
        roughness: 0.95,
        metalness: 0.58,
        envMapIntensity: 1.35,
      })
    );
    this.buildingMatB = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: facadeTex,
        roughnessMap: wpbr.facadeRoughnessMap,
        color: '#94a3b8',
        roughness: 0.95,
        metalness: 0.65,
        envMapIntensity: 1.35,
      })
    );
    this.windowGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isEvening ? new THREE.Color(1.75, 1.45, 0.55) : new THREE.Color(0.75, 0.9, 1.0),
        toneMapped: !isEvening,
      })
    );
    this.treeTrunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.92 }));
    this.treeCrownMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 }));
    this.treeCrownDarkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.88 }));
    this.palmLeafMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.72 }));
    this.rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#475569',
        normalMap: wpbr.terrainNormalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.94,
        flatShading: true,
      })
    );
    this.snowMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.82 }));
    this.barnMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.8 }));
    this.steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        normalMap: cpbr.metalNormalMap,
        roughnessMap: cpbr.metalRoughnessMap,
        metalness: 0.84,
        roughness: 0.85,
        envMapIntensity: 1.3,
      })
    );
    this.cableMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        normalMap: cpbr.metalNormalMap,
        metalness: 0.88,
        roughness: 0.25,
      })
    );
    this.tunnelWallMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: concreteTex,
        normalMap: wpbr.concreteNormalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: wpbr.concreteRoughnessMap,
        color: '#334155',
        roughness: 0.95,
        side: THREE.DoubleSide,
      })
    );
    this.waterfallMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.85 })
    );
    this.chevronLeftTex = this.trackTex(createChevronTexture(-1));
    this.chevronRightTex = this.trackTex(createChevronTexture(1));
    this.chevronLeftMat = this.trackMat(new THREE.MeshBasicMaterial({ map: this.chevronLeftTex }));
    this.chevronRightMat = this.trackMat(new THREE.MeshBasicMaterial({ map: this.chevronRightTex }));
  }

  buildGroundAndSky() {
    const isEvening = this.timeOfDay === 'evening';
    const skyTex = this.trackTex(createSkyDomeTexture(this.environmentId, this.timeOfDay));
    const skyDome = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(2200, 32, 20)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }))
    );
    skyDome.position.set(250, 0, -90);
    this.rootGroup.add(skyDome);

    // Sun / Sunset disc + atmospheric corona glow
    const sunPos = new THREE.Vector3(950, isEvening ? 190 : 520, -980);
    const sunDisc = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(68, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: isEvening ? '#fb923c' : '#fef9c3',
          fog: false,
        })
      )
    );
    sunDisc.position.copy(sunPos);
    sunDisc.lookAt(250, 0, -90);
    this.rootGroup.add(sunDisc);

    const sunHalo = new THREE.Mesh(
      this.trackGeo(new THREE.CircleGeometry(155, 24)),
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: isEvening ? '#f43f5e' : '#bae6fd',
          transparent: true,
          opacity: isEvening ? 0.24 : 0.18,
          fog: false,
        })
      )
    );
    sunHalo.position.copy(sunPos).add(new THREE.Vector3(-4, 0, 4));
    sunHalo.lookAt(250, 0, -90);
    this.rootGroup.add(sunHalo);

    const wpbr = getWorldPBRTextures();
    const isWater = this.environmentId === 'bridge' || this.environmentId === 'coastal';
    const terrainTex = this.trackTex(createTerrainTexture(this.environmentId, isEvening));
    this.waterTexture = isWater ? terrainTex : null;
    this.waterNormalTexture = isWater ? wpbr.waterNormalMap : null;
    this.beaconPulseTime = 0;
    const groundGeo = this.trackGeo(new THREE.PlaneGeometry(4600, 4600));
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: terrainTex,
        normalMap: isWater ? wpbr.waterNormalMap : wpbr.terrainNormalMap,
        normalScale: isWater ? new THREE.Vector2(0.85, 0.85) : new THREE.Vector2(0.45, 0.45),
        roughnessMap: isWater ? wpbr.waterRoughnessMap : wpbr.terrainRoughnessMap,
        roughness: isWater ? 0.85 : 0.98,
        metalness: isWater ? 0.52 : 0.04,
        envMapIntensity: isWater ? 1.55 : 0.7,
      })
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(250, -6.2, -90);
    ground.receiveShadow = true;
    this.rootGroup.add(ground);

    // Real-time Ocean Bay Planar Reflector on Coastal & Suspension Bridge maps
    if (isWater) {
      this.waterReflector = createPlanarReflector({
        geometry: new THREE.PlaneGeometry(1800, 1800),
        color: isEvening ? '#94a3b8' : '#7dd3fc',
        textureSize: 384,
        opacity: isEvening ? 0.5 : 0.4,
        clipBias: 0.004,
      });
      this.waterReflector.rotation.x = -Math.PI / 2;
      this.waterReflector.position.set(250, -6.16, -90);
      this.rootGroup.add(this.waterReflector);
    }

    // Dynamic Local Wet-Road Planar Reflector Strip gliding smoothly ahead of the player car
    this.roadReflector = createPlanarReflector({
      geometry: new THREE.PlaneGeometry(12.8, 34),
      color: isEvening ? '#cbd5e1' : '#bae6fd',
      textureSize: 384,
      opacity: isEvening ? 0.34 : 0.16,
      edgeFade: true,
      clipBias: 0.003,
    });
    this.roadReflector.rotation.x = -Math.PI / 2;
    this.roadReflector.position.set(0, 0.04, 80);
    this.rootGroup.add(this.roadReflector);

    // Height-Stratified Volumetric Ground Mist Layers (FBM animated drifting fog below elevated overbridges)
    this.volumetricFogGroup = new THREE.Group();
    this.volumetricMistUniforms = {
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color(isEvening ? '#fb923c' : '#e0f2fe') },
      uTintColor: { value: new THREE.Color(isEvening ? '#6d28d9' : '#7dd3fc') },
      uOpacity: { value: isEvening ? 0.24 : 0.16 },
    };
    const makeMistMat = (opacityScale = 1.0) =>
      this.trackMat(
        new THREE.ShaderMaterial({
          uniforms: {
            uTime: this.volumetricMistUniforms.uTime,
            uFogColor: this.volumetricMistUniforms.uFogColor,
            uTintColor: this.volumetricMistUniforms.uTintColor,
            uOpacity: { value: this.volumetricMistUniforms.uOpacity.value * opacityScale },
          },
          vertexShader: /* glsl */ `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform vec3 uFogColor;
            uniform vec3 uTintColor;
            uniform float uOpacity;
            varying vec2 vUv;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
                f.y
              );
            }
            float fbm(vec2 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 3; i++) {
                v += a * noise(p);
                p *= 2.05;
                a *= 0.5;
              }
              return v;
            }
            void main() {
              vec2 centered = (vUv - 0.5) * 2.0;
              float radial = smoothstep(1.0, 0.18, length(centered));
              float n1 = fbm(vUv * 7.5 + vec2(uTime * 0.025, uTime * 0.015));
              float n2 = fbm(vUv * 12.0 - vec2(uTime * 0.018, -uTime * 0.02));
              float density = smoothstep(0.28, 0.82, n1 * 0.65 + n2 * 0.45);
              vec3 col = mix(uTintColor, uFogColor, smoothstep(0.2, 0.9, n1));
              float alpha = density * radial * uOpacity;
              gl_FragColor = vec4(col, alpha);
            }
          `,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );

    const mistGeo = this.trackGeo(new THREE.PlaneGeometry(2400, 2400));
    mistGeo.rotateX(-Math.PI / 2);
    this.mistLayerLow = new THREE.Mesh(mistGeo, makeMistMat(1.0));
    this.mistLayerLow.position.set(250, -1.8, -90);
    this.volumetricFogGroup.add(this.mistLayerLow);

    this.mistLayerMid = new THREE.Mesh(mistGeo, makeMistMat(0.62));
    this.mistLayerMid.position.set(250, 4.2, -90);
    this.volumetricFogGroup.add(this.mistLayerMid);

    // Volumetric Sun / Sunset God-Ray Light Shafts streaming across bridges & valleys
    this.godRayGroup = new THREE.Group();
    const rayMat = this.trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(isEvening ? '#fb923c' : '#fef9c3') },
          uOpacity: { value: isEvening ? 0.14 : 0.085 },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float across = sin(vUv.x * 3.14159);
            float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
            float alpha = across * across * along * uOpacity;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      })
    );
    const rayGeo = this.trackGeo(new THREE.PlaneGeometry(110, 480));
    for (let r = 0; r < 5; r += 1) {
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set(40 + r * 145, 95, -240 + r * 110);
      ray.rotation.set(-0.22, 0.55, 0.34);
      this.godRayGroup.add(ray);
    }
    this.volumetricFogGroup.add(this.godRayGroup);
    this.rootGroup.add(this.volumetricFogGroup);

    if (this.environmentId === 'coastal' || this.environmentId === 'mountain' || this.environmentId === 'countryside') {
      const patchMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: this.environmentId === 'coastal' ? '#c29b61' : '#1b4332',
          roughness: 0.94,
        })
      );
      const grassPatchGeo = this.trackGeo(new THREE.CircleGeometry(640, 32));
      grassPatchGeo.rotateX(-Math.PI / 2);
      const patch = new THREE.Mesh(grassPatchGeo, patchMat);
      patch.position.set(250, -5.9, -90);
      patch.receiveShadow = true;
      this.rootGroup.add(patch);
    }

    // Distant horizon mountain silhouette ring for rich depth
    if (this.environmentId === 'mountain' || this.environmentId === 'countryside' || this.environmentId === 'coastal') {
      const farPeakGeo = this.trackGeo(new THREE.ConeGeometry(95, 130, 6));
      for (let m = 0; m < 16; m += 1) {
        const ang = (m / 16) * Math.PI * 2;
        const r = 1150 + (m % 3) * 140;
        const farPeak = new THREE.Mesh(farPeakGeo, this.rockMat);
        farPeak.position.set(250 + Math.cos(ang) * r, 52, -90 + Math.sin(ang) * r);
        farPeak.scale.set(1.1 + (m % 2) * 0.4, 0.8 + (m % 3) * 0.35, 1.1);
        this.rootGroup.add(farPeak);
      }
    }

    this.cloudGroup = new THREE.Group();
    this.cloudGroup.position.set(250, 0, -90);
    const cloudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: isEvening ? '#fda4af' : '#f8fafc',
        transparent: true,
        opacity: isEvening ? 0.42 : 0.68,
      })
    );
    const puffGeo = this.trackGeo(new THREE.SphereGeometry(22, 10, 7));
    for (let i = 0; i < 20; i += 1) {
      const angle = (i / 20) * Math.PI * 2;
      const dist = 620 + (i % 3) * 130;
      const cloud = new THREE.Group();
      for (let p = 0; p < 4; p += 1) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - 1.5) * 17, p === 1 || p === 2 ? 6 : 0, (p % 2) * 7);
        puff.scale.set(1.6, 0.52, 0.95);
        cloud.add(puff);
      }
      cloud.position.set(Math.cos(angle) * dist, 130 + (i % 4) * 18, Math.sin(angle) * dist);
      this.cloudGroup.add(cloud);
    }
    this.rootGroup.add(this.cloudGroup);
  }

  buildAllSegmentMeshes() {
    for (const seg of Object.values(this.track.segments)) {
      this.buildSegmentRibbon(seg);
    }
  }

  buildSegmentRibbon(seg) {
    const ringCount = seg.isLoop ? 540 : 120;
    const rings = [];
    for (let i = 0; i <= ringCount; i += 1) {
      const s = (i / ringCount) * seg.totalLength;
      const fr = this.track.sampleAt(s, null, seg.id);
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

    const branches = this.track.getBranches();
    const skipGapQuad = seg.id === 'main'
      ? (r0, r1) => Boolean(this.track.getGapAt((r0.s + r1.s) * 0.5, 'main'))
      : null;
    const isSeamOpenSide = (side, midS) => {
      if (seg.id === 'main') {
        for (const br of branches) {
          const brSide = br.side || 1;
          if (side === brSide) {
            if (
              Math.abs(this.track.signedDeltaS(br.splitS + 12, midS, 'main')) < 26 ||
              Math.abs(this.track.signedDeltaS(br.mergeS - 12, midS, 'main')) < 26
            ) {
              return true;
            }
          }
        }
        return false;
      }
      const thisBranch = this.track.segments[seg.id];
      if (thisBranch && !thisBranch.isLoop) {
        const brSide = thisBranch.side || 1;
        if (side === -brSide) {
          return midS < 36 || midS > seg.totalLength - 36;
        }
      }
      return false;
    };
    const skipDeckBottomQuad = (r0, r1) => {
      if (skipGapQuad && skipGapQuad(r0, r1)) return true;
      const midS = (r0.s + r1.s) * 0.5;
      return !seg.isLoop && (midS < 36 || midS > seg.totalLength - 36);
    };

    const chunkSize = 34;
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

      // Solid concrete underside deck on elevated/branch roads so looking up from below looks like a real overpass!
      const deckBottomGeo = this.trackGeo(
        buildStripGeometry(
          chunkRings,
          (r) => ({
            left: r.center.clone().addScaledVector(r.right, r.halfWidth + 0.7).addScaledVector(r.up, -0.75),
            right: r.center.clone().addScaledVector(r.right, -(r.halfWidth + 0.7)).addScaledVector(r.up, -0.75),
            up: r.up.clone().negate(),
          }),
          1,
          0.05,
          skipDeckBottomQuad
        )
      );
      sectorGroup.add(new THREE.Mesh(deckBottomGeo, this.concreteMat));

      for (const side of [-1, 1]) {
        const skipSideQuad = (r0, r1) =>
          Boolean(skipGapQuad && skipGapQuad(r0, r1)) ||
          isSeamOpenSide(side, (r0.s + r1.s) * 0.5);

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
            skipSideQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(curbGeo, this.curbMat));

        const shoulderGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const inner = side < 0 ? -(r.halfWidth + 1.4) : r.halfWidth + 0.65;
              const outer = side < 0 ? -(r.halfWidth + 0.65) : r.halfWidth + 1.4;
              return {
                left: r.center.clone().addScaledVector(r.right, inner).addScaledVector(r.up, -0.02),
                right: r.center.clone().addScaledVector(r.right, outer).addScaledVector(r.up, -0.02),
                up: r.up,
              };
            },
            1,
            0.05,
            skipSideQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(shoulderGeo, this.shoulderMat));

        // 3D Stepped Concrete Jersey Barrier + Steel Upper Guardrail Cap
        const jerseySlopeGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const botPt = r.center.clone().addScaledVector(r.right, side * (r.halfWidth + 0.56)).addScaledVector(r.up, -0.05);
              const midPt = r.center.clone().addScaledVector(r.right, side * (r.halfWidth + 0.78)).addScaledVector(r.up, 0.42);
              const inward = r.right.clone().multiplyScalar(-side).addScaledVector(r.up, 0.45).normalize();
              return side < 0 ? { left: midPt, right: botPt, up: inward } : { left: botPt, right: midPt, up: inward };
            },
            1,
            0.18,
            skipSideQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(jerseySlopeGeo, this.concreteMat));

        const railGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const edgeDist = side * (r.halfWidth + 0.8);
              const base = r.center.clone().addScaledVector(r.right, edgeDist);
              const bot = base.clone().addScaledVector(r.up, 0.36);
              const top = base.clone().addScaledVector(r.up, 0.92);
              const inward = r.right.clone().multiplyScalar(-side);
              return side < 0
                ? { left: top, right: bot, up: inward }
                : { left: bot, right: top, up: inward };
            },
            1,
            0.2,
            skipSideQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(railGeo, this.railMat));

        const copingCapGeo = this.trackGeo(
          buildStripGeometry(
            chunkRings,
            (r) => {
              const inner = side * (r.halfWidth + 0.78);
              const outer = side * (r.halfWidth + 1.12);
              const p1 = r.center.clone().addScaledVector(r.right, inner).addScaledVector(r.up, 0.92);
              const p2 = r.center.clone().addScaledVector(r.right, outer).addScaledVector(r.up, 0.92);
              return side < 0 ? { left: p2, right: p1, up: r.up } : { left: p1, right: p2, up: r.up };
            },
            1,
            0.15,
            skipSideQuad
          )
        );
        sectorGroup.add(new THREE.Mesh(copingCapGeo, this.concreteMat));
      }

      this.rootGroup.add(sectorGroup);
    }
  }

  /**
   * Checks if a world (x, y, z) pillar column would obstruct ANY lower or nearby road lane.
   */
  wouldPillarBlockLowerRoad(px, py, pz, sourceSegId) {
    for (const seg of Object.values(this.track.segments)) {
      for (let i = 0; i < seg.samples.length; i += 2) {
        const smp = seg.samples[i];
        const dy = py - smp.center.y;
        if (Math.abs(dy) > 24) continue;
        if (seg.id === sourceSegId && dy < 2.2) continue;
        if (seg.id !== sourceSegId && dy < -0.5) continue;
        const dx = px - smp.center.x;
        const dz = pz - smp.center.z;
        const clearR = smp.halfWidth + 3.2;
        if (dx * dx + dz * dz < clearR * clearR) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Checks if a road segment is close to another road level in XZ so we don't spawn tall
   * buildings or trees poking upward through an overpass or lower road!
   */
  isNearAnyRoadXZ(wx, wz, minClearance = 15) {
    const rSq = minClearance * minClearance;
    for (const seg of Object.values(this.track.segments)) {
      for (let i = 0; i < seg.samples.length; i += 3) {
        const smp = seg.samples[i];
        const dx = wx - smp.center.x;
        const dz = wz - smp.center.z;
        if (dx * dx + dz * dz < rSq) return true;
      }
    }
    return false;
  }

  buildStructuresAndScenery() {
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();

    this.buildArchAt(0, 'START / FINISH', false);
    for (const cp of this.track.checkpoints) {
      this.buildArchAt(cp.s, 'CHECKPOINT', true);
    }

    // Highway Fork Gantry Signs at every Express Overbridge split point
    for (const br of this.track.getBranches()) {
      const isRight = (br.side || 1) > 0;
      this.buildForkGantryAt(
        Math.max(20, br.splitS - 20),
        isRight ? 'LOWER HIGHWAY' : 'OVERBRIDGE',
        isRight ? 'OVERBRIDGE' : 'MAIN HIGHWAY'
      );
    }

    // Chevron Turn Signs across ALL segments
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 6));
    const signGeo = this.trackGeo(new THREE.BoxGeometry(1.75, 1.45, 0.14));
    for (const ts of this.track.turnSigns) {
      const frame = this.track.getWorldTransform(ts.s, 0, 0, tmpPos, tmpQuat, ts.segmentId);
      const signSide = ts.dir > 0 ? -1 : 1;
      const signGroup = new THREE.Group();
      signGroup.position
        .copy(frame.center)
        .addScaledVector(frame.right, signSide * (frame.halfWidth + 1.35));
      signGroup.quaternion.copy(tmpQuat);

      const post = new THREE.Mesh(postGeo, this.poleMat);
      post.position.y = 1.5;
      signGroup.add(post);

      const board = new THREE.Mesh(signGeo, ts.dir > 0 ? this.chevronRightMat : this.chevronLeftMat);
      board.position.y = 2.6;
      signGroup.add(board);

      this.rootGroup.add(signGroup);
    }

    // Build Overpass Support Pillars, Tunnels, Suspension Bridge Towers, Streetlights & Scenery across all segments
    const stepM = 28;
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 6.0, 6));
    const lampGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.12, 0.25));
    const guideMarkerGeo = this.trackGeo(new THREE.BoxGeometry(0.18, 0.12, 1.4));
    const cyanGuideMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0.2, 1.75, 2.65),
        toneMapped: false,
      })
    );
    const amberGuideMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(2.45, 1.85, 0.2),
        toneMapped: false,
      })
    );
    const tunnelStripGeo = this.trackGeo(new THREE.BoxGeometry(3.4, 0.15, 3.0));
    const isEveningMode = this.timeOfDay === 'evening';
    const coneGeo = isEveningMode
      ? this.trackGeo(new THREE.ConeGeometry(2.8, 5.9, 10, 1, true))
      : null;
    const coneMat = isEveningMode
      ? this.trackMat(
          new THREE.MeshBasicMaterial({
            color: '#fde047',
            transparent: true,
            opacity: 0.085,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          })
        )
      : null;

    for (const seg of Object.values(this.track.segments)) {
      const totalSteps = Math.floor(seg.totalLength / stepM);
      for (let i = 0; i < totalSteps; i += 1) {
        const s = i * stepM;
        if (seg.id === 'main' && this.track.getGapAt(s, 'main')) continue;

        const inForkMouth = !seg.isLoop && (s < 38 || s > seg.totalLength - 38);
        const frame = this.track.getWorldTransform(s, 0, 0, tmpPos, tmpQuat, seg.id);
        const propGroup = new THREE.Group();
        propGroup.position.copy(frame.center);
        propGroup.quaternion.copy(tmpQuat);

        // Concrete Hammerhead T-Piers whenever elevated overbridge/deck is > 3.2m above terrain!
        if (!inForkMouth && frame.center.y > 3.2 && frame.zone !== 'tunnel') {
          const pillarH = frame.center.y + 6.5;
          const pillarGeo = this.trackGeo(new THREE.CylinderGeometry(0.75, 0.92, pillarH, 8));
          const capGeo = this.trackGeo(new THREE.BoxGeometry(3.1, 1.15, 2.2));
          const plinthGeo = this.trackGeo(new THREE.BoxGeometry(2.6, 1.4, 2.6));
          for (const side of [-1, 1]) {
            const pOffset = side * (frame.halfWidth + 0.95);
            const wx = frame.center.x + frame.right.x * pOffset;
            const wz = frame.center.z + frame.right.z * pOffset;
            if (!this.wouldPillarBlockLowerRoad(wx, frame.center.y, wz, seg.id)) {
              const pier = new THREE.Mesh(pillarGeo, this.concreteMat);
              pier.position.set(pOffset, -pillarH * 0.5 - 0.65, 0);
              propGroup.add(pier);

              const cap = new THREE.Mesh(capGeo, this.concreteMat);
              cap.position.set(pOffset * 0.92, -0.78, 0);
              propGroup.add(cap);

              const plinth = new THREE.Mesh(plinthGeo, this.concreteMat);
              plinth.position.set(pOffset, -pillarH + 0.1, 0);
              propGroup.add(plinth);
            }
          }
        }

        if (frame.zone === 'tunnel') {
          const wallH = 6.2;
          const spanW = frame.halfWidth * 2 + 3.2;
          const wallGeo = this.trackGeo(new THREE.BoxGeometry(1.6, wallH, stepM + 1.5));
          for (const side of [-1, 1]) {
            const wall = new THREE.Mesh(wallGeo, this.tunnelWallMat);
            wall.position.set(side * (frame.halfWidth + 1.4), wallH / 2 - 0.1, 0);
            propGroup.add(wall);
          }
          // Curved arched inner tunnel vault + flat drivable upper bridge roof deck
          const archRadius = frame.halfWidth + 0.7;
          const archVaultGeo = this.trackGeo(
            new THREE.CylinderGeometry(archRadius, archRadius, stepM + 1.5, 14, 1, true, 0, Math.PI)
          );
          archVaultGeo.rotateX(Math.PI / 2);
          archVaultGeo.rotateZ(Math.PI / 2);
          const archVault = new THREE.Mesh(archVaultGeo, this.tunnelWallMat);
          archVault.scale.set(1, 0.42, 1);
          archVault.position.set(0, 3.0, 0);
          propGroup.add(archVault);

          const roof = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(spanW, 1.0, stepM + 1.5)),
            this.tunnelWallMat
          );
          roof.position.set(0, TUNNEL_ROOF_Y - 0.5, 0);
          propGroup.add(roof);

          // Concrete tunnel structural arch ribs
          const archRib = new THREE.Mesh(
            this.trackGeo(new THREE.TorusGeometry(archRadius, 0.36, 6, 14, Math.PI)),
            this.concreteMat
          );
          archRib.scale.set(1, 0.44, 1);
          archRib.position.set(0, 3.05, -stepM * 0.45);
          propGroup.add(archRib);

          // Low parapet edge curbs along top of drivable tunnel roof
          for (const side of [-1, 1]) {
            const topCurb = new THREE.Mesh(
              this.trackGeo(new THREE.BoxGeometry(0.45, 0.38, stepM + 1.5)),
              this.railMat
            );
            topCurb.position.set(side * (frame.halfWidth + 0.8), TUNNEL_ROOF_Y + 0.19, 0);
            propGroup.add(topCurb);
          }

          const strip = new THREE.Mesh(tunnelStripGeo, this.lampMat);
          strip.position.set(0, wallH - 0.55, 0);
          propGroup.add(strip);
        } else if (!inForkMouth && frame.zone === 'bridge') {
          for (const side of [-1, 1]) {
            const guide = new THREE.Mesh(guideMarkerGeo, amberGuideMat);
            guide.position.set(side * (frame.halfWidth + 0.35), 0.96, 0);
            propGroup.add(guide);
          }
          if (i % 3 === 0) {
            const pL = frame.center.clone().addScaledVector(frame.right, -(frame.halfWidth + 1.35));
            const pR = frame.center.clone().addScaledVector(frame.right, frame.halfWidth + 1.35);
            if (
              !this.wouldPillarBlockLowerRoad(pL.x, frame.center.y, pL.z, seg.id) &&
              !this.wouldPillarBlockLowerRoad(pR.x, frame.center.y, pR.z, seg.id)
            ) {
              const spanB = frame.halfWidth * 2 + 2.8;
              const topBeam = new THREE.Mesh(
                this.trackGeo(new THREE.BoxGeometry(spanB * 0.86, 1.15, 1.85)),
                this.steelMat
              );
              topBeam.position.set(0, 20.4, 0);
              propGroup.add(topBeam);

              const midBeam = new THREE.Mesh(
                this.trackGeo(new THREE.BoxGeometry(spanB * 0.94, 0.85, 1.5)),
                this.steelMat
              );
              midBeam.position.set(0, 11.4, 0);
              propGroup.add(midBeam);

              const lowerCableGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 18, 5));
              const upperCableGeo = this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 28, 5));
              const pedestalGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 2.2, 2.6));
              for (const side of [-1, 1]) {
                // Concrete pylon pedestal + tapered inward-leaning A-frame steel pylon
                const pedestal = new THREE.Mesh(pedestalGeo, this.concreteMat);
                pedestal.position.set(side * (frame.halfWidth + 1.45), 0.2, 0);
                propGroup.add(pedestal);

                const tower = new THREE.Mesh(
                  this.trackGeo(new THREE.CylinderGeometry(0.55, 0.95, 22.0, 6)),
                  this.steelMat
                );
                tower.position.set(side * (frame.halfWidth + 1.2), 10.6, 0);
                tower.rotation.z = side * 0.045;
                propGroup.add(tower);

                // Aviation warning beacon atop bridge tower
                const beacon = new THREE.Mesh(
                  this.trackGeo(new THREE.SphereGeometry(0.36, 8, 6)),
                  this.beaconMat
                );
                beacon.position.set(side * (frame.halfWidth + 0.72), 21.8, 0);
                propGroup.add(beacon);

                // Multi-tier fanned steel suspension stay cables forward & aft
                for (const dirSign of [-1, 1]) {
                  const c1 = new THREE.Mesh(lowerCableGeo, this.cableMat);
                  c1.position.set(side * (frame.halfWidth + 0.92), 6.2, dirSign * 6.5);
                  c1.rotation.x = dirSign * 0.65;
                  propGroup.add(c1);

                  const c2 = new THREE.Mesh(upperCableGeo, this.cableMat);
                  c2.position.set(side * (frame.halfWidth + 0.85), 10.4, dirSign * 11.2);
                  c2.rotation.x = dirSign * 0.78;
                  propGroup.add(c2);
                }
              }
            }
          }
        } else if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const pole = new THREE.Mesh(poleGeo, this.poleMat);
            pole.position.set(side * (frame.halfWidth + 1.8), 3.0, 0);
            propGroup.add(pole);

            const lamp = new THREE.Mesh(lampGeo, this.lampMat);
            lamp.position.set(side * (frame.halfWidth + 1.1), 5.95, 0);
            propGroup.add(lamp);

            if (isEveningMode && coneGeo && coneMat) {
              const cone = new THREE.Mesh(coneGeo, coneMat);
              cone.position.set(side * (frame.halfWidth + 0.8), 2.98, 0);
              propGroup.add(cone);
            }

            if (frame.zone === 'overpass') {
              const guide = new THREE.Mesh(guideMarkerGeo, cyanGuideMat);
              guide.position.set(side * (frame.halfWidth + 0.35), 0.72, 0);
              propGroup.add(guide);
            }
          }
        }

        // Scenery props only on main perimeter and safely away from crossing road ribbons
        if (seg.id === 'main' && frame.zone !== 'tunnel') {
          this.addEnvironmentPropSafe(propGroup, frame, i);
        }

        this.rootGroup.add(propGroup);
      }
    }

    if (this.environmentId === 'coastal' || this.environmentId === 'bridge') {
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
      lh.position.set(700, 2, -210);
      this.rootGroup.add(lh);

      // Harbor Yachts / Sailboats resting on the bay
      const hullGeo = this.trackGeo(new THREE.BoxGeometry(5.5, 2.0, 15));
      const sailGeo = this.trackGeo(new THREE.ConeGeometry(4.2, 12, 3));
      for (const [bx, bz, rot] of [
        [-290, -320, 0.4],
        [440, 440, -0.6],
        [820, 90, 1.1],
      ]) {
        const boat = new THREE.Group();
        const hull = new THREE.Mesh(hullGeo, this.snowMat);
        hull.position.y = -4.6;
        boat.add(hull);
        const sail = new THREE.Mesh(sailGeo, this.windowGlowMat);
        sail.position.y = 2.6;
        boat.add(sail);
        boat.position.set(bx, 0, bz);
        boat.rotation.y = rot;
        this.rootGroup.add(boat);
      }
    }
  }

  addEnvironmentPropSafe(group, frame, idx) {
    const env = this.environmentId;
    const side = idx % 2 === 0 ? -1 : 1;
    const distOut = frame.halfWidth + 16 + (idx % 4) * 3;
    const wx = frame.center.x + frame.right.x * (side * distOut);
    const wz = frame.center.z + frame.right.z * (side * distOut);

    if (this.isNearAnyRoadXZ(wx, wz, 17)) return;

    if (env === 'city' || env === 'coastal') {
      const h = 24 + ((idx * 17) % 36);
      const w = 11 + (idx % 3) * 2.5;
      const d = 12 + (idx % 2) * 3;
      const baseY = -6.0 - frame.center.y;

      // Stepped architectural skyscraper: wide podium + main shaft + setback penthouse + spires
      const podium = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w * 1.24, 7.5, d * 1.24)),
        this.concreteMat
      );
      podium.position.set(side * distOut, baseY + 3.5, 0);
      group.add(podium);

      const bldg = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w, h * 0.74, d)),
        idx % 2 === 0 ? this.buildingMatA : this.buildingMatB
      );
      bldg.position.set(side * distOut, baseY + 7.0 + h * 0.37, 0);
      group.add(bldg);

      const upperTier = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w * 0.74, h * 0.24, d * 0.74)),
        idx % 2 === 0 ? this.buildingMatB : this.buildingMatA
      );
      upperTier.position.set(side * distOut, baseY + 7.0 + h * 0.84, 0);
      group.add(upperTier);

      // Rooftop mechanical crown & aviation spire
      const crown = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(w * 0.45, 2.2, d * 0.45)),
        this.concreteMat
      );
      crown.position.set(side * distOut, baseY + 7.0 + h * 0.98, 0);
      group.add(crown);
      if (idx % 2 === 0) {
        const spire = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.08, 0.2, 7.5, 6)),
          this.steelMat
        );
        spire.position.set(side * distOut, baseY + 11.2 + h * 0.98, 0);
        group.add(spire);
      }

      if (env === 'coastal' && idx % 2 === 0) {
        const palmDist = frame.halfWidth + 5.0;
        const pwx = frame.center.x + frame.right.x * (-side * palmDist);
        const pwz = frame.center.z + frame.right.z * (-side * palmDist);
        if (!this.isNearAnyRoadXZ(pwx, pwz, 10)) {
          // Segmented slightly leaning palm trunk + 7-frond curved canopy
          const trunk = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.14, 0.3, 6.2, 7)),
            this.treeTrunkMat
          );
          trunk.position.set(-side * palmDist, 2.95, 0);
          trunk.rotation.z = -side * 0.08;
          group.add(trunk);
          const crownX = -side * palmDist + side * 0.25;
          const frondGeo = this.trackGeo(new THREE.ConeGeometry(0.78, 3.2, 4));
          for (let f = 0; f < 7; f += 1) {
            const ang = (f / 7) * Math.PI * 2;
            const frond = new THREE.Mesh(frondGeo, this.palmLeafMat);
            frond.position.set(crownX + Math.cos(ang) * 1.15, 5.9, Math.sin(ang) * 1.15);
            frond.rotation.z = -Math.cos(ang) * 1.18;
            frond.rotation.x = Math.sin(ang) * 1.18;
            group.add(frond);
          }
        }
      }
    } else if (env === 'mountain') {
      const h = 25 + ((idx * 13) % 28);
      const peak = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(14.5, h, 7)),
        this.rockMat
      );
      peak.position.set(side * distOut, h * 0.42 - 6.0 - frame.center.y, 0);
      group.add(peak);
      const subPeak = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(9.5, h * 0.72, 6)),
        this.rockMat
      );
      subPeak.position.set(side * (distOut + 5.5), h * 0.3 - 6.0 - frame.center.y, 5.5);
      group.add(subPeak);
      const snowCap = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(5.6, h * 0.36, 7)),
        this.snowMat
      );
      snowCap.position.set(side * distOut, h * 0.73 - 6.0 - frame.center.y, 0);
      group.add(snowCap);
    } else if (env === 'countryside') {
      if (idx % 7 === 0) {
        const barn = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(9.5, 6.2, 13)), this.barnMat);
        barn.position.set(side * distOut, 2.9 - frame.center.y, 0);
        group.add(barn);
        const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(7.8, 3.6, 4)), this.rockMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(side * distOut, 7.6 - frame.center.y, 0);
        group.add(roof);
      } else {
        const trunk = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.22, 0.32, 2.6, 6)),
          this.treeTrunkMat
        );
        trunk.position.set(side * distOut, 1.1 - frame.center.y, 0);
        group.add(trunk);
        const lowerCrown = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(2.5, 4.2, 7)),
          this.treeCrownDarkMat
        );
        lowerCrown.position.set(side * distOut, 3.6 - frame.center.y, 0);
        group.add(lowerCrown);
        const upperCrown = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(1.75, 3.6, 7)),
          this.treeCrownMat
        );
        upperCrown.position.set(side * distOut, 5.7 - frame.center.y, 0);
        group.add(upperCrown);
      }
    } else if (env === 'circuit' && idx % 3 === 1) {
      const stand = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(8.5, 7.4, 21)),
        this.buildingMatA
      );
      stand.position.set(side * distOut, 3.4 - frame.center.y, 0);
      group.add(stand);
      const canopy = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(10.5, 0.6, 22)),
        idx % 2 === 0 ? this.barnMat : this.steelMat
      );
      canopy.position.set(side * distOut, 7.4 - frame.center.y, 0);
      group.add(canopy);
    }
  }

  buildForkGantryAt(s, leftLabel, rightLabel) {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const frame = this.track.getWorldTransform(s, 0, 0, pos, quat, 'main');
    const roadW = frame.halfWidth * 2;

    const gantry = new THREE.Group();
    gantry.position.copy(pos);
    gantry.quaternion.copy(quat);

    const pillarGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 7.2, 0.55));
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pillarGeo, this.steelMat);
      p.position.set(side * (frame.halfWidth + 0.5), 3.6, 0);
      gantry.add(p);
    }

    const tex = this.trackTex(createForkSignTexture(leftLabel, rightLabel));
    const board = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(roadW + 1.5, 2.0, 0.35)),
      this.trackMat(new THREE.MeshBasicMaterial({ map: tex }))
    );
    board.position.set(0, 6.4, 0);
    gantry.add(board);

    this.rootGroup.add(gantry);
  }

  buildArchAt(s, labelText, isCheckpoint) {
    const pos = new THREE.Vector3();
    const quat = new THREE.Quaternion();
    const frame = this.track.getWorldTransform(s, 0, 0, pos, quat, 'main');
    const roadW = frame.halfWidth * 2;

    const arch = new THREE.Group();
    arch.position.copy(pos);
    arch.quaternion.copy(quat);

    const pillarMat = isCheckpoint
      ? this.trackMat(new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.78 }))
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

  setWeather(weather = 'clear') {
    this.weather = weather === 'rain' ? 'rain' : 'clear';
    const isRain = this.weather === 'rain';
    const isEvening = this.timeOfDay === 'evening';
    if (this.roadMat) {
      this.roadMat.roughness = isRain ? 0.34 : isEvening ? 0.62 : 0.92;
      this.roadMat.metalness = isRain ? 0.38 : isEvening ? 0.28 : 0.08;
      this.roadMat.envMapIntensity = isRain ? 1.65 : isEvening ? 1.35 : 0.95;
    }
    if (this.volumetricMistUniforms) {
      this.volumetricMistUniforms.uOpacity.value = isRain
        ? isEvening ? 0.32 : 0.24
        : isEvening ? 0.24 : 0.16;
    }
  }

  setReflectorsQuality(quality = 'high') {
    this.reflectorsQuality = quality;
    if (this.waterReflector) {
      this.waterReflector.visible = quality !== 'low';
    }
    if (this.roadReflector) {
      this.roadReflector.visible = quality === 'high';
    }
    if (this.volumetricFogGroup) {
      this.volumetricFogGroup.visible = quality !== 'low';
    }
    if (this.mistLayerMid) {
      this.mistLayerMid.visible = quality === 'high';
    }
    if (this.godRayGroup) {
      this.godRayGroup.visible = quality === 'high';
    }
  }

  update(dt = 0.016, playerCar = null) {
    if (this.volumetricMistUniforms) {
      this.volumetricMistUniforms.uTime.value += dt;
    }
    if (this.cloudGroup) {
      this.cloudGroup.rotation.y += dt * 0.008;
    }
    if (this.waterTexture) {
      this.waterTexture.offset.y = (this.waterTexture.offset.y + dt * 0.055) % 1;
      this.waterTexture.offset.x = (this.waterTexture.offset.x + dt * 0.015) % 1;
    }
    if (this.waterNormalTexture) {
      this.waterNormalTexture.offset.y = (this.waterNormalTexture.offset.y - dt * 0.045) % 1;
      this.waterNormalTexture.offset.x = (this.waterNormalTexture.offset.x + dt * 0.022) % 1;
    }
    if (this.beaconMat) {
      this.beaconPulseTime += dt;
      const on = Math.floor(this.beaconPulseTime * 2.2) % 2 === 0;
      if (on) {
        this.beaconMat.color.setRGB(2.9, 0.22, 0.22);
      } else {
        this.beaconMat.color.setRGB(0.55, 0.06, 0.06);
      }
    }

    if (this.roadReflector && playerCar && this.reflectorsQuality === 'high') {
      const segId = playerCar.segmentId || 'main';
      const aheadS = this.track.wrapS((playerCar.trackS || 0) + 17, segId);
      const fr = this.track.sampleAt(aheadS, null, segId);
      const frBack = this.track.sampleAt(this.track.wrapS(aheadS - 12, segId), null, segId);
      const frFwd = this.track.sampleAt(this.track.wrapS(aheadS + 12, segId), null, segId);
      const gap = segId === 'main' && this.track.getGapAt(aheadS, 'main');

      const slopeCurveDiff = Math.abs(frFwd.forward.y - frBack.forward.y);
      const peakCurv = Math.max(Math.abs(fr.curvature), Math.abs(frFwd.curvature));
      const flatFactor =
        THREE.MathUtils.clamp(1 - slopeCurveDiff / 0.07, 0, 1) *
        THREE.MathUtils.clamp(1 - peakCurv / 0.014, 0, 1);

      if (gap || flatFactor < 0.05) {
        this.roadReflector.visible = false;
      } else {
        this.roadReflector.visible = true;
        this._reflPos.copy(fr.center).addScaledVector(fr.up, 0.045);
        this.roadReflector.position.copy(this._reflPos);
        // Local +Z MUST equal fr.up so Three.js Reflector virtual camera reflects across the road plane
        this._reflMat.makeBasis(fr.right, fr.forward.clone().negate(), fr.up);
        this._reflQuat.setFromRotationMatrix(this._reflMat);
        this.roadReflector.quaternion.copy(this._reflQuat);
        const isRain = this.weather === 'rain';
        const baseOp = isRain
          ? this.timeOfDay === 'evening' ? 0.5 : 0.32
          : this.timeOfDay === 'evening' ? 0.34 : 0.16;
        this.roadReflector.material.uniforms.uOpacity.value = baseOp * flatFactor;
      }
    }
  }

  dispose() {
    if (this.waterReflector) {
      this.waterReflector.geometry.dispose();
      this.waterReflector.dispose();
      this.waterReflector = null;
    }
    if (this.roadReflector) {
      this.roadReflector.geometry.dispose();
      this.roadReflector.dispose();
      this.roadReflector = null;
    }
    this.scene.remove(this.rootGroup);
    for (const geo of this.sharedGeometries) geo.dispose();
    for (const mat of this.sharedMaterials) mat.dispose();
    for (const tex of this.sharedTextures) tex.dispose();
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.sharedTextures = [];
  }
}
