import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

function hash2D(ix, iy) {
  const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Generates paired tangent-space NormalMap + linear RoughnessMap from a procedural
 * heightfield [0..1]. Falls back cleanly when running in headless Node tests.
 */
function buildNormalAndRoughnessPair(size, heightAt, { strength = 2.6, roughMin = 0.25, roughMax = 0.85, repeatX = 1, repeatY = 1 }) {
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d');

  if (typeof nCtx.createImageData === 'function' && typeof rCtx.createImageData === 'function') {
    const heights = new Float32Array(size * size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        heights[y * size + x] = heightAt(x, y, size);
      }
    }

    const nImg = nCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);

    for (let y = 0; y < size; y += 1) {
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      for (let x = 0; x < size; x += 1) {
        const xm = (x - 1 + size) % size;
        const xp = (x + 1) % size;

        const hL = heights[y * size + xm];
        const hR = heights[y * size + xp];
        const hD = heights[ym * size + x];
        const hU = heights[yp * size + x];

        const dx = (hL - hR) * strength;
        const dy = (hD - hU) * strength;
        const dz = 1.0;
        const invLen = 1 / Math.hypot(dx, dy, dz);

        const idx = (y * size + x) * 4;
        nImg.data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
        nImg.data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
        nImg.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
        nImg.data[idx + 3] = 255;

        const h = heights[y * size + x];
        const rough = roughMax - h * (roughMax - roughMin);
        const rv = Math.max(0, Math.min(255, Math.round(rough * 255)));
        rImg.data[idx] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
        rImg.data[idx + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
  } else {
    // Headless fallback
    nCtx.fillStyle = '#8080ff';
    nCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#a0a0a0';
    rCtx.fillRect(0, 0, size, size);
  }

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);

  return { normalMap, roughnessMap };
}

function makeCanvasTex(size, drawFn, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const cache = {};

export function getCarPBRTextures() {
  if (cache.car) return cache.car;

  // Woven 2x2 twill carbon fiber diffuse + normal + roughness
  const carbonMap = makeCanvasTex(
    128,
    (ctx, s) => {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, s, s);
      const cell = 8;
      for (let y = 0; y < s; y += cell) {
        for (let x = 0; x < s; x += cell) {
          const phase = ((x / cell + y / cell) % 4 + 4) % 4;
          ctx.fillStyle = phase < 2 ? '#1f2937' : '#090d16';
          ctx.fillRect(x, y, cell - 1, cell - 1);
          ctx.fillStyle = phase === 0 ? 'rgba(148,163,184,0.18)' : 'rgba(255,255,255,0.04)';
          ctx.fillRect(x + 1, y + 1, cell - 3, 2);
        }
      }
    },
    { repeatX: 6, repeatY: 6, srgb: true }
  );

  const carbonNR = buildNormalAndRoughnessPair(
    128,
    (x, y) => {
      const cell = 8;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const phase = ((cx + cy) % 4 + 4) % 4;
      const lx = (x % cell) / cell;
      const ly = (y % cell) / cell;
      return phase < 2 ? Math.sin(lx * Math.PI) * 0.85 : Math.sin(ly * Math.PI) * 0.65;
    },
    { strength: 2.8, roughMin: 0.22, roughMax: 0.56, repeatX: 6, repeatY: 6 }
  );

  // Fine metallic car paint flake micro-normal & gloss roughness
  const paintNR = buildNormalAndRoughnessPair(
    128,
    (x, y) => hash2D(x, y) * 0.45 + 0.55,
    { strength: 0.55, roughMin: 0.14, roughMax: 0.26, repeatX: 8, repeatY: 8 }
  );

  // Brushed machined alloy metal for rims & rotors
  const metalNR = buildNormalAndRoughnessPair(
    128,
    (x, y) => 0.45 + 0.35 * Math.sin(y * 0.85) + hash2D(Math.floor(x / 8), y) * 0.2,
    { strength: 1.6, roughMin: 0.14, roughMax: 0.36, repeatX: 2, repeatY: 2 }
  );

  // Racing tire V-tread normal + vulcanized rubber roughness
  const tireNR = buildNormalAndRoughnessPair(
    128,
    (x, y, s) => {
      const v = Math.abs(x - s * 0.5) * 1.4 + y;
      const groove = Math.sin(v * 0.42);
      const centerRib = Math.abs(x - s * 0.5) < 6 ? 1 : 0;
      return centerRib ? 0.92 : groove > -0.35 ? 0.85 : 0.18;
    },
    { strength: 3.4, roughMin: 0.68, roughMax: 0.95, repeatX: 1, repeatY: 4 }
  );

  cache.car = {
    carbonMap,
    carbonNormalMap: carbonNR.normalMap,
    carbonRoughnessMap: carbonNR.roughnessMap,
    paintNormalMap: paintNR.normalMap,
    paintRoughnessMap: paintNR.roughnessMap,
    metalNormalMap: metalNR.normalMap,
    metalRoughnessMap: metalNR.roughnessMap,
    tireNormalMap: tireNR.normalMap,
    tireRoughnessMap: tireNR.roughnessMap,
  };
  return cache.car;
}

export function getWorldPBRTextures() {
  if (cache.world) return cache.world;

  // Asphalt Normal + Roughness (worn twin tracks in 4 lanes = smoother shiny tire paths; aggregate = rough)
  const asphaltNR = buildNormalAndRoughnessPair(
    256,
    (x, y, s) => {
      const laneW = s / 4;
      const inLane = (x % laneW) / laneW;
      const tireWear =
        Math.exp(-Math.pow((inLane - 0.3) * 7, 2)) +
        Math.exp(-Math.pow((inLane - 0.7) * 7, 2));
      const grit = hash2D(x, y);
      return grit * 0.55 + tireWear * 0.35;
    },
    { strength: 2.2, roughMin: 0.34, roughMax: 0.9, repeatX: 1, repeatY: 1 }
  );

  // Cast concrete formwork normal + roughness for bridge piers, underside girders, tunnels & Jersey barriers
  const concreteNR = buildNormalAndRoughnessPair(
    256,
    (x, y) => {
      const seam = x % 64 < 2 || y % 64 < 2 ? 0.12 : 0.68;
      return seam + hash2D(x, y) * 0.28;
    },
    { strength: 2.5, roughMin: 0.66, roughMax: 0.96, repeatX: 2, repeatY: 2 }
  );

  // Corrugated W-beam highway guardrail normal + roughness
  const barrierNR = buildNormalAndRoughnessPair(
    128,
    (x, y, s) => {
      const wave = Math.sin((y / s) * Math.PI * 6) * 0.5 + 0.5;
      return y > s * 0.5 ? 0.45 + hash2D(x, y) * 0.2 : wave * 0.9;
    },
    { strength: 2.9, roughMin: 0.26, roughMax: 0.85, repeatX: 1, repeatY: 1 }
  );

  // Rippled water surface normal + roughness (animated in RoadManager.update)
  const waterNR = buildNormalAndRoughnessPair(
    256,
    (x, y, s) => {
      const u = (x / s) * Math.PI * 2;
      const v = (y / s) * Math.PI * 2;
      return (
        0.5 +
        0.22 * Math.sin(u * 3 + v * 2) +
        0.16 * Math.cos(u * 5 - v * 4) +
        0.12 * Math.sin(v * 7 + u)
      );
    },
    { strength: 2.4, roughMin: 0.08, roughMax: 0.28, repeatX: 28, repeatY: 28 }
  );

  // Terrain normal + roughness for natural earth/grass shading
  const terrainNR = buildNormalAndRoughnessPair(
    128,
    (x, y) => hash2D(x, y) * 0.65 + 0.2 * Math.sin(x * 0.25) * Math.cos(y * 0.25),
    { strength: 2.0, roughMin: 0.78, roughMax: 0.98, repeatX: 36, repeatY: 36 }
  );

  // Skyscraper window vs mullion roughness/metalness mask (glass smooth/reflective, frames matte)
  const facadeRoughnessMap = makeCanvasTex(
    256,
    (ctx) => {
      ctx.fillStyle = '#e5e5e5'; // frames matte
      ctx.fillRect(0, 0, 256, 256);
      const cols = 6;
      const rows = 9;
      const cw = 256 / cols;
      const rh = 256 / rows;
      ctx.fillStyle = '#1e1e1e'; // mirror-gloss glass windows
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          ctx.fillRect(c * cw + 5, r * rh + 5, cw - 10, rh - 10);
        }
      }
    },
    { repeatX: 1, repeatY: 2, srgb: false }
  );

  // Showroom carbon-hex grid floor diffuse + normal + roughness
  const showroomFloorMap = makeCanvasTex(
    256,
    (ctx, s) => {
      ctx.fillStyle = '#090f1d';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= s; i += 32) {
        ctx.strokeRect(i, 0, 32, s);
        ctx.strokeRect(0, i, s, 32);
      }
    },
    { repeatX: 14, repeatY: 14, srgb: true }
  );

  const showroomNR = buildNormalAndRoughnessPair(
    128,
    (x, y) => {
      const seam = x % 32 < 2 || y % 32 < 2 ? 0.15 : 0.85;
      return seam - hash2D(x, y) * 0.08;
    },
    { strength: 1.8, roughMin: 0.16, roughMax: 0.55, repeatX: 14, repeatY: 14 }
  );

  cache.world = {
    asphaltNormalMap: asphaltNR.normalMap,
    asphaltRoughnessMap: asphaltNR.roughnessMap,
    concreteNormalMap: concreteNR.normalMap,
    concreteRoughnessMap: concreteNR.roughnessMap,
    barrierNormalMap: barrierNR.normalMap,
    barrierRoughnessMap: barrierNR.roughnessMap,
    waterNormalMap: waterNR.normalMap,
    waterRoughnessMap: waterNR.roughnessMap,
    terrainNormalMap: terrainNR.normalMap,
    terrainRoughnessMap: terrainNR.roughnessMap,
    facadeRoughnessMap,
    showroomFloorMap,
    showroomNormalMap: showroomNR.normalMap,
    showroomRoughnessMap: showroomNR.roughnessMap,
  };
  return cache.world;
}

