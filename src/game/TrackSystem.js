import * as THREE from 'three';

const TRACK_SAMPLES = 640;

/**
 * Hand-crafted closed-loop 3D circuit blueprints.
 * Each point: { x, y, z, hw (halfWidth m), zone?: 'normal'|'bridge'|'tunnel'|'narrow' }
 * Every track passes through (0, 0, 95) -> (0, 0, 0) -> (0, 0, -120) so the 6-car grid
 * starts cleanly on a level straight aligned along -Z.
 */
const TRACK_BLUEPRINTS = {
  coastal: {
    name: 'Winding Coastal Highway',
    laps: 2,
    gapFracs: [0.18],
    points: [
      { x: 0, y: 0, z: 95, hw: 7.4 },
      { x: 0, y: 0, z: 0, hw: 7.4 },
      { x: 0, y: 2.0, z: -120, hw: 7.4 },
      // Elevated coastal bridge (with jump gap)
      { x: 32, y: 10.5, z: -245, hw: 6.0, zone: 'bridge' },
      { x: 118, y: 11.0, z: -360, hw: 6.0, zone: 'bridge' },
      // Cliffside climb into U-turn hairpin crest
      { x: 235, y: 17.5, z: -420, hw: 6.8 },
      { x: 325, y: 18.0, z: -345, hw: 6.6 },
      { x: 295, y: 10.0, z: -225, hw: 6.8 },
      // Deep coastal dip & fast ocean S-curves downhill
      { x: 180, y: 2.5, z: -155, hw: 7.2 },
      { x: 210, y: 6.0, z: -30, hw: 7.2 },
      { x: 315, y: 1.5, z: 85, hw: 7.0 },
      // Seaside cliff tunnel
      { x: 280, y: 4.5, z: 225, hw: 6.0, zone: 'tunnel' },
      { x: 165, y: 6.5, z: 300, hw: 6.0, zone: 'tunnel' },
      // Narrow headland chicane back to coast straight
      { x: 42, y: 3.0, z: 285, hw: 5.6, zone: 'narrow' },
      { x: -35, y: 1.0, z: 205, hw: 6.8 },
    ],
  },

  city: {
    name: 'Modern City Racing Circuit',
    laps: 2,
    gapFracs: [0.68],
    points: [
      { x: 0, y: 0, z: 95, hw: 7.6 },
      { x: 0, y: 0, z: 0, hw: 7.6 },
      { x: 0, y: 0, z: -135, hw: 7.6 },
      // Elevated city highway crest
      { x: 55, y: 5.5, z: -240, hw: 7.4 },
      { x: 175, y: 7.5, z: -275, hw: 7.4 },
      // Technical S-chicane dip
      { x: 265, y: 2.0, z: -200, hw: 6.4 },
      { x: 215, y: 4.5, z: -95, hw: 6.4 },
      { x: 305, y: 1.0, z: 10, hw: 6.8 },
      // Underpass city tunnel deep dip
      { x: 315, y: -4.2, z: 135, hw: 6.0, zone: 'tunnel' },
      { x: 230, y: -3.5, z: 245, hw: 6.0, zone: 'tunnel' },
      // Elevated urban overpass gap
      { x: 115, y: 6.0, z: 290, hw: 6.8, zone: 'bridge' },
      { x: 40, y: 5.5, z: 215, hw: 5.8, zone: 'bridge' },
      { x: -65, y: 2.0, z: 245, hw: 6.8 },
      { x: -115, y: 0.5, z: 175, hw: 7.2 },
      { x: -42, y: 0, z: 120, hw: 7.4 },
    ],
  },

  mountain: {
    name: 'Mountain Racing Track',
    laps: 2,
    gapFracs: [0.64],
    points: [
      { x: 0, y: 0, z: 95, hw: 7.0 },
      { x: 0, y: 0, z: 0, hw: 7.0 },
      { x: 0, y: 3.5, z: -120, hw: 6.8 },
      // Steep alpine ascent & switchback crests
      { x: -45, y: 12.5, z: -235, hw: 6.4 },
      { x: 45, y: 21.0, z: -335, hw: 6.2 },
      { x: 155, y: 27.5, z: -395, hw: 6.2 },
      // Tight mountain hairpin summit
      { x: 255, y: 29.0, z: -340, hw: 6.0 },
      { x: 230, y: 22.0, z: -225, hw: 6.0 },
      // Carved mountain rock tunnel
      { x: 135, y: 17.5, z: -150, hw: 5.8, zone: 'tunnel' },
      { x: 185, y: 13.5, z: -35, hw: 5.8, zone: 'tunnel' },
      // Fast downhill gorge bridge with jump gap
      { x: 285, y: 11.5, z: 70, hw: 5.6, zone: 'bridge' },
      { x: 255, y: 8.5, z: 195, hw: 5.6, zone: 'bridge' },
      // Deep valley dip back to base straight
      { x: 145, y: 1.5, z: 270, hw: 6.6 },
      { x: 25, y: 3.5, z: 245, hw: 6.4 },
      { x: -35, y: 0.5, z: 175, hw: 6.8 },
    ],
  },

  countryside: {
    name: 'Countryside Racing Track',
    laps: 2,
    gapFracs: [0.67],
    points: [
      { x: 0, y: 0, z: 95, hw: 7.4 },
      { x: 0, y: 0, z: 0, hw: 7.4 },
      { x: 0, y: 1.5, z: -130, hw: 7.4 },
      // Rolling green valley crests & dips
      { x: -65, y: 6.5, z: -255, hw: 7.2 },
      { x: -165, y: 8.0, z: -330, hw: 7.0 },
      // U-turn around hilltop farm
      { x: -275, y: 4.5, z: -265, hw: 6.8 },
      { x: -260, y: 0.5, z: -140, hw: 6.8 },
      // Flowing S-curves dip across meadow
      { x: -155, y: 0.0, z: -70, hw: 7.2 },
      { x: -210, y: 3.5, z: 50, hw: 7.0 },
      // River bridge with jump gap
      { x: -290, y: 7.0, z: 165, hw: 5.6, zone: 'bridge' },
      { x: -235, y: 6.5, z: 270, hw: 5.6, zone: 'bridge' },
      // Wide rural fast bend
      { x: -115, y: 1.5, z: 300, hw: 7.2 },
      { x: -15, y: 0.5, z: 240, hw: 6.4 },
      { x: 35, y: 0, z: 165, hw: 7.2 },
    ],
  },

  circuit: {
    name: 'Pro GP Circuit',
    laps: 2,
    gapFracs: [0.62],
    points: [
      { x: 0, y: 0, z: 95, hw: 8.2 },
      { x: 0, y: 0, z: 0, hw: 8.2 },
      { x: 0, y: 0, z: -160, hw: 8.2 },
      // Turn 1-2 banked parabolic crest
      { x: 65, y: 4.0, z: -290, hw: 8.0 },
      { x: 205, y: 7.0, z: -340, hw: 7.8 },
      // Double hairpin technical dip
      { x: 325, y: 3.5, z: -270, hw: 7.2 },
      { x: 295, y: 0.5, z: -155, hw: 7.2 },
      { x: 185, y: 2.0, z: -115, hw: 7.2 },
      { x: 170, y: 1.5, z: -5, hw: 6.8 },
      // Elevated jump bridge & under-grandstand tunnel
      { x: 275, y: 5.5, z: 70, hw: 6.4, zone: 'bridge' },
      { x: 310, y: -2.0, z: 185, hw: 6.6, zone: 'tunnel' },
      { x: 215, y: -1.5, z: 285, hw: 7.4 },
      // High-speed banked parabola onto main pit straight
      { x: 85, y: 2.5, z: 305, hw: 8.0 },
      { x: -45, y: 1.0, z: 225, hw: 8.0 },
      { x: -30, y: 0, z: 145, hw: 8.2 },
    ],
  },

  bridge: {
    name: 'Grand Suspension Circuit',
    laps: 2,
    gapFracs: [0.22, 0.72],
    points: [
      { x: 0, y: 4.0, z: 95, hw: 7.2, zone: 'bridge' },
      { x: 0, y: 4.0, z: 0, hw: 7.2, zone: 'bridge' },
      { x: 0, y: 6.5, z: -150, hw: 7.2, zone: 'bridge' },
      { x: 45, y: 10.0, z: -285, hw: 6.6, zone: 'bridge' },
      { x: 165, y: 11.0, z: -365, hw: 6.6, zone: 'bridge' },
      // Harbor island dip
      { x: 295, y: 3.5, z: -315, hw: 7.0 },
      { x: 325, y: 1.5, z: -185, hw: 7.0 },
      { x: 225, y: 2.5, z: -90, hw: 6.8 },
      { x: 275, y: 4.0, z: 45, hw: 6.4 },
      // Cross-bay return bridge with jump gap
      { x: 245, y: 8.5, z: 195, hw: 5.8, zone: 'bridge' },
      { x: 135, y: 8.0, z: 285, hw: 5.8, zone: 'bridge' },
      { x: 10, y: 2.0, z: 265, hw: 6.8 },
      { x: -45, y: 3.5, z: 175, hw: 7.0 },
    ],
  },
};

