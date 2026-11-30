import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BiomeId } from '../types/photography';

interface EnvPalette {
  skyTop: number;
  skyHorizon: number;
  groundBounce: number;
  accentA: number;
  accentB: number;
  accentIntensity: number;
  skyIntensity: number;
}

const ENV_PALETTES: Record<BiomeId, EnvPalette> = {
  openworld: {
    skyTop: 0x26548a,
    skyHorizon: 0xf4c28e,
    groundBounce: 0x5c534a,
    accentA: 0xffe2b8,
    accentB: 0x60a5fa,
    accentIntensity: 1.95,
    skyIntensity: 1.05,
  },
  beach: {
    skyTop: 0x264b7a,
    skyHorizon: 0xff9a52,
    groundBounce: 0x7c5b3e,
    accentA: 0xffd08a,
    accentB: 0x4ea8de,
    accentIntensity: 2.2,
    skyIntensity: 1.0,
  },
  paris: {
    skyTop: 0x1c2548,
    skyHorizon: 0xf4976c,
    groundBounce: 0x4a3f42,
    accentA: 0xffc978,
    accentB: 0xa5b4fc,
    accentIntensity: 1.85,
    skyIntensity: 0.9,
  },
  kyoto: {
    skyTop: 0x3b6e5c,
    skyHorizon: 0xd9e8d2,
    groundBounce: 0x334734,
    accentA: 0xfff0c2,
    accentB: 0xf87171,
    accentIntensity: 1.4,
    skyIntensity: 0.9,
  },
  santorini: {
    skyTop: 0x1e64b8,
    skyHorizon: 0xbbe2ff,
    groundBounce: 0x8fb8d8,
    accentA: 0xfff7e6,
    accentB: 0x38bdf8,
    accentIntensity: 2.0,
    skyIntensity: 1.15,
  },
  city: {
    skyTop: 0x070a18,
    skyHorizon: 0x16213e,
    groundBounce: 0x0a0d16,
    accentA: 0x38bdf8,
    accentB: 0xf43f5e,
    accentIntensity: 2.4,
    skyIntensity: 0.32,
  },
  alley: {
    skyTop: 0x050712,
    skyHorizon: 0x111328,
    groundBounce: 0x080710,
    accentA: 0x00d8ff,
    accentB: 0xff2e93,
    accentIntensity: 2.8,
    skyIntensity: 0.25,
  },
  forest: {
    skyTop: 0x2f5e4e,
    skyHorizon: 0x9ec5ab,
    groundBounce: 0x263827,
    accentA: 0xffe4a8,
    accentB: 0x6ee7b7,
    accentIntensity: 1.4,
    skyIntensity: 0.85,
  },
  savanna: {
    skyTop: 0x2c4b75,
    skyHorizon: 0xf59e4c,
    groundBounce: 0x6b4b28,
    accentA: 0xffc778,
    accentB: 0xfb923c,
    accentIntensity: 2.1,
    skyIntensity: 0.95,
  },
  alpine: {
    skyTop: 0x28568f,
    skyHorizon: 0xdbeafe,
    groundBounce: 0x94a3b8,
    accentA: 0xffffff,
    accentB: 0x93c5fd,
    accentIntensity: 1.9,
    skyIntensity: 1.05,
  },
};

/**
 * Generates a biome-matched procedural IBL cubemap via PMREMGenerator so outdoor and night
 * scenes reflect authentic sky/neon/sunset tones instead of glaring white studio softbox walls.
 */
export function createBiomeEnvironmentTexture(
  renderer: THREE.WebGLRenderer,
  biome: BiomeId
): THREE.Texture {
  const pal = ENV_PALETTES[biome];
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(24, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(pal.skyTop) },
      uHorizon: { value: new THREE.Color(pal.skyHorizon) },
      uGround: { value: new THREE.Color(pal.groundBounce) },
      uSkyInt: { value: pal.skyIntensity },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform float uSkyInt;
      varying vec3 vPos;
      void main() {
        float y = vPos.y;
        vec3 sky = mix(uHorizon, uTop, smoothstep(0.0, 0.75, max(y, 0.0)));
        vec3 col = mix(uGround, sky, smoothstep(-0.18, 0.12, y));
        gl_FragColor = vec4(col * uSkyInt, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  // Colored key & accent light panels for realistic catchlights and specular streaks
  const panelGeo = new THREE.PlaneGeometry(7, 10);
  const matA = new THREE.MeshBasicMaterial({
    color: new THREE.Color(pal.accentA).multiplyScalar(pal.accentIntensity),
    side: THREE.DoubleSide,
  });
  const panelA = new THREE.Mesh(panelGeo, matA);
  panelA.position.set(-10, 5, -6);
  panelA.lookAt(0, 0, 0);
  envScene.add(panelA);

  const matB = new THREE.MeshBasicMaterial({
    color: new THREE.Color(pal.accentB).multiplyScalar(pal.accentIntensity * 0.9),
    side: THREE.DoubleSide,
  });
  const panelB = new THREE.Mesh(panelGeo, matB);
  panelB.position.set(10, 4.5, -5);
  panelB.lookAt(0, 0, 0);
  envScene.add(panelB);

  const softTopMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(pal.skyHorizon).multiplyScalar(pal.skyIntensity * 1.15),
    side: THREE.DoubleSide,
  });
  const topPanel = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), softTopMat);
  topPanel.position.set(0, 12, 4);
  topPanel.rotation.x = Math.PI / 2;
  envScene.add(topPanel);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();

  domeGeo.dispose();
  domeMat.dispose();
  panelGeo.dispose();
  matA.dispose();
  matB.dispose();
  topPanel.geometry.dispose();
  softTopMat.dispose();

  return envTex;
}