/**
 * Creates a translucent, edge-faded real-time Planar Reflector using Three.js Reflector
 * so mirror reflections blend naturally onto showroom floors, ocean water, and wet asphalt.
 */
export function createPlanarReflector({
  geometry,
  color = '#ffffff',
  textureSize = 384,
  opacity = 0.45,
  edgeFade = false,
  radialFade = false,
  clipBias = 0.003,
}) {
  const customShader = {
    name: 'TranslucentPlanarReflector',
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uOpacity: { value: opacity },
      uEdgeFade: { value: edgeFade ? 1.0 : 0.0 },
      uRadialFade: { value: radialFade ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec2 vLocalUv;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vLocalUv = uv;
        vUv = textureMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uOpacity;
      uniform float uEdgeFade;
      uniform float uRadialFade;
      varying vec4 vUv;
      varying vec2 vLocalUv;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec4 base = texture2DProj(tDiffuse, vUv);
        float alpha = uOpacity;
        if (uEdgeFade > 0.5) {
          float fx = smoothstep(0.0, 0.2, vLocalUv.x) * smoothstep(1.0, 0.8, vLocalUv.x);
          float fy = smoothstep(0.0, 0.18, vLocalUv.y) * smoothstep(1.0, 0.78, vLocalUv.y);
          alpha *= fx * fy;
        }
        if (uRadialFade > 0.5) {
          float d = length(vLocalUv - vec2(0.5, 0.5)) * 2.0;
          alpha *= smoothstep(1.0, 0.25, d);
        }
        gl_FragColor = vec4(base.rgb * color, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  };

  const reflector = new Reflector(geometry, {
    shader: customShader,
    color,
    textureWidth: textureSize,
    textureHeight: textureSize,
    clipBias,
    multisample: 0,
  });
  reflector.material.transparent = true;
  reflector.material.depthWrite = false;
  reflector.material.polygonOffset = true;
  reflector.material.polygonOffsetFactor = -1;
  reflector.material.polygonOffsetUnits = -1;
  return reflector;
}