export function getTrackBlueprint(environmentId) {
  return TRACK_BLUEPRINTS[environmentId] || TRACK_BLUEPRINTS.coastal;
}

/**
 * Parametric closed-loop 3D spline circuit with arc-length lookup, curvature, banking,
 * variable width, checkpoints, sharp-turn warnings, and mini-map projection.
 */
export const TUNNEL_ROOF_Y = 7.2;

export class TrackSystem {
  constructor(environmentId = 'coastal') {
    this.environmentId = environmentId;
    const blueprint = getTrackBlueprint(environmentId);
    this.name = blueprint.name;
    this.defaultLaps = blueprint.laps || 2;
    this.samples = [];
    this.checkpoints = [];
    this.turnSigns = [];
    this.gaps = [];
    this.tunnels = [];
    this.totalLength = 0;

    this.build(blueprint);
  }

  build(blueprint) {
    const pts = blueprint.points;
    const nCtrl = pts.length;
    const curve = new THREE.CatmullRomCurve3(
      pts.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
      true,
      'centripetal',
      0.5
    );

    // Build dense raw LUT for uniform arc-length resampling
    const denseCount = 2400;
    const densePts = curve.getPoints(denseCount);
    const cumLen = new Float64Array(denseCount + 1);
    cumLen[0] = 0;
    for (let i = 1; i <= denseCount; i += 1) {
      cumLen[i] = cumLen[i - 1] + densePts[i].distanceTo(densePts[i - 1]);
    }
    this.totalLength = cumLen[denseCount];

    const worldUp = new THREE.Vector3(0, 1, 0);
    const rawFrames = [];

    let denseIdx = 0;
    for (let i = 0; i < TRACK_SAMPLES; i += 1) {
      const targetS = (i / TRACK_SAMPLES) * this.totalLength;
      while (denseIdx < denseCount - 1 && cumLen[denseIdx + 1] < targetS) {
        denseIdx += 1;
      }
      const segSpan = Math.max(1e-6, cumLen[denseIdx + 1] - cumLen[denseIdx]);
      const alpha = (targetS - cumLen[denseIdx]) / segSpan;
      const u = THREE.MathUtils.clamp((denseIdx + alpha) / denseCount, 0, 1);

      const center = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();

      // Interpolate half-width and zone from nearest control segment
      const ctrlF = u * nCtrl;
      const c0 = Math.floor(ctrlF) % nCtrl;
      const c1 = (c0 + 1) % nCtrl;
      const cf = ctrlF - Math.floor(ctrlF);
      const smoothCf = cf * cf * (3 - 2 * cf);
      const halfWidth = THREE.MathUtils.lerp(pts[c0].hw, pts[c1].hw, smoothCf);
      const zone = cf < 0.5 ? pts[c0].zone || 'normal' : pts[c1].zone || 'normal';

      rawFrames.push({
        s: targetS,
        center,
        forward: tangent,
        halfWidth,
        zone,
      });
    }

    const ds = this.totalLength / TRACK_SAMPLES;

    // Second pass: signed horizontal curvature & smooth banking
    const rawCurv = new Float64Array(TRACK_SAMPLES);
    for (let i = 0; i < TRACK_SAMPLES; i += 1) {
      const prev = rawFrames[(i - 4 + TRACK_SAMPLES) % TRACK_SAMPLES].forward;
      const next = rawFrames[(i + 4) % TRACK_SAMPLES].forward;
      const span = 8 * ds;
      // Positive curvature = turning RIGHT (clockwise when viewed from +Y)
      const crossY = prev.x * next.z - prev.z * prev.x;
      rawCurv[i] = crossY / span;
    }

    // Smooth curvature over 11-sample window for fluid camera/road banking
    for (let i = 0; i < TRACK_SAMPLES; i += 1) {
      let curvSum = 0;
      for (let k = -5; k <= 5; k += 1) {
        curvSum += rawCurv[(i + k + TRACK_SAMPLES) % TRACK_SAMPLES];
      }
      const curvature = curvSum / 11;

      const f = rawFrames[i];
      const flatRight = new THREE.Vector3().crossVectors(f.forward, worldUp).normalize();
      const flatUp = new THREE.Vector3().crossVectors(flatRight, f.forward).normalize();

      // Bank into turns smoothly (suppress banking on steep bridges/start straight)
      const bankLimit = f.zone === 'bridge' ? 0.06 : 0.21;
      const startProtect = Math.min(1, Math.min(f.s, this.totalLength - f.s) / 90);
      const bankAngle = THREE.MathUtils.clamp(curvature * 14 * startProtect, -bankLimit, bankLimit);

      const cosB = Math.cos(bankAngle);
      const sinB = Math.sin(bankAngle);
      // Bank toward inside of turn: if curving right (+bankAngle), right side drops slightly (-up)
      const right = flatRight
        .clone()
        .multiplyScalar(cosB)
        .addScaledVector(flatUp, -sinB)
        .normalize();
      const up = new THREE.Vector3().crossVectors(right, f.forward).normalize();

      this.samples.push({
        s: f.s,
        center: f.center,
        forward: f.forward,
        right,
        up,
        curvature,
        bankAngle,
        halfWidth: f.halfWidth,
        zone: f.zone,
      });
    }

    // Build 4 intermediate Checkpoints (20%, 40%, 60%, 80%)
    this.checkpoints = [0.2, 0.4, 0.6, 0.8].map((frac, idx) => ({
      index: idx,
      s: this.totalLength * frac,
      frac,
    }));

    // Build jumpable Road Gaps (bridge/highway breaks requiring a ramp jump!)
    const gapFracs = blueprint.gapFracs || [0.65];
    this.gaps = gapFracs.map((frac) => {
      const startS = this.totalLength * frac;
      const length = 19.5;
      return { startS, endS: startS + length, length };
    });

    // Detect sharp turns / hairpins for road chevron warning signs (~42m before apex)
    this.turnSigns = [];
    let lastSignS = -120;
    for (let i = 0; i < TRACK_SAMPLES; i += 4) {
      const sample = this.samples[i];
      if (Math.abs(sample.curvature) > 0.006 && sample.s - lastSignS > 95 && sample.s > 110) {
        const signS = (sample.s - 42 + this.totalLength) % this.totalLength;
        const dir = sample.curvature > 0 ? 1 : -1; // +1 right turn, -1 left turn
        this.turnSigns.push({
          s: signS,
          turnS: sample.s,
          dir,
          severity: Math.abs(sample.curvature) > 0.0115 ? 'hairpin' : 'sharp',
        });
        lastSignS = sample.s;
      }
    }

    // Precompute contiguous tunnel roof spans matching RoadManager 28m tunnel blocks
    this.tunnels = [];
    const tunnelStep = 28;
    const nSteps = Math.floor(this.totalLength / tunnelStep);
    for (let i = 0; i < nSteps; i += 1) {
      const sCenter = i * tunnelStep;
      const fr = this.sampleAt(sCenter);
      if (fr.zone === 'tunnel' && !this.getGapAt(sCenter)) {
        const startS = Math.max(0, sCenter - tunnelStep * 0.5);
        const endS = Math.min(this.totalLength, sCenter + tunnelStep * 0.5 + 1.5);
        if (this.tunnels.length > 0 && startS <= this.tunnels[this.tunnels.length - 1].endS + 0.5) {
          this.tunnels[this.tunnels.length - 1].endS = Math.max(
            this.tunnels[this.tunnels.length - 1].endS,
            endS
          );
        } else {
          this.tunnels.push({ startS, endS });
        }
      }
    }

    this.computeMinimapProjection();
  }

