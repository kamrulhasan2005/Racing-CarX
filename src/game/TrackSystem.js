import * as THREE from 'three';

const MAIN_SAMPLES = 960;
const BRANCH_SAMPLES = 240;
const WORLD_SCALE = 1.85;
export const TUNNEL_ROOF_Y = 7.2;

/**
 * Multi-level Asphalt 8 style closed-loop circuits with:
 * - Physical 3D figure-8 overpass/underpass highway crossings (12m–15m clearance)
 * - Split-level Upper Express Highway branches that fork, elevate above buildings/roads, and merge back
 * - Bridges, illuminated tunnels, elevated turns, hill crests, deep dips, and jumpable bridge gaps
 * - ZERO vertical 360 loops or corkscrews.
 */
const TRACK_BLUEPRINTS = {
  coastal: {
    name: 'Metropolis Bay Overpass',
    laps: 2,
    gapFracs: [0.18],
    points: [
      { x: 0, y: 0, z: 100, hw: 9.0 },
      { x: 0, y: 0, z: 10, hw: 9.0 },
      { x: 0, y: 1.0, z: -135, hw: 8.8 },
      // Elevated coastal suspension bridge (with jump gap)
      { x: 38, y: 11.5, z: -265, hw: 8.0, zone: 'bridge' },
      { x: 140, y: 13.0, z: -375, hw: 8.0, zone: 'bridge' },
      // Elevated Turn 1 & Turn 2 high above cliff/city
      { x: 270, y: 16.0, z: -410, hw: 8.4 },
      { x: 360, y: 16.5, z: -305, hw: 8.4 },
      { x: 310, y: 13.5, z: -195, hw: 8.4 },
      // Descend into Lower Underpass & Tunnel passing UNDERNEATH the Overpass at (155, -10)
      { x: 205, y: 2.5, z: -135, hw: 8.4 },
      { x: 155, y: -1.5, z: -70, hw: 8.4, zone: 'tunnel' },
      { x: 155, y: -2.0, z: -10, hw: 8.4, zone: 'underpass' },
      { x: 165, y: -1.5, z: 85, hw: 8.4, zone: 'tunnel' },
      { x: 185, y: 0.0, z: 195, hw: 9.0 },
      // Wide lower southern bay road (Fork plaza -> goes UNDER Express Overbridge at y=15m!)
      { x: 290, y: 1.5, z: 255, hw: 8.8 },
      { x: 385, y: 9.5, z: 155, hw: 8.6 },
      { x: 345, y: 14.5, z: 25, hw: 8.4, zone: 'overpass' },
      { x: 245, y: 14.5, z: -10, hw: 8.2, zone: 'bridge' },
      { x: 155, y: 14.5, z: -10, hw: 8.2, zone: 'bridge' },
      { x: 55, y: 14.5, z: -5, hw: 8.2, zone: 'overpass' },
      // Keep full >=13.5m height past x=0, then descend west & line up onto straight!
      { x: -35, y: 13.8, z: 22, hw: 8.2, zone: 'overpass' },
      { x: -115, y: 5.5, z: 115, hw: 8.6 },
      { x: -85, y: 0.5, z: 245, hw: 8.8 },
      { x: 0, y: 0, z: 265, hw: 9.0 },
      { x: 0, y: 0, z: 185, hw: 9.0 },
    ],
    branch: {
      id: 'upper_branch',
      label: 'Skyline Upper Flyover',
      splitFrac: 0.55,
      mergeFrac: 0.72,
      midPoints: [
        { x: 265, y: 14.5, z: 285, hw: 7.6, zone: 'overpass' },
        { x: 395, y: 15.0, z: 255, hw: 7.6, zone: 'bridge' },
        { x: 425, y: 14.8, z: 135, hw: 7.6, zone: 'overpass' },
      ],
    },
  },

  city: {
    name: 'Skyway Double-Deck Circuit',
    laps: 2,
    gapFracs: [0.19],
    points: [
      { x: 0, y: 0, z: 100, hw: 9.2 },
      { x: 0, y: 0, z: 10, hw: 9.2 },
      { x: 0, y: 1.0, z: -140, hw: 9.0 },
      // Urban sky-bridge above buildings (with jump gap)
      { x: 48, y: 12.0, z: -265, hw: 8.2, zone: 'bridge' },
      { x: 175, y: 14.0, z: -320, hw: 8.2, zone: 'bridge' },
      // Elevated downtown turn & S-bend
      { x: 295, y: 14.5, z: -245, hw: 8.4 },
      { x: 270, y: 8.5, z: -135, hw: 8.4 },
      // Lower city subway/underpass road crossing beneath overpass at (175, 25)
      { x: 175, y: -2.5, z: -65, hw: 8.4, zone: 'tunnel' },
      { x: 175, y: -3.0, z: 25, hw: 8.4, zone: 'underpass' },
      { x: 195, y: -2.0, z: 135, hw: 8.6, zone: 'tunnel' },
      { x: 255, y: 0.5, z: 245, hw: 9.0 },
      // Climb onto Upper Downtown Highway crossing at y = 14.5m above (175, 25)
      { x: 370, y: 8.5, z: 200, hw: 8.6 },
      { x: 355, y: 14.0, z: 80, hw: 8.4, zone: 'overpass' },
      { x: 265, y: 14.5, z: 25, hw: 8.2, zone: 'bridge' },
      { x: 175, y: 14.5, z: 25, hw: 8.2, zone: 'bridge' },
      { x: 65, y: 14.5, z: 25, hw: 8.2, zone: 'overpass' },
      { x: -35, y: 13.5, z: 45, hw: 8.4, zone: 'overpass' },
      { x: -115, y: 5.5, z: 130, hw: 8.8 },
      { x: -85, y: 0.5, z: 255, hw: 9.0 },
      { x: 0, y: 0, z: 265, hw: 9.2 },
      { x: 0, y: 0, z: 185, hw: 9.2 },
    ],
    branch: {
      id: 'upper_branch',
      label: 'Midtown Express Viaduct',
      splitFrac: 0.54,
      mergeFrac: 0.71,
      midPoints: [
        { x: 255, y: 14.0, z: 260, hw: 7.6, zone: 'overpass' },
        { x: 385, y: 14.8, z: 240, hw: 7.6, zone: 'bridge' },
        { x: 410, y: 14.5, z: 120, hw: 7.6, zone: 'overpass' },
      ],
    },
  },

  mountain: {
    name: 'Alpine Canyon Flyover',
    laps: 2,
    gapFracs: [0.20],
    points: [
      { x: 0, y: 0, z: 100, hw: 8.8 },
      { x: 0, y: 0, z: 10, hw: 8.8 },
      { x: 0, y: 3.5, z: -135, hw: 8.6 },
      // Canyon bridge ascent (with gap)
      { x: 35, y: 15.0, z: -265, hw: 7.8, zone: 'bridge' },
      { x: 145, y: 21.0, z: -365, hw: 7.8, zone: 'bridge' },
      // Summit switchback hairpins
      { x: 275, y: 25.0, z: -380, hw: 8.2 },
      { x: 345, y: 23.0, z: -275, hw: 8.2 },
      // Descend into carved lower mountain gorge tunnel underpass at (175, -10)
      { x: 245, y: 10.5, z: -185, hw: 8.2 },
      { x: 175, y: 3.0, z: -85, hw: 8.0, zone: 'tunnel' },
      { x: 175, y: 1.5, z: -10, hw: 8.2, zone: 'underpass' },
      { x: 195, y: 1.5, z: 110, hw: 8.4 },
      { x: 280, y: 3.5, z: 215, hw: 8.6 },
      // Climb high ridge bridge crossing above gorge at y = 18.0m
      { x: 375, y: 12.0, z: 120, hw: 8.2 },
      { x: 320, y: 18.0, z: 15, hw: 8.0, zone: 'overpass' },
      { x: 175, y: 18.0, z: -10, hw: 8.0, zone: 'bridge' },
      { x: 55, y: 16.5, z: -5, hw: 8.0, zone: 'overpass' },
      { x: -35, y: 15.0, z: 20, hw: 8.2, zone: 'overpass' },
      { x: -115, y: 6.0, z: 120, hw: 8.4 },
      { x: -85, y: 0.5, z: 250, hw: 8.6 },
      { x: 0, y: 0, z: 265, hw: 8.8 },
      { x: 0, y: 0, z: 185, hw: 8.8 },
    ],
    branch: {
      id: 'upper_branch',
      label: 'Cliffside Ridge Platform',
      splitFrac: 0.53,
      mergeFrac: 0.72,
      midPoints: [
        { x: 265, y: 16.5, z: 245, hw: 7.4, zone: 'overpass' },
        { x: 385, y: 17.8, z: 225, hw: 7.4, zone: 'bridge' },
        { x: 410, y: 17.8, z: 110, hw: 7.4, zone: 'overpass' },
      ],
    },
  },

  countryside: {
    name: 'Valley Viaduct Circuit',
    laps: 2,
    gapFracs: [0.18],
    points: [
      { x: 0, y: 0, z: 100, hw: 9.0 },
      { x: 0, y: 0, z: 10, hw: 9.0 },
      { x: 0, y: 1.0, z: -135, hw: 8.8 },
      // River valley bridge (with gap)
      { x: 40, y: 10.5, z: -265, hw: 7.8, zone: 'bridge' },
      { x: 150, y: 11.5, z: -365, hw: 7.8, zone: 'bridge' },
      // Hilltop barn U-turn
      { x: 280, y: 13.5, z: -355, hw: 8.4 },
      { x: 335, y: 9.5, z: -235, hw: 8.4 },
      // Lower valley road & stone underpass at (170, 0)
      { x: 215, y: 1.5, z: -135, hw: 8.4 },
      { x: 170, y: -1.5, z: -55, hw: 8.2, zone: 'tunnel' },
      { x: 170, y: -2.0, z: 0, hw: 8.2, zone: 'underpass' },
      { x: 185, y: -1.0, z: 115, hw: 8.6 },
      { x: 275, y: 1.0, z: 225, hw: 8.8 },
      // Upper viaduct bridge passing over valley underpass at y = 14m
      { x: 365, y: 8.5, z: 135, hw: 8.4 },
      { x: 315, y: 14.0, z: 15, hw: 8.2, zone: 'overpass' },
      { x: 170, y: 14.0, z: 0, hw: 8.2, zone: 'bridge' },
      { x: 55, y: 14.0, z: 10, hw: 8.2, zone: 'overpass' },
      { x: -35, y: 13.5, z: 32, hw: 8.2, zone: 'overpass' },
      { x: -115, y: 5.5, z: 120, hw: 8.6 },
      { x: -85, y: 0.5, z: 250, hw: 8.8 },
      { x: 0, y: 0, z: 265, hw: 9.0 },
      { x: 0, y: 0, z: 185, hw: 9.0 },
    ],
    branch: {
      id: 'upper_branch',
      label: 'Hilltop Stone Viaduct',
      splitFrac: 0.54,
      mergeFrac: 0.72,
      midPoints: [
        { x: 260, y: 14.0, z: 250, hw: 7.4, zone: 'overpass' },
        { x: 385, y: 14.8, z: 240, hw: 7.4, zone: 'bridge' },
        { x: 410, y: 14.5, z: 115, hw: 7.4, zone: 'overpass' },
      ],
    },
  },

  circuit: {
    name: 'Apex Multi-Tier GP',
    laps: 2,
    gapFracs: [0.19],
    points: [
      { x: 0, y: 0, z: 100, hw: 9.4 },
      { x: 0, y: 0, z: 10, hw: 9.4 },
      { x: 0, y: 0.5, z: -155, hw: 9.2 },
      // High-speed banked sky-deck bridge (with jump gap)
      { x: 48, y: 11.5, z: -280, hw: 8.4, zone: 'bridge' },
      { x: 175, y: 13.5, z: -355, hw: 8.4, zone: 'bridge' },
      // Parabolic double-apex arena turns
      { x: 305, y: 14.5, z: -310, hw: 8.6 },
      { x: 335, y: 9.5, z: -185, hw: 8.6 },
      // Lower GP pit underpass tunnel below Turn-9 flyover at (175, 10)
      { x: 215, y: 0.5, z: -110, hw: 8.4 },
      { x: 175, y: -2.5, z: -45, hw: 8.2, zone: 'tunnel' },
      { x: 175, y: -2.5, z: 10, hw: 8.2, zone: 'underpass' },
      { x: 190, y: -1.0, z: 130, hw: 8.8 },
      { x: 280, y: 1.5, z: 235, hw: 9.0 },
      // Upper GP Grandstand Overpass crossing at y = 14.5m above (175, 10)
      { x: 375, y: 9.0, z: 140, hw: 8.4 },
      { x: 325, y: 14.5, z: 20, hw: 8.2, zone: 'overpass' },
      { x: 175, y: 14.5, z: 10, hw: 8.2, zone: 'bridge' },
      { x: 55, y: 14.5, z: 15, hw: 8.4, zone: 'overpass' },
      { x: -35, y: 13.5, z: 35, hw: 8.4, zone: 'overpass' },
      { x: -115, y: 5.5, z: 125, hw: 8.8 },
      { x: -85, y: 0.5, z: 255, hw: 9.0 },
      { x: 0, y: 0, z: 265, hw: 9.4 },
      { x: 0, y: 0, z: 185, hw: 9.4 },
    ],
    branch: {
      id: 'upper_branch',
      label: 'GP Upper Sky-Deck',
      splitFrac: 0.53,
      mergeFrac: 0.72,
      midPoints: [
        { x: 265, y: 14.5, z: 260, hw: 7.6, zone: 'overpass' },
        { x: 385, y: 15.2, z: 250, hw: 7.6, zone: 'bridge' },
        { x: 415, y: 15.0, z: 120, hw: 7.6, zone: 'overpass' },
      ],
    },
  },

  bridge: {
    name: 'Grand Harbor Double-Deck',
    laps: 2,
    gapFracs: [0.18],
    points: [
      { x: 0, y: 4.0, z: 100, hw: 9.0, zone: 'bridge' },
      { x: 0, y: 4.0, z: 10, hw: 9.0, zone: 'bridge' },
      { x: 0, y: 5.5, z: -145, hw: 8.8, zone: 'bridge' },
      // Upper suspension span (with gap)
      { x: 45, y: 14.0, z: -275, hw: 8.0, zone: 'bridge' },
      { x: 165, y: 15.5, z: -355, hw: 8.0, zone: 'bridge' },
      { x: 300, y: 15.0, z: -305, hw: 8.2, zone: 'bridge' },
      { x: 325, y: 9.0, z: -185, hw: 8.2 },
      // Lower Harbor Deck crossing beneath Upper Span at (165, -5)
      { x: 205, y: 0.5, z: -100, hw: 8.2, zone: 'bridge' },
      { x: 165, y: -0.5, z: -5, hw: 8.2, zone: 'underpass' },
      { x: 190, y: 0.5, z: 120, hw: 8.6, zone: 'bridge' },
      { x: 280, y: 3.0, z: 230, hw: 8.8, zone: 'bridge' },
      // Upper Harbor Crossing at y = 16.0m above Lower Deck (-0.5m -> 16.5m clearance!)
      { x: 380, y: 11.0, z: 135, hw: 8.2, zone: 'bridge' },
      { x: 320, y: 16.0, z: 10, hw: 8.0, zone: 'bridge' },
      { x: 165, y: 16.0, z: -5, hw: 8.0, zone: 'bridge' },
      { x: 55, y: 16.0, z: 10, hw: 8.0, zone: 'bridge' },
      { x: -35, y: 15.8, z: 45, hw: 8.2, zone: 'bridge' },
      { x: -115, y: 8.5, z: 135, hw: 8.4, zone: 'bridge' },
      { x: -85, y: 4.5, z: 255, hw: 8.8, zone: 'bridge' },
      { x: 0, y: 4.0, z: 265, hw: 9.0, zone: 'bridge' },
      { x: 0, y: 4.0, z: 185, hw: 9.0, zone: 'bridge' },
    ],
    branch: {
      id: 'upper_branch',
      label: 'Upper Suspension Span',
      splitFrac: 0.53,
      mergeFrac: 0.72,
      midPoints: [
        { x: 265, y: 15.5, z: 255, hw: 7.4, zone: 'bridge' },
        { x: 385, y: 16.5, z: 240, hw: 7.4, zone: 'bridge' },
        { x: 420, y: 16.2, z: 115, hw: 7.4, zone: 'bridge' },
      ],
    },
  },
};

