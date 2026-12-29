import * as THREE from 'three';

/**
 * Lightweight Cinematic Color Grading ShaderPass:
 * - Contrast & Saturation curve
 * - Split-toning (cool teal/indigo shadows, warm golden/amber highlights)
 * - Subtle edge vignette
 */
export const ColorGradingShader = {
  name: 'ColorGradingShader',
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1.12 },
    uContrast: { value: 1.07 },
    uBrightness: { value: 0.0 },
    uVignette: { value: 0.28 },
    uShadowTint: { value: new THREE.Color('#1e3a5f') },
    uHighlightTint: { value: new THREE.Color('#fef3c7') },
    uSplitStrength: { value: 0.14 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uBrightness;
    uniform float uVignette;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uSplitStrength;
    varying vec2 vUv;

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Brightness & Contrast
      col = (col - 0.5) * uContrast + 0.5 + uBrightness;
      col = max(col, vec3(0.0));

      // Luminance & Saturation
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Split-tone cool shadows / warm highlights
      vec3 graded = mix(
        col * mix(vec3(1.0), uShadowTint * 1.45, uSplitStrength),
        col * mix(vec3(1.0), uHighlightTint * 1.1, uSplitStrength),
        smoothstep(0.18, 0.85, luma)
      );
      col = mix(col, graded, 0.75);

      // Subtle cinematic vignette
      vec2 centered = (vUv - 0.5) * 2.0;
      float vig = smoothstep(1.65, 0.45, length(centered));
      col *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(max(col, vec3(0.0)), tex.a);
    }
  `,
};