export interface AnimatedReflector {
  mesh: Reflector;
  update: (elapsed: number) => void;
}

export function createPuddleReflector(
  width: number,
  height: number,
  options: {
    isDirectRender: boolean;
    fogColor: THREE.Color;
    fogDensity: number;
    rainStrength?: number;
    puddleThreshold?: number;
    tint?: number;
    reflectivity?: number;
  }
): AnimatedReflector {
  const {
    isDirectRender,
    fogColor,
    fogDensity,
    rainStrength = 1.0,
    puddleThreshold = 0.45,
    tint = 0xdbeafe,
    reflectivity = 0.85,
  } = options;

  const texSize = isDirectRender ? 192 : 512;
  const outputChunk = isDirectRender
    ? `#include <tonemapping_fragment>\n#include <colorspace_fragment>`
    : '';

  const customShader = {
    name: 'PuddleReflectorShader',
    uniforms: {
      color: { value: new THREE.Color(tint) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uRainStrength: { value: rainStrength },
      uPuddleThresh: { value: puddleThreshold },
      uReflectivity: { value: reflectivity },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uRainStrength;
      uniform float uPuddleThresh;
      uniform float uReflectivity;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      #include <logdepthbuf_pars_fragment>

      float pHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float pNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x),
          mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float computePuddleMask(vec2 xz) {
        float n1 = pNoise(xz * 0.42 + vec2(1.7, -2.3));
        float n2 = pNoise(xz * 1.15 - vec2(4.1, 3.2));
        float centerLane = 1.0 - smoothstep(1.2, 2.8, abs(xz.x));
        float pool = n1 * 0.65 + n2 * 0.35 + centerLane * 0.14;
        return smoothstep(uPuddleThresh, uPuddleThresh + 0.18, pool);
      }

      vec3 computeRainRipples(vec2 xz, float t) {
        if (uRainStrength <= 0.01) return vec3(0.0);
        vec2 grad = vec2(0.0);
        float ringSum = 0.0;
        for (int layer = 0; layer < 2; layer++) {
          float scale = layer == 0 ? 1.85 : 3.0;
          float speed = layer == 0 ? 1.25 : 1.75;
          vec2 uv = xz * scale + vec2(float(layer) * 5.3, float(layer) * 2.9);
          vec2 cell = floor(uv);
          vec2 local = fract(uv) - 0.5;
          float seed = pHash(cell + float(layer) * 19.0);
          vec2 center = (vec2(pHash(cell + 1.3), pHash(cell + 7.1)) - 0.5) * 0.46;
          float phase = fract(t * speed + seed);
          vec2 delta = local - center;
          float dist = length(delta);
          float radius = phase * 0.45;
          float ring = exp(-abs(dist - radius) * 32.0) * (1.0 - phase);
          vec2 dir = delta / max(dist, 0.001);
          grad += dir * sin((dist - radius) * 46.0) * ring * 0.34;
          ringSum += ring;
        }
        return vec3(grad * uRainStrength, clamp(ringSum * uRainStrength, 0.0, 1.0));
      }

      void main() {
        #include <logdepthbuf_fragment>
        float mask = computePuddleMask(vWorldPos.xz);
        if (mask < 0.02) discard;

        vec3 ripples = computeRainRipples(vWorldPos.xz, uTime);
        vec2 projUv = vUv.xy / max(vUv.w, 0.0001);
        projUv += ripples.xy * 0.026 * mask;
        projUv = clamp(projUv, vec2(0.002), vec2(0.998));

        vec3 refl = texture2D(tDiffuse, projUv).rgb * color;
        refl += refl * ripples.z * 0.25;

        // Distance exponential fog so far reflections match the scene horizon
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        refl = mix(refl, uFogColor, clamp(fogFactor, 0.0, 1.0));

        // Grazing Fresnel reflectivity on wet water mirror
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = mix(0.32, 0.92, pow(1.0 - max(viewDir.y, 0.0), 1.8));
        float alpha = mask * fresnel * uReflectivity * (1.0 - fogFactor * 0.55);

        gl_FragColor = vec4(refl, clamp(alpha, 0.0, 0.95));
        ${outputChunk}
      }
    `,
  };

  const geo = new THREE.PlaneGeometry(width, height);
  const reflector = new Reflector(geo, {
    clipBias: 0.003,
    textureWidth: texSize,
    textureHeight: texSize,
    color: tint,
    multisample: 0,
    shader: customShader,
  });
  reflector.rotation.x = -Math.PI / 2;

  const mat = reflector.material as THREE.ShaderMaterial;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.toneMapped = isDirectRender;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;

  return {
    mesh: reflector,
    update: (elapsed: number) => {
      mat.uniforms.uTime.value = elapsed;
    },
  };
}

export function createWaterReflector(
  width: number,
  height: number,
  options: {
    isDirectRender: boolean;
    waterColor: number;
    fogColor: THREE.Color;
    fogDensity: number;
    waveScale?: number;
    waveSpeed?: number;
    distortion?: number;
    opacity?: number;
  }
): AnimatedReflector {
  const {
    isDirectRender,
    waterColor,
    fogColor,
    fogDensity,
    waveScale = 1.0,
    waveSpeed = 1.15,
    distortion = 0.018,
    opacity = 0.94,
  } = options;

  const texSize = isDirectRender ? 192 : 512;
  const outputChunk = isDirectRender
    ? `#include <tonemapping_fragment>\n#include <colorspace_fragment>`
    : '';

  const waterShader = {
    name: 'WaterReflectorShader',
    uniforms: {
      color: { value: new THREE.Color(waterColor) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uWaveScale: { value: waveScale },
      uWaveSpeed: { value: waveSpeed },
      uDistortion: { value: distortion },
      uOpacity: { value: opacity },
      uFogColor: { value: fogColor.clone() },
      uFogDensity: { value: fogDensity },
    },
    vertexShader: /* glsl */ `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uWaveScale;
      uniform float uWaveSpeed;
      uniform float uDistortion;
      uniform float uOpacity;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec4 vUv;
      varying vec3 vWorldPos;
      #include <logdepthbuf_pars_fragment>

      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = vWorldPos.xz * uWaveScale;
        float t = uTime * uWaveSpeed;

        float wx = sin(p.x * 1.9 + t * 1.3) * cos(p.y * 1.4 - t * 1.1)
                 + 0.5 * sin(p.x * 4.3 - t * 2.1 + p.y * 2.1);
        float wz = cos(p.y * 2.1 + t * 1.4) * sin(p.x * 1.3 + t * 0.9)
                 + 0.5 * cos(p.y * 4.7 + t * 1.8 - p.x * 1.9);

        vec2 projUv = vUv.xy / max(vUv.w, 0.0001);
        projUv += vec2(wx, wz) * uDistortion;
        projUv = clamp(projUv, vec2(0.002), vec2(0.998));

        vec3 refl = texture2D(tDiffuse, projUv).rgb;

        // Water Fresnel: shallow angle shows mirror reflection; steep angle reveals deep water body
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 waveNormal = normalize(vec3(wx * 0.08, 1.0, wz * 0.08));
        float fresnel = mix(0.18, 0.88, pow(1.0 - max(dot(viewDir, waveNormal), 0.0), 2.4));

        vec3 waterCol = mix(color, refl, fresnel);

        // Subtle sunlit wave crest sparkle
        float sparkle = pow(max(0.0, (wx + wz) * 0.35 + 0.25), 4.0) * 0.14;
        waterCol += vec3(sparkle);

        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(waterCol, uOpacity);
        ${outputChunk}
      }
    `,
  };

  const geo = new THREE.PlaneGeometry(width, height);
  const reflector = new Reflector(geo, {
    clipBias: 0.003,
    textureWidth: texSize,
    textureHeight: texSize,
    color: waterColor,
    multisample: 0,
    shader: waterShader,
  });
  reflector.rotation.x = -Math.PI / 2;

  const mat = reflector.material as THREE.ShaderMaterial;
  mat.transparent = opacity < 0.99;
  mat.toneMapped = isDirectRender;

  return {
    mesh: reflector,
    update: (elapsed: number) => {
      mat.uniforms.uTime.value = elapsed;
    },
  };
}