export function getTrackBlueprint(environmentId) {
  const raw = TRACK_BLUEPRINTS[environmentId] || TRACK_BLUEPRINTS.coastal;
  const scalePt = (p, extraHw = 0) => ({
    ...p,
    x: Math.round(p.x * WORLD_SCALE),
    z: Math.round(p.z * WORLD_SCALE),
    hw: Number(((p.hw || 8.2) + extraHw).toFixed(1)),
  });
  return {
    ...raw,
    points: raw.points.map((p) => scalePt(p, 0)),
    branch: raw.branch
      ? {
          ...raw.branch,
          midPoints: raw.branch.midPoints.map((p, idx) => ({
            ...scalePt(p, 0),
            x: Math.round(p.x * WORLD_SCALE) + (idx === 0 ? 0 : idx === 2 ? 42 : 38),
            z: Math.round(p.z * WORLD_SCALE) + (idx < 2 ? 36 : 0),
          })),
        }
      : null,
  };
}

/**
 * Multi-Level Overlapping & Branching 3D Spline Track Graph.
 * Maintains distinct road segments ('main' + 'upper_branch') with exact 3D elevation,
 * overpasses, underpasses, tunnels, bridges, gaps, and multi-level surface matching.
 */
export class TrackSystem {
  constructor(environmentId = 'coastal') {
    this.environmentId = environmentId;
    const blueprint = getTrackBlueprint(environmentId);
    this.name = blueprint.name;
    this.defaultLaps = blueprint.laps || 2;

    this.segments = {}; // segmentId -> { id, samples, totalLength, isLoop, splitS, mergeS, splitFrac, mergeFrac }
    this.samples = []; // alias for main segment samples (compatibility)
    this.checkpoints = [];
    this.turnSigns = [];
    this.gaps = [];
    this.tunnels = [];
    this.totalLength = 0;

    this.build(blueprint);
  }

