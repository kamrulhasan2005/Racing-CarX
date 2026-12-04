import * as THREE from 'three';

export const ROAD_CONFIG = {
  laneCount: 4,
  laneWidth: 3.6,
  get roadWidth() {
    return this.laneCount * this.laneWidth;
  },
  segmentLength: 60,
  segmentCount: 8,
};

/**
 * Generates a realistic procedural asphalt texture with lane markings and edge lines.
 */
function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Base dark asphalt
  ctx.fillStyle = '#272c35';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle asphalt grain noise
  for (let i = 0; i < 18000; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const shade = 30 + Math.floor(Math.random() * 32);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire wear darkening along lane centers
  const lanePx = canvas.width / ROAD_CONFIG.laneCount;
  for (let lane = 0; lane < ROAD_CONFIG.laneCount; lane += 1) {
    const cx = lanePx * (lane + 0.5);
    const grad = ctx.createLinearGradient(cx - 55, 0, cx + 55, 0);
    grad.addColorStop(0, 'rgba(12, 15, 22, 0)');
    grad.addColorStop(0.5, 'rgba(12, 15, 22, 0.28)');
    grad.addColorStop(1, 'rgba(12, 15, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 55, 0, 110, canvas.height);
  }

  // Outer solid edge lines (yellow left, white right — highway style)
  ctx.fillStyle = '#facc15';
  ctx.fillRect(14, 0, 10, canvas.height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(canvas.width - 24, 0, 10, canvas.height);

  // Dashed white lane dividers
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  const dashCount = 4;
  const dashStep = canvas.height / dashCount;
  const dashLength = dashStep * 0.48;
  for (let lane = 1; lane < ROAD_CONFIG.laneCount; lane += 1) {
    const lineX = lane * lanePx - 5;
    for (let d = 0; d < dashCount; d += 1) {
      ctx.fillRect(lineX, d * dashStep + 18, 10, dashLength);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Manages recycled 3D highway segments, guardrails, streetlights, and roadside scenery
 * for an endless driving experience with zero runtime object allocations.
 */
export class RoadManager {
  constructor(scene, maxAnisotropy = 4) {
    this.scene = scene;
    this.segments = [];
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.roadTexture = createAsphaltTexture();
    this.roadTexture.anisotropy = maxAnisotropy;

    this.initSharedAssets();
    this.buildSegments();
  }

  initSharedAssets() {
    const roadW = ROAD_CONFIG.roadWidth;
    const segLen = ROAD_CONFIG.segmentLength;

    this.roadGeo = new THREE.PlaneGeometry(roadW, segLen);
    this.roadGeo.rotateX(-Math.PI / 2);
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.roadTexture,
      roughness: 0.78,
      metalness: 0.08,
    });

    this.shoulderGeo = new THREE.PlaneGeometry(3.2, segLen);
    this.shoulderGeo.rotateX(-Math.PI / 2);
    this.shoulderMat = new THREE.MeshStandardMaterial({
      color: '#1e242d',
      roughness: 0.9,
      metalness: 0.05,
    });

    this.groundGeo = new THREE.PlaneGeometry(140, segLen);
    this.groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = new THREE.MeshStandardMaterial({
      color: '#1c2b21',
      roughness: 0.95,
      metalness: 0.0,
    });

    this.railGeo = new THREE.BoxGeometry(0.18, 0.34, segLen);
    this.railMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.65,
      roughness: 0.35,
    });

    this.postGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
    this.poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8);
    this.armGeo = new THREE.BoxGeometry(1.8, 0.1, 0.1);
    this.lampGeo = new THREE.BoxGeometry(0.55, 0.12, 0.25);

    this.poleMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      metalness: 0.7,
      roughness: 0.35,
    });
    this.lampMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });

    this.treeTrunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 2.2, 7);
    this.treeCrownGeo = new THREE.ConeGeometry(1.5, 4.2, 7);
    this.treeTrunkMat = new THREE.MeshStandardMaterial({ color: '#4b3621', roughness: 0.9 });
    this.treeCrownMat = new THREE.MeshStandardMaterial({ color: '#1f4d2e', roughness: 0.85 });

    this.sharedGeometries.push(
      this.roadGeo,
      this.shoulderGeo,
      this.groundGeo,
      this.railGeo,
      this.postGeo,
      this.poleGeo,
      this.armGeo,
      this.lampGeo,
      this.treeTrunkGeo,
      this.treeCrownGeo
    );
    this.sharedMaterials.push(
      this.roadMat,
      this.shoulderMat,
      this.groundMat,
      this.railMat,
      this.poleMat,
      this.lampMat,
      this.treeTrunkMat,
      this.treeCrownMat
    );
  }

  createSegment(index) {
    const group = new THREE.Group();
    const roadW = ROAD_CONFIG.roadWidth;
    const halfRoad = roadW / 2;
    const segLen = ROAD_CONFIG.segmentLength;

    // Ground terrain backdrop
    const ground = new THREE.Mesh(this.groundGeo, this.groundMat);
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    group.add(ground);

    // Paved shoulders on left & right
    const leftShoulder = new THREE.Mesh(this.shoulderGeo, this.shoulderMat);
    leftShoulder.position.set(-halfRoad - 1.6, -0.01, 0);
    leftShoulder.receiveShadow = true;
    group.add(leftShoulder);

    const rightShoulder = new THREE.Mesh(this.shoulderGeo, this.shoulderMat);
    rightShoulder.position.set(halfRoad + 1.6, -0.01, 0);
    rightShoulder.receiveShadow = true;
    group.add(rightShoulder);

    // Main highway asphalt
    const road = new THREE.Mesh(this.roadGeo, this.roadMat);
    road.receiveShadow = true;
    group.add(road);

    // Metallic guardrails & posts
    const railX = halfRoad + 0.9;
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(this.railGeo, this.railMat);
      rail.position.set(side * railX, 0.58, 0);
      rail.castShadow = true;
      group.add(rail);

      for (let z = -segLen / 2 + 3; z < segLen / 2; z += 6) {
        const post = new THREE.Mesh(this.postGeo, this.poleMat);
        post.position.set(side * (railX + 0.06), 0.42, z);
        group.add(post);
      }
    }

    // Streetlights at both sides (2 per segment)
    const poleOffsetsZ = [-segLen * 0.25, segLen * 0.25];
    for (const z of poleOffsetsZ) {
      for (const side of [-1, 1]) {
        const poleX = side * (halfRoad + 2.2);
        const pole = new THREE.Mesh(this.poleGeo, this.poleMat);
        pole.position.set(poleX, 3.1, z);
        pole.castShadow = true;
        group.add(pole);

        const arm = new THREE.Mesh(this.armGeo, this.poleMat);
        arm.position.set(poleX - side * 0.85, 6.1, z);
        group.add(arm);

        const lamp = new THREE.Mesh(this.lampGeo, this.lampMat);
        lamp.position.set(poleX - side * 1.55, 6.02, z);
        group.add(lamp);
      }
    }

    // Roadside trees for visual speed cues
    const treeRows = [-22, -10, 10, 22];
    for (const z of treeRows) {
      for (const side of [-1, 1]) {
        const offset = 6 + ((Math.abs(z * (index + 1)) * 7) % 14);
        const treeX = side * (halfRoad + offset);
        const trunk = new THREE.Mesh(this.treeTrunkGeo, this.treeTrunkMat);
        trunk.position.set(treeX, 1.1, z);
        group.add(trunk);

        const crown = new THREE.Mesh(this.treeCrownGeo, this.treeCrownMat);
        crown.position.set(treeX, 3.9, z);
        crown.castShadow = true;
        group.add(crown);
      }
    }

    // Place segments extending forward along -Z
    group.position.z = -index * segLen;
    this.scene.add(group);
    return group;
  }

  buildSegments() {
    for (let i = 0; i < ROAD_CONFIG.segmentCount; i += 1) {
      this.segments.push(this.createSegment(i));
    }
  }

  /**
   * Moves road segments relative to player distance or recycles them ahead of the player.
   * Here the player car moves along -Z; segments behind the camera get recycled to the front.
   */
  update(playerZ) {
    const segLen = ROAD_CONFIG.segmentLength;
    const totalLength = segLen * ROAD_CONFIG.segmentCount;

    for (const segment of this.segments) {
      if (segment.position.z - playerZ > segLen * 1.2) {
        segment.position.z -= totalLength;
      }
    }
  }

  dispose() {
    for (const segment of this.segments) {
      this.scene.remove(segment);
    }
    this.segments = [];
    this.roadTexture.dispose();
    for (const geo of this.sharedGeometries) geo.dispose();
    for (const mat of this.sharedMaterials) mat.dispose();
  }
}
