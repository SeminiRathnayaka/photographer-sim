import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  BIOMES,
  BiomeId,
  CameraSettings,
  EyeProjection,
  GamePhase,
  LENS_CONFIGS,
  PictureProfile,
  PoseId,
  computeEvOffset,
  computeExposureMeter,
} from '../types/photography';
import { BiomeSceneHandle, buildAllBiomes } from './biomes';
import {
  CameraViewmodelRig,
  buildCameraViewmodel,
  disposeCameraViewmodel,
  triggerCameraRigAction,
  updateCameraViewmodel,
} from './cameraRig';
import { FashionModelRig, buildFashionModel, updateModelPose } from './humanModel';
import { LIVE_AUTO_POSE_IDS, POSE_MAP } from './poseLibrary';
import { createRadialShadowTexture } from './proceduralTextures';
import { createBiomeEnvironmentTexture } from './reflectors';
import {
  WildlifeRig,
  buildLionModel,
  buildStagModel,
  updateWildlifePose,
} from './wildlifeModel';

const ExposureGrainShader = {
  uniforms: {
    tDiffuse: { value: null },
    uGrain: { value: 0.012 },
    uTime: { value: 0 },
    uVignette: { value: 0.22 },
    uProfile: { value: 0 }, // 0: standard, 1: warm-film, 2: cine-cool, 3: mono
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uGrain;
    uniform float uTime;
    uniform float uVignette;
    uniform float uProfile;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233)) + uTime) * 43758.5453);
    }

    void main() {
      vec4 col = texture2D(tDiffuse, vUv);

      // Picture profiles
      if (uProfile > 2.5) {
        // Monochrome B&W with subtle silver contrast
        float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
        lum = smoothstep(0.03, 0.97, lum);
        col.rgb = vec3(lum);
      } else if (uProfile > 1.5) {
        // Cine Teal & Orange
        col.r = mix(col.r, pow(col.r, 0.94) * 1.06, 0.5);
        col.b = mix(col.b, col.b * 1.08 + 0.025 * (1.0 - col.r), 0.5);
      } else if (uProfile > 0.5) {
        // Portra Warm Film
        col.r = col.r * 1.06 + 0.015;
        col.g = col.g * 1.02 + 0.008;
        col.b = col.b * 0.93;
      }

      // Subtle sensor grain proportional to ISO
      float n = (rand(vUv * 512.0) - 0.5) * uGrain;
      col.rgb += n;

      // Optical lens vignette
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette;
      col.rgb *= clamp(vig, 0.45, 1.0);

      gl_FragColor = col;
    }
  `,
};

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uZoomBlur: { value: 0 },
    uStrength: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uVelocity;
    uniform float uZoomBlur;
    uniform float uStrength;
    varying vec2 vUv;

    // Interleaved gradient noise eliminates tap banding on high-contrast neon/sunlit edges
    float ign(vec2 p) {
      vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
      return fract(magic.z * fract(dot(p, magic.xy)));
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uStrength <= 0.001) {
        gl_FragColor = base;
        return;
      }

      vec2 fromCenter = vUv - 0.5;
      vec2 vel = uVelocity + fromCenter * uZoomBlur;
      float velLen = length(vel);
      if (velLen < 0.0005) {
        gl_FragColor = base;
        return;
      }
      if (velLen > 0.075) {
        vel *= 0.075 / velLen;
      }

      const int SAMPLES = 12;
      float jitter = ign(gl_FragCoord.xy) - 0.5;
      vec3 accum = vec3(0.0);
      float totalWeight = 0.0;

      for (int i = 0; i < SAMPLES; i++) {
        float t = (float(i) + 0.5 + jitter * 0.65) / float(SAMPLES) - 0.5;
        vec2 sampleUv = clamp(vUv + vel * t, vec2(0.001), vec2(0.999));
        float w = 1.0 - abs(t) * 0.6;
        accum += texture2D(tDiffuse, sampleUv).rgb * w;
        totalWeight += w;
      }

      vec3 blurred = accum / max(totalWeight, 0.0001);
      gl_FragColor = vec4(mix(base.rgb, blurred, uStrength), base.a);
    }
  `,
};

const LensFlareShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSunUv: { value: new THREE.Vector2(0.5, 0.5) },
    uIntensity: { value: 0 },
    uAspect: { value: 1.77 },
    uColor: { value: new THREE.Color(0xffb454) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uSunUv;
    uniform float uIntensity;
    uniform float uAspect;
    uniform vec3 uColor;
    varying vec2 vUv;

    float ghostHex(vec2 uv, vec2 pos, float radius) {
      vec2 d = (uv - pos) * vec2(uAspect, 1.0);
      float dist = length(d);
      return smoothstep(radius, radius * 0.15, dist) * 0.45;
    }

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.002) {
        gl_FragColor = base;
        return;
      }

      vec2 sunDelta = (vUv - uSunUv) * vec2(uAspect, 1.0);
      float sunDist = length(sunDelta);

      // Soft optical veiling glare + crisp solar/lamp core halo
      float veil = exp(-sunDist * 2.4) * 0.24 + exp(-sunDist * 9.5) * 0.36;

      // Subtle horizontal anamorphic glass streak
      float streak = exp(-abs(vUv.y - uSunUv.y) * 52.0) * exp(-abs(vUv.x - uSunUv.x) * 3.2) * 0.28;

      // Optical iris ghosts reflected across lens center (0.5, 0.5)
      vec2 center = vec2(0.5);
      vec2 axis = center - uSunUv;
      vec3 ghosts = vec3(0.0);
      ghosts += vec3(1.0, 0.72, 0.42) * ghostHex(vUv, center + axis * 0.45, 0.055) * 0.32;
      ghosts += vec3(0.45, 0.85, 1.0) * ghostHex(vUv, center + axis * 0.85, 0.085) * 0.22;
      ghosts += vec3(0.95, 0.48, 0.72) * ghostHex(vUv, center + axis * 1.35, 0.042) * 0.28;
      ghosts += vec3(0.55, 1.0, 0.75) * ghostHex(vUv, center - axis * 0.35, 0.065) * 0.18;
      ghosts += vec3(1.0, 0.88, 0.6) * ghostHex(vUv, center + axis * 1.75, 0.11) * 0.16;

      vec3 flare = uColor * (veil + streak) + ghosts * mix(vec3(1.0), uColor, 0.45);
      gl_FragColor = vec4(base.rgb + flare * uIntensity, base.a);
    }
  `,
};

export interface LiveTelemetry {
  eye: EyeProjection;
  activeFocusDist: number;
  isPointerLocked: boolean;
  raiseProgress: number;
  motionBlurLevel: number;
  flareLevel: number;
  meteredEv: number;
  histogram: number[];
}

type SubjectEntry =
  | { kind: 'fashion'; rig: FashionModelRig }
  | { kind: 'wildlife'; rig: WildlifeRig };

export class PhotoSimEngine {
  public readonly isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private bokehPass: BokehPass | null = null;
  private flarePass: ShaderPass | null = null;
  private motionBlurPass: ShaderPass | null = null;
  private grainPass: ShaderPass | null = null;
  private controls: PointerLockControls;
  private biomeEnvs: Record<BiomeId, THREE.Texture>;

  private biomes: Record<BiomeId, BiomeSceneHandle>;
  private subjects: Record<BiomeId, SubjectEntry>;
  private cameraViewmodel: CameraViewmodelRig;
  private activeBiomeId: BiomeId = 'beach';
  private activePose: PoseId = 'casual';
  private livePoseTimer = 5.2;
  private manualHoldTimer = 0;
  private poseDeck: PoseId[] = [];
  private phase: GamePhase = 'title';
  private viewfinderOpen = false;
  private raiseProgress = 0; // 0 = Normal Photographer View, 1 = Eye-to-Viewfinder
  private shutterPressedTimer = 0;

  // Fill light / reflector rig attached near camera
  private fillLight: THREE.SpotLight;
  private fillTarget: THREE.Object3D;

  // Speedlight strobe rig attached to camera hotshoe
  private speedlightLight: THREE.SpotLight;
  private speedlightTarget: THREE.Object3D;
  private flashDecayTimer = 0;

  // Portable Studio Softbox Kit (C-stands + RectAreaLight / SpotLight fallback)
  private softboxGroup: THREE.Group;
  private softboxKeyGroup: THREE.Group;
  private softboxRimGroup: THREE.Group;
  private softboxKeyArea: THREE.RectAreaLight | null = null;
  private softboxRimArea: THREE.RectAreaLight | null = null;
  private softboxKeySpot: THREE.SpotLight;
  private softboxRimSpot: THREE.SpotLight;
  private softboxTarget: THREE.Object3D;

  // Global Dynamic Weather Particles & Lightning
  private rainSegments: THREE.LineSegments;
  private rainBaseX: Float32Array;
  private rainBaseZ: Float32Array;
  private rainY: Float32Array;
  private fogWisps: THREE.Points;
  private stormFlashTimer = 0;
  private nextStormFlashTime = 6.5;

  // Software GL lens-flare billboard fallback
  private swFlareSprite: THREE.Mesh;

  private settings: CameraSettings = {
    lens: 50,
    aperture: 2.0,
    shutter: 250,
    iso: 200,
    evComp: 0,
    focusMode: 'eye-af',
    manualFocusDist: 2.6,
    reflector: 'warm',
    profile: 'standard',
    driveMode: 'single',
    lensHood: false,
    speedlight: 'off',
    softboxes: 'off',
    weather: 'clear',
    livePosing: true,
  };

  private currentFocusDist = 2.6;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private disposed = false;

  // Input state
  private keys: Record<string, boolean> = {};
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private playerEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private walkSpeedNorm = 0;

  // Pre-allocated scratch vectors to ensure zero GC in tick
  private readonly _forward = new THREE.Vector3();
  private readonly _right = new THREE.Vector3();
  private readonly _move = new THREE.Vector3();
  private readonly _eyeWorld = new THREE.Vector3();
  private readonly _headTopWorld = new THREE.Vector3();
  private readonly _hipWorld = new THREE.Vector3();
  private readonly _proj = new THREE.Vector3();
  private readonly _standAnchor = new THREE.Vector3();
  private readonly _seatAnchor = new THREE.Vector3();
  private readonly _camForward = new THREE.Vector3();
  private readonly _toEye = new THREE.Vector3();
  private readonly _toFlare = new THREE.Vector3();
  private readonly _flareProj = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _prevCamPos = new THREE.Vector3();
  private readonly _prevCamForward = new THREE.Vector3(0, 0, -1);
  private readonly _deltaPos = new THREE.Vector3();
  private readonly _deltaFwd = new THREE.Vector3();
  private readonly _motionVel = new THREE.Vector2();
  private readonly _tmpColorA = new THREE.Color();
  private hasPrevCamPose = false;
  private motionZoomSmoothed = 0;
  private motionBlurLevel = 0;
  private flareLevel = 0;

  // Offscreen histogram sampler
  private histCanvas: HTMLCanvasElement;
  private histCtx: CanvasRenderingContext2D;
  private lastHistTime = 0;
  private lastTelemetryTime = 0;
  private cachedHistogram: number[] = new Array(24).fill(0.1);
  private cachedMeteredEv = 0;
  private onTelemetry?: (t: LiveTelemetry) => void;
  private onPointerLockChange?: (locked: boolean) => void;
  private onLightning?: () => void;
  private onPoseChange?: (pose: PoseId) => void;

  constructor(
    private mountEl: HTMLElement,
    callbacks?: {
      onTelemetry?: (t: LiveTelemetry) => void;
      onPointerLockChange?: (locked: boolean) => void;
      onLightning?: () => void;
      onPoseChange?: (pose: PoseId) => void;
    }
  ) {
    this.onTelemetry = callbacks?.onTelemetry;
    this.onPointerLockChange = callbacks?.onPointerLockChange;
    this.onLightning = callbacks?.onLightning;
    this.onPoseChange = callbacks?.onPoseChange;

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const width = mountEl.clientWidth || window.innerWidth;
    const height = mountEl.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    mountEl.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Per-biome procedural PMREM IBL environments (prevents glaring white studio reflections)
    this.biomeEnvs = {
      beach: createBiomeEnvironmentTexture(this.renderer, 'beach'),
      paris: createBiomeEnvironmentTexture(this.renderer, 'paris'),
      kyoto: createBiomeEnvironmentTexture(this.renderer, 'kyoto'),
      santorini: createBiomeEnvironmentTexture(this.renderer, 'santorini'),
      city: createBiomeEnvironmentTexture(this.renderer, 'city'),
      alley: createBiomeEnvironmentTexture(this.renderer, 'alley'),
      forest: createBiomeEnvironmentTexture(this.renderer, 'forest'),
      savanna: createBiomeEnvironmentTexture(this.renderer, 'savanna'),
      alpine: createBiomeEnvironmentTexture(this.renderer, 'alpine'),
    };
    this.scene.environment = this.biomeEnvs.beach;

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.05, 220);
    this.scene.add(this.camera);

    // First-person held 3D Camera Viewmodel attached to player camera
    this.cameraViewmodel = buildCameraViewmodel(this.renderer.capabilities.getMaxAnisotropy());
    this.cameraViewmodel.group.visible = false; // Hidden on title screen
    this.camera.add(this.cameraViewmodel.group);

    // Controls
    this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
    this.controls.addEventListener('lock', () => this.onPointerLockChange?.(true));
    this.controls.addEventListener('unlock', () => this.onPointerLockChange?.(false));

    // Fill reflector light
    this.fillLight = new THREE.SpotLight(0xffe0b5, 0, 16, Math.PI / 3.5, 0.85, 1.4);
    this.fillTarget = new THREE.Object3D();
    this.scene.add(this.fillLight);
    this.scene.add(this.fillTarget);
    this.fillLight.target = this.fillTarget;

    // Speedlight xenon strobe rig (balanced inverse-square falloff + soft feathered diffuser)
    this.speedlightLight = new THREE.SpotLight(0xfffaf2, 0, 18, Math.PI / 2.4, 0.88, 2.0);
    this.speedlightTarget = new THREE.Object3D();
    this.scene.add(this.speedlightLight);
    this.scene.add(this.speedlightTarget);
    this.speedlightLight.target = this.speedlightTarget;

    // Portable Studio Softbox Kit (C-stands + RectAreaLight / SpotLight)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
    }
    this.softboxGroup = new THREE.Group();
    this.softboxGroup.visible = false;
    this.scene.add(this.softboxGroup);

    this.softboxTarget = new THREE.Object3D();
    this.softboxTarget.position.set(0, 1.42, 0);
    this.softboxGroup.add(this.softboxTarget);

    const buildCStandSoftbox = (
      localPos: [number, number, number],
      colorHex: number
    ): { standGroup: THREE.Group; area: THREE.RectAreaLight | null; spot: THREE.SpotLight } => {
      const standGroup = new THREE.Group();
      standGroup.position.set(...localPos);

      const standMat = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.45, metalness: 0.78 });
      const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f1116, roughness: 0.72 });
      const diffuserMat = new THREE.MeshBasicMaterial({ color: colorHex });

      // C-Stand legs + vertical column (reaching floor y = 0 from localPos.y)
      const h = localPos[1];
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, h, 8), standMat);
      mast.position.y = -h / 2;
      standGroup.add(mast);

      for (let l = 0; l < 3; l++) {
        const ang = (l / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.56, 6), standMat);
        leg.position.set(Math.cos(ang) * 0.22, -h + 0.09, Math.sin(ang) * 0.22);
        leg.rotation.z = -Math.cos(ang) * 1.15;
        leg.rotation.x = Math.sin(ang) * 1.15;
        standGroup.add(leg);
      }

      this.softboxGroup.add(standGroup);
      standGroup.updateMatrixWorld(true);

      // Softbox head oriented toward subject target
      const head = new THREE.Group();
      standGroup.add(head);
      head.updateMatrixWorld(true);
      head.lookAt(this.softboxTarget.position);

      const cone = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.0, 0.36), housingMat);
      cone.position.z = -0.18;
      head.add(cone);

      const baffle = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.94), diffuserMat);
      baffle.position.z = 0.005;
      head.add(baffle);

      let area: THREE.RectAreaLight | null = null;
      if (!this.isSoftwareGl) {
        area = new THREE.RectAreaLight(colorHex, 0, 0.74, 0.98);
        area.position.set(0, 0, 0.04);
        area.rotation.y = Math.PI;
        head.add(area);
      }

      const spot = new THREE.SpotLight(colorHex, 0, 14, Math.PI / 2.6, 0.9, 1.2);
      spot.position.copy(standGroup.position);
      spot.target = this.softboxTarget;
      this.softboxGroup.add(spot);

      return { standGroup, area, spot };
    };

    const keyBox = buildCStandSoftbox([-1.95, 1.85, 1.85], 0xfff3e6);
    this.softboxKeyGroup = keyBox.standGroup;
    this.softboxKeyArea = keyBox.area;
    this.softboxKeySpot = keyBox.spot;

    const rimBox = buildCStandSoftbox([2.05, 1.92, -1.35], 0xe0f2fe);
    this.softboxRimGroup = rimBox.standGroup;
    this.softboxRimArea = rimBox.area;
    this.softboxRimSpot = rimBox.spot;

    // Global Dynamic Weather Particles (camera-following rain streaks + fog wisps)
    const rainCount = 650;
    this.rainBaseX = new Float32Array(rainCount);
    this.rainBaseZ = new Float32Array(rainCount);
    this.rainY = new Float32Array(rainCount);
    const rainVerts = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      this.rainBaseX[i] = (Math.random() - 0.5) * 18;
      this.rainBaseZ[i] = (Math.random() - 0.5) * 18;
      this.rainY[i] = Math.random() * 9.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainVerts, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe8ff,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.rainSegments = new THREE.LineSegments(rainGeo, rainMat);
    this.rainSegments.frustumCulled = false;
    this.rainSegments.visible = false;
    this.scene.add(this.rainSegments);

    const wispCount = 120;
    const wispVerts = new Float32Array(wispCount * 3);
    for (let i = 0; i < wispCount; i++) {
      wispVerts[i * 3] = (Math.random() - 0.5) * 18;
      wispVerts[i * 3 + 1] = 0.4 + Math.random() * 4.0;
      wispVerts[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const wispGeo = new THREE.BufferGeometry();
    wispGeo.setAttribute('position', new THREE.BufferAttribute(wispVerts, 3));
    this.fogWisps = new THREE.Points(
      wispGeo,
      new THREE.PointsMaterial({
        color: 0xdbeafe,
        size: 0.48,
        transparent: true,
        opacity: 0.08,
        depthWrite: false,
      })
    );
    this.fogWisps.frustumCulled = false;
    this.fogWisps.visible = false;
    this.scene.add(this.fogWisps);

    // Software WebGL lens flare glow fallback
    const swFlareMat = new THREE.MeshBasicMaterial({
      color: 0xffb454,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    this.swFlareSprite = new THREE.Mesh(new THREE.CircleGeometry(0.18, 16), swFlareMat);
    this.swFlareSprite.visible = false;
    this.camera.add(this.swFlareSprite);

    // Build all real-world biomes & subjects
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.biomes = buildAllBiomes(maxAniso, this.isSoftwareGl);
    const shadowTex = createRadialShadowTexture();

    this.subjects = {
      beach: { kind: 'fashion', rig: buildFashionModel('beach', shadowTex) },
      paris: { kind: 'fashion', rig: buildFashionModel('paris', shadowTex) },
      kyoto: { kind: 'fashion', rig: buildFashionModel('kyoto', shadowTex) },
      santorini: { kind: 'fashion', rig: buildFashionModel('santorini', shadowTex) },
      city: { kind: 'fashion', rig: buildFashionModel('city', shadowTex) },
      alley: { kind: 'fashion', rig: buildFashionModel('alley', shadowTex) },
      forest: { kind: 'fashion', rig: buildFashionModel('forest', shadowTex) },
      savanna: { kind: 'wildlife', rig: buildLionModel(shadowTex) },
      alpine: { kind: 'wildlife', rig: buildStagModel(shadowTex) },
    };

    (Object.keys(this.biomes) as BiomeId[]).forEach((bId) => {
      const b = this.biomes[bId];
      b.group.add(this.subjects[bId].rig.group);
      b.group.visible = bId === this.activeBiomeId;
      this.scene.add(b.group);
    });

    // Post-processing pipeline (GPU)
    if (!this.isSoftwareGl) {
      const composer = new EffectComposer(this.renderer);
      composer.addPass(new RenderPass(this.scene, this.camera));

      const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), 0.38, 0.5, 0.9);
      composer.addPass(bloom);
      this.bloomPass = bloom;

      const bokeh = new BokehPass(this.scene, this.camera, {
        focus: 2.6,
        aperture: 0.0018,
        maxblur: 0.016,
      });
      composer.addPass(bokeh);
      this.bokehPass = bokeh;

      const flare = new ShaderPass(LensFlareShader);
      composer.addPass(flare);
      this.flarePass = flare;

      const motionBlur = new ShaderPass(MotionBlurShader);
      composer.addPass(motionBlur);
      this.motionBlurPass = motionBlur;

      const grain = new ShaderPass(ExposureGrainShader);
      composer.addPass(grain);
      this.grainPass = grain;

      composer.addPass(new OutputPass());
      this.composer = composer;
    }

    // Offscreen canvas for live histogram
    this.histCanvas = document.createElement('canvas');
    this.histCanvas.width = 64;
    this.histCanvas.height = 36;
    this.histCtx = this.histCanvas.getContext('2d', { willReadFrequently: true })!;

    this.applyBiome('beach');
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
  }

  private handleResize = (): void => {
    const width = this.mountEl.clientWidth || window.innerWidth;
    const height = this.mountEl.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
      this.bloomPass?.resolution.set(width, height);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    this.keys[e.code] = true;
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private handleBlur = (): void => {
    this.keys = {};
    this.isDraggingLook = false;
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.button === 0 && !this.controls.isLocked && !this.viewfinderOpen) {
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (this.isDraggingLook && !this.controls.isLocked) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.playerEuler.setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.playerEuler.y -= dx * 0.0032;
      this.playerEuler.x = THREE.MathUtils.clamp(this.playerEuler.x - dy * 0.0032, -1.25, 1.25);
      this.camera.quaternion.setFromEuler(this.playerEuler);
    }
  };

  private handlePointerUp = (): void => {
    this.isDraggingLook = false;
  };

  public lockPointer(): void {
    if (this.phase === 'playing' && !this.controls.isLocked) {
      try {
        this.controls.lock();
      } catch {
        // Fallback drag-look remains active
      }
    }
  }

  public unlockPointer(): void {
    if (this.controls.isLocked) {
      this.controls.unlock();
    }
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase !== 'playing') {
      this.keys = {};
      this.isDraggingLook = false;
      this.cameraViewmodel.group.visible = false;
      this.unlockPointer();
    } else {
      const cfg = BIOMES[this.activeBiomeId];
      this.camera.position.set(...cfg.spawnPos);
      this.camera.lookAt(...cfg.spawnLookAt);
      this.resetMotionBlurState();
    }
  }

  public setViewfinderOpen(open: boolean): void {
    this.viewfinderOpen = open;
  }

  private resetMotionBlurState(): void {
    this.hasPrevCamPose = false;
    this._motionVel.set(0, 0);
    this.motionZoomSmoothed = 0;
    this.motionBlurLevel = 0;
    if (this.motionBlurPass) {
      (this.motionBlurPass.uniforms.uVelocity.value as THREE.Vector2).set(0, 0);
      this.motionBlurPass.uniforms.uZoomBlur.value = 0;
      this.motionBlurPass.uniforms.uStrength.value = 0;
    }
  }

  public applyBiome(biomeId: BiomeId): void {
    this.activeBiomeId = biomeId;
    (Object.keys(this.biomes) as BiomeId[]).forEach((id) => {
      this.biomes[id].group.visible = id === biomeId;
    });
    const active = this.biomes[biomeId];
    this.scene.background = active.skyColor;
    this.scene.fog = active.fog;
    this.scene.environment = this.biomeEnvs[biomeId];

    const cfg = BIOMES[biomeId];
    this.camera.position.set(...cfg.spawnPos);
    this.camera.lookAt(...cfg.spawnLookAt);
    this.resetMotionBlurState();
    this.flareLevel = 0;
    active.setWeatherState?.(this.settings.weather);
    this.lastHistTime = -1;
    const evDelta = computeEvOffset(this.settings) - cfg.idealEvOffset;
    this.renderer.toneMappingExposure = THREE.MathUtils.clamp(
      1.08 * Math.pow(2, evDelta * 0.85),
      0.1,
      5.5
    );

    if (this.bloomPass) {
      if (biomeId === 'alley') {
        this.bloomPass.strength = 0.72;
        this.bloomPass.threshold = 0.72;
        this.bloomPass.radius = 0.58;
      } else if (biomeId === 'city') {
        this.bloomPass.strength = 0.62;
        this.bloomPass.threshold = 0.78;
        this.bloomPass.radius = 0.55;
      } else if (biomeId === 'paris') {
        this.bloomPass.strength = 0.48;
        this.bloomPass.threshold = 0.82;
        this.bloomPass.radius = 0.55;
      } else if (biomeId === 'beach' || biomeId === 'savanna') {
        this.bloomPass.strength = 0.44;
        this.bloomPass.threshold = 0.86;
        this.bloomPass.radius = 0.6;
      } else {
        this.bloomPass.strength = 0.34;
        this.bloomPass.threshold = 0.88;
        this.bloomPass.radius = 0.48;
      }
    }
  }

  public setPose(pose: PoseId, isUserDirected = true): void {
    this.activePose = pose;
    if (isUserDirected) {
      // Give photographer time to compose/shoot the requested pose before live posing continues
      this.manualHoldTimer = 8.5;
      this.livePoseTimer = 5.5;
    }
  }

  public getActivePose(): PoseId {
    return this.activePose;
  }

  private pickNextLivePose(): PoseId {
    if (this.poseDeck.length === 0) {
      const shuffled = [...LIVE_AUTO_POSE_IDS];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      if (shuffled[shuffled.length - 1] === this.activePose && shuffled.length > 1) {
        [shuffled[0], shuffled[shuffled.length - 1]] = [
          shuffled[shuffled.length - 1],
          shuffled[0],
        ];
      }
      this.poseDeck = shuffled;
    }
    return this.poseDeck.pop()!;
  }

  public updateSettings(next: CameraSettings): void {
    const prev = this.settings;
    const liveChanged = !prev.livePosing && next.livePosing;

    // Trigger physical 3D photographer hand & mechanical dial interaction for any changed value
    if (this.phase === 'playing') {
      if (next.lens !== prev.lens) {
        triggerCameraRigAction(this.cameraViewmodel, 'lens', next.lens > prev.lens ? 1 : -1);
      } else if (next.aperture !== prev.aperture) {
        triggerCameraRigAction(
          this.cameraViewmodel,
          'aperture',
          next.aperture > prev.aperture ? 1 : -1
        );
      } else if (next.shutter !== prev.shutter) {
        triggerCameraRigAction(
          this.cameraViewmodel,
          'shutter',
          next.shutter > prev.shutter ? 1 : -1
        );
      } else if (next.iso !== prev.iso) {
        triggerCameraRigAction(this.cameraViewmodel, 'iso', next.iso > prev.iso ? 1 : -1);
      } else if (next.focusMode !== prev.focusMode) {
        triggerCameraRigAction(this.cameraViewmodel, 'focusMode', 1);
      } else if (Math.abs(next.manualFocusDist - prev.manualFocusDist) > 0.005) {
        triggerCameraRigAction(
          this.cameraViewmodel,
          'focusDist',
          next.manualFocusDist > prev.manualFocusDist ? 1 : -1
        );
      } else if (next.profile !== prev.profile) {
        triggerCameraRigAction(this.cameraViewmodel, 'profile', 1);
      } else if (next.driveMode !== prev.driveMode) {
        triggerCameraRigAction(this.cameraViewmodel, 'drive', next.driveMode === 'burst' ? 1 : -1);
      } else if (next.lensHood !== prev.lensHood) {
        triggerCameraRigAction(this.cameraViewmodel, 'hood', next.lensHood ? 1 : -1);
      } else if (next.speedlight !== prev.speedlight) {
        triggerCameraRigAction(this.cameraViewmodel, 'speedlight', 1);
      } else if (next.reflector !== prev.reflector) {
        triggerCameraRigAction(this.cameraViewmodel, 'reflector', 1);
      }
    }

    this.settings = { ...next };
    if (liveChanged) {
      this.manualHoldTimer = 0;
      this.livePoseTimer = 2.4;
    }
    this.lastHistTime = -1;
  }

  private renderSceneFrame(): void {
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * Captures a clean, HUD-free high-res photograph directly through the optical lens.
   * Temporarily hides the physical 3D handheld camera body during the snapshot if taken from hip/chest view.
   */
  public captureCleanFrame(): string {
    this.shutterPressedTimer = 0.14;
    triggerCameraRigAction(this.cameraViewmodel, 'shutterClick', 1);
    const prevVis = this.cameraViewmodel.group.visible;
    const prevFov = this.camera.fov;
    this.cameraViewmodel.group.visible = false;

    // Ensure snapshot uses exact mounted lens FOV even if snapped quickly
    const opticalFov = LENS_CONFIGS[this.settings.lens].fov;
    if (Math.abs(prevFov - opticalFov) > 0.1) {
      this.camera.fov = opticalFov;
      this.camera.updateProjectionMatrix();
    }

    // Synchronized Hotshoe Speedlight Flash Burst calibrated against exposure, distance & existing fill
    let firedFlash = false;
    if (this.settings.speedlight !== 'off') {
      firedFlash = true;
      this.camera.getWorldDirection(this._camForward);
      this.speedlightLight.position
        .copy(this.camera.position)
        .addScaledVector(this.camera.up, 0.14)
        .addScaledVector(this._camForward, 0.08);
      const dist = THREE.MathUtils.clamp(
        this.camera.position.distanceTo(this._eyeWorld),
        1.1,
        8.5
      );
      if (this._camForward.dot(this._toEye) > 0.25) {
        this.speedlightTarget.position.copy(this._eyeWorld).setY(this._eyeWorld.y - 0.12);
      } else {
        this.speedlightTarget.position.copy(this.camera.position).addScaledVector(this._camForward, 4.0);
      }

      const exp = Math.max(0.35, this.renderer.toneMappingExposure);
      const activeFillScale =
        (this.settings.reflector !== 'off' ? 0.72 : 1.0) *
        (this.settings.softboxes === 'dual'
          ? 0.62
          : this.settings.softboxes === 'key'
          ? 0.76
          : 1.0);
      const ttlThrottle = THREE.MathUtils.clamp(
        1.0 - Math.max(0, this.cachedMeteredEv) * 0.45,
        0.24,
        1.0
      );

      const peakPower =
        this.settings.speedlight === 'high'
          ? THREE.MathUtils.clamp(
              (1.25 * dist * dist * activeFillScale) / Math.pow(exp, 0.84),
              0.42,
              8.8
            )
          : THREE.MathUtils.clamp(
              (0.58 * dist * dist * activeFillScale * ttlThrottle) / Math.pow(exp, 0.92),
              0.16,
              4.4
            );

      this.speedlightLight.intensity = peakPower;
      this.flashDecayTimer = 0.14;
    }

    this.renderSceneFrame();
    const metrics = this.sampleFrameMetrics();
    this.cachedHistogram = metrics.histogram;
    this.cachedMeteredEv = metrics.meteredEv;
    const url = this.renderer.domElement.toDataURL('image/jpeg', 0.92);

    // Extinguish xenon strobe right after shutter curtains close so burst/live frames stay clean
    if (firedFlash) {
      this.speedlightLight.intensity = 0;
      this.lastHistTime = -1;
    }

    this.camera.fov = prevFov;
    this.camera.updateProjectionMatrix();
    this.cameraViewmodel.group.visible = prevVis;
    return url;
  }

  public getLastMeteredEv(): number {
    return this.cachedMeteredEv;
  }

  private profileIndex(p: PictureProfile): number {
    if (p === 'warm-film') return 1;
    if (p === 'cine-cool') return 2;
    if (p === 'mono') return 3;
    return 0;
  }

  private updateCameraOptics(dt: number, eyeDist: number): void {
    // Smooth eye-to-viewfinder raise progress
    const targetRaise = this.phase === 'playing' && this.viewfinderOpen ? 1 : 0;
    this.raiseProgress = THREE.MathUtils.damp(this.raiseProgress, targetRaise, 11, dt);

    // Normal Photographer View uses human eye perspective (~54 deg),
    // while raising camera to eye zooms smoothly into mounted prime lens FOV!
    const eyeFov = 54;
    const lensFov = LENS_CONFIGS[this.settings.lens].fov;
    const targetFov =
      this.phase === 'title'
        ? 44
        : THREE.MathUtils.lerp(eyeFov, lensFov, THREE.MathUtils.smoothstep(this.raiseProgress, 0.15, 0.95));

    if (Math.abs(this.camera.fov - targetFov) > 0.02) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
      this.camera.updateProjectionMatrix();
    }

    // Focus distance damping
    const targetFocus =
      this.settings.focusMode === 'eye-af' ? eyeDist : this.settings.manualFocusDist;
    this.currentFocusDist = THREE.MathUtils.damp(this.currentFocusDist, targetFocus, 14, dt);

    // Physical Exposure -> ACES toneMappingExposure
    const evDelta = computeEvOffset(this.settings) - BIOMES[this.activeBiomeId].idealEvOffset;
    const targetExposure = THREE.MathUtils.clamp(1.08 * Math.pow(2, evDelta * 0.85), 0.1, 5.5);
    this.renderer.toneMappingExposure = THREE.MathUtils.damp(
      this.renderer.toneMappingExposure,
      targetExposure,
      10,
      dt
    );

    // Enhanced Depth-of-Field BokehPass:
    // Full lush optical bokeh when camera is raised to eye; natural subtle eye focus when lowered
    if (this.bokehPass) {
      const uniforms = this.bokehPass.uniforms as Record<string, { value: number }>;
      uniforms.focus.value = this.currentFocusDist;
      const lensFactor = Math.pow(this.settings.lens / 50, 1.35);
      const dofStrength = (1.4 / this.settings.aperture) * lensFactor;
      const opticalBlend = this.phase === 'title' ? 0.5 : 0.12 + 0.88 * this.raiseProgress;
      uniforms.aperture.value = 0.00024 * dofStrength * 2.6 * opticalBlend;
      uniforms.maxblur.value = Math.min(0.024, (0.0135 * dofStrength + 0.0015) * opticalBlend);
    }

    // Viewfinder Motion Blur & Shutter-Drag (triggers on rapid rotation or fast movement)
    this.camera.getWorldDirection(this._camForward);
    this._camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    this._right.crossVectors(this._camForward, this._camUp).normalize();

    if (!this.hasPrevCamPose || dt <= 0.0001 || this.phase !== 'playing') {
      this._prevCamPos.copy(this.camera.position);
      this._prevCamForward.copy(this._camForward);
      this.hasPrevCamPose = true;
      this._motionVel.set(0, 0);
      this.motionZoomSmoothed = 0;
      this.motionBlurLevel = 0;
    } else {
      const invDt = 1 / dt;
      this._deltaFwd.subVectors(this._camForward, this._prevCamForward).multiplyScalar(invDt);
      this._deltaPos.subVectors(this.camera.position, this._prevCamPos).multiplyScalar(invDt);
      this._prevCamPos.copy(this.camera.position);
      this._prevCamForward.copy(this._camForward);

      const halfFovTan = Math.max(0.08, Math.tan(THREE.MathUtils.degToRad(this.camera.fov) * 0.5));
      const rotRight = this._deltaFwd.dot(this._right);
      const rotUp = this._deltaFwd.dot(this._camUp);
      const moveRight = this._deltaPos.dot(this._right);
      const moveUp = this._deltaPos.dot(this._camUp);
      const moveFwd = this._deltaPos.dot(this._camForward);

      // Screen-space UV velocity (world sweeps opposite to camera pan/strafe)
      const velX =
        -rotRight / (2 * halfFovTan * Math.max(0.5, this.camera.aspect)) - moveRight * 0.24;
      const velY = -rotUp / (2 * halfFovTan) - moveUp * 0.24;
      const zoomVel = moveFwd * 0.015;

      const rawSpeed = Math.hypot(velX, velY) + Math.abs(zoomVel) * 28;
      // Deadzone keeps slow gentle framing razor sharp; engages cleanly on fast pans/sprints
      const motionTrigger = THREE.MathUtils.smoothstep(rawSpeed, 0.45, 2.35);
      // Slower shutter speeds increase physical shutter-drag streak length
      const shutterDrag = THREE.MathUtils.clamp(Math.pow(250 / this.settings.shutter, 0.52), 0.48, 2.85);
      const evfActive = THREE.MathUtils.smoothstep(this.raiseProgress, 0.35, 0.95);

      const targetVelX = velX * 0.016 * shutterDrag * motionTrigger * evfActive;
      const targetVelY = velY * 0.016 * shutterDrag * motionTrigger * evfActive;
      const targetZoom = zoomVel * shutterDrag * motionTrigger * evfActive;
      const targetStrength = THREE.MathUtils.clamp(motionTrigger * (0.65 + 0.35 * (shutterDrag / 2.85)), 0, 1) * evfActive;

      const velLambda = targetStrength > this.motionBlurLevel ? 22 : 12;
      this._motionVel.x = THREE.MathUtils.damp(this._motionVel.x, targetVelX, velLambda, dt);
      this._motionVel.y = THREE.MathUtils.damp(this._motionVel.y, targetVelY, velLambda, dt);
      this.motionZoomSmoothed = THREE.MathUtils.damp(this.motionZoomSmoothed, targetZoom, velLambda, dt);
      this.motionBlurLevel = THREE.MathUtils.damp(this.motionBlurLevel, targetStrength, velLambda, dt);
    }

    if (this.motionBlurPass) {
      (this.motionBlurPass.uniforms.uVelocity.value as THREE.Vector2).copy(this._motionVel);
      this.motionBlurPass.uniforms.uZoomBlur.value = this.motionZoomSmoothed;
      this.motionBlurPass.uniforms.uStrength.value = this.motionBlurLevel;
    }

    // Optical Lens Flare & Lens Hood (-40% reduction when enabled!)
    const activeBiome = this.biomes[this.activeBiomeId];
    this._toFlare.subVectors(activeBiome.flareWorldPos, this.camera.position).normalize();
    const flareDot = this._camForward.dot(this._toFlare);
    this._flareProj.copy(activeBiome.flareWorldPos).project(this.camera);
    const sunUvX = (this._flareProj.x + 1) * 0.5;
    const sunUvY = (this._flareProj.y + 1) * 0.5;

    const weatherFlareScale =
      this.settings.weather === 'overcast'
        ? 0.28
        : this.settings.weather === 'storm'
        ? 0.35
        : this.settings.weather === 'fog'
        ? 0.45
        : this.settings.weather === 'rain'
        ? 0.55
        : 1.0;

    // Exact 40% reduction when Lens Hood is mounted!
    const hoodFactor = this.settings.lensHood ? 0.6 : 1.0;

    const viewAlign = THREE.MathUtils.smoothstep(flareDot, 0.38, 0.94);
    const edgeFade =
      1.0 -
      THREE.MathUtils.smoothstep(
        Math.hypot(this._flareProj.x, this._flareProj.y),
        0.95,
        1.75
      );
    const targetFlare =
      activeBiome.flareBaseStrength * viewAlign * edgeFade * weatherFlareScale * hoodFactor;
    this.flareLevel = THREE.MathUtils.damp(this.flareLevel, targetFlare, 14, dt);

    if (this.flarePass) {
      (this.flarePass.uniforms.uSunUv.value as THREE.Vector2).set(sunUvX, sunUvY);
      this.flarePass.uniforms.uIntensity.value = this.flareLevel;
      this.flarePass.uniforms.uAspect.value = this.camera.aspect;
      (this.flarePass.uniforms.uColor.value as THREE.Color).copy(activeBiome.flareColor);
    }

    if (this.isSoftwareGl) {
      this.swFlareSprite.visible = this.flareLevel > 0.02;
      if (this.swFlareSprite.visible) {
        const halfH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * 1.2;
        const halfW = halfH * this.camera.aspect;
        this.swFlareSprite.position.set(
          this._flareProj.x * halfW,
          this._flareProj.y * halfH,
          -1.2
        );
        const mat = this.swFlareSprite.material as THREE.MeshBasicMaterial;
        mat.color.copy(activeBiome.flareColor);
        mat.opacity = Math.min(0.45, this.flareLevel * 0.48);
      }
    }

    // Sensor grain + Picture Profile grading
    if (this.grainPass) {
      const isoNorm = Math.log2(this.settings.iso / 100) / 6;
      this.grainPass.uniforms.uGrain.value = 0.006 + isoNorm * 0.048;
      this.grainPass.uniforms.uTime.value = this.elapsed % 100;
      this.grainPass.uniforms.uVignette.value =
        this.settings.aperture <= 2.0 ? 0.34 * (0.3 + 0.7 * this.raiseProgress) : 0.14;
      this.grainPass.uniforms.uProfile.value = this.profileIndex(this.settings.profile);
    }

    // Portable Fill-Light / Reflector positioned near camera aimed at subject eyes
    if (this.settings.reflector === 'off') {
      this.fillLight.intensity = THREE.MathUtils.damp(this.fillLight.intensity, 0, 12, dt);
    } else {
      const targetColor = this.settings.reflector === 'warm' ? 0xffd194 : 0xdbeafe;
      this.fillLight.color.setHex(targetColor);
      this.fillLight.intensity = THREE.MathUtils.damp(this.fillLight.intensity, 2.35, 12, dt);
      this.camera.getWorldDirection(this._camForward);
      this._right.crossVectors(this._camForward, this.camera.up).normalize();
      this.fillLight.position
        .copy(this.camera.position)
        .addScaledVector(this._right, 0.55)
        .addScaledVector(this.camera.up, 0.15);
      this.fillTarget.position.copy(this._eyeWorld);
    }

    // Visual hotshoe flash tube afterglow countdown (strobe itself shuts off at curtain close)
    if (this.flashDecayTimer > 0) {
      this.flashDecayTimer = Math.max(0, this.flashDecayTimer - dt);
    }
    this.speedlightLight.intensity = 0;

    // Studio Softbox Kit positioning & intensity
    const boxMode = this.settings.softboxes;
    if (boxMode === 'off') {
      this.softboxGroup.visible = false;
      if (this.softboxKeyArea) this.softboxKeyArea.intensity = 0;
      if (this.softboxRimArea) this.softboxRimArea.intensity = 0;
      this.softboxKeySpot.intensity = 0;
      this.softboxRimSpot.intensity = 0;
    } else {
      this.softboxGroup.visible = true;
      const modelPos = this.subjects[this.activeBiomeId].rig.group.position;
      this.softboxGroup.position.set(modelPos.x, modelPos.y, modelPos.z);

      this.softboxKeyGroup.visible = true;
      this.softboxRimGroup.visible = boxMode === 'dual';

      if (this.softboxKeyArea) {
        this.softboxKeyArea.intensity = THREE.MathUtils.damp(this.softboxKeyArea.intensity, 7.5, 10, dt);
        this.softboxKeySpot.intensity = THREE.MathUtils.damp(this.softboxKeySpot.intensity, 1.8, 10, dt);
      } else {
        this.softboxKeySpot.intensity = THREE.MathUtils.damp(this.softboxKeySpot.intensity, 4.8, 10, dt);
      }

      if (boxMode === 'dual') {
        if (this.softboxRimArea) {
          this.softboxRimArea.intensity = THREE.MathUtils.damp(this.softboxRimArea.intensity, 6.2, 10, dt);
          this.softboxRimSpot.intensity = THREE.MathUtils.damp(this.softboxRimSpot.intensity, 1.4, 10, dt);
        } else {
          this.softboxRimSpot.intensity = THREE.MathUtils.damp(this.softboxRimSpot.intensity, 3.8, 10, dt);
        }
      } else {
        if (this.softboxRimArea) this.softboxRimArea.intensity = 0;
        this.softboxRimSpot.intensity = 0;
      }
    }
  }

  private updateDynamicWeather(dt: number): void {
    const active = this.biomes[this.activeBiomeId];
    active.setWeatherState?.(this.settings.weather);

    const w = this.settings.weather;
    const base = active.baseLighting;

    // Storm occasional distant lightning sheet flash
    let lightningBoost = 0;
    if (w === 'storm') {
      if (this.elapsed >= this.nextStormFlashTime) {
        this.stormFlashTimer = 0.28;
        this.nextStormFlashTime = this.elapsed + 5.5 + Math.random() * 7.5;
        if (this.phase === 'playing') {
          this.onLightning?.();
        }
      }
      if (this.stormFlashTimer > 0) {
        this.stormFlashTimer = Math.max(0, this.stormFlashTimer - dt);
        lightningBoost = Math.sin((this.stormFlashTimer / 0.28) * Math.PI) * 3.8;
      }
    } else {
      this.stormFlashTimer = 0;
    }

    const fogMult =
      w === 'fog' ? 2.65 : w === 'storm' ? 1.85 : w === 'rain' ? 1.45 : w === 'overcast' ? 1.25 : 1.0;
    const keyMult =
      w === 'storm' ? 0.42 : w === 'rain' ? 0.62 : w === 'overcast' ? 0.55 : w === 'fog' ? 0.68 : 1.0;
    const hemiMult =
      w === 'overcast' ? 1.25 : w === 'fog' ? 1.15 : w === 'storm' ? 0.72 : w === 'rain' ? 0.88 : 1.0;

    active.fog.density = THREE.MathUtils.damp(active.fog.density, base.fogDensity * fogMult, 4, dt);
    active.keyLight.intensity = THREE.MathUtils.damp(
      active.keyLight.intensity,
      base.keyIntensity * keyMult + lightningBoost,
      w === 'storm' && lightningBoost > 0 ? 30 : 4,
      dt
    );
    active.hemiLight.intensity = THREE.MathUtils.damp(
      active.hemiLight.intensity,
      base.hemiIntensity * hemiMult + lightningBoost * 0.4,
      w === 'storm' && lightningBoost > 0 ? 30 : 4,
      dt
    );

    // Subtle sky/fog overcast shift toward cool slate
    const desatAmount =
      w === 'fog' ? 0.45 : w === 'overcast' ? 0.35 : w === 'storm' ? 0.48 : w === 'rain' ? 0.25 : 0.0;
    this._tmpColorA.setHex(w === 'storm' ? 0x1e293b : 0x94a3b8);
    active.fog.color.copy(base.fogColor).lerp(this._tmpColorA, desatAmount);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(base.skyColor).lerp(this._tmpColorA, desatAmount);
    }

    // Rain streak lines centered on photographer
    const raining = w === 'rain' || w === 'storm';
    this.rainSegments.visible = raining;
    if (raining) {
      const fallSpeed = w === 'storm' ? 15.5 : 10.5;
      const slantX = w === 'storm' ? 0.22 : 0.06;
      const streakLen = w === 'storm' ? 0.62 : 0.38;
      const attr = this.rainSegments.geometry.attributes.position as THREE.BufferAttribute;
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;
      const count = this.rainY.length;

      for (let i = 0; i < count; i++) {
        let y = this.rainY[i] - fallSpeed * dt;
        if (y < 0) y = 9.5;
        this.rainY[i] = y;
        const rx = cx + this.rainBaseX[i];
        const rz = cz + this.rainBaseZ[i];
        attr.setXYZ(i * 2, rx, y, rz);
        attr.setXYZ(i * 2 + 1, rx - slantX, y - streakLen, rz);
      }
      attr.needsUpdate = true;
    }

    // Floating mist wisps in fog / storm / rain
    const showMist = w === 'fog' || w === 'storm' || w === 'rain';
    this.fogWisps.visible = showMist;
    if (showMist) {
      const mat = this.fogWisps.material as THREE.PointsMaterial;
      mat.opacity = w === 'fog' ? 0.16 : w === 'storm' ? 0.1 : 0.06;
      this.fogWisps.position.set(this.camera.position.x, 0, this.camera.position.z);
      this.fogWisps.rotation.y = this.elapsed * 0.04;
    }
  }

  private updatePlayerMovement(dt: number): void {
    if (this.phase !== 'playing') {
      this.walkSpeedNorm = 0;
      return;
    }

    const biome = this.biomes[this.activeBiomeId];
    const isSprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    const speed = isSprint ? 4.4 : 2.3;

    const moveZ =
      Number(Boolean(this.keys['KeyW'] || this.keys['ArrowUp'])) -
      Number(Boolean(this.keys['KeyS'] || this.keys['ArrowDown']));
    const moveX =
      Number(Boolean(this.keys['KeyD'] || this.keys['ArrowRight'])) -
      Number(Boolean(this.keys['KeyA'] || this.keys['ArrowLeft']));

    if (moveZ !== 0 || moveX !== 0) {
      this.walkSpeedNorm = THREE.MathUtils.damp(this.walkSpeedNorm, isSprint ? 1.4 : 1.0, 10, dt);
      this.camera.getWorldDirection(this._forward);
      this._forward.y = 0;
      this._forward.normalize();
      this._right.crossVectors(this._forward, this.camera.up).normalize();

      this._move
        .set(0, 0, 0)
        .addScaledVector(this._forward, moveZ)
        .addScaledVector(this._right, moveX)
        .normalize()
        .multiplyScalar(speed * dt);

      this.camera.position.add(this._move);

      const b = biome.walkBounds;
      this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, b.minX, b.maxX);
      this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, b.minZ, b.maxZ);

      // Keep minimum comfortable distance from subject
      const subjPos = this.subjects[this.activeBiomeId].rig.group.position;
      const dx = this.camera.position.x - subjPos.x;
      const dz = this.camera.position.z - subjPos.z;
      const dist = Math.hypot(dx, dz);
      const minClear = this.subjects[this.activeBiomeId].kind === 'wildlife' ? 1.45 : 0.72;
      if (dist < minClear && dist > 0.001) {
        this.camera.position.x = subjPos.x + (dx / dist) * minClear;
        this.camera.position.z = subjPos.z + (dz / dist) * minClear;
      }
    } else {
      this.walkSpeedNorm = THREE.MathUtils.damp(this.walkSpeedNorm, 0, 10, dt);
    }

    const groundY = biome.groundHeightAt(this.camera.position.x, this.camera.position.z);
    const targetEyeY = groundY + 1.6;
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetEyeY, 12, dt);
  }

  private computeEyeProjection(): EyeProjection {
    const subj = this.subjects[this.activeBiomeId].rig;
    subj.eyeTarget.getWorldPosition(this._eyeWorld);
    subj.headTopTarget.getWorldPosition(this._headTopWorld);
    subj.hipTarget.getWorldPosition(this._hipWorld);

    const distance = this.camera.position.distanceTo(this._eyeWorld);

    this.camera.getWorldDirection(this._camForward);
    this._toEye.subVectors(this._eyeWorld, this.camera.position).normalize();
    const visible = this._camForward.dot(this._toEye) > 0.1;

    this._proj.copy(this._eyeWorld).project(this.camera);
    const ndcX = this._proj.x;
    const ndcY = this._proj.y;

    this._proj.copy(this._headTopWorld).project(this.camera);
    const headTopNdcY = this._proj.y;

    this._proj.copy(this._hipWorld).project(this.camera);
    const hipNdcY = this._proj.y;

    const inFrame = visible && Math.abs(ndcX) <= 0.96 && Math.abs(ndcY) <= 0.96;
    const locked =
      inFrame &&
      (this.settings.focusMode === 'eye-af' ||
        Math.abs(this.currentFocusDist - distance) < 0.14 * (this.settings.aperture / 2));

    return {
      visible,
      inFrame,
      ndcX,
      ndcY,
      screenX: (ndcX + 1) * 0.5,
      screenY: (1 - ndcY) * 0.5,
      headTopNdcY,
      hipNdcY,
      distance,
      locked,
    };
  }

  private getTargetLumaForBiome(biome: BiomeId): number {
    if (biome === 'city' || biome === 'alley') return 0.055;
    if (biome === 'paris' || biome === 'kyoto' || biome === 'forest') return 0.105;
    return 0.155;
  }

  private sampleFrameMetrics(): { histogram: number[]; meteredEv: number } {
    const rawEvDelta = computeExposureMeter(this.settings, this.activeBiomeId);
    try {
      this.histCtx.drawImage(this.renderer.domElement, 0, 0, 64, 36);
      const data = this.histCtx.getImageData(0, 0, 64, 36).data;
      const bins = new Array(24).fill(0);

      let logSum = 0;
      let weightSum = 0;
      let clipWeight = 0;

      for (let py = 0; py < 36; py++) {
        const ny = (py + 0.5) / 36 - 0.5;
        for (let px = 0; px < 64; px++) {
          const nx = (px + 0.5) / 64 - 0.5;
          const idx = (py * 64 + px) * 4;
          const r = data[idx] / 255;
          const g = data[idx + 1] / 255;
          const b = data[idx + 2] / 255;

          const lumSrgb = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const bin = Math.min(23, Math.floor(lumSrgb * 23.999));
          bins[bin]++;

          // Center-weighted portrait metering favors central 60% of the frame
          const distSq = nx * nx + ny * ny;
          const w = 0.35 + 1.65 * Math.exp(-distSq * 7.5);

          const rLin = Math.pow(r, 2.2);
          const gLin = Math.pow(g, 2.2);
          const bLin = Math.pow(b, 2.2);
          const lumLin = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;

          logSum += Math.log(Math.max(0.0025, lumLin)) * w;
          weightSum += w;
          if (lumSrgb > 0.94) {
            clipWeight += w;
          }
        }
      }

      const maxBin = Math.max(1, ...bins);
      const histogram = bins.map((v) => v / maxBin);

      const avgLuma = Math.exp(logSum / Math.max(1e-4, weightSum));
      const targetLuma = this.getTargetLumaForBiome(this.activeBiomeId);
      const ttlOffset = Math.log2(avgLuma / targetLuma);
      const clipRatio = clipWeight / Math.max(1e-4, weightSum);
      const clipBoost = Math.max(0, clipRatio - 0.08) * 3.5;

      const ttlEv = ttlOffset + clipBoost;
      // Blend live center-weighted TTL luminance reading with physical stop delta
      const meteredEv = Number((ttlEv * 0.65 + rawEvDelta * 0.35).toFixed(2));
      return { histogram, meteredEv };
    } catch {
      return { histogram: this.cachedHistogram, meteredEv: rawEvDelta };
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;

      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      this.elapsed += dt;
      if (this.shutterPressedTimer > 0) {
        this.shutterPressedTimer = Math.max(0, this.shutterPressedTimer - dt);
      }

      const bId = this.activeBiomeId;
      const cfg = BIOMES[bId];
      const biome = this.biomes[bId];
      const subj = this.subjects[bId];

      if (this.phase === 'title') {
        const angle = Math.sin(this.elapsed * 0.22) * 0.42;
        const radius = subj.kind === 'wildlife' ? 4.8 : 3.6;
        this.camera.position.set(
          Math.sin(angle) * radius,
          1.45 + Math.sin(this.elapsed * 0.3) * 0.08,
          Math.cos(angle) * radius
        );
        this.camera.lookAt(0, subj.kind === 'wildlife' ? 1.0 : 1.32, 0);
      } else {
        this.updatePlayerMovement(dt);

        // Live autonomous posing: smoothly flows through non-repeating poses unless held
        if (this.phase === 'playing' && this.settings.livePosing) {
          if (this.manualHoldTimer > 0) {
            this.manualHoldTimer = Math.max(0, this.manualHoldTimer - dt);
          } else {
            this.livePoseTimer -= dt;
            if (this.livePoseTimer <= 0) {
              const nextPose = this.pickNextLivePose();
              this.activePose = nextPose;
              this.livePoseTimer = 4.6 + Math.random() * 2.8;
              this.onPoseChange?.(nextPose);
            }
          }
        }
      }

      biome.update(this.elapsed, dt);
      this.updateDynamicWeather(dt);

      this._standAnchor.set(
        cfg.modelPos[0],
        biome.groundHeightAt(cfg.modelPos[0], cfg.modelPos[2]),
        cfg.modelPos[2]
      );
      this._seatAnchor.set(
        cfg.seatPos[0],
        biome.groundHeightAt(cfg.seatPos[0], cfg.seatPos[2]),
        cfg.seatPos[2]
      );

      if (subj.kind === 'fashion') {
        updateModelPose(
          subj.rig,
          this.activePose,
          dt,
          this.elapsed,
          this.camera.position,
          this._standAnchor,
          cfg.modelYaw,
          this._seatAnchor,
          cfg.seatYaw,
          cfg.seatHeight,
          {
            biomeId: bId,
            groundHeightAt: biome.groundHeightAt,
            liveRoaming:
              this.phase === 'playing' &&
              this.settings.livePosing &&
              this.manualHoldTimer <= 0,
            onNavPoseChange: (nextPose) => {
              this.activePose = nextPose;
              this.livePoseTimer = 4.6 + Math.random() * 2.8;
              this.onPoseChange?.(nextPose);
            },
          }
        );
      } else {
        updateWildlifePose(
          subj.rig,
          this.activePose,
          dt,
          this.elapsed,
          this.camera.position,
          this._standAnchor,
          cfg.modelYaw,
          this._seatAnchor,
          cfg.seatYaw
        );
      }

      const eyeProj = this.computeEyeProjection();
      this.updateCameraOptics(dt, eyeProj.distance);

      // Update held 3D Camera Viewmodel in Playing phase
      if (this.phase === 'playing') {
        updateCameraViewmodel(
          this.cameraViewmodel,
          this.raiseProgress,
          this.settings,
          eyeProj.locked,
          eyeProj.distance,
          this.walkSpeedNorm,
          this.elapsed,
          dt,
          this.shutterPressedTimer > 0,
          this.flashDecayTimer / 0.14,
          this.cachedMeteredEv
        );
      } else {
        this.cameraViewmodel.group.visible = false;
      }

      this.renderSceneFrame();

      if (this.elapsed - this.lastHistTime > 0.16 && this.phase === 'playing') {
        this.lastHistTime = this.elapsed;
        const metrics = this.sampleFrameMetrics();
        this.cachedHistogram = metrics.histogram;
        this.cachedMeteredEv = metrics.meteredEv;
      }
      if (this.elapsed - this.lastTelemetryTime > 0.05 && this.onTelemetry) {
        this.lastTelemetryTime = this.elapsed;
        this.onTelemetry({
          eye: eyeProj,
          activeFocusDist: this.currentFocusDist,
          isPointerLocked: this.controls.isLocked,
          raiseProgress: this.raiseProgress,
          motionBlurLevel: this.motionBlurLevel,
          flareLevel: this.flareLevel,
          meteredEv: this.cachedMeteredEv,
          histogram: this.cachedHistogram,
        });
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unbindEvents();
    this.controls.dispose();
    (Object.values(this.biomeEnvs) as THREE.Texture[]).forEach((t) => t.dispose());
    disposeCameraViewmodel(this.cameraViewmodel);
    this.scene.traverse((obj) => {
      const refl = obj as unknown as { isReflector?: boolean; dispose?: () => void };
      if (refl.isReflector && refl.dispose) {
        refl.dispose();
      }
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