  computeMinimapProjection() {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const s of this.samples) {
      if (s.center.x < minX) minX = s.center.x;
      if (s.center.x > maxX) maxX = s.center.x;
      if (s.center.z < minZ) minZ = s.center.z;
      if (s.center.z > maxZ) maxZ = s.center.z;
    }

    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = Math.max(spanX, spanZ);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    this.mapTransform = { cx, cz, scale };

    // Downsample to 128 clean points for lightweight HUD rendering
    this.minimapPoints = [];
    const step = Math.floor(TRACK_SAMPLES / 128);
    for (let i = 0; i < TRACK_SAMPLES; i += step) {
      const p = this.samples[i].center;
      this.minimapPoints.push(this.projectToMinimap(p.x, p.z));
    }

    this.minimapCheckpoints = this.checkpoints.map((cp) => {
      const fr = this.sampleAt(cp.s);
      return this.projectToMinimap(fr.center.x, fr.center.z);
    });
    const startFrame = this.sampleAt(0);
    this.minimapStart = this.projectToMinimap(startFrame.center.x, startFrame.center.z);
  }

  projectToMinimap(worldX, worldZ) {
    const { cx, cz, scale } = this.mapTransform;
    // Normalized [0.1 .. 0.9] coordinates inside square minimap canvas
    return {
      x: 0.5 + ((worldX - cx) / scale) * 0.78,
      y: 0.5 + ((worldZ - cz) / scale) * 0.78,
    };
  }

  wrapS(s) {
    const L = this.totalLength;
    return ((s % L) + L) % L;
  }

  sampleAt(s, target = null) {
    const wrapped = this.wrapS(s);
    const exactIdx = (wrapped / this.totalLength) * TRACK_SAMPLES;
    const i0 = Math.floor(exactIdx) % TRACK_SAMPLES;
    const i1 = (i0 + 1) % TRACK_SAMPLES;
    const t = exactIdx - Math.floor(exactIdx);

    const a = this.samples[i0];
    const b = this.samples[i1];

    const out = target || {
      s: wrapped,
      center: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      curvature: 0,
      bankAngle: 0,
      halfWidth: 7.2,
      zone: a.zone,
    };

    out.s = wrapped;
    out.center.lerpVectors(a.center, b.center, t);
    out.forward.lerpVectors(a.forward, b.forward, t).normalize();
    out.right.lerpVectors(a.right, b.right, t).normalize();
    out.up.lerpVectors(a.up, b.up, t).normalize();
    out.curvature = THREE.MathUtils.lerp(a.curvature, b.curvature, t);
    out.bankAngle = THREE.MathUtils.lerp(a.bankAngle, b.bankAngle, t);
    out.halfWidth = THREE.MathUtils.lerp(a.halfWidth, b.halfWidth, t);
    out.zone = t < 0.5 ? a.zone : b.zone;
    return out;
  }

  /**
   * Computes signed world position & basis matrix for an entity at (s, lateralOffset, headingErr).
   */
  getWorldTransform(s, lateralOffset = 0, headingErr = 0, outPos = new THREE.Vector3(), outQuat = new THREE.Quaternion()) {
    const frame = this.sampleAt(s);
    outPos.copy(frame.center).addScaledVector(frame.right, lateralOffset);

    // Local car forward is -Z, right is +X, up is +Y
    const rotMat = new THREE.Matrix4().makeBasis(
      frame.right,
      frame.up,
      frame.forward.clone().negate()
    );
    outQuat.setFromRotationMatrix(rotMat);

    if (headingErr !== 0) {
      const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), headingErr);
      outQuat.multiply(yawQ);
    }
    return frame;
  }

  /**
   * Returns an upcoming sharp/hairpin turn warning if player is 15..75m ahead of one.
   */
  getUpcomingTurnWarning(s) {
    const wrapped = this.wrapS(s);
    for (const sign of this.turnSigns) {
      const dist = (sign.turnS - wrapped + this.totalLength) % this.totalLength;
      if (dist > 12 && dist < 85) {
        return { dir: sign.dir, severity: sign.severity, dist: Math.round(dist) };
      }
    }
    return null;
  }

  /**
   * Returns gap object { startS, endS, length } if arc-length s lies inside a jump gap.
   */
  getGapAt(s) {
    const wrapped = this.wrapS(s);
    for (const gap of this.gaps) {
      if (wrapped >= gap.startS && wrapped <= gap.endS) {
        return gap;
      }
    }
    return null;
  }

  /**
   * Returns tunnel span { startS, endS } if arc-length s lies inside/atop a tunnel section.
   */
  getTunnelAt(s) {
    const wrapped = this.wrapS(s);
    for (const t of this.tunnels) {
      if (wrapped >= t.startS && wrapped <= t.endS) {
        return t;
      }
    }
    return null;
  }

  /**
   * Signed shortest delta along the closed loop from sA to sB in [-L/2, +L/2].
   */
  signedDeltaS(sA, sB) {
    const L = this.totalLength;
    let d = (this.wrapS(sB) - this.wrapS(sA));
    if (d > L * 0.5) d -= L;
    if (d < -L * 0.5) d += L;
    return d;
  }
}
