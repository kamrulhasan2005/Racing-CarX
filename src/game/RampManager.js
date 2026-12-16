import * as THREE from 'three';

function createRampSurfaceTexture(accentHex = '#38bdf8', label = 'JUMP') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 512);

  // Side hazard borders
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(238, 0, 18, 512);

  // Glowing forward launch chevrons
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 430; y >= 70; y -= 88) {
    ctx.beginPath();
    ctx.moveTo(56, y + 36);
    ctx.lineTo(128, y);
    ctx.lineTo(200, y + 36);
    ctx.stroke();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates and renders all 7 Asphalt-style jump ramp types along 3D winding circuits
 * (no vertical loops or corkscrews): small, mega, hill, curved barrel-roll, double,
 * elevated bridge-gap, and mountain cliff ramps.
 */
export class RampManager {
  constructor(scene) {
    this.scene = scene;
    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.ramps = [];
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
    const cyanTex = createRampSurfaceTexture('#22d3ee', 'BOOST');
    const goldTex = createRampSurfaceTexture('#facc15', 'JUMP');
    const barrelTex = createRampSurfaceTexture('#f97316', 'ROLL');
    const bridgeTex = createRampSurfaceTexture('#38bdf8', 'GAP');
    this.sharedTextures.push(cyanTex, goldTex, barrelTex, bridgeTex);

    this.mats = {
      small: this.trackMat(new THREE.MeshBasicMaterial({ map: goldTex })),
      hill: this.trackMat(new THREE.MeshBasicMaterial({ map: goldTex })),
      mega: this.trackMat(new THREE.MeshBasicMaterial({ map: cyanTex })),
      curved: this.trackMat(new THREE.MeshBasicMaterial({ map: barrelTex })),
      bridge: this.trackMat(new THREE.MeshBasicMaterial({ map: bridgeTex })),
      cliff: this.trackMat(new THREE.MeshBasicMaterial({ map: cyanTex })),
      side: this.trackMat(new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.65, roughness: 0.35 })),
      rail: this.trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' })),
      barrelRail: this.trackMat(new THREE.MeshBasicMaterial({ color: '#f97316' })),
    };
  }

  populateForTrack(trackSystem) {
    this.clear();
    if (!trackSystem) return;

    const L = trackSystem.totalLength;
    const isNearGap = (s) =>
      trackSystem.gaps.some((g) => Math.abs(trackSystem.signedDeltaS(g.startS, s)) < 45);

    // 1. Place Elevated Bridge Gap Ramps immediately before every Track Gap
    for (const gap of trackSystem.gaps) {
      const length = 13.5;
      const sEnd = trackSystem.wrapS(gap.startS + 0.5);
      const sStart = trackSystem.wrapS(sEnd - length);
      const midFr = trackSystem.sampleAt(sEnd - length * 0.5);
      this.addRamp({
        type: 'bridge',
        sStart,
        sEnd,
        length,
        height: 3.4,
        latCenter: 0,
        halfWidth: Math.max(3.2, midFr.halfWidth - 0.55),
        boost: 1.32,
        barrelRollDir: 0,
        trackSystem,
      });
    }

    // 2. Place remaining ramp varieties along clear, non-tunnel, non-gap sections
    const rampCycle = ['small', 'curved', 'mega', 'hill', 'double', 'cliff'];
    let cycleIdx = 0;
    const step = Math.max(150, (L - 220) / 7);

    for (let s = 135; s < L - 90; s += step) {
      const fr = trackSystem.sampleAt(s);
      if (fr.zone === 'tunnel' || isNearGap(s) || Math.abs(fr.curvature) > 0.015) {
        continue;
      }

      const kind = rampCycle[cycleIdx % rampCycle.length];
      cycleIdx += 1;
      const maxLat = Math.max(2.0, fr.halfWidth - 2.3);

      if (kind === 'double') {
        // Twin side-by-side ramps: Left = flat mega jump, Right = curved barrel-roll ramp
        this.addRamp({
          type: 'mega',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 12.5),
          length: 12.5,
          height: 3.1,
          latCenter: -Math.min(2.6, maxLat),
          halfWidth: 2.15,
          boost: 1.28,
          barrelRollDir: 0,
          trackSystem,
        });
        this.addRamp({
          type: 'curved',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 12.0),
          length: 12.0,
          height: 2.85,
          latCenter: Math.min(2.6, maxLat),
          halfWidth: 2.15,
          boost: 1.25,
          barrelRollDir: 1,
          trackSystem,
        });
      } else if (kind === 'small') {
        this.addRamp({
          type: 'small',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 9.0),
          length: 9.0,
          height: 1.6,
          latCenter: (cycleIdx % 2 === 0 ? 1 : -1) * Math.min(2.2, maxLat * 0.6),
          halfWidth: 2.3,
          boost: 1.15,
          barrelRollDir: 0,
          trackSystem,
        });
      } else if (kind === 'curved') {
        const dir = cycleIdx % 2 === 0 ? 1 : -1;
        this.addRamp({
          type: 'curved',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 11.5),
          length: 11.5,
          height: 2.8,
          latCenter: dir * Math.min(2.1, maxLat * 0.55),
          halfWidth: 2.45,
          boost: 1.25,
          barrelRollDir: dir,
          trackSystem,
        });
      } else if (kind === 'mega') {
        this.addRamp({
          type: 'mega',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 14.0),
          length: 14.0,
          height: 3.55,
          latCenter: 0,
          halfWidth: Math.min(3.4, fr.halfWidth - 1.4),
          boost: 1.34,
          barrelRollDir: 0,
          trackSystem,
        });
      } else if (kind === 'hill') {
        this.addRamp({
          type: 'hill',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 12.0),
          length: 12.0,
          height: 2.35,
          latCenter: 0,
          halfWidth: Math.min(3.2, fr.halfWidth - 1.5),
          boost: 1.22,
          barrelRollDir: 0,
          trackSystem,
        });
      } else {
        // cliff ramp
        this.addRamp({
          type: 'cliff',
          sStart: trackSystem.wrapS(s),
          sEnd: trackSystem.wrapS(s + 12.5),
          length: 12.5,
          height: 3.15,
          latCenter: (cycleIdx % 2 === 0 ? -1 : 1) * Math.min(1.6, maxLat * 0.45),
          halfWidth: 2.7,
          boost: 1.3,
          barrelRollDir: 0,
          trackSystem,
        });
      }
    }
  }

  addRamp({ type, sStart, sEnd, length, height, latCenter, halfWidth, boost, barrelRollDir, trackSystem }) {
    const id = this.ramps.length;
    const slices = 10;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();

    for (let i = 0; i <= slices; i += 1) {
      const u = i / slices;
      const s = trackSystem.wrapS(sStart + u * length);
      const fr = trackSystem.getWorldTransform(s, latCenter, 0, tmpPos, tmpQuat);
      const yLift =
        type === 'curved' ? height * Math.pow(u, 1.32) : height * Math.pow(u, 1.12);
      const twist = barrelRollDir !== 0 ? barrelRollDir * u * 0.38 : 0;

      const leftPt = fr.center
        .clone()
        .addScaledVector(fr.right, latCenter - halfWidth)
        .addScaledVector(fr.up, 0.06 + yLift + Math.max(0, -twist * halfWidth));
      const rightPt = fr.center
        .clone()
        .addScaledVector(fr.right, latCenter + halfWidth)
        .addScaledVector(fr.up, 0.06 + yLift + Math.max(0, twist * halfWidth));

      positions.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
      normals.push(fr.up.x, fr.up.y, fr.up.z, fr.up.x, fr.up.y, fr.up.z);
      uvs.push(0, 1 - u, 1, 1 - u);
    }

    for (let i = 0; i < slices; i += 1) {
      const a = i * 2;
      const b = i * 2 + 1;
      const c = (i + 1) * 2;
      const d = (i + 1) * 2 + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }

    const deckGeo = this.trackGeo(new THREE.BufferGeometry());
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    deckGeo.setIndex(indices);

    const mesh = new THREE.Mesh(deckGeo, this.mats[type] || this.mats.mega);
    this.rootGroup.add(mesh);

    // Side structural walls under the ramp so it sits solidly on the road
    const sideMat = this.mats.side;
    const railMat = barrelRollDir !== 0 ? this.mats.barrelRail : this.mats.rail;
    for (const side of [-1, 1]) {
      const sPos = [];
      const sIdx = [];
      for (let i = 0; i <= slices; i += 1) {
        const u = i / slices;
        const s = trackSystem.wrapS(sStart + u * length);
        const fr = trackSystem.sampleAt(s);
        const yLift =
          type === 'curved' ? height * Math.pow(u, 1.32) : height * Math.pow(u, 1.12);
        const twist = barrelRollDir !== 0 ? barrelRollDir * u * 0.38 : 0;
        const twistLift = side < 0 ? Math.max(0, -twist * halfWidth) : Math.max(0, twist * halfWidth);

        const base = fr.center.clone().addScaledVector(fr.right, latCenter + side * halfWidth);
        const top = base.clone().addScaledVector(fr.up, 0.08 + yLift + twistLift);
        sPos.push(base.x, base.y, base.z, top.x, top.y, top.z);
      }
      for (let i = 0; i < slices; i += 1) {
        const a = i * 2;
        const b = i * 2 + 1;
        const c = (i + 1) * 2;
        const d = (i + 1) * 2 + 1;
        sIdx.push(a, b, d, a, d, c, d, b, a, c, d, a);
      }
      const wallGeo = this.trackGeo(new THREE.BufferGeometry());
      wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      wallGeo.setIndex(sIdx);
      wallGeo.computeVertexNormals();
      this.rootGroup.add(new THREE.Mesh(wallGeo, sideMat));

      // Glowing edge strip at launch lip
      const endFr = trackSystem.getWorldTransform(sEnd, latCenter, 0, tmpPos, tmpQuat);
      const lipGlow = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.18, 0.25, 1.4)),
        railMat
      );
      lipGlow.position
        .copy(endFr.center)
        .addScaledVector(endFr.right, latCenter + side * halfWidth)
        .addScaledVector(endFr.up, height + 0.15);
      lipGlow.quaternion.copy(tmpQuat);
      this.rootGroup.add(lipGlow);
    }

    this.ramps.push({
      id,
      type,
      sStart,
      sEnd,
      length,
      height,
      latCenter,
      halfWidth,
      boost,
      barrelRollDir,
      slopeAngle: Math.atan2(height, length),
    });
  }

  /**
   * Queries ramp surface height & slope angle at track coordinate (s, lateralOffset).
   */
  getRampAt(s, lateralOffset, trackSystem) {
    for (const ramp of this.ramps) {
      const dsFromStart = trackSystem.signedDeltaS(ramp.sStart, s);
      if (dsFromStart >= 0 && dsFromStart <= ramp.length) {
        if (Math.abs(lateralOffset - ramp.latCenter) <= ramp.halfWidth + 0.35) {
          const u = dsFromStart / ramp.length;
          const surfaceY =
            ramp.type === 'curved'
              ? ramp.height * Math.pow(u, 1.32)
              : ramp.height * Math.pow(u, 1.12);
          return {
            ramp,
            u,
            surfaceY,
            slopeAngle: ramp.slopeAngle,
          };
        }
      }
    }
    return null;
  }

  getRamps() {
    return this.ramps;
  }

  clear() {
    while (this.rootGroup.children.length > 0) {
      this.rootGroup.remove(this.rootGroup.children[0]);
    }
    this.ramps = [];
  }

  dispose() {
    this.clear();
    this.scene.remove(this.rootGroup);
    for (const geo of this.sharedGeometries) geo.dispose();
    for (const mat of this.sharedMaterials) mat.dispose();
    for (const tex of this.sharedTextures) tex.dispose();
    this.sharedGeometries = [];
    this.sharedMaterials = [];
    this.sharedTextures = [];
  }
}