  buildSplineSegment({ id, points, isLoop, sampleCount, totalMainLength, splitFrac = 0, mergeFrac = 1 }) {
    const nCtrl = points.length;
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(p.x, p.y, p.z)),
      isLoop,
      'centripetal',
      0.5
    );

    const denseCount = sampleCount * 8;
    const densePts = curve.getPoints(denseCount);
    const cumLen = new Float64Array(denseCount + 1);
    cumLen[0] = 0;
    for (let i = 1; i <= denseCount; i += 1) {
      cumLen[i] = cumLen[i - 1] + densePts[i].distanceTo(densePts[i - 1]);
    }
    const segLength = cumLen[denseCount];

    const worldUp = new THREE.Vector3(0, 1, 0);
    const rawFrames = [];

    let denseIdx = 0;
    for (let i = 0; i < sampleCount; i += 1) {
      const targetS = (i / (isLoop ? sampleCount : sampleCount - 1)) * segLength;
      while (denseIdx < denseCount - 1 && cumLen[denseIdx + 1] < targetS) {
        denseIdx += 1;
      }
      const segSpan = Math.max(1e-6, cumLen[denseIdx + 1] - cumLen[denseIdx]);
      const alpha = (targetS - cumLen[denseIdx]) / segSpan;
      const u = THREE.MathUtils.clamp((denseIdx + alpha) / denseCount, 0, 1);

      // Interpolate exact arc-length point along densePts so s matches 3D distance 1:1 (zero speed pinches!)
      const center = densePts[denseIdx].clone().lerp(densePts[Math.min(denseCount, denseIdx + 1)], alpha);
      const tPrev = densePts[Math.max(0, denseIdx - 2)];
      const tNext = densePts[Math.min(denseCount, denseIdx + 3)];
      const tangent = new THREE.Vector3().subVectors(tNext, tPrev).normalize();

      const ctrlF = u * (isLoop ? nCtrl : nCtrl - 1);
      const c0 = Math.min(nCtrl - 1, Math.floor(ctrlF));
      const c1 = isLoop ? (c0 + 1) % nCtrl : Math.min(nCtrl - 1, c0 + 1);
      const cf = ctrlF - Math.floor(ctrlF);
      const smoothCf = cf * cf * (3 - 2 * cf);
      const halfWidth = THREE.MathUtils.lerp(points[c0].hw, points[c1].hw, smoothCf);
      const zone = cf < 0.5 ? points[c0].zone || 'normal' : points[c1].zone || 'normal';

      rawFrames.push({
        s: targetS,
        uSeg: targetS / Math.max(1, segLength),
        center,
        forward: tangent,
        halfWidth,
        zone,
      });
    }

    const ds = segLength / sampleCount;
    const rawCurv = new Float64Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      const idxPrev = isLoop ? (i - 4 + sampleCount) % sampleCount : Math.max(0, i - 4);
      const idxNext = isLoop ? (i + 4) % sampleCount : Math.min(sampleCount - 1, i + 4);
      const prev = rawFrames[idxPrev].forward;
      const next = rawFrames[idxNext].forward;
      const span = Math.max(ds, (isLoop ? 8 : Math.max(1, idxNext - idxPrev)) * ds);
      const crossY = prev.x * next.z - prev.z * next.x;
      rawCurv[i] = crossY / span;
    }

    const samples = [];
    for (let i = 0; i < sampleCount; i += 1) {
      let curvSum = 0;
      let count = 0;
      for (let k = -5; k <= 5; k += 1) {
        const idx = isLoop ? (i + k + sampleCount) % sampleCount : i + k;
        if (idx >= 0 && idx < sampleCount) {
          curvSum += rawCurv[idx];
          count += 1;
        }
      }
      const curvature = curvSum / Math.max(1, count);
      const f = rawFrames[i];
      const flatRight = new THREE.Vector3().crossVectors(f.forward, worldUp).normalize();
      const flatUp = new THREE.Vector3().crossVectors(flatRight, f.forward).normalize();

      const bankLimit = f.zone === 'bridge' || f.zone === 'overpass' ? 0.035 : 0.065;
      const edgeProtect = isLoop
        ? Math.min(1, Math.min(f.s, segLength - f.s) / 90)
        : Math.min(1, Math.min(f.s, segLength - f.s) / 40);
      const bankAngle = THREE.MathUtils.clamp(curvature * 7.5 * edgeProtect, -bankLimit, bankLimit);

      const cosB = Math.cos(bankAngle);
      const sinB = Math.sin(bankAngle);
      const right = flatRight
        .clone()
        .multiplyScalar(cosB)
        .addScaledVector(flatUp, -sinB)
        .normalize();
      const up = new THREE.Vector3().crossVectors(right, f.forward).normalize();

      const progressFrac = isLoop
        ? f.s / Math.max(1, totalMainLength || segLength)
        : THREE.MathUtils.lerp(splitFrac, mergeFrac, f.uSeg);

      samples.push({
        segmentId: id,
        s: f.s,
        progressFrac,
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

    return {
      id,
      isLoop,
      samples,
      totalLength: segLength,
      splitFrac,
      mergeFrac,
      splitS: splitFrac * (totalMainLength || segLength),
      mergeS: mergeFrac * (totalMainLength || segLength),
    };
  }

  build(blueprint) {
    const mainSeg = this.buildSplineSegment({
      id: 'main',
      points: blueprint.points,
      isLoop: true,
      sampleCount: MAIN_SAMPLES,
      totalMainLength: 0,
    });
    this.segments.main = mainSeg;
    this.samples = mainSeg.samples;
    this.totalLength = mainSeg.totalLength;
    this.branches = [];

    const addDynamicSideBranch = ({
      id,
      label,
      side,
      splitFrac,
      mergeFrac,
      midFracs,
      midOffsets,
      midHeights,
      midZones,
      fixedMidPoints = null,
    }) => {
      const splitS = splitFrac * this.totalLength;
      const mergeS = mergeFrac * this.totalLength;
      const startFrame = this.sampleAt(splitS, null, 'main');
      const flareOutFrame = this.sampleAt(splitS + 44, null, 'main');
      const climbFrame = this.sampleAt(splitS + 120, null, 'main');
      const flareInFrame = this.sampleAt(mergeS - 54, null, 'main');
      const endFrame = this.sampleAt(mergeS, null, 'main');

      const seamOffStart = side * Math.max(1.2, startFrame.halfWidth - 6.8);
      const seamOffEnd = side * Math.max(1.0, endFrame.halfWidth - 7.0);
      const fullClearStart = side * (flareOutFrame.halfWidth + 22.0);
      const fullClearClimb = side * (climbFrame.halfWidth + 28.0);
      const fullClearEnd = side * (flareInFrame.halfWidth + 24.0);

      let innerMids;
      if (fixedMidPoints) {
        innerMids = fixedMidPoints;
      } else {
        innerMids = midFracs.map((f, idx) => {
          const mf = this.sampleAt(f * this.totalLength, null, 'main');
          const lat = side * (mf.halfWidth + (midOffsets[idx] ?? 24));
          const explicitH = midHeights[idx];
          return {
            x: mf.center.x + mf.right.x * lat,
            y: explicitH !== null && explicitH !== undefined ? Math.max(mf.center.y, explicitH) : mf.center.y + 0.4,
            z: mf.center.z + mf.right.z * lat,
            hw: 7.4,
            zone: midZones[idx] || 'overpass',
          };
        });
      }

      const branchPts = [
        {
          x: startFrame.center.x + startFrame.right.x * seamOffStart,
          y: startFrame.center.y,
          z: startFrame.center.z + startFrame.right.z * seamOffStart,
          hw: 7.4,
          zone: startFrame.zone === 'bridge' ? 'bridge' : 'normal',
        },
        {
          x: flareOutFrame.center.x + flareOutFrame.right.x * fullClearStart,
          y: flareOutFrame.center.y,
          z: flareOutFrame.center.z + flareOutFrame.right.z * fullClearStart,
          hw: 7.4,
          zone: 'normal',
        },
        {
          x: climbFrame.center.x + climbFrame.right.x * fullClearClimb,
          y: Math.max(climbFrame.center.y + 4.8, 9.5),
          z: climbFrame.center.z + climbFrame.right.z * fullClearClimb,
          hw: 7.4,
          zone: 'overpass',
        },
        ...innerMids,
        {
          x: flareInFrame.center.x + flareInFrame.right.x * fullClearEnd,
          y: flareInFrame.center.y + 0.15,
          z: flareInFrame.center.z + flareInFrame.right.z * fullClearEnd,
          hw: 7.4,
          zone: endFrame.center.y > 4 ? 'overpass' : 'normal',
        },
        {
          x: endFrame.center.x + endFrame.right.x * seamOffEnd,
          y: endFrame.center.y,
          z: endFrame.center.z + endFrame.right.z * seamOffEnd,
          hw: 7.4,
          zone: endFrame.center.y > 4 ? 'overpass' : 'normal',
        },
      ];

      const branchSeg = this.buildSplineSegment({
        id,
        points: branchPts,
        isLoop: false,
        sampleCount: BRANCH_SAMPLES,
        totalMainLength: this.totalLength,
        splitFrac,
        mergeFrac,
      });
      branchSeg.label = label;
      branchSeg.side = side;
      this.segments[id] = branchSeg;
      this.branches.push(branchSeg);
    };

    // Overbridge #1 (North-West Skyway Express — LEFT fork side = -1)
    addDynamicSideBranch({
      id: 'upper_north',
      label: 'North Sky-Viaduct Overbridge',
      side: -1,
      splitFrac: 0.09,
      mergeFrac: 0.23,
      midFracs: [0.135, 0.165, 0.195],
      midOffsets: [34, 40, 34],
      midHeights: [15.5, 18.0, 16.5],
      midZones: ['overpass', 'bridge', 'overpass'],
    });

    // Overbridge #2 (East Grand Sky-Bridge — RIGHT fork side = +1, soaring over East curves!)
    addDynamicSideBranch({
      id: 'upper_east',
      label: 'East Summit Overbridge',
      side: 1,
      splitFrac: 0.26,
      mergeFrac: 0.40,
      midFracs: [0.305, 0.335, 0.365],
      midOffsets: [34, 40, 34],
      midHeights: [16.5, 19.0, 16.0],
      midZones: ['overpass', 'bridge', 'overpass'],
    });

    // Overbridge #3 (South Harbor/Midtown Double-Deck — RIGHT fork side = +1)
    if (blueprint.branch) {
      const b = blueprint.branch;
      addDynamicSideBranch({
        id: b.id,
        label: b.label,
        side: 1,
        splitFrac: b.splitFrac,
        mergeFrac: b.mergeFrac,
        midFracs: [
          b.splitFrac + (b.mergeFrac - b.splitFrac) * 0.28,
          b.splitFrac + (b.mergeFrac - b.splitFrac) * 0.52,
          b.splitFrac + (b.mergeFrac - b.splitFrac) * 0.74,
        ],
        midOffsets: [34, 42, 34],
        midHeights: [15.5, 18.0, 15.0],
        midZones: ['overpass', 'bridge', 'overpass'],
      });
    }

    // Overbridge #4 (Triple-Deck High Skyway Flyover — LEFT fork side = -1, above main overpass!)
    addDynamicSideBranch({
      id: 'upper_cross',
      label: 'Skyline High-Deck Overbridge',
      side: -1,
      splitFrac: 0.74,
      mergeFrac: 0.84,
      midFracs: [0.77, 0.79, 0.815],
      midOffsets: [34, 38, 32],
      midHeights: [18.5, 21.5, 17.5],
      midZones: ['bridge', 'overpass', 'bridge'],
    });

    // Overbridge #5 (West Approach Express Flyover — RIGHT side = +1, sweeping into home straight!)
    addDynamicSideBranch({
      id: 'upper_west',
      label: 'West Apex Overbridge',
      side: 1,
      splitFrac: 0.855,
      mergeFrac: 0.96,
      midFracs: [0.89, 0.915, 0.938],
      midOffsets: [32, 36, 32],
      midHeights: [13.5, 11.5, null],
      midZones: ['bridge', 'overpass', 'normal'],
    });

    // Checkpoints evenly along main loop
    this.checkpoints = [0.2, 0.4, 0.6, 0.8].map((frac, idx) => ({
      index: idx,
      s: this.totalLength * frac,
      frac,
    }));

    // Build jumpable Road Gaps on main loop
    const gapFracs = blueprint.gapFracs || [0.16];
    this.gaps = gapFracs.map((frac) => {
      const startS = this.totalLength * frac;
      const length = 19.5;
      return { startS, endS: startS + length, length };
    });

    // Detect sharp turns & hairpins across all segments for warning signs
    this.turnSigns = [];
    for (const seg of Object.values(this.segments)) {
      let lastSignS = -120;
      const step = 4;
      for (let i = 0; i < seg.samples.length; i += step) {
        const sample = seg.samples[i];
        const minS = seg.isLoop ? 110 : 35;
        if (Math.abs(sample.curvature) > 0.006 && sample.s - lastSignS > 95 && sample.s > minS) {
          const signS = seg.isLoop
            ? (sample.s - 42 + seg.totalLength) % seg.totalLength
            : Math.max(10, sample.s - 36);
          const dir = sample.curvature > 0 ? 1 : -1;
          this.turnSigns.push({
            segmentId: seg.id,
            s: signS,
            turnS: sample.s,
            dir,
            severity: Math.abs(sample.curvature) > 0.0115 ? 'hairpin' : 'sharp',
          });
          lastSignS = sample.s;
        }
      }
    }

    // Precompute contiguous tunnel spans on main matching RoadManager 28m chunks
    this.tunnels = [];
    const tunnelStep = 28;
    const nSteps = Math.floor(this.totalLength / tunnelStep);
    for (let i = 0; i < nSteps; i += 1) {
      const sCenter = i * tunnelStep;
      const fr = this.sampleAt(sCenter, null, 'main');
      if (fr.zone === 'tunnel' && !this.getGapAt(sCenter, 'main')) {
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

    for (const seg of Object.values(this.segments)) {
      for (const s of seg.samples) {
        if (s.center.x < minX) minX = s.center.x;
        if (s.center.x > maxX) maxX = s.center.x;
        if (s.center.z < minZ) minZ = s.center.z;
        if (s.center.z > maxZ) maxZ = s.center.z;
      }
    }

    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const scale = Math.max(spanX, spanZ);
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    this.mapTransform = { cx, cz, scale };

    // Project main loop points (plus height-tagged overpass points!)
    this.minimapPoints = [];
    const mainStep = Math.floor(this.segments.main.samples.length / 136);
    for (let i = 0; i < this.segments.main.samples.length; i += mainStep) {
      const smp = this.segments.main.samples[i];
      const p = this.projectToMinimap(smp.center.x, smp.center.z);
      this.minimapPoints.push({ ...p, y: smp.center.y, zone: smp.zone });
    }

    // Project split-level elevated branches separately for distinct mini-map rendering
    this.minimapBranches = [];
    for (const seg of Object.values(this.segments)) {
      if (seg.id === 'main') continue;
      const bStep = Math.max(1, Math.floor(seg.samples.length / 44));
      const pts = [];
      for (let i = 0; i < seg.samples.length; i += bStep) {
        const smp = seg.samples[i];
        pts.push(this.projectToMinimap(smp.center.x, smp.center.z));
      }
      const last = seg.samples[seg.samples.length - 1];
      pts.push(this.projectToMinimap(last.center.x, last.center.z));
      this.minimapBranches.push({ id: seg.id, label: seg.label, points: pts });
    }

    this.minimapCheckpoints = this.checkpoints.map((cp) => {
      const fr = this.sampleAt(cp.s, null, 'main');
      return this.projectToMinimap(fr.center.x, fr.center.z);
    });
    const startFrame = this.sampleAt(0, null, 'main');
    this.minimapStart = this.projectToMinimap(startFrame.center.x, startFrame.center.z);
  }

  projectToMinimap(worldX, worldZ) {
    const { cx, cz, scale } = this.mapTransform;
    return {
      x: 0.5 + ((worldX - cx) / scale) * 0.78,
      y: 0.5 + ((worldZ - cz) / scale) * 0.78,
    };
  }

  getSegment(segmentId = 'main') {
    return this.segments[segmentId] || this.segments.main;
  }

  wrapS(s, segmentId = 'main') {
    const seg = this.getSegment(segmentId);
    const L = seg.totalLength;
    if (!seg.isLoop) {
      return THREE.MathUtils.clamp(s, 0, L);
    }
    return ((s % L) + L) % L;
  }

  sampleAt(s, target = null, segmentId = 'main') {
    let resolvedTarget = target;
    let resolvedSegment = segmentId;
    if (typeof target === 'string') {
      resolvedSegment = target;
      resolvedTarget = null;
    }
    const seg = this.getSegment(resolvedSegment);
    const n = seg.samples.length;
    const clampedS = this.wrapS(Number.isFinite(s) ? s : 0, resolvedSegment);

    const exactIdx = seg.isLoop
      ? (clampedS / seg.totalLength) * n
      : (clampedS / Math.max(1e-6, seg.totalLength)) * (n - 1);

    const i0 = Math.min(n - 1, Math.floor(exactIdx));
    const i1 = seg.isLoop ? (i0 + 1) % n : Math.min(n - 1, i0 + 1);
    const t = exactIdx - Math.floor(exactIdx);

    const a = seg.samples[i0];
    const b = seg.samples[i1];

    const out = resolvedTarget || {
      segmentId: seg.id,
      s: clampedS,
      progressFrac: 0,
      center: new THREE.Vector3(),
      forward: new THREE.Vector3(),
      right: new THREE.Vector3(),
      up: new THREE.Vector3(),
      curvature: 0,
      bankAngle: 0,
      halfWidth: 7.2,
      zone: a.zone,
    };

    out.segmentId = seg.id;
    out.s = clampedS;
    out.progressFrac = THREE.MathUtils.lerp(a.progressFrac, b.progressFrac, t);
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

  getWorldTransform(
    s,
    lateralOffset = 0,
    headingErr = 0,
    outPos = new THREE.Vector3(),
    outQuat = new THREE.Quaternion(),
    segmentId = 'main'
  ) {
    const frame = this.sampleAt(s, null, segmentId);
    outPos.copy(frame.center).addScaledVector(frame.right, lateralOffset);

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
   * Normalized progress [0 .. 1) around the race lap, seamless across main & upper branches.
   */
  getProgressFraction(segmentId = 'main', s = 0) {
    return this.sampleAt(s, null, segmentId).progressFrac;
  }

  getBranches() {
    return this.branches || [];
  }

  /**
   * Checks if car deliberately entered an Express Overbridge branch lane or merges back onto main cleanly.
   */
  checkForkOrMerge(segmentId, s, lateralOffset) {
    if (!this.branches || this.branches.length === 0) return null;

    if (segmentId === 'main') {
      for (const branch of this.branches) {
        const dsFromSplit = this.signedDeltaS(branch.splitS, s, 'main');
        if (dsFromSplit < 6 || dsFromSplit > 28) continue;

        const side = branch.side || 1;
        const mainFr = this.sampleAt(s, null, 'main');
        const forkThreshold = mainFr.halfWidth * 0.48;
        const inForkLane = side > 0 ? lateralOffset >= forkThreshold : lateralOffset <= -forkThreshold;
        if (!inForkLane) continue;

        const carWorld = mainFr.center.clone().addScaledVector(mainFr.right, lateralOffset);
        const proj = this.projectWorldPointToSegment(branch.id, carWorld, 0);
        if (proj && proj.s >= 3.0 && proj.distHoriz < proj.halfWidth + 0.5) {
          return proj;
        }
      }
    } else {
      const branch = this.segments[segmentId];
      if (!branch || branch.isLoop) return null;
      const side = branch.side || 1;
      if (s >= branch.totalLength - 26) {
        const upperFr = this.sampleAt(s, null, branch.id);
        const carWorld = upperFr.center.clone().addScaledVector(upperFr.right, lateralOffset);
        const proj = this.projectWorldPointToSegment('main', carWorld, side * 3.5);
        const steerToMain =
          side > 0
            ? lateralOffset < -upperFr.halfWidth + 2.4
            : lateralOffset > upperFr.halfWidth - 2.4;
        if (proj && (s >= branch.totalLength - 1.2 || steerToMain)) {
          return proj;
        }
      }
    }
    return null;
  }

  /**
   * Projects a 3D world position onto a specific segment with continuous spline interpolation (zero jump).
   */
  projectWorldPointToSegment(segmentId, worldPos, fallbackLat = 0) {
    const seg = this.getSegment(segmentId);
    let bestSample = seg.samples[0];
    let bestDistSq = Infinity;

    for (let i = 0; i < seg.samples.length; i += 1) {
      const smp = seg.samples[i];
      const dx = worldPos.x - smp.center.x;
      const dz = worldPos.z - smp.center.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSample = smp;
      }
    }

    const coarseVec = new THREE.Vector3().subVectors(worldPos, bestSample.center);
    const along = coarseVec.dot(bestSample.forward);
    const exactS = this.wrapS(bestSample.s + (Number.isFinite(along) ? along : 0), segmentId);
    const exactFrame = this.sampleAt(exactS, null, segmentId);

    const offsetVec = new THREE.Vector3().subVectors(worldPos, exactFrame.center);
    const latRaw = offsetVec.dot(exactFrame.right);
    const lat = Number.isFinite(latRaw)
      ? THREE.MathUtils.clamp(latRaw, -exactFrame.halfWidth + 1.0, exactFrame.halfWidth - 1.0)
      : fallbackLat;
    const dx = worldPos.x - exactFrame.center.x;
    const dz = worldPos.z - exactFrame.center.z;

    return {
      segmentId: seg.id,
      s: exactS,
      lateralOffset: lat,
      centerY: exactFrame.center.y,
      distHoriz: Math.hypot(dx, dz),
      halfWidth: exactFrame.halfWidth,
    };
  }

  /**
   * Checks actual 3D world (x, y, z) landing surfaces across ALL segments (lower road,
   * upper overpass, split branch, tunnel roofs) so road-to-road jumps land on the true road level.
   */
  findLandingSurface3D(worldPos, currentSegmentId, currentS, currentRelAirY, rampManager = null) {
    const worldY = worldPos.y;
    let bestCandidate = null;
    let bestHeightGap = Infinity;

    for (const seg of Object.values(this.segments)) {
      for (let i = 0; i < seg.samples.length; i += 1) {
        const smp = seg.samples[i];
        const dx = worldPos.x - smp.center.x;
        const dz = worldPos.z - smp.center.z;
        const distHorizSq = dx * dx + dz * dz;
        if (distHorizSq > (smp.halfWidth + 2.2) * (smp.halfWidth + 2.2)) continue;

        const relVec = new THREE.Vector3(dx, worldY - smp.center.y, dz);
        const lat = relVec.dot(smp.right);
        if (Math.abs(lat) > smp.halfWidth + 1.2) continue;

        if (seg.id === 'main' && this.getGapAt(smp.s, 'main')) continue;

        // Check if on same segment near current S vs jumping onto an elevated/lower crossing road
        const isCurrentSpot =
          seg.id === currentSegmentId && Math.abs(this.signedDeltaS(currentS, smp.s, seg.id)) < 35;

        // Candidate surface heights at this point: road deck (0 relative), ramp, or tunnel roof
        let deckRelY = 0;
        if (seg.id === 'main' && this.getTunnelAt(smp.s) && worldY >= smp.center.y + TUNNEL_ROOF_Y - 1.4) {
          deckRelY = TUNNEL_ROOF_Y;
        } else if (rampManager && seg.id === currentSegmentId) {
          const rHit = rampManager.getRampAt(smp.s, lat, this);
          if (rHit) deckRelY = rHit.surfaceY;
        }

        const surfaceWorldY = smp.center.y + deckRelY;
        const heightGap = worldY - surfaceWorldY;

        // Only consider surfaces the falling car is genuinely touching or skimming (never snap up 2m+ from beneath!)
        if (heightGap <= 0.65 && heightGap >= -0.55) {
          // Prefer cross-segment transfer if car is truly landing on a higher/lower crossing level!
          const scoreGap = Math.abs(heightGap) + (isCurrentSpot ? 0 : 0.15);
          if (scoreGap < bestHeightGap) {
            bestHeightGap = scoreGap;
            bestCandidate = {
              segmentId: seg.id,
              s: smp.s,
              lateralOffset: THREE.MathUtils.clamp(lat, -smp.halfWidth + 1.15, smp.halfWidth - 1.15),
              relAirY: deckRelY,
              surfaceWorldY,
              onTunnelRoof: deckRelY >= TUNNEL_ROOF_Y - 0.1,
              switchedLevel: seg.id !== currentSegmentId || !isCurrentSpot,
            };
          }
        }
      }
    }

    return bestCandidate;
  }

  getUpcomingTurnWarning(s, segmentId = 'main') {
    const seg = this.getSegment(segmentId);
    const wrapped = this.wrapS(s, segmentId);
    for (const sign of this.turnSigns) {
      if (sign.segmentId !== segmentId) continue;
      const dist = seg.isLoop
        ? (sign.turnS - wrapped + seg.totalLength) % seg.totalLength
        : sign.turnS - wrapped;
      if (dist > 12 && dist < 85) {
        return { dir: sign.dir, severity: sign.severity, dist: Math.round(dist) };
      }
    }
    return null;
  }

  getGapAt(s, segmentId = 'main') {
    if (segmentId !== 'main') return null;
    const wrapped = this.wrapS(s, 'main');
    for (const gap of this.gaps) {
      if (wrapped >= gap.startS && wrapped <= gap.endS) {
        return gap;
      }
    }
    return null;
  }

  getTunnelAt(s, segmentId = 'main') {
    if (segmentId !== 'main') return null;
    const wrapped = this.wrapS(s, 'main');
    for (const t of this.tunnels) {
      if (wrapped >= t.startS && wrapped <= t.endS) {
        return t;
      }
    }
    return null;
  }

  signedDeltaS(sA, sB, segmentId = 'main') {
    const seg = this.getSegment(segmentId);
    const L = seg.totalLength;
    if (!seg.isLoop) return sB - sA;
    let d = this.wrapS(sB, segmentId) - this.wrapS(sA, segmentId);
    if (d > L * 0.5) d -= L;
    if (d < -L * 0.5) d += L;
    return d;
  }
}
