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

function createAsphaltTexture(environmentId) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = environmentId === 'bridge' ? '#2e3440' : '#272c35';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 16000; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const shade = 30 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const lanePx = canvas.width / ROAD_CONFIG.laneCount;
  for (let lane = 0; lane < ROAD_CONFIG.laneCount; lane += 1) {
    const cx = lanePx * (lane + 0.5);
    const grad = ctx.createLinearGradient(cx - 55, 0, cx + 55, 0);
    grad.addColorStop(0, 'rgba(12, 15, 22, 0)');
    grad.addColorStop(0.5, 'rgba(12, 15, 22, 0.25)');
    grad.addColorStop(1, 'rgba(12, 15, 22, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 55, 0, 110, canvas.height);
  }

  ctx.fillStyle = '#facc15';
  ctx.fillRect(14, 0, 10, canvas.height);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(canvas.width - 24, 0, 10, canvas.height);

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

  // City crosswalk stripes near segment edge
  if (environmentId === 'city') {
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let x = 44; x < canvas.width - 60; x += 56) {
      ctx.fillRect(x, 60, 28, 72);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, environmentId === 'city' ? 2 : 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Manages recycled 3D highway segments customized per Environment (City, Countryside,
 * Suspension Bridge, Coastal Highway, Mountain Highway) and Day/Evening lighting.
 */
export class RoadManager {
  constructor(scene, maxAnisotropy = 4, environmentId = 'city', timeOfDay = 'day') {
    this.scene = scene;
    this.environmentId = environmentId;
    this.timeOfDay = timeOfDay;
    this.segments = [];
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.roadTexture = createAsphaltTexture(environmentId);
    this.roadTexture.anisotropy = maxAnisotropy;

    this.initSharedAssets();
    this.buildSegments();
  }

  trackGeo(geo) {
    this.sharedGeometries.push(geo);
    return geo;
  }

  trackMat(mat) {
    this.sharedMaterials.push(mat);
    return mat;
  }

  initSharedAssets() {
    const roadW = ROAD_CONFIG.roadWidth;
    const segLen = ROAD_CONFIG.segmentLength;
    const isEvening = this.timeOfDay === 'evening';

    this.roadGeo = this.trackGeo(new THREE.PlaneGeometry(roadW, segLen));
    this.roadGeo.rotateX(-Math.PI / 2);
    this.roadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: this.roadTexture,
        roughness: isEvening ? 0.58 : 0.78,
        metalness: isEvening ? 0.22 : 0.08,
      })
    );

    this.shoulderGeo = this.trackGeo(new THREE.PlaneGeometry(3.4, segLen));
    this.shoulderGeo.rotateX(-Math.PI / 2);
    this.shoulderMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: this.environmentId === 'city' ? '#64748b' : '#1e242d',
        roughness: 0.88,
      })
    );

    const groundColors = {
      city: '#1e293b',
      countryside: '#22543d',
      bridge: isEvening ? '#082f49' : '#0284c7',
      coastal: isEvening ? '#0c4a6e' : '#0369a1',
      mountain: '#334155',
    };

    this.groundGeo = this.trackGeo(new THREE.PlaneGeometry(180, segLen));
    this.groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: groundColors[this.environmentId] || '#1e293b',
        roughness: this.environmentId === 'bridge' || this.environmentId === 'coastal' ? 0.35 : 0.95,
        metalness: this.environmentId === 'bridge' || this.environmentId === 'coastal' ? 0.3 : 0.0,
      })
    );

    this.railGeo = this.trackGeo(new THREE.BoxGeometry(0.2, 0.42, segLen));
    this.railMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: this.environmentId === 'bridge' ? '#991b1b' : '#cbd5e1',
        metalness: 0.65,
        roughness: 0.35,
      })
    );

    this.postGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.85, 0.14));
    this.poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8));
    this.armGeo = this.trackGeo(new THREE.BoxGeometry(1.8, 0.1, 0.1));
    this.lampGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.12, 0.25));

    this.poleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.7, roughness: 0.35 })
    );
    this.lampMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: isEvening ? '#fde047' : '#fef9c3' })
    );

    // Environment-specific shared materials
    this.buildingMatA = this.trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.65 }));
    this.buildingMatB = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 }));
    this.windowGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: isEvening ? '#fde047' : '#bae6fd' })
    );

    this.treeTrunkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 }));
    this.treeCrownMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 }));
    this.palmLeafMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.75 }));
    this.sandMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.95 }));
    this.rockMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.92 }));
    this.barnMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.8 }));
    this.steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.75, roughness: 0.3 }));
    this.cableMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.8, roughness: 0.25 }));
    this.trainRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.5, roughness: 0.35 }));
    this.trainWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#f8fafc', metalness: 0.4, roughness: 0.4 }));
    this.tunnelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 }));
  }

  addCityScenery(group, index, halfRoad, segLen) {
    // Sidewalk curbs
    const curbGeo = this.trackGeo(new THREE.BoxGeometry(3.4, 0.22, segLen));
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, this.shoulderMat);
      curb.position.set(side * (halfRoad + 1.7), 0.1, 0);
      group.add(curb);
    }

    // Skyscrapers flanking both sides
    const zSlots = [-20, 0, 20];
    for (const z of zSlots) {
      for (const side of [-1, 1]) {
        const seed = Math.abs((index + 1) * 13 + z * side);
        const h = 14 + (seed % 24);
        const w = 8 + (seed % 5);
        const d = 12;
        const bGeo = this.trackGeo(new THREE.BoxGeometry(w, h, d));
        const building = new THREE.Mesh(bGeo, seed % 2 === 0 ? this.buildingMatA : this.buildingMatB);
        const bx = side * (halfRoad + 8 + w / 2);
        building.position.set(bx, h / 2, z);
        building.castShadow = true;
        group.add(building);

        // Glowing window strips on road-facing facade
        const winGeo = this.trackGeo(new THREE.BoxGeometry(0.25, h * 0.72, d * 0.72));
        const win = new THREE.Mesh(winGeo, this.windowGlowMat);
        win.position.set(bx - side * (w / 2 + 0.02), h * 0.52, z);
        group.add(win);
      }
    }

    // Traffic signal pole every 2nd segment
    if (index % 2 === 0) {
      const sigPole = new THREE.Mesh(this.poleGeo, this.poleMat);
      sigPole.position.set(halfRoad + 1.4, 3.1, -24);
      group.add(sigPole);

      const box = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 1.2, 0.45)), this.buildingMatB);
      box.position.set(halfRoad + 1.4, 5.2, -24);
      group.add(box);

      const greenLight = new THREE.Mesh(
        this.trackGeo(new THREE.SphereGeometry(0.14, 8, 8)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: '#22c55e' }))
      );
      greenLight.position.set(halfRoad + 1.4, 4.9, -23.75);
      group.add(greenLight);
    }
  }

  addCountrysideScenery(group, index, halfRoad, segLen) {
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 7));
    const crownGeo = this.trackGeo(new THREE.ConeGeometry(1.7, 4.4, 7));

    for (const z of [-22, -8, 8, 22]) {
      for (const side of [-1, 1]) {
        const offset = 6.5 + ((Math.abs(z * (index + 1)) * 7) % 16);
        const tx = side * (halfRoad + offset);
        const trunk = new THREE.Mesh(trunkGeo, this.treeTrunkMat);
        trunk.position.set(tx, 1.1, z);
        group.add(trunk);

        const crown = new THREE.Mesh(crownGeo, this.treeCrownMat);
        crown.position.set(tx, 4.0, z);
        crown.castShadow = true;
        group.add(crown);
      }
    }

    // Barn / Farmhouse on alternating segments
    if (index % 2 === 0) {
      const barn = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(7, 4.2, 9)), this.barnMat);
      barn.position.set(-(halfRoad + 16), 2.1, 0);
      barn.castShadow = true;
      group.add(barn);

      const roof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(5.8, 2.4, 4)), this.poleMat);
      roof.position.set(-(halfRoad + 16), 5.3, 0);
      roof.rotation.y = Math.PI / 4;
      group.add(roof);
    }

    // Overhead Train Bridge on every 3rd segment (inspired by reference 09)
    if (index % 3 === 1) {
      const deck = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(ROAD_CONFIG.roadWidth + 24, 1.2, 4.2)),
        this.steelMat
      );
      deck.position.set(0, 8.2, 0);
      group.add(deck);

      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(2.2, 8.5, 4.2)),
          this.rockMat
        );
        pillar.position.set(side * (halfRoad + 5.5), 4.25, 0);
        group.add(pillar);
      }

      // Passenger train on the overpass
      for (let c = -1; c <= 1; c += 1) {
        const car = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(9.2, 2.4, 2.8)),
          c === 1 ? this.trainRedMat : this.trainWhiteMat
        );
        car.position.set(c * 10, 10.0, 0);
        group.add(car);
      }
    }
  }

  addBridgeScenery(group, index, halfRoad, segLen) {
    // Bridge deck raised slightly over water
    const deck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(ROAD_CONFIG.roadWidth + 4.4, 0.8, segLen)),
      this.poleMat
    );
    deck.position.y = -0.45;
    group.add(deck);

    // Tall A-frame bridge towers + suspension cables every 2nd segment
    if (index % 2 === 0) {
      const towerGeo = this.trackGeo(new THREE.BoxGeometry(1.1, 24, 1.4));
      for (const side of [-1, 1]) {
        const tower = new THREE.Mesh(towerGeo, this.steelMat);
        tower.position.set(side * (halfRoad + 2.4), 11.5, 0);
        tower.castShadow = true;
        group.add(tower);

        // Angled suspension cables fanning out
        for (const cz of [-18, -10, 10, 18]) {
          const cable = new THREE.Mesh(
            this.trackGeo(new THREE.CylinderGeometry(0.05, 0.05, 22, 6)),
            this.cableMat
          );
          cable.position.set(side * (halfRoad + 1.8), 10.5, cz * 0.5);
          cable.rotation.x = cz > 0 ? -0.62 : 0.62;
          group.add(cable);
        }
      }

      const crossBeam = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(ROAD_CONFIG.roadWidth + 5.8, 1.1, 1.2)),
        this.steelMat
      );
      crossBeam.position.set(0, 21, 0);
      group.add(crossBeam);
    }
  }

  addCoastalScenery(group, index, halfRoad, segLen) {
    // Sandy beach strip on right (+X)
    const beach = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(18, segLen)),
      this.sandMat
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(halfRoad + 11, -0.02, 0);
    group.add(beach);

    // Rocky cliffs on left (-X)
    for (const z of [-20, 0, 20]) {
      const h = 10 + ((Math.abs(z + index * 7)) % 14);
      const cliff = new THREE.Mesh(
        this.trackGeo(new THREE.ConeGeometry(8, h, 5)),
        this.rockMat
      );
      cliff.position.set(-(halfRoad + 12), h * 0.45, z);
      group.add(cliff);
    }

    // Palm trees along coastal roadside
    const palmTrunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.16, 0.25, 5.4, 7));
    const frondGeo = this.trackGeo(new THREE.ConeGeometry(2.1, 1.3, 6));
    for (const z of [-18, 0, 18]) {
      for (const side of [-1, 1]) {
        const px = side * (halfRoad + 3.4);
        const trunk = new THREE.Mesh(palmTrunkGeo, this.treeTrunkMat);
        trunk.position.set(px, 2.7, z);
        trunk.rotation.z = side * -0.12;
        group.add(trunk);

        const frond = new THREE.Mesh(frondGeo, this.palmLeafMat);
        frond.position.set(px + side * 0.35, 5.4, z);
        group.add(frond);
      }
    }
  }

  addMountainScenery(group, index, halfRoad, segLen) {
    // Rugged peaks on both sides
    for (const z of [-18, 0, 18]) {
      for (const side of [-1, 1]) {
        const h = 15 + ((Math.abs((index + 2) * 11 + z * side)) % 18);
        const peak = new THREE.Mesh(
          this.trackGeo(new THREE.ConeGeometry(11, h, 5)),
          this.rockMat
        );
        peak.position.set(side * (halfRoad + 13), h * 0.46, z);
        group.add(peak);
      }
    }

    // Mountain Tunnel every 3rd segment
    if (index % 3 === 1) {
      const wallGeo = this.trackGeo(new THREE.BoxGeometry(2.2, 6.2, segLen));
      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(wallGeo, this.tunnelMat);
        wall.position.set(side * (halfRoad + 2.2), 3.1, 0);
        group.add(wall);
      }
      const ceiling = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(ROAD_CONFIG.roadWidth + 6.6, 1.6, segLen)),
        this.tunnelMat
      );
      ceiling.position.set(0, 6.6, 0);
      group.add(ceiling);

      // Warm tunnel ceiling strip lights
      for (const lz of [-18, 0, 18]) {
        const strip = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(3.2, 0.16, 2.6)),
          this.lampMat
        );
        strip.position.set(0, 5.75, lz);
        group.add(strip);
      }
    }
  }

  createSegment(index) {
    const group = new THREE.Group();
    const roadW = ROAD_CONFIG.roadWidth;
    const halfRoad = roadW / 2;
    const segLen = ROAD_CONFIG.segmentLength;

    const ground = new THREE.Mesh(this.groundGeo, this.groundMat);
    ground.position.y = this.environmentId === 'bridge' ? -2.8 : -0.06;
    ground.receiveShadow = true;
    group.add(ground);

    const leftShoulder = new THREE.Mesh(this.shoulderGeo, this.shoulderMat);
    leftShoulder.position.set(-halfRoad - 1.7, -0.01, 0);
    leftShoulder.receiveShadow = true;
    group.add(leftShoulder);

    const rightShoulder = new THREE.Mesh(this.shoulderGeo, this.shoulderMat);
    rightShoulder.position.set(halfRoad + 1.7, -0.01, 0);
    rightShoulder.receiveShadow = true;
    group.add(rightShoulder);

    const road = new THREE.Mesh(this.roadGeo, this.roadMat);
    road.receiveShadow = true;
    group.add(road);

    // Guardrails & posts
    const railX = halfRoad + 0.9;
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(this.railGeo, this.railMat);
      rail.position.set(side * railX, 0.58, 0);
      rail.castShadow = true;
      group.add(rail);

      for (let z = -segLen / 2 + 4; z < segLen / 2; z += 8) {
        const post = new THREE.Mesh(this.postGeo, this.poleMat);
        post.position.set(side * (railX + 0.06), 0.42, z);
        group.add(post);
      }
    }

    // Streetlights (skip inside mountain tunnel segments)
    const isTunnelSeg = this.environmentId === 'mountain' && index % 3 === 1;
    if (!isTunnelSeg) {
      for (const z of [-segLen * 0.25, segLen * 0.25]) {
        for (const side of [-1, 1]) {
          const poleX = side * (halfRoad + 2.2);
          const pole = new THREE.Mesh(this.poleGeo, this.poleMat);
          pole.position.set(poleX, 3.1, z);
          group.add(pole);

          const arm = new THREE.Mesh(this.armGeo, this.poleMat);
          arm.position.set(poleX - side * 0.85, 6.1, z);
          group.add(arm);

          const lamp = new THREE.Mesh(this.lampGeo, this.lampMat);
          lamp.position.set(poleX - side * 1.55, 6.02, z);
          group.add(lamp);
        }
      }
    }

    if (this.environmentId === 'city') {
      this.addCityScenery(group, index, halfRoad, segLen);
    } else if (this.environmentId === 'countryside') {
      this.addCountrysideScenery(group, index, halfRoad, segLen);
    } else if (this.environmentId === 'bridge') {
      this.addBridgeScenery(group, index, halfRoad, segLen);
    } else if (this.environmentId === 'coastal') {
      this.addCoastalScenery(group, index, halfRoad, segLen);
    } else if (this.environmentId === 'mountain') {
      this.addMountainScenery(group, index, halfRoad, segLen);
    }

    group.position.z = -index * segLen;
    this.scene.add(group);
    return group;
  }

  buildSegments() {
    for (let i = 0; i < ROAD_CONFIG.segmentCount; i += 1) {
      this.segments.push(this.createSegment(i));
    }
  }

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
