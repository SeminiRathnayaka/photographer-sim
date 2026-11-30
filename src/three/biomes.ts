import * as THREE from 'three';
import { BiomeId, WeatherMode } from '../types/photography';
import {
  createBarkTexture,
  createForestGroundTextures,
  createGodRayTexture,
  createNeonSignTexture,
  createSandTextures,
  createWetAsphaltTextures,
} from './proceduralTextures';
import { createPuddleReflector, createWaterReflector } from './reflectors';
import {
  buildCurbGuardRail,
  buildParkedBicycle,
  buildSailboat,
  buildTrafficSignalPole,
  buildVendingMachine,
  createPedestrianCrowd,
  createTrafficStream,
} from './urbanProps';

export interface BiomeBaseLighting {
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  keyIntensity: number;
  keyColor: THREE.Color;
  hemiIntensity: number;
  rimIntensity: number;
}

export interface BiomeSceneHandle {
  id: BiomeId;
  group: THREE.Group;
  fog: THREE.FogExp2;
  skyColor: THREE.Color;
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  flareWorldPos: THREE.Vector3;
  flareColor: THREE.Color;
  flareBaseStrength: number;
  baseLighting: BiomeBaseLighting;
  setWeatherState?: (weather: WeatherMode) => void;
  update: (elapsed: number, dt: number) => void;
  groundHeightAt: (x: number, z: number) => number;
  walkBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export function groundHeightForBiome(biome: BiomeId, x: number, z: number): number {
  if (biome === 'beach') {
    // Gentle beach slope downward toward the ocean (-Z direction)
    const slope = Math.max(-0.4, Math.min(0.45, (z + 2) * 0.025));
    const dune = Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.08;
    // Keep central portrait clearing level
    const centerDist = Math.hypot(x, z);
    const flatWeight = THREE.MathUtils.smoothstep(centerDist, 1.5, 5.5);
    return (slope + dune) * flatWeight;
  }
  if (biome === 'city') {
    // Sidewalks at |x| >= 3.2 are raised 0.14m, street is flat at y = 0
    if (Math.abs(x) >= 3.2) return 0.14;
    return 0;
  }
  if (biome === 'alley') {
    // Raised concrete curb ledges along alley walls, center wet cobble/asphalt flat at y = 0
    if (Math.abs(x) >= 2.45) return 0.08;
    return 0;
  }
  if (biome === 'paris' || biome === 'kyoto' || biome === 'santorini') {
    return 0;
  }
  if (biome === 'savanna') {
    const centerDist = Math.hypot(x, z);
    const flatWeight = THREE.MathUtils.smoothstep(centerDist, 3.0, 9.0);
    return (Math.sin(x * 0.08) * 0.22 + Math.cos(z * 0.09) * 0.2) * flatWeight;
  }
  if (biome === 'alpine') {
    const centerDist = Math.hypot(x, z);
    const flatWeight = THREE.MathUtils.smoothstep(centerDist, 2.8, 8.5);
    const ridge = Math.max(0, -z - 6) * 0.06;
    return (Math.sin(x * 0.14) * 0.22 + Math.cos(z * 0.14) * 0.18 + ridge) * flatWeight;
  }
  // Forest clearing: gentle undulating moss floor, flat at center
  const centerDist = Math.hypot(x, z);
  const flatWeight = THREE.MathUtils.smoothstep(centerDist, 2.0, 7.0);
  const hill = (Math.sin(x * 0.18) * 0.18 + Math.cos(z * 0.16) * 0.18) * flatWeight;
  return hill;
}

function createSunsetSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(140, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sunDir: { value: new THREE.Vector3(-0.35, 0.16, -0.92).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform vec3 sunDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 zenith = vec3(0.08, 0.14, 0.32);
        vec3 mid = vec3(0.75, 0.36, 0.28);
        vec3 horizon = vec3(1.05, 0.62, 0.30);

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, max(h, 0.0)));
        col = mix(col, zenith, smoothstep(0.22, 0.85, max(h, 0.0)));

        float sunDot = max(dot(d, sunDir), 0.0);
        // Atmospheric sun halo + bright disc for UnrealBloomPass
        col += vec3(1.0, 0.55, 0.22) * pow(sunDot, 12.0) * 0.65;
        col += vec3(2.4, 1.75, 1.1) * smoothstep(0.9982, 0.9996, sunDot);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function createNightCitySkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(140, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 horizon = vec3(0.09, 0.08, 0.18);
        vec3 zenith = vec3(0.015, 0.02, 0.045);
        vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.65, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function createForestSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(140, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sunDir: { value: new THREE.Vector3(0.45, 0.55, -0.7).normalize() },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 sunDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 horizon = vec3(0.68, 0.78, 0.74);
        vec3 zenith = vec3(0.28, 0.46, 0.58);
        vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.75, h));
        float sunDot = max(dot(normalize(vDir), sunDir), 0.0);
        col += vec3(1.1, 0.95, 0.7) * pow(sunDot, 20.0) * 0.55;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildPalmTree(
  barkTex: THREE.Texture,
  frondMat: THREE.MeshStandardMaterial,
  barkMat: THREE.MeshStandardMaterial,
  leanX: number,
  leanZ: number,
  height: number
): THREE.Group {
  const tree = new THREE.Group();

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(leanX * 0.3, height * 0.35, leanZ * 0.3),
    new THREE.Vector3(leanX * 0.8, height * 0.72, leanZ * 0.8),
    new THREE.Vector3(leanX, height, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 16, 0.16, 10, false);
  // Taper trunk top via vertex scaling
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = Math.max(0, Math.min(1, py / height));
    const center = trunkCurve.getPoint(t);
    const taper = 1 - t * 0.45;
    pos.setX(i, center.x + (pos.getX(i) - center.x) * taper);
    pos.setZ(i, center.z + (pos.getZ(i) - center.z) * taper);
  }
  trunkGeo.computeVertexNormals();

  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(leanX, height, leanZ);
  tree.add(crown);

  // Coconuts cluster
  const cocoMat = new THREE.MeshStandardMaterial({ color: 0x4b3019, roughness: 0.78 });
  for (let c = 0; c < 3; c++) {
    const ang = (c / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), cocoMat);
    coco.position.set(Math.cos(ang) * 0.14, -0.14, Math.sin(ang) * 0.14);
    crown.add(coco);
  }

  // 9 arched palm fronds
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.28, 0.9, 0.08, 2.2);
  frondShape.lineTo(0, 2.35);
  frondShape.lineTo(-0.08, 2.2);
  frondShape.quadraticCurveTo(-0.28, 0.9, 0, 0);
  const frondGeo = new THREE.ExtrudeGeometry(frondShape, {
    depth: 0.015,
    bevelEnabled: false,
    curveSegments: 8,
  });
  frondGeo.rotateX(Math.PI / 2);
  // Bend frond downward smoothly
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const z = fPos.getZ(i);
    fPos.setY(i, fPos.getY(i) - z * z * 0.18 + z * 0.22);
  }
  frondGeo.computeVertexNormals();

  for (let i = 0; i < 9; i++) {
    const frond = new THREE.Mesh(frondGeo, frondMat);
    frond.rotation.y = (i / 9) * Math.PI * 2 + (i % 2) * 0.18;
    frond.rotation.x = (i % 3) * 0.16 - 0.12;
    frond.castShadow = true;
    crown.add(frond);
  }

  // Use barkTex reference so TS knows it's utilized
  void barkTex;
  return tree;
}

function buildBeachBiome(maxAnisotropy: number, isDirectRender: boolean): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0xe69868);
  const fog = new THREE.FogExp2(0xe69868, 0.012);

  group.add(createSunsetSkyDome());

  // Lighting: Warm Golden Hour Key + Cool Twilight Hemisphere + Soft Back Rim
  const keyLight = new THREE.DirectionalLight(0xffb469, 3.1);
  keyLight.position.set(-14, 7.5, -28);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 65;
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x88b4e6, 0x9c724c, 0.95);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xffdfb0, 0.75);
  rimLight.position.set(10, 6, 12);
  group.add(rimLight);

  // Sandy shore terrain
  const { map: sandMap, bumpMap: sandBump } = createSandTextures(maxAnisotropy);
  const sandGeo = new THREE.PlaneGeometry(140, 140, 80, 80);
  sandGeo.rotateX(-Math.PI / 2);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const z = sPos.getZ(i);
    sPos.setY(i, groundHeightForBiome('beach', x, z));
  }
  sandGeo.computeVertexNormals();
  const sandMat = new THREE.MeshStandardMaterial({
    map: sandMap,
    bumpMap: sandBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.0,
  });
  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.receiveShadow = true;
  group.add(sandMesh);

  // Real-time planar reflective ocean water with animated waves & golden sunset Fresnel
  const oceanReflector = createWaterReflector(240, 120, {
    isDirectRender,
    waterColor: 0x0f3b4f,
    fogColor: skyColor,
    fogDensity: fog.density,
    waveScale: 0.45,
    waveSpeed: 1.05,
    distortion: 0.016,
    opacity: 0.94,
  });
  oceanReflector.mesh.position.set(0, -0.14, -68);
  group.add(oceanReflector.mesh);

  // Shoreline foam ribbon
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xffe8d6,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(140, 2.2), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.06, -9.2);
  group.add(foam);

  // Palm trees framing the coastline
  const barkTex = createBarkTexture('#4d3826', '#73573d', maxAnisotropy);
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({
    color: 0x2d5e2e,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const palmSpots: Array<[number, number, number, number, number]> = [
    [-5.8, -3.5, 0.9, 0.3, 6.2],
    [6.4, -4.2, -0.8, 0.4, 6.8],
    [-9.5, 2.5, 1.1, -0.5, 5.7],
    [8.8, 3.8, -1.0, -0.3, 6.4],
    [-12.5, -6.5, 0.7, 0.6, 7.1],
    [12.2, -7.2, -0.9, 0.5, 6.0],
  ];
  palmSpots.forEach(([x, z, lx, lz, h]) => {
    const p = buildPalmTree(barkTex, frondMat, barkMat, lx, lz, h);
    p.position.set(x, groundHeightForBiome('beach', x, z) - 0.05, z);
    group.add(p);
  });

  // Driftwood seated prop at exact seatPos [-1.75, 0, -0.45]
  const driftwoodGroup = new THREE.Group();
  const seatY = groundHeightForBiome('beach', -1.75, -0.45);
  driftwoodGroup.position.set(-1.75, seatY, -0.45);
  driftwoodGroup.rotation.y = 0.55;
  const logCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.9, 0.22, 0),
    new THREE.Vector3(0, 0.25, 0.04),
    new THREE.Vector3(0.95, 0.21, -0.05),
  ]);
  const logMat = new THREE.MeshStandardMaterial({ color: 0x8f7a66, roughness: 0.88 });
  const logMesh = new THREE.Mesh(new THREE.TubeGeometry(logCurve, 14, 0.21, 10, false), logMat);
  logMesh.castShadow = true;
  logMesh.receiveShadow = true;
  driftwoodGroup.add(logMesh);
  // Side branch stub
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.55, 8), logMat);
  stub.position.set(0.65, 0.34, -0.06);
  stub.rotation.z = -0.65;
  stub.castShadow = true;
  driftwoodGroup.add(stub);
  group.add(driftwoodGroup);

  // Coastal basalt rocks (InstancedMesh > 20)
  const rockGeo = new THREE.DodecahedronGeometry(0.45, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x57524c, roughness: 0.92 });
  const rockCount = 34;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const rx = side * (9 + (i % 7) * 2.4) + Math.sin(i * 3.1) * 1.6;
    const rz = -12 + ((i * 5.7) % 28);
    dummy.position.set(rx, groundHeightForBiome('beach', rx, rz) + 0.05, rz);
    dummy.rotation.set(i * 0.4, i * 1.1, i * 0.3);
    const s = 0.65 + (i % 5) * 0.35;
    dummy.scale.set(s * 1.25, s * 0.72, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    color.setHSL(0.08, 0.1, 0.3 + (i % 4) * 0.05);
    rocks.setColorAt(i, color);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  rocks.receiveShadow = true;
  group.add(rocks);

  // Weathered wooden pier pilings in background right for bokeh depth
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x4f3e30, roughness: 0.92 });
  for (let i = 0; i < 6; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 10), pierMat);
    const px = 7.5 + (i % 2) * 1.4;
    const pz = -9.5 - Math.floor(i / 2) * 2.6;
    post.position.set(px, 0.45, pz);
    post.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.04;
    post.castShadow = true;
    group.add(post);
  }

  // Upright vintage surfboard & coastal walkers / sailboats for lived-in Big Sur shore
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 1.85, 0.07),
    new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, roughness: 0.25, clearcoat: 0.8 })
  );
  board.position.set(-2.95, groundHeightForBiome('beach', -2.95, -1.6) + 0.85, -1.6);
  board.rotation.set(-0.08, 0.45, 0.14);
  board.castShadow = true;
  group.add(board);

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 1.82, 0.075),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.4 })
  );
  stripe.position.copy(board.position);
  stripe.rotation.copy(board.rotation);
  group.add(stripe);

  const beachWalkers = createPedestrianCrowd([
    { axis: 'x', min: -16, max: 14, fixedCoord: -7.8, y: -0.1, speed: 1.15, phase: 2, hasUmbrella: false },
    { axis: 'x', min: -12, max: 16, fixedCoord: -8.3, y: -0.1, speed: 1.05, phase: 18, hasUmbrella: false },
    { axis: 'x', min: -15, max: 11, fixedCoord: -7.5, y: -0.1, speed: 1.45, phase: 9, hasUmbrella: false, hasBag: true },
  ]);
  group.add(beachWalkers.group);

  const boat1 = buildSailboat(0xfffbeb);
  boat1.position.set(-16, -0.12, -34);
  boat1.rotation.y = Math.PI / 2;
  group.add(boat1);

  const boat2 = buildSailboat(0xfed7aa);
  boat2.position.set(18, -0.12, -46);
  boat2.rotation.y = -Math.PI / 2;
  group.add(boat2);

  let isRaining = false;

  return {
    id: 'beach',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(-42, 19, -110),
    flareColor: new THREE.Color(0xffb454),
    flareBaseStrength: 0.95,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    setWeatherState: (weather) => {
      isRaining = weather === 'rain' || weather === 'storm';
    },
    walkBounds: { minX: -10, maxX: 10, minZ: -6.5, maxZ: 10 },
    groundHeightAt: (x, z) => groundHeightForBiome('beach', x, z),
    update: (elapsed) => {
      oceanReflector.update(elapsed);
      foam.position.z = -9.2 + Math.sin(elapsed * 1.4) * 0.38;
      foamMat.opacity = 0.32 + Math.sin(elapsed * 1.4) * 0.12;
      beachWalkers.update(elapsed, isRaining);
      boat1.position.x = -24 + ((elapsed * 0.75) % 48);
      boat2.position.x = 26 - ((elapsed * 0.62) % 52);
    },
  };
}

function buildCityBiome(maxAnisotropy: number, isDirectRender: boolean): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x101324);
  const fog = new THREE.FogExp2(0x101324, 0.022);

  group.add(createNightCitySkyDome());

  // Lighting: Cool blue moon/sky key + warm & cyan streetlamp accents
  const keyLight = new THREE.DirectionalLight(0x8bb8ff, 1.35);
  keyLight.position.set(8, 16, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x43619c, 0x291a2e, 0.85);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xff4fa3, 1.05);
  rimLight.position.set(-7, 5, -10);
  group.add(rimLight);

  // Neon point lights near the portrait zone for natural skin wrap
  const cyanNeonLight = new THREE.PointLight(0x38bdf8, 4.5, 16, 1.6);
  cyanNeonLight.position.set(-3.2, 3.1, -1.5);
  group.add(cyanNeonLight);

  const magentaNeonLight = new THREE.PointLight(0xf43f5e, 4.2, 16, 1.6);
  magentaNeonLight.position.set(3.2, 2.9, -2.5);
  group.add(magentaNeonLight);

  // Rain-slicked asphalt road with procedural puddle roughnessMap + planar Reflector overlay
  const { map: roadMap, roughnessMap: roadRough } = createWetAsphaltTextures(maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadMap,
    roughnessMap: roadRough,
    roughness: 1.0,
    metalness: 0.1,
    envMapIntensity: 0.5,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 80), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.receiveShadow = true;
  group.add(road);

  const cityPuddles = createPuddleReflector(6.4, 48, {
    isDirectRender,
    fogColor: skyColor,
    fogDensity: fog.density,
    rainStrength: 0.85,
    puddleThreshold: 0.48,
    tint: 0xdbeafe,
    reflectivity: 0.78,
  });
  cityPuddles.mesh.position.set(0, 0.004, -4);
  group.add(cityPuddles.mesh);

  // Crosswalk stripes (polygonOffset avoids z-fighting)
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 2.2), stripeMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(i * 0.85, 0.006, 2.4);
    stripe.receiveShadow = true;
    group.add(stripe);
  }

  // Sidewalks left & right (y = 0.14)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x2c303a,
    roughness: 0.48,
    metalness: 0.06,
    envMapIntensity: 0.55,
  });
  [-1, 1].forEach((side) => {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(6, 0.14, 80), sidewalkMat);
    walk.position.set(side * 6.2, 0.07, 0);
    walk.receiveShadow = true;
    group.add(walk);
  });

  // Composite architectural storefronts along both sides
  const buildingWallMat = new THREE.MeshStandardMaterial({ color: 0x1b1e28, roughness: 0.8 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2f3545, roughness: 0.45, metalness: 0.4 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c121e,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 0.85,
    envMapIntensity: 0.65,
  });

  const signSpecs = [
    { title: 'LUMIÈRE', sub: 'CAFÉ · BISTRO', color: '#ff4d94', x: -3.65, z: -3.2, rotY: Math.PI / 2 },
    { title: 'ATELIER', sub: 'STUDIO 85mm', color: '#38bdf8', x: 3.65, z: -4.5, rotY: -Math.PI / 2 },
    { title: 'NOIR', sub: 'VINYL & BAR', color: '#f59e0b', x: -3.65, z: -12.0, rotY: Math.PI / 2 },
    { title: 'KISSATEN', sub: '24H ROASTERY', color: '#34d399', x: 3.65, z: -13.5, rotY: -Math.PI / 2 },
  ];

  [-1, 1].forEach((side) => {
    for (let b = 0; b < 5; b++) {
      const bz = 10 - b * 9.5;
      const bh = 9 + (b % 3) * 2.5;
      const bGroup = new THREE.Group();
      bGroup.position.set(side * 6.8, 0.14, bz);

      const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, bh, 8.8), buildingWallMat);
      body.position.y = bh / 2;
      body.receiveShadow = true;
      bGroup.add(body);

      // Ground floor illuminated window bay
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 5.2), glassMat);
      win.position.set(-side * 2.78, 1.6, 0);
      bGroup.add(win);

      // Warm interior shop light plane
      const innerGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.8, 2.2),
        new THREE.MeshBasicMaterial({ color: b % 2 === 0 ? 0xffc68a : 0x7dd3fc })
      );
      innerGlow.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      innerGlow.position.set(-side * 2.71, 1.6, 0);
      bGroup.add(innerGlow);

      // Awning canopy
      const awning = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 5.8), trimMat);
      awning.position.set(-side * 3.1, 3.05, 0);
      awning.rotation.z = side * 0.18;
      bGroup.add(awning);

      // Upper window grid
      for (let floor = 1; floor <= 2; floor++) {
        for (let w = -1; w <= 1; w++) {
          const lit = (b + floor + w) % 2 === 0;
          const uWin = new THREE.Mesh(
            new THREE.PlaneGeometry(1.3, 1.4),
            new THREE.MeshStandardMaterial({
              color: 0x111520,
              emissive: lit ? 0xffd29d : 0x1e293b,
              emissiveIntensity: lit ? 0.9 : 0.15,
            })
          );
          uWin.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
          uWin.position.set(-side * 2.82, 3.2 + floor * 2.4, w * 2.1);
          bGroup.add(uWin);
        }
      }

      group.add(bGroup);
    }
  });

  // Glowing Neon Signs + bokeh light spheres
  const neonMeshes: THREE.Mesh[] = [];
  signSpecs.forEach((spec) => {
    const tex = createNeonSignTexture(spec.title, spec.sub, spec.color);
    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(spec.color),
      emissiveIntensity: 2.2,
      roughness: 0.25,
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 0.14), signMat);
    sign.position.set(spec.x, 3.65, spec.z);
    sign.rotation.y = spec.rotY;
    group.add(sign);
    neonMeshes.push(sign);
  });

  // Vintage streetlamps + glowing bokeh bulbs along the street
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.35, metalness: 0.85 });
  const warmBulbMat = new THREE.MeshBasicMaterial({ color: 0xffd89e });
  const coolBulbMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const lz = 4 - i * 4.8;
    const lamp = new THREE.Group();
    lamp.position.set(side * 3.35, 0.14, lz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 3.6, 10), ironMat);
    pole.position.y = 1.8;
    lamp.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), ironMat);
    arm.position.set(-side * 0.25, 3.55, 0);
    lamp.add(arm);

    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 12, 10),
      i % 3 === 0 ? coolBulbMat : warmBulbMat
    );
    globe.position.set(-side * 0.5, 3.38, 0);
    lamp.add(globe);
    group.add(lamp);
  }

  // Bistro table & stool at exact seatPos [1.85, 0.14, -0.6]
  const cafeGroup = new THREE.Group();
  cafeGroup.position.set(1.85, 0.14, -0.6);
  cafeGroup.rotation.y = -0.6;
  // Stool (top at y = 0.56 local + 0.14 sidewalk = 0.70, wait seatHeight in config is 0.56 relative to sidewalk!)
  const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18), ironMat);
  stoolTop.position.y = 0.54;
  stoolTop.castShadow = true;
  cafeGroup.add(stoolTop);
  const stoolStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.52, 10), ironMat);
  stoolStem.position.y = 0.26;
  cafeGroup.add(stoolStem);
  const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 16), ironMat);
  stoolBase.position.y = 0.02;
  cafeGroup.add(stoolBase);

  // Adjacent small bistro table
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 22), trimMat);
  tableTop.position.set(0.75, 0.74, 0.25);
  tableTop.castShadow = true;
  cafeGroup.add(tableTop);
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.74, 10), ironMat);
  tableLeg.position.set(0.75, 0.37, 0.25);
  cafeGroup.add(tableLeg);
  group.add(cafeGroup);

  // Bustling Real-Life Tokyo Urban Details (replacing calm fairy orbs with everyday infrastructure!)
  // 1. Utility poles & sagging overhead power wires
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 });
  for (let u = 0; u < 4; u++) {
    const uz = 2.0 - u * 8.2;
    [-1, 1].forEach((side) => {
      const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 7.2, 8), poleMat);
      uPole.position.set(side * 3.55, 3.6, uz);
      uPole.castShadow = true;
      group.add(uPole);

      const xArm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), poleMat);
      xArm.position.set(side * 3.45, 6.4, uz);
      group.add(xArm);
    });

    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-3.55, 6.45, uz),
      new THREE.Vector3(0, 5.85, uz + 0.15),
      new THREE.Vector3(3.55, 6.45, uz),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 12, 0.018, 5, false), wireMat));
  }

  // 2. Traffic signals at distant intersection (z = -14.2) + curb guardrails + vending machines + bikes
  const sigLeft = buildTrafficSignalPole(-1);
  sigLeft.position.set(-3.4, 0.14, -14.2);
  group.add(sigLeft);

  const sigRight = buildTrafficSignalPole(1);
  sigRight.position.set(3.4, 0.14, -14.2);
  sigRight.rotation.y = Math.PI;
  group.add(sigRight);

  const railL = buildCurbGuardRail(7.5);
  railL.position.set(-3.32, 0.14, -5.2);
  group.add(railL);

  const railR = buildCurbGuardRail(7.5);
  railR.position.set(3.32, 0.14, -6.5);
  group.add(railR);

  // Illuminated Tokyo Vending Machines outside storefronts
  const vm1 = buildVendingMachine('#ef4444');
  vm1.position.set(-3.95, 0.14, -6.4);
  vm1.rotation.y = Math.PI / 2;
  group.add(vm1);

  const vm2 = buildVendingMachine('#0284c7');
  vm2.position.set(-3.95, 0.14, -7.45);
  vm2.rotation.y = Math.PI / 2;
  group.add(vm2);

  const vm3 = buildVendingMachine('#10b981');
  vm3.position.set(3.95, 0.14, -9.2);
  vm3.rotation.y = -Math.PI / 2;
  group.add(vm3);

  // Parked commuter bicycles & delivery beer crates
  const bike1 = buildParkedBicycle(0x38bdf8);
  bike1.position.set(-3.55, 0.14, -1.5);
  bike1.rotation.y = Math.PI / 2 + 0.15;
  group.add(bike1);

  const bike2 = buildParkedBicycle(0xf59e0b);
  bike2.position.set(3.55, 0.14, -2.9);
  bike2.rotation.y = -Math.PI / 2 - 0.18;
  group.add(bike2);

  const crateMatRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 });
  const crateMatBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 });
  for (let c = 0; c < 3; c++) {
    const cr = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.34, 0.35),
      c % 2 === 0 ? crateMatRed : crateMatBlue
    );
    cr.position.set(3.85, 0.14 + 0.17 + c * 0.34, -11.4);
    cr.rotation.y = c * 0.08;
    group.add(cr);
  }

  // 3. Cross-street avenue markings (z = -15.5 to -23.5) for live city traffic behind portrait
  const crossRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 8.8),
    new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.42, metalness: 0.12 })
  );
  crossRoad.rotation.x = -Math.PI / 2;
  crossRoad.position.set(0, 0.008, -19.5);
  crossRoad.receiveShadow = true;
  group.add(crossRoad);

  // 4. Busy everyday commuters on both sidewalks + crossing pedestrians
  const cityCrowd = createPedestrianCrowd(
    [
      { axis: 'z', min: -14, max: 8, fixedCoord: -3.72, y: 0.14, speed: 1.35, phase: 1.2, hasBag: true },
      { axis: 'z', min: -14, max: 7, fixedCoord: -3.95, y: 0.14, speed: 1.15, phase: 11.4, hasBag: false },
      { axis: 'z', min: -15, max: 9, fixedCoord: 3.72, y: 0.14, speed: 1.28, phase: 5.5, hasBag: true },
      { axis: 'z', min: -14, max: 6, fixedCoord: 3.92, y: 0.14, speed: 1.48, phase: 17.2, hasBag: true },
      { axis: 'z', min: -16, max: 4, fixedCoord: -3.65, y: 0.14, speed: 1.1, phase: 22.0, hasBag: false },
      { axis: 'z', min: -16, max: 4, fixedCoord: 3.85, y: 0.14, speed: 1.22, phase: 28.0, hasBag: true },
      // Crosswalk & distant sidewalk commuters
      { axis: 'x', min: -5.5, max: 5.5, fixedCoord: -13.6, y: 0.01, speed: 1.4, phase: 3.0, hasBag: true },
      { axis: 'x', min: -5.5, max: 5.5, fixedCoord: -14.1, y: 0.01, speed: 1.25, phase: 12.5, hasBag: false },
      { axis: 'x', min: -6.0, max: 6.0, fixedCoord: -13.2, y: 0.01, speed: 1.55, phase: 7.4, hasBag: true },
      { axis: 'z', min: -12, max: -2, fixedCoord: -2.45, y: 0.0, speed: 1.3, phase: 9.1, hasBag: true },
    ],
    [
      { x: 2.6, y: 0.14, z: -0.35, rotY: -Math.PI * 0.65 },
    ]
  );
  group.add(cityCrowd.group);

  // 5. Moving Tokyo Taxis, Kei Delivery Vans, Sedans & Scooters on cross-avenues
  const cityTraffic = createTrafficStream([
    { kind: 'taxi', laneZ: -17.4, dir: 1, speed: 6.4, startX: -12, minX: -26, maxX: 26 },
    { kind: 'sedan', laneZ: -17.4, dir: 1, speed: 6.4, startX: 6, minX: -26, maxX: 26, bodyColor: 0x334155 },
    { kind: 'scooter', laneZ: -16.1, dir: 1, speed: 7.5, startX: -3, minX: -24, maxX: 24, bodyColor: 0xe11d48 },
    { kind: 'van', laneZ: -21.2, dir: -1, speed: 5.8, startX: 14, minX: -26, maxX: 26 },
    { kind: 'taxi', laneZ: -21.2, dir: -1, speed: 5.8, startX: -6, minX: -26, maxX: 26 },
    { kind: 'sedan', laneZ: -21.2, dir: -1, speed: 5.8, startX: -22, minX: -26, maxX: 26, bodyColor: 0x0f172a },
  ]);
  group.add(cityTraffic.group);

  // Background skyline silhouettes
  const skyGeo = new THREE.BoxGeometry(6, 1, 6);
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x0b0e18, roughness: 0.9 });
  const skyline = new THREE.InstancedMesh(skyGeo, skyMat, 22);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 22; i++) {
    dummy.position.set(-22 + i * 2.1, 14 + (i % 4) * 4, -44 - (i % 3) * 8);
    dummy.scale.set(0.8 + (i % 3) * 0.3, 28 + (i % 5) * 6, 1);
    dummy.updateMatrix();
    skyline.setMatrixAt(i, dummy.matrix);
  }
  skyline.instanceMatrix.needsUpdate = true;
  skyline.computeBoundingSphere();
  group.add(skyline);

  let cityRaining = false;

  return {
    id: 'city',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(-3.3, 3.65, -3.2),
    flareColor: new THREE.Color(0x60a5fa),
    flareBaseStrength: 0.72,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    setWeatherState: (weather) => {
      cityRaining = weather === 'rain' || weather === 'storm';
    },
    walkBounds: { minX: -2.9, maxX: 2.9, minZ: -12, maxZ: 10 },
    groundHeightAt: (x, z) => groundHeightForBiome('city', x, z),
    update: (elapsed, dt) => {
      cityPuddles.update(elapsed);
      cityCrowd.update(elapsed, cityRaining);
      cityTraffic.update(dt);
      // Subtle neon pulse
      cyanNeonLight.intensity = 4.3 + Math.sin(elapsed * 3.1) * 0.35;
      magentaNeonLight.intensity = 4.1 + Math.cos(elapsed * 2.7) * 0.35;
    },
  };
}

function buildPineTree(
  barkMat: THREE.MeshStandardMaterial,
  needleMat: THREE.MeshStandardMaterial,
  height: number
): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.24, height * 0.5, 10),
    barkMat
  );
  trunk.position.y = height * 0.25;
  trunk.castShadow = true;
  tree.add(trunk);

  // 4 layered bough tiers
  for (let tier = 0; tier < 4; tier++) {
    const t = tier / 3;
    const radius = THREE.MathUtils.lerp(1.55, 0.55, t);
    const tierH = THREE.MathUtils.lerp(2.2, 1.35, t);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, tierH, 10), needleMat);
    cone.position.y = height * 0.34 + tier * (height * 0.16);
    cone.rotation.y = tier * 0.5;
    cone.castShadow = true;
    cone.receiveShadow = true;
    tree.add(cone);
  }
  return tree;
}

function buildForestBiome(maxAnisotropy: number): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x9cb3aa);
  const fog = new THREE.FogExp2(0x9cb3aa, 0.024);

  group.add(createForestSkyDome());

  // Lighting: Morning dappled sun + cool misty forest fill
  const keyLight = new THREE.DirectionalLight(0xffe6b8, 2.7);
  keyLight.position.set(12, 15, -18);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -12;
  keyLight.shadow.camera.right = 12;
  keyLight.shadow.camera.top = 12;
  keyLight.shadow.camera.bottom = -12;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xa3d1c6, 0x2a3c29, 1.0);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xc4f1db, 0.7);
  rimLight.position.set(-9, 6, 10);
  group.add(rimLight);

  // Forest floor
  const { map: floorMap, bumpMap: floorBump } = createForestGroundTextures(maxAnisotropy);
  const floorGeo = new THREE.PlaneGeometry(140, 140, 72, 72);
  floorGeo.rotateX(-Math.PI / 2);
  const fPos = floorGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const z = fPos.getZ(i);
    fPos.setY(i, groundHeightForBiome('forest', x, z));
  }
  floorGeo.computeVertexNormals();
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMap,
    bumpMap: floorBump,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  // Stepping stone garden path
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8079, roughness: 0.85 });
  for (let i = -8; i <= 10; i++) {
    const pz = i * 1.1;
    const px = Math.sin(i * 0.32) * 0.45;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.06, 9), stoneMat);
    stone.position.set(px, groundHeightForBiome('forest', px, pz) + 0.02, pz);
    stone.rotation.y = i * 0.7;
    stone.scale.set(1.2, 1, 0.85);
    stone.receiveShadow = true;
    group.add(stone);
  }

  // Hero composite pine trees around the clearing
  const pineBarkTex = createBarkTexture('#38271c', '#573f2f', maxAnisotropy);
  const pineBarkMat = new THREE.MeshStandardMaterial({ map: pineBarkTex, roughness: 0.92 });
  const pineNeedleMat = new THREE.MeshStandardMaterial({ color: 0x204731, roughness: 0.78 });

  const heroPines: Array<[number, number, number]> = [
    [-4.8, -4.5, 8.2],
    [5.2, -5.2, 8.8],
    [-6.2, 2.2, 7.6],
    [5.8, 3.0, 7.9],
    [-3.2, -9.5, 9.2],
    [3.8, -10.5, 9.5],
  ];
  heroPines.forEach(([x, z, h]) => {
    const tree = buildPineTree(pineBarkMat, pineNeedleMat, h);
    tree.position.set(x, groundHeightForBiome('forest', x, z) - 0.05, z);
    group.add(tree);
  });

  // InstancedMesh dense background pine perimeter (56 trees)
  const bgConeGeo = new THREE.ConeGeometry(1.7, 7.2, 8);
  bgConeGeo.translate(0, 3.8, 0);
  const bgPineMat = new THREE.MeshStandardMaterial({ color: 0x1d402c, roughness: 0.85 });
  const bgCount = 56;
  const bgPines = new THREE.InstancedMesh(bgConeGeo, bgPineMat, bgCount);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < bgCount; i++) {
    const angle = (i / bgCount) * Math.PI * 2 + (i % 3) * 0.15;
    const rad = 12.5 + (i % 5) * 4.5;
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    dummy.position.set(tx, groundHeightForBiome('forest', tx, tz), tz);
    const sc = 0.85 + (i % 4) * 0.22;
    dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.15), sc);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    bgPines.setMatrixAt(i, dummy.matrix);
    c.setHSL(0.38, 0.35, 0.16 + (i % 4) * 0.03);
    bgPines.setColorAt(i, c);
  }
  bgPines.instanceMatrix.needsUpdate = true;
  if (bgPines.instanceColor) bgPines.instanceColor.needsUpdate = true;
  bgPines.computeBoundingSphere();
  group.add(bgPines);

  // Botanical flower beds (InstancedMesh colorful blossoms)
  const flowerGeo = new THREE.DodecahedronGeometry(0.085, 0);
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const flowerCount = 120;
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  const flowerPalette = [0xc084fc, 0xf472b6, 0xfbbf24, 0xfb7185, 0xa78bfa];
  for (let i = 0; i < flowerCount; i++) {
    const cluster = i < 60 ? -1 : 1;
    const fx = cluster * (2.2 + (i % 7) * 0.38) + Math.sin(i * 2.3) * 0.35;
    const fz = -2.2 + ((i * 1.9) % 5.8);
    dummy.position.set(fx, groundHeightForBiome('forest', fx, fz) + 0.14 + (i % 3) * 0.04, fz);
    dummy.scale.setScalar(0.8 + (i % 4) * 0.15);
    dummy.rotation.set(i, i * 0.5, 0);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    c.setHex(flowerPalette[i % flowerPalette.length]);
    flowers.setColorAt(i, c);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.computeBoundingSphere();
  group.add(flowers);

  // Carved stone garden bench at exact seatPos [-1.85, 0, -0.55]
  const benchGroup = new THREE.Group();
  const benchY = groundHeightForBiome('forest', -1.85, -0.55);
  benchGroup.position.set(-1.85, benchY, -0.55);
  benchGroup.rotation.y = 0.45;
  const seatSlab = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.52), stoneMat);
  seatSlab.position.y = 0.43;
  seatSlab.castShadow = true;
  seatSlab.receiveShadow = true;
  benchGroup.add(seatSlab);
  [-0.55, 0.55].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.42), stoneMat);
    leg.position.set(lx, 0.2, 0);
    leg.castShadow = true;
    benchGroup.add(leg);
  });
  group.add(benchGroup);

  // Stone lantern near path for warm botanical accent
  const lantern = new THREE.Group();
  lantern.position.set(2.35, groundHeightForBiome('forest', 2.35, -2.6), -2.6);
  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6), stoneMat);
  lPost.position.y = 0.45;
  lantern.add(lPost);
  const lBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.28, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffb347, emissiveIntensity: 1.6 })
  );
  lBox.position.y = 1.02;
  lantern.add(lBox);
  const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.22, 6), stoneMat);
  lRoof.position.y = 1.26;
  lantern.add(lRoof);
  group.add(lantern);

  // Volumetric-style dappled god rays
  const rayTex = createGodRayTexture();
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rays: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 12), rayMat);
    ray.position.set(-2.5 + i * 2.1, 4.8, -3.5 - (i % 2) * 2.5);
    ray.rotation.z = -0.35;
    ray.rotation.y = 0.35;
    group.add(ray);
    rays.push(ray);
  }

  // Sunlit pollen motes
  const moteCount = 160;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 14;
    motePos[i * 3 + 1] = 0.4 + Math.random() * 4.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 14;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xfff3c4,
    size: 0.045,
    transparent: true,
    opacity: 0.6,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  return {
    id: 'forest',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(24, 28, -36),
    flareColor: new THREE.Color(0xffe0a3),
    flareBaseStrength: 0.55,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    walkBounds: { minX: -9, maxX: 9, minZ: -8.5, maxZ: 9.5 },
    groundHeightAt: (x, z) => groundHeightForBiome('forest', x, z),
    update: (elapsed) => {
      rays.forEach((r, idx) => {
        r.rotation.z = -0.35 + Math.sin(elapsed * 0.45 + idx) * 0.03;
      });
      motes.rotation.y = elapsed * 0.03;
    },
  };
}

export function buildSavannaBiome(maxAnisotropy: number): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0xd97d48);
  const fog = new THREE.FogExp2(0xd97d48, 0.011);

  group.add(createSunsetSkyDome());

  const keyLight = new THREE.DirectionalLight(0xffa952, 3.2);
  keyLight.position.set(-18, 6.5, -26);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 14;
  keyLight.shadow.camera.bottom = -14;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xffcc88, 0x6b4726, 0.9);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xffe4b5, 0.85);
  rimLight.position.set(10, 5, 14);
  group.add(rimLight);

  // Savanna red-ochre earth terrain
  const { map: sandMap, bumpMap: sandBump } = createSandTextures(maxAnisotropy);
  const earthGeo = new THREE.PlaneGeometry(160, 160, 72, 72);
  earthGeo.rotateX(-Math.PI / 2);
  const ePos = earthGeo.attributes.position;
  for (let i = 0; i < ePos.count; i++) {
    const x = ePos.getX(i);
    const z = ePos.getZ(i);
    ePos.setY(i, groundHeightForBiome('savanna', x, z));
  }
  earthGeo.computeVertexNormals();
  const earthMat = new THREE.MeshStandardMaterial({
    color: 0xb8844c,
    map: sandMap,
    bumpMap: sandBump,
    bumpScale: 0.04,
    roughness: 0.92,
  });
  const earth = new THREE.Mesh(earthGeo, earthMat);
  earth.receiveShadow = true;
  group.add(earth);

  // Reflective watering hole in mid-background for sunset reflections & bokeh
  const pondGeo = new THREE.CircleGeometry(4.8, 32);
  pondGeo.rotateX(-Math.PI / 2);
  const pondMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b3022,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const pond = new THREE.Mesh(pondGeo, pondMat);
  pond.position.set(4.5, 0.02, -7.8);
  group.add(pond);

  // 360 Instanced tall golden savanna grass tufts (with foreground tufts for lush shallow DOF!)
  const grassGeo = new THREE.ConeGeometry(0.055, 0.85, 4);
  grassGeo.translate(0, 0.425, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xd4a44a, roughness: 0.85 });
  const grassCount = 360;
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  for (let i = 0; i < grassCount; i++) {
    const ang = (i * 2.39996); // golden angle spiral
    const rad = 1.6 + Math.sqrt(i / grassCount) * 16.5;
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad;
    dummy.position.set(gx, groundHeightForBiome('savanna', gx, gz), gz);
    dummy.rotation.set((Math.sin(i) * 0.2), i * 1.1, Math.cos(i) * 0.2);
    const sc = 0.65 + (i % 5) * 0.22;
    dummy.scale.set(sc, sc * (0.8 + (i % 4) * 0.22), sc);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.1 + (i % 3) * 0.015, 0.55, 0.42 + (i % 4) * 0.06);
    grassMesh.setColorAt(i, col);
  }
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // Composite Umbrella Acacia Trees
  const acaciaBarkTex = createBarkTexture('#3d2b1f', '#5c4332', maxAnisotropy);
  const acaciaBark = new THREE.MeshStandardMaterial({ map: acaciaBarkTex, roughness: 0.92 });
  const acaciaLeaf = new THREE.MeshStandardMaterial({ color: 0x4b5e26, roughness: 0.82 });

  const buildAcacia = (x: number, z: number, h: number) => {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, h, 10), acaciaBark);
    trunk.position.y = h / 2;
    trunk.castShadow = true;
    t.add(trunk);

    // 3 spreading branches + flat layered umbrella canopy
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + 0.4;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, h * 0.48, 8), acaciaBark);
      br.position.set(Math.cos(a) * 0.65, h * 0.82, Math.sin(a) * 0.65);
      br.rotation.z = -Math.cos(a) * 0.65;
      br.rotation.x = Math.sin(a) * 0.65;
      t.add(br);

      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.4, 0.42, 12), acaciaLeaf);
      pad.position.set(Math.cos(a) * 1.15, h * 0.98 + (b % 2) * 0.18, Math.sin(a) * 1.15);
      pad.castShadow = true;
      t.add(pad);
    }
    const centerPad = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.6, 0.45, 14), acaciaLeaf);
    centerPad.position.y = h * 1.04;
    centerPad.castShadow = true;
    t.add(centerPad);

    t.position.set(x, groundHeightForBiome('savanna', x, z), z);
    return t;
  };

  group.add(buildAcacia(-6.5, -5.5, 4.6));
  group.add(buildAcacia(8.2, -9.0, 5.2));
  group.add(buildAcacia(-12.0, -14.5, 5.8));

  // Sun-warmed sandstone kopje rock outcrop at seatPos [-2.1, 0, -0.7]
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c5a3e, roughness: 0.9 });
  const kopje = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), rockMat);
  kopje.scale.set(1.5, 0.58, 1.05);
  kopje.position.set(-2.1, groundHeightForBiome('savanna', -2.1, -0.7) + 0.18, -0.7);
  kopje.rotation.y = 0.65;
  kopje.castShadow = true;
  kopje.receiveShadow = true;
  group.add(kopje);

  // Distant flat-topped mesa silhouettes framing the savanna horizon
  for (let m = 0; m < 5; m++) {
    const mesa = new THREE.Mesh(
      new THREE.CylinderGeometry(6 + m * 1.5, 11 + m * 2, 7 + (m % 2) * 3, 7),
      new THREE.MeshStandardMaterial({ color: 0x6b4b3e, roughness: 0.95 })
    );
    mesa.position.set(-36 + m * 19, 3.2, -55 - (m % 2) * 12);
    group.add(mesa);
  }

  // Golden dust motes
  const dustCount = 180;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 16;
    dustPos[i * 3 + 1] = 0.3 + Math.random() * 4.0;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xffd28a, size: 0.045, transparent: true, opacity: 0.5 })
  );
  group.add(dust);

  return {
    id: 'savanna',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(-42, 16, -95),
    flareColor: new THREE.Color(0xff9e44),
    flareBaseStrength: 0.95,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    walkBounds: { minX: -11, maxX: 11, minZ: -8, maxZ: 12 },
    groundHeightAt: (x, z) => groundHeightForBiome('savanna', x, z),
    update: (elapsed) => {
      dust.rotation.y = elapsed * 0.025;
    },
  };
}

export function buildAlpineBiome(maxAnisotropy: number): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x88adc9);
  const fog = new THREE.FogExp2(0x88adc9, 0.013);

  // Crisp alpine dawn sky dome
  const skyGeo = new THREE.SphereGeometry(140, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 horizon = vec3(0.84, 0.78, 0.78);
        vec3 mid = vec3(0.45, 0.65, 0.85);
        vec3 zenith = vec3(0.14, 0.28, 0.52);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.25, h));
        col = mix(col, zenith, smoothstep(0.25, 0.85, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));

  const keyLight = new THREE.DirectionalLight(0xfff0dd, 2.85);
  keyLight.position.set(16, 12, -20);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -14;
  keyLight.shadow.camera.right = 14;
  keyLight.shadow.camera.top = 14;
  keyLight.shadow.camera.bottom = -14;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x9bc4eb, 0x45525c, 1.05);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xc2e0ff, 0.8);
  rimLight.position.set(-10, 8, 12);
  group.add(rimLight);

  // Snow & alpine slate ground
  const { bumpMap: snowBump } = createForestGroundTextures(maxAnisotropy);
  const groundGeo = new THREE.PlaneGeometry(160, 160, 72, 72);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    gPos.setY(i, groundHeightForBiome('alpine', x, z));
  }
  groundGeo.computeVertexNormals();
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    bumpMap: snowBump,
    bumpScale: 0.03,
    roughness: 0.72,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, snowMat);
  ground.receiveShadow = true;
  group.add(ground);

  // Reflective glacial tarn lake
  const tarn = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 36).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x1e485c,
      roughness: 0.07,
      metalness: 0.2,
      clearcoat: 1.0,
    })
  );
  tarn.position.set(-5.2, 0.02, -8.5);
  group.add(tarn);

  // Snow-dusted pine trees
  const barkTex = createBarkTexture('#33251b', '#523b2c', maxAnisotropy);
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9 });
  const frostPineMat = new THREE.MeshStandardMaterial({ color: 0x2c4a3e, roughness: 0.82 });
  [
    [-5.8, -3.8, 7.6],
    [5.8, -4.4, 8.2],
    [-8.2, 3.2, 7.2],
    [7.4, 2.5, 7.8],
    [4.2, -10.5, 9.0],
  ].forEach(([x, z, h]) => {
    const tree = buildPineTree(barkMat, frostPineMat, h);
    tree.position.set(x, groundHeightForBiome('alpine', x, z) - 0.05, z);
    group.add(tree);
  });

  // Granite alpine boulders (InstancedMesh)
  const boulderGeo = new THREE.DodecahedronGeometry(0.5, 1);
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x626b75, roughness: 0.88 });
  const boulderCount = 38;
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < boulderCount; i++) {
    const ang = (i / boulderCount) * Math.PI * 2;
    const rad = 5.5 + (i % 6) * 2.3;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad;
    dummy.position.set(bx, groundHeightForBiome('alpine', bx, bz) + 0.08, bz);
    dummy.rotation.set(i * 0.5, i * 1.2, i * 0.3);
    const sc = 0.65 + (i % 4) * 0.4;
    dummy.scale.set(sc * 1.2, sc * 0.72, sc);
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
  }
  boulders.instanceMatrix.needsUpdate = true;
  boulders.computeBoundingSphere();
  group.add(boulders);

  // Alpine rock ledge at seatPos [2.0, 0, -0.8]
  const ledge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), boulderMat);
  ledge.scale.set(1.4, 0.55, 1.1);
  ledge.position.set(2.0, groundHeightForBiome('alpine', 2.0, -0.8) + 0.16, -0.8);
  ledge.castShadow = true;
  group.add(ledge);

  // Jagged Alpine Mountain Peaks framing the horizon
  const peakMat = new THREE.MeshStandardMaterial({ color: 0x5c6b7a, roughness: 0.88 });
  const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xeef4fa, roughness: 0.65 });
  for (let p = 0; p < 10; p++) {
    const px = -55 + p * 12.2;
    const pz = -58 - (p % 3) * 14;
    const ph = 24 + (p % 4) * 9;
    const base = new THREE.Mesh(new THREE.ConeGeometry(16 + (p % 3) * 4, ph, 6), peakMat);
    base.position.set(px, ph * 0.42, pz);
    group.add(base);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(7.2 + (p % 3) * 1.8, ph * 0.46, 6), snowCapMat);
    cap.position.set(px, ph * 0.69, pz);
    group.add(cap);
  }

  // Drifting high-altitude snow motes
  const snowCount = 260;
  const snowPos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 18;
    snowPos[i * 3 + 1] = Math.random() * 8;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, transparent: true, opacity: 0.65 })
  );
  group.add(snowPoints);

  return {
    id: 'alpine',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(38, 26, -72),
    flareColor: new THREE.Color(0xe0f2fe),
    flareBaseStrength: 0.7,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    walkBounds: { minX: -10, maxX: 10, minZ: -8.5, maxZ: 11 },
    groundHeightAt: (x, z) => groundHeightForBiome('alpine', x, z),
    update: (elapsed, dt) => {
      const attr = snowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < snowCount; i++) {
        let y = attr.getY(i) - dt * 0.85;
        let x = attr.getX(i) + Math.sin(elapsed + i) * dt * 0.2;
        if (y < 0) y = 8;
        if (x > 9) x = -9;
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    },
  };
}

function buildAlleyBiome(maxAnisotropy: number, isDirectRender: boolean): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x090b18);
  const fog = new THREE.FogExp2(0x090b18, 0.032);

  group.add(createNightCitySkyDome());

  // Moody blue-and-pink neon lighting setup for cinematic portraits
  const keyLight = new THREE.DirectionalLight(0x7cc8ff, 0.95);
  keyLight.position.set(-5.5, 11, 7.5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -8;
  keyLight.shadow.camera.right = 8;
  keyLight.shadow.camera.top = 8;
  keyLight.shadow.camera.bottom = -8;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x1f4b8f, 0x3b0d2e, 0.78);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xff3898, 1.35);
  rimLight.position.set(5.5, 4.8, -8.5);
  group.add(rimLight);

  // Sculpted portrait key/fill neon lights (Electric Blue left, Hot Pink right)
  const blueNeonLight = new THREE.PointLight(0x00d8ff, 5.6, 15, 1.5);
  blueNeonLight.position.set(-2.25, 2.55, 1.2);
  group.add(blueNeonLight);

  const pinkNeonLight = new THREE.PointLight(0xff268e, 5.4, 15, 1.5);
  pinkNeonLight.position.set(2.25, 2.35, -0.6);
  group.add(pinkNeonLight);

  const blueSpot = new THREE.SpotLight(0x00c8ff, 7.5, 14, Math.PI / 4, 0.75, 1.3);
  blueSpot.position.set(-2.4, 3.3, 2.2);
  blueSpot.target.position.set(0, 1.35, 0);
  group.add(blueSpot);
  group.add(blueSpot.target);

  const pinkSpot = new THREE.SpotLight(0xff2e93, 7.2, 14, Math.PI / 4, 0.75, 1.3);
  pinkSpot.position.set(2.4, 3.1, -2.0);
  pinkSpot.target.position.set(0, 1.35, 0);
  group.add(pinkSpot);
  group.add(pinkSpot.target);

  // Background depth neon lights down the corridor
  const deepBlueLight = new THREE.PointLight(0x1d8cff, 4.5, 16, 1.6);
  deepBlueLight.position.set(-2.1, 2.8, -9.5);
  group.add(deepBlueLight);

  const deepPinkLight = new THREE.PointLight(0xff3b9d, 4.5, 16, 1.6);
  deepPinkLight.position.set(2.1, 3.1, -12.5);
  group.add(deepPinkLight);

  // Custom wet-surface shader with organic puddles, rain ripples & subtle damp neon sheen
  const { map: tarmacMap, roughnessMap: tarmacRough } = createWetAsphaltTextures(maxAnisotropy);
  const wetGroundMat = new THREE.MeshPhysicalMaterial({
    map: tarmacMap,
    roughnessMap: tarmacRough,
    color: 0x3b4252,
    roughness: 1.0,
    metalness: 0.12,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.45,
  });

  wetGroundMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    wetGroundMat.userData.shader = shader;

    shader.vertexShader =
      `varying vec3 vAlleyWorldPos;\nvarying vec3 vAlleyViewX;\nvarying vec3 vAlleyViewZ;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vAlleyWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vAlleyViewX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vAlleyViewZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        `
      );

    shader.fragmentShader =
      `
      uniform float uTime;
      varying vec3 vAlleyWorldPos;
      varying vec3 vAlleyViewX;
      varying vec3 vAlleyViewZ;

      float alleyHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float alleyNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = alleyHash(i);
        float b = alleyHash(i + vec2(1.0, 0.0));
        float c = alleyHash(i + vec2(0.0, 1.0));
        float d = alleyHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float alleyPuddleMask(vec2 xz) {
        float n1 = alleyNoise(xz * 0.42 + vec2(1.7, -2.3));
        float n2 = alleyNoise(xz * 1.15 - vec2(4.1, 3.2));
        float centerChannel = 1.0 - smoothstep(1.1, 2.5, abs(xz.x));
        float pool = n1 * 0.65 + n2 * 0.35 + centerChannel * 0.16;
        return smoothstep(0.45, 0.63, pool);
      }

      vec3 alleyRainRipples(vec2 xz, float t) {
        vec2 grad = vec2(0.0);
        float ringGlow = 0.0;
        for (int layer = 0; layer < 2; layer++) {
          float scale = layer == 0 ? 1.85 : 3.1;
          float speed = layer == 0 ? 1.25 : 1.75;
          vec2 uv = xz * scale + vec2(float(layer) * 5.3, float(layer) * 2.9);
          vec2 cell = floor(uv);
          vec2 local = fract(uv) - 0.5;
          float seed = alleyHash(cell + float(layer) * 19.0);
          vec2 center = (vec2(alleyHash(cell + 1.3), alleyHash(cell + 7.1)) - 0.5) * 0.48;
          float phase = fract(t * speed + seed);
          vec2 delta = local - center;
          float dist = length(delta);
          float radius = phase * 0.46;
          float ring = exp(-abs(dist - radius) * 32.0) * (1.0 - phase);
          vec2 dir = delta / max(dist, 0.001);
          grad += dir * sin((dist - radius) * 48.0) * ring * 0.32;
          ringGlow += ring;
        }
        return vec3(grad, clamp(ringGlow, 0.0, 1.0));
      }
      ` +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          float puddleMask = alleyPuddleMask(vAlleyWorldPos.xz);
          vec3 rippleData = alleyRainRipples(vAlleyWorldPos.xz, uTime);
          roughnessFactor = mix(min(roughnessFactor, 0.62), 0.14 + rippleData.z * 0.08, puddleMask);
          `
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
          #include <normal_fragment_maps>
          normal = normalize(normal + (vAlleyViewX * rippleData.x + vAlleyViewZ * rippleData.y) * puddleMask * 0.45);
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          float leftBlueZone = smoothstep(1.4, -2.2, vAlleyWorldPos.x + rippleData.x);
          float rightPinkZone = smoothstep(-1.4, 2.2, vAlleyWorldPos.x - rippleData.y);
          vec3 neonBlueRefl = vec3(0.0, 0.55, 0.95) * leftBlueZone;
          vec3 neonPinkRefl = vec3(0.95, 0.12, 0.52) * rightPinkZone;
          totalEmissiveRadiance += (neonBlueRefl + neonPinkRefl) * rippleData.z * puddleMask * 0.24;
          `
        );
  };

  const alleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 48, 24, 64), wetGroundMat);
  alleyFloor.rotation.x = -Math.PI / 2;
  alleyFloor.receiveShadow = true;
  group.add(alleyFloor);

  // Real-time planar Reflector inside puddles so Vesper, neon signs & glass bars truly reflect with rain ripples
  const alleyPuddleReflector = createPuddleReflector(5.0, 44, {
    isDirectRender,
    fogColor: skyColor,
    fogDensity: fog.density,
    rainStrength: 1.15,
    puddleThreshold: 0.44,
    tint: 0xeef6ff,
    reflectivity: 0.88,
  });
  alleyPuddleReflector.mesh.position.set(0, 0.004, -2);
  group.add(alleyPuddleReflector.mesh);

  // Raised concrete curb edges & drainage grating along alley walls
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x222736,
    roughness: 0.28,
    metalness: 0.18,
  });
  [-1, 1].forEach((side) => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 48), curbMat);
    curb.position.set(side * 3.0, 0.04, 0);
    curb.receiveShadow = true;
    group.add(curb);
  });

  // Narrow brick/concrete alley walls on left & right
  const wallMat = new THREE.MeshPhysicalMaterial({
    color: 0x161a26,
    roughness: 0.56,
    metalness: 0.12,
    clearcoat: 0.42,
    clearcoatRoughness: 0.35,
  });
  const trimSteelMat = new THREE.MeshStandardMaterial({
    color: 0x262c3d,
    roughness: 0.32,
    metalness: 0.72,
  });
  const pipeMat = new THREE.MeshStandardMaterial({
    color: 0x333c4f,
    roughness: 0.25,
    metalness: 0.85,
  });

  [-1, 1].forEach((side) => {
    for (let seg = 0; seg < 6; seg++) {
      const bz = 9 - seg * 7.2;
      const bh = 9.5 + (seg % 3) * 2.2;
      const bay = new THREE.Group();
      bay.position.set(side * 4.35, 0, bz);

      const wall = new THREE.Mesh(new THREE.BoxGeometry(3.0, bh, 7.15), wallMat);
      wall.position.y = bh / 2;
      wall.receiveShadow = true;
      wall.castShadow = true;
      bay.add(wall);

      // Metal roll-up shutter alcove
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.5, 3.6), trimSteelMat);
      shutter.position.set(-side * 1.48, 1.35, 0);
      bay.add(shutter);

      // Vertical rainwater drainpipe
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, bh - 0.5, 10), pipeMat);
      pipe.position.set(-side * 1.56, (bh - 0.5) / 2, 2.9);
      bay.add(pipe);

      // Wall-mounted AC condenser box
      if (seg % 2 === 0) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.58, 0.85), trimSteelMat);
        ac.position.set(-side * 1.72, 3.25 + (seg % 3) * 0.4, -1.7);
        ac.castShadow = true;
        bay.add(ac);
      }

      // Upper lit apartment window
      const winLit = (seg + (side > 0 ? 1 : 0)) % 2 === 0;
      const win = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 1.3),
        new THREE.MeshStandardMaterial({
          color: 0x0e1320,
          emissive: winLit ? (side < 0 ? 0x0ea5e9 : 0xf43f5e) : 0x1e293b,
          emissiveIntensity: winLit ? 0.65 : 0.15,
        })
      );
      win.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      win.position.set(-side * 1.52, 5.1, -0.5);
      bay.add(win);

      group.add(bay);
    }
  });

  // Glowing Blue & Pink Neon Blade Signs + Glass Neon Tubes
  const alleySignSpecs = [
    { title: 'RAIN', sub: 'CYBER · 24H', color: '#00d8ff', x: -2.42, y: 2.85, z: -2.4, rotY: Math.PI / 2 },
    { title: 'VELVET', sub: 'NOIR LOUNGE', color: '#ff2e93', x: 2.42, y: 2.65, z: -3.2, rotY: -Math.PI / 2 },
    { title: 'BLUE', sub: 'ARCADE · B1', color: '#38bdf8', x: -2.42, y: 3.3, z: -8.6, rotY: Math.PI / 2 },
    { title: 'NEON', sub: 'STUDIO · 85', color: '#f472b6', x: 2.42, y: 3.1, z: -10.4, rotY: -Math.PI / 2 },
  ];

  const neonPulseMeshes: THREE.Mesh[] = [];
  alleySignSpecs.forEach((spec) => {
    const tex = createNeonSignTexture(spec.title, spec.sub, spec.color, '#070912');
    const signMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(spec.color),
      emissiveIntensity: 2.4,
      roughness: 0.2,
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 0.12), signMat);
    sign.position.set(spec.x, spec.y, spec.z);
    sign.rotation.y = spec.rotY;
    group.add(sign);
    neonPulseMeshes.push(sign);
  });

  // Vertical glowing blue & pink neon light bars mounted along both walls for crisp bokeh & reflections
  const blueTubeMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
  const pinkTubeMat = new THREE.MeshBasicMaterial({ color: 0xff42a1 });
  for (let i = 0; i < 6; i++) {
    const tz = 1.6 - i * 3.4;
    const blueBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.2, 10), blueTubeMat);
    blueBar.position.set(-2.68, 2.15, tz);
    group.add(blueBar);

    const pinkBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.2, 10), pinkTubeMat);
    pinkBar.position.set(2.68, 2.05, tz - 1.1);
    group.add(pinkBar);
  }

  // Overhead tangled power cables across the narrow alley
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.7 });
  for (let c = 0; c < 5; c++) {
    const cz = 1.5 - c * 4.2;
    const sag = 0.55 + (c % 2) * 0.28;
    const h = 4.6 + (c % 3) * 0.45;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-2.8, h, cz),
      new THREE.Vector3(-0.7, h - sag, cz + 0.18),
      new THREE.Vector3(0.8, h - sag * 0.9, cz - 0.15),
      new THREE.Vector3(2.8, h + 0.12, cz + 0.08),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.02, 6, false), cableMat);
    group.add(cable);
  }

  // Weathered steel equipment crate seat at exact seatPos [1.35, 0, -0.45] (height 0.44m)
  const crateGroup = new THREE.Group();
  crateGroup.position.set(1.35, 0, -0.45);
  crateGroup.rotation.y = -0.58;
  const crateMesh = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.52), trimSteelMat);
  crateMesh.position.y = 0.22;
  crateMesh.castShadow = true;
  crateMesh.receiveShadow = true;
  crateGroup.add(crateMesh);
  group.add(crateGroup);

  // Far end alley atmospheric silhouette block
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(12, 14, 2),
    new THREE.MeshStandardMaterial({ color: 0x090c14, roughness: 0.9 })
  );
  backWall.position.set(0, 7, -23);
  group.add(backWall);

  // Dense nocturnal alley rain streaks
  const rainCount = 620;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 5.6;
    rainPos[i * 3 + 1] = Math.random() * 7.5;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 24 - 2;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xbae6fd,
    size: 0.036,
    transparent: true,
    opacity: 0.48,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  group.add(rainPoints);

  // Rising alley vent steam mist
  const steamCount = 90;
  const steamPos = new Float32Array(steamCount * 3);
  for (let i = 0; i < steamCount; i++) {
    steamPos[i * 3] = -1.6 + (Math.random() - 0.5) * 1.1;
    steamPos[i * 3 + 1] = Math.random() * 2.4;
    steamPos[i * 3 + 2] = -3.8 + (Math.random() - 0.5) * 1.4;
  }
  const steamGeo = new THREE.BufferGeometry();
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamPoints = new THREE.Points(
    steamGeo,
    new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.24,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
    })
  );
  group.add(steamPoints);

  // Everyday Kowloon Alley Clutter: parked delivery scooter, stacked plastic crates, hurrying pedestrians
  const alleyScooter = createTrafficStream([
    { kind: 'scooter', laneZ: -17.5, dir: 1, speed: 6.8, startX: -6, minX: -14, maxX: 14, bodyColor: 0x38bdf8 },
  ]);
  group.add(alleyScooter.group);

  const alleyVm = buildVendingMachine('#0284c7');
  alleyVm.position.set(-2.35, 0.08, -7.2);
  alleyVm.rotation.y = Math.PI / 2;
  group.add(alleyVm);

  const alleyBike = buildParkedBicycle(0xf43f5e);
  alleyBike.position.set(2.35, 0.08, -5.8);
  alleyBike.rotation.y = -Math.PI / 2 - 0.1;
  group.add(alleyBike);

  const alleyCrowd = createPedestrianCrowd([
    { axis: 'x', min: -3.2, max: 3.2, fixedCoord: -12.6, y: 0.0, speed: 1.4, phase: 1.5, hasBag: true },
    { axis: 'x', min: -3.2, max: 3.2, fixedCoord: -14.2, y: 0.0, speed: 1.2, phase: 4.5, hasBag: true },
    { axis: 'z', min: -16, max: -5, fixedCoord: -2.0, y: 0.0, speed: 1.35, phase: 3.2, hasBag: false },
    { axis: 'z', min: -16, max: -6, fixedCoord: 2.0, y: 0.0, speed: 1.25, phase: 7.1, hasBag: true },
  ]);
  group.add(alleyCrowd.group);

  let alleyRaining = true;

  return {
    id: 'alley',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(-2.35, 2.85, -2.4),
    flareColor: new THREE.Color(0x38e8ff),
    flareBaseStrength: 0.78,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    setWeatherState: (weather) => {
      alleyRaining = weather === 'rain' || weather === 'storm';
    },
    walkBounds: { minX: -2.2, maxX: 2.2, minZ: -9.5, maxZ: 8.5 },
    groundHeightAt: (x, z) => groundHeightForBiome('alley', x, z),
    update: (elapsed, dt) => {
      alleyPuddleReflector.update(elapsed);
      alleyCrowd.update(elapsed, alleyRaining);
      alleyScooter.update(dt);
      if (wetGroundMat.userData.shader) {
        wetGroundMat.userData.shader.uniforms.uTime.value = elapsed;
      }

      // Subtle neon electrical hum flicker
      const flicker = Math.sin(elapsed * 21.0) > 0.94 ? 0.72 : 1.0;
      blueNeonLight.intensity = (5.4 + Math.sin(elapsed * 2.4) * 0.45) * flicker;
      pinkNeonLight.intensity = 5.2 + Math.cos(elapsed * 2.9) * 0.45;
      if (neonPulseMeshes[0]) {
        (neonPulseMeshes[0].material as THREE.MeshStandardMaterial).emissiveIntensity =
          2.3 * flicker;
      }

      // Animated rain fall
      rainPoints.visible = alleyRaining;
      if (alleyRaining) {
        const posAttr = rainGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y = posAttr.getY(i) - dt * 9.2;
          if (y < 0) y = 7.5;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      // Rising vent steam
      const steamAttr = steamGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < steamCount; i++) {
        let sy = steamAttr.getY(i) + dt * 0.65;
        let sx = steamAttr.getX(i) + Math.sin(elapsed * 1.2 + i) * dt * 0.12;
        if (sy > 2.6) {
          sy = 0.05;
          sx = -1.6 + Math.sin(i * 4.3) * 0.45;
        }
        steamAttr.setXY(i, sx, sy);
      }
      steamAttr.needsUpdate = true;
    },
  };
}

function createParisDuskSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(140, 28, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 horizon = vec3(0.78, 0.44, 0.48);
        vec3 mid = vec3(0.28, 0.24, 0.45);
        vec3 zenith = vec3(0.06, 0.09, 0.22);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        col = mix(col, zenith, smoothstep(0.22, 0.8, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildParisBiome(maxAnisotropy: number, isDirectRender: boolean): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x3a2a42);
  const fog = new THREE.FogExp2(0x3a2a42, 0.015);

  group.add(createParisDuskSkyDome());

  const keyLight = new THREE.DirectionalLight(0xffb885, 2.25);
  keyLight.position.set(-10, 9, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x7c86c4, 0x4f3b3c, 0.92);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xffc97e, 1.25);
  rimLight.position.set(8, 6, -12);
  group.add(rimLight);

  // Warm Parisian bistro practical light near seated patio
  const cafeLight = new THREE.PointLight(0xffbe6e, 3.8, 12, 1.5);
  cafeLight.position.set(2.4, 2.5, -0.4);
  group.add(cafeLight);

  // Limestone / cobble terrace floor + damp rain-puddle planar Reflector
  const { map: stoneMap, roughnessMap: stoneRough } = createWetAsphaltTextures(maxAnisotropy);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMap,
    roughnessMap: stoneRough,
    color: 0x9c948c,
    roughness: 0.78,
    metalness: 0.05,
    envMapIntensity: 0.55,
  });
  const terrace = new THREE.Mesh(new THREE.PlaneGeometry(32, 26), stoneMat);
  terrace.rotation.x = -Math.PI / 2;
  terrace.receiveShadow = true;
  group.add(terrace);

  const parisPuddles = createPuddleReflector(14, 16, {
    isDirectRender,
    fogColor: skyColor,
    fogDensity: fog.density,
    rainStrength: 0.0, // Calm post-shower evening reflection pools
    puddleThreshold: 0.52,
    tint: 0xffe8d6,
    reflectivity: 0.72,
  });
  parisPuddles.mesh.position.set(0, 0.004, 0);
  group.add(parisPuddles.mesh);

  // Haussmann limestone balustrade overlooking the Seine & Eiffel Tower
  const limestoneMat = new THREE.MeshStandardMaterial({ color: 0xcfc4b4, roughness: 0.78 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2421, roughness: 0.35, metalness: 0.82 });

  const railBase = new THREE.Mesh(new THREE.BoxGeometry(22, 0.24, 0.45), limestoneMat);
  railBase.position.set(0, 0.12, -5.8);
  railBase.receiveShadow = true;
  group.add(railBase);

  const railTop = new THREE.Mesh(new THREE.BoxGeometry(22, 0.14, 0.52), limestoneMat);
  railTop.position.set(0, 1.02, -5.8);
  railTop.castShadow = true;
  group.add(railTop);

  const balGeo = new THREE.CylinderGeometry(0.055, 0.075, 0.78, 10);
  const balusters = new THREE.InstancedMesh(balGeo, limestoneMat, 36);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < 36; i++) {
    bDummy.position.set(-10.2 + i * 0.58, 0.61, -5.8);
    bDummy.updateMatrix();
    balusters.setMatrixAt(i, bDummy.matrix);
  }
  balusters.instanceMatrix.needsUpdate = true;
  balusters.computeBoundingSphere();
  group.add(balusters);

  // Iconic Multi-Tiered Eiffel Tower across the Seine (composite 7-part monument)
  const eiffel = new THREE.Group();
  eiffel.position.set(0, -3.5, -46);
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x5c4b42,
    roughness: 0.48,
    metalness: 0.65,
  });
  // 4 sweeping leg piers
  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sz]) => {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 5.2, 0, sz * 5.2),
      new THREE.Vector3(sx * 3.2, 7.5, sz * 3.2),
      new THREE.Vector3(sx * 1.6, 15.5, sz * 1.6),
      new THREE.Vector3(sx * 0.45, 31.0, sz * 0.45),
    ]);
    const leg = new THREE.Mesh(new THREE.TubeGeometry(legCurve, 14, 0.42, 6, false), towerMat);
    eiffel.add(leg);
  });
  // 3 Observation Decks + Top Spire
  const deck1 = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.7, 7.2), towerMat);
  deck1.position.y = 7.8;
  eiffel.add(deck1);
  const deck2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 4.2), towerMat);
  deck2.position.y = 15.5;
  eiffel.add(deck2);
  const deck3 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.5), towerMat);
  deck3.position.y = 30.8;
  eiffel.add(deck3);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.4, 5.2, 8), towerMat);
  spire.position.y = 33.6;
  eiffel.add(spire);

  // Warm golden Eiffel sparkle orbs for dreamy shallow-DOF bokeh
  const sparkleOrbs: THREE.Mesh[] = [];
  const orbGeo = new THREE.SphereGeometry(0.18, 8, 8);
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const h = 4 + t * 26;
    const spread = (1 - t) * 2.8 + 0.3;
    const orb = new THREE.Mesh(
      orbGeo,
      new THREE.MeshBasicMaterial({ color: 0xffd584 })
    );
    orb.position.set(Math.sin(i * 2.3) * spread, h, 2.2 - t * 1.6);
    eiffel.add(orb);
    sparkleOrbs.push(orb);
  }
  group.add(eiffel);

  // Vintage Green Parisian Cast-Iron Streetlamps
  const globeMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  [-4.4, 4.4, -8.5, 8.5].forEach((lx) => {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, -5.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 3.6, 10), ironMat);
    pole.position.y = 1.8;
    pole.castShadow = true;
    lamp.add(pole);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), globeMat);
    globe.position.y = 3.75;
    lamp.add(globe);
    group.add(lamp);
  });

  // Classic Parisian Café Chair & Table at exact seatPos [1.75, 0, -0.55]
  const bistroGroup = new THREE.Group();
  bistroGroup.position.set(1.75, 0, -0.55);
  bistroGroup.rotation.y = -0.55;
  const rattanMat = new THREE.MeshStandardMaterial({ color: 0xb88b58, roughness: 0.72 });
  const chairSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 18), rattanMat);
  chairSeat.position.y = 0.46;
  chairSeat.castShadow = true;
  bistroGroup.add(chairSeat);
  const chairBack = new THREE.Mesh(
    new THREE.TorusGeometry(0.2, 0.02, 8, 18, Math.PI),
    ironMat
  );
  chairBack.position.set(0, 0.68, -0.18);
  bistroGroup.add(chairBack);
  const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.46, 10), ironMat);
  chairStem.position.y = 0.23;
  bistroGroup.add(chairStem);
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 20), limestoneMat);
  tableTop.position.set(0.75, 0.74, 0.2);
  tableTop.castShadow = true;
  bistroGroup.add(tableTop);
  const tableLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.74, 10), ironMat);
  tableLeg.position.set(0.75, 0.37, 0.2);
  bistroGroup.add(tableLeg);
  group.add(bistroGroup);

  // Bustling Paris Street Life: Morris newsstand kiosk, extra bistro tables + patrons, bikes, & promenade walkers
  const kiosk = new THREE.Group();
  kiosk.position.set(-5.6, 0, -3.5);
  const kioskBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 2.7, 14), ironMat);
  kioskBody.position.y = 1.35;
  kioskBody.castShadow = true;
  kiosk.add(kioskBody);
  const kioskPoster = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.7, 1.5, 14),
    new THREE.MeshBasicMaterial({ color: 0xfde68a })
  );
  kioskPoster.position.y = 1.35;
  kiosk.add(kioskPoster);
  const kioskDome = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.75, 14), ironMat);
  kioskDome.position.y = 3.05;
  kiosk.add(kioskDome);
  group.add(kiosk);

  // Extra sidewalk cafe table at x = 3.8, z = -1.6
  const extraTable = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), limestoneMat);
  extraTable.position.set(3.8, 0.74, -1.6);
  group.add(extraTable);
  const extraLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.74, 10), ironMat);
  extraLeg.position.set(3.8, 0.37, -1.6);
  group.add(extraLeg);

  const parisBike = buildParkedBicycle(0xd97706);
  parisBike.position.set(-3.2, 0, -5.0);
  parisBike.rotation.y = 0.12;
  group.add(parisBike);

  const parisCrowd = createPedestrianCrowd(
    [
      { axis: 'x', min: -9.5, max: 9.5, fixedCoord: -4.4, y: 0, speed: 1.15, phase: 2.0, hasBag: true },
      { axis: 'x', min: -9.0, max: 9.0, fixedCoord: -4.8, y: 0, speed: 1.02, phase: 11.0, hasBag: false },
      { axis: 'x', min: -8.5, max: 8.5, fixedCoord: -3.7, y: 0, speed: 1.28, phase: 6.4, hasBag: true },
      { axis: 'z', min: -4.8, max: 6.5, fixedCoord: -4.9, y: 0, speed: 1.18, phase: 4.1, hasBag: true },
      { axis: 'z', min: -4.8, max: 6.5, fixedCoord: 4.8, y: 0, speed: 1.08, phase: 9.7, hasBag: false },
    ],
    [
      { x: 3.25, y: 0, z: -1.6, rotY: Math.PI / 2 },
      { x: 4.35, y: 0, z: -1.6, rotY: -Math.PI / 2 },
    ]
  );
  group.add(parisCrowd.group);

  let parisRaining = false;

  return {
    id: 'paris',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(-28, 18, -32),
    flareColor: new THREE.Color(0xffb885),
    flareBaseStrength: 0.72,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    setWeatherState: (weather) => {
      parisRaining = weather === 'rain' || weather === 'storm';
    },
    walkBounds: { minX: -7.5, maxX: 7.5, minZ: -5.0, maxZ: 9.0 },
    groundHeightAt: (x, z) => groundHeightForBiome('paris', x, z),
    update: (elapsed) => {
      parisPuddles.update(elapsed);
      parisCrowd.update(elapsed, parisRaining);
      sparkleOrbs.forEach((orb, idx) => {
        const s = 0.65 + 0.55 * Math.max(0, Math.sin(elapsed * 5.2 + idx * 1.7));
        orb.scale.setScalar(s);
      });
    },
  };
}

function buildToriiGate(vermilionMat: THREE.MeshStandardMaterial, darkMat: THREE.MeshStandardMaterial): THREE.Group {
  const gate = new THREE.Group();
  // Left & Right Pillars on stone bases
  [-1.35, 1.35].forEach((px) => {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.36, 12), darkMat);
    plinth.position.set(px, 0.18, 0);
    gate.add(plinth);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 14), vermilionMat);
    pillar.position.set(px, 1.95, 0);
    pillar.castShadow = true;
    gate.add(pillar);
  });
  // Lower tie beam (nuki)
  const nuki = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 0.16), vermilionMat);
  nuki.position.y = 2.95;
  nuki.castShadow = true;
  gate.add(nuki);
  // Upper curved lintel (kasagi + shimaki)
  const kasagi = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 0.28), darkMat);
  kasagi.position.y = 3.78;
  kasagi.castShadow = true;
  gate.add(kasagi);
  const shimaki = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.16, 0.22), vermilionMat);
  shimaki.position.y = 3.62;
  gate.add(shimaki);
  // Center tablet (gakuzuka)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.12), darkMat);
  plaque.position.y = 3.28;
  gate.add(plaque);
  return gate;
}

function buildKyotoBiome(maxAnisotropy: number, isDirectRender: boolean): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x9fb8a8);
  const fog = new THREE.FogExp2(0x9fb8a8, 0.02);

  group.add(createForestSkyDome());

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.3);
  keyLight.position.set(9, 14, 8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xa3c9b4, 0x3b4d36, 0.95);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xd9f99d, 0.85);
  rimLight.position.set(-7, 6, -11);
  group.add(rimLight);

  // Mossy earth + stone path
  const { map: groundMap, bumpMap: groundBump } = createForestGroundTextures(maxAnisotropy);
  const mossMat = new THREE.MeshStandardMaterial({
    map: groundMap,
    bumpMap: groundBump,
    bumpScale: 0.05,
    roughness: 0.9,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mossMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Flagstone shrine path down the center
  const flagstoneMat = new THREE.MeshStandardMaterial({
    color: 0x6b7075,
    roughness: 0.68,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  for (let i = -8; i <= 14; i++) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 1.05), flagstoneMat);
    slab.position.set(0, 0.015, -i * 1.15);
    slab.receiveShadow = true;
    group.add(slab);
  }

  // Tranquil Koi Reflection Pond on the right side reflecting Torii & Hana
  const koiPond = createWaterReflector(8.5, 22, {
    isDirectRender,
    waterColor: 0x163832,
    fogColor: skyColor,
    fogDensity: fog.density,
    waveScale: 1.4,
    waveSpeed: 0.75,
    distortion: 0.009,
    opacity: 0.95,
  });
  koiPond.mesh.position.set(5.8, 0.02, -4);
  group.add(koiPond.mesh);

  // Vermilion Torii Gates receding down the path
  const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xc83226, roughness: 0.42 });
  const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x1c1d22, roughness: 0.5 });
  [-3.8, -8.2, -12.6, -17.0].forEach((tz) => {
    const gate = buildToriiGate(vermilionMat, darkCapMat);
    gate.position.set(0, 0, tz);
    group.add(gate);
  });

  // Arashiyama Emerald Bamboo Grove (InstancedMesh > 80 stalks)
  const bambooGeo = new THREE.CylinderGeometry(0.065, 0.08, 12, 8);
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x4b7f48, roughness: 0.42 });
  const stalkCount = 96;
  const bamboo = new THREE.InstancedMesh(bambooGeo, bambooMat, stalkCount);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < stalkCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (3.2 + (i % 7) * 1.35) + Math.sin(i * 1.9) * 0.7;
    const bz = 10 - Math.floor(i / 2) * 0.85;
    if (side === 1 && bx > 2.2 && bx < 9.5 && bz > -14 && bz < 6) {
      // Push bamboo behind the koi pond on the right
      dummy.position.set(bx + 6.5, 5.8, bz);
    } else {
      dummy.position.set(bx, 5.8, bz);
    }
    const s = 0.85 + (i % 4) * 0.14;
    dummy.scale.set(s, 1 + (i % 3) * 0.12, s);
    dummy.rotation.z = Math.sin(i * 2.1) * 0.05;
    dummy.updateMatrix();
    bamboo.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.28 + (i % 5) * 0.015, 0.36, 0.36 + (i % 3) * 0.06);
    bamboo.setColorAt(i, tint);
  }
  bamboo.instanceMatrix.needsUpdate = true;
  if (bamboo.instanceColor) bamboo.instanceColor.needsUpdate = true;
  bamboo.computeBoundingSphere();
  bamboo.castShadow = true;
  group.add(bamboo);

  // Traditional Japanese Stone Lantern (Tōrō) with warm glow
  const lantern = new THREE.Group();
  lantern.position.set(-2.2, 0, -2.6);
  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.0, 8), flagstoneMat);
  lPost.position.y = 0.5;
  lantern.add(lPost);
  const lBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.34, 0.32),
    new THREE.MeshBasicMaterial({ color: 0xffd896 })
  );
  lBox.position.y = 1.15;
  lantern.add(lBox);
  const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 4), flagstoneMat);
  lRoof.position.y = 1.44;
  lRoof.rotation.y = Math.PI / 4;
  lantern.add(lRoof);
  group.add(lantern);

  // Cedar Shrine Viewing Bench at exact seatPos [-1.7, 0, -0.5] (height 0.42m)
  const cedarMat = new THREE.MeshStandardMaterial({ color: 0x6b472c, roughness: 0.78 });
  const bench = new THREE.Group();
  bench.position.set(-1.7, 0, -0.5);
  bench.rotation.y = 0.52;
  const seatTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.42), cedarMat);
  seatTop.position.y = 0.4;
  seatTop.castShadow = true;
  bench.add(seatTop);
  [-0.45, 0.45].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.38, 0.38), cedarMat);
    leg.position.set(lx, 0.19, 0);
    bench.add(leg);
  });
  group.add(bench);

  // Drifting Sakura Cherry Blossom Petals
  const petalCount = 220;
  const petalPos = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 14;
    petalPos[i * 3 + 1] = Math.random() * 6.5;
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 2;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petals = new THREE.Points(
    petalGeo,
    new THREE.PointsMaterial({ color: 0xfbcfe8, size: 0.06, transparent: true, opacity: 0.8 })
  );
  group.add(petals);

  // Everyday Kyoto Shrine Visitors & Wooden Ema Prayer Plaque Rack
  const emaRack = new THREE.Group();
  emaRack.position.set(-2.55, 0, -5.8);
  emaRack.rotation.y = 0.35;
  [-0.75, 0.75].forEach((px) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.85, 8), cedarMat);
    p.position.set(px, 0.92, 0);
    emaRack.add(p);
  });
  const emaRoof = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.45), darkCapMat);
  emaRoof.position.y = 1.9;
  emaRack.add(emaRoof);
  const emaMat = new THREE.MeshStandardMaterial({ color: 0xe6c79c, roughness: 0.7 });
  for (let row = 0; row < 2; row++) {
    for (let col = -2; col <= 2; col++) {
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.02), emaMat);
      plaque.position.set(col * 0.25, 1.15 + row * 0.28, 0.02);
      emaRack.add(plaque);
    }
  }
  group.add(emaRack);

  const kyotoCrowd = createPedestrianCrowd([
    { axis: 'z', min: -19, max: -4.5, fixedCoord: -0.75, y: 0, speed: 0.95, phase: 1.5, hasBag: true },
    { axis: 'z', min: -19, max: -4.5, fixedCoord: 0.78, y: 0, speed: 1.05, phase: 10.2, hasBag: false },
    { axis: 'z', min: -17, max: -5.5, fixedCoord: -1.9, y: 0, speed: 0.88, phase: 6.0, hasBag: true },
    { axis: 'z', min: -15, max: 4.5, fixedCoord: -2.6, y: 0, speed: 1.0, phase: 14.4, hasBag: true },
  ]);
  group.add(kyotoCrowd.group);

  let kyotoRaining = false;

  return {
    id: 'kyoto',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(18, 22, -26),
    flareColor: new THREE.Color(0xffe6ba),
    flareBaseStrength: 0.58,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    setWeatherState: (weather) => {
      kyotoRaining = weather === 'rain' || weather === 'storm';
    },
    walkBounds: { minX: -3.2, maxX: 2.2, minZ: -12, maxZ: 9.5 },
    groundHeightAt: (x, z) => groundHeightForBiome('kyoto', x, z),
    update: (elapsed, dt) => {
      koiPond.update(elapsed);
      kyotoCrowd.update(elapsed, kyotoRaining);
      const attr = petalGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        let y = attr.getY(i) - dt * 0.55;
        let x = attr.getX(i) + Math.sin(elapsed * 0.9 + i) * dt * 0.28;
        if (y < 0.05) y = 6.5;
        if (x > 7) x = -7;
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    },
  };
}

function createAegeanSkyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(140, 28, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 horizon = vec3(0.66, 0.85, 0.98);
        vec3 zenith = vec3(0.11, 0.36, 0.72);
        vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.65, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function buildSantoriniBiome(_maxAnisotropy: number, isDirectRender: boolean): BiomeSceneHandle {
  const group = new THREE.Group();
  const skyColor = new THREE.Color(0x9bd2f2);
  const fog = new THREE.FogExp2(0x9bd2f2, 0.0085);

  group.add(createAegeanSkyDome());

  const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.9);
  keyLight.position.set(12, 16, 10);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.bias = -0.0005;
  group.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0x8fd0ff, 0xd8c6b2, 1.05);
  group.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.85);
  rimLight.position.set(-10, 7, -12);
  group.add(rimLight);

  // Sunlit Cycladic Marble & Stone Cliffside Terrace
  const terraceMat = new THREE.MeshStandardMaterial({ color: 0xe9e4dc, roughness: 0.72 });
  const whitewashMat = new THREE.MeshStandardMaterial({ color: 0xf6f5f2, roughness: 0.78 });
  const cobaltDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0x1652a8,
    roughness: 0.32,
    clearcoat: 0.35,
  });

  const terrace = new THREE.Mesh(new THREE.BoxGeometry(20, 4, 20), terraceMat);
  terrace.position.set(0, -2, 2.5);
  terrace.receiveShadow = true;
  group.add(terrace);

  // Curved whitewashed cliff parapet overlooking the Aegean caldera (-Z)
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(20, 0.92, 0.45), whitewashMat);
  parapet.position.set(0, 0.46, -5.2);
  parapet.castShadow = true;
  parapet.receiveShadow = true;
  group.add(parapet);

  // Real-time reflective Aegean Caldera Sea below the cliffside
  const aegeanSea = createWaterReflector(220, 140, {
    isDirectRender,
    waterColor: 0x0b4b7a,
    fogColor: skyColor,
    fogDensity: fog.density,
    waveScale: 0.35,
    waveSpeed: 0.85,
    distortion: 0.015,
    opacity: 0.96,
  });
  aegeanSea.mesh.position.set(0, -4.5, -62);
  group.add(aegeanSea.mesh);

  // Iconic Oia Blue-Domed Church + Cycladic Cliffside Villas framing background
  const church = new THREE.Group();
  church.position.set(-4.2, -1.2, -9.5);
  const churchBase = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.0, 4.2), whitewashMat);
  churchBase.position.y = 2.0;
  churchBase.castShadow = true;
  church.add(churchBase);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.8, 20), whitewashMat);
  drum.position.y = 4.4;
  church.add(drum);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.48, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    cobaltDomeMat
  );
  dome.position.y = 4.75;
  church.add(dome);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.12), whitewashMat);
  crossV.position.y = 6.42;
  church.add(crossV);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.12), whitewashMat);
  crossH.position.y = 6.5;
  church.add(crossH);
  group.add(church);

  // Right-side Bell Wall + Terraced Villas
  const bellWall = new THREE.Group();
  bellWall.position.set(4.5, -0.6, -8.2);
  const wallBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, 3.0), whitewashMat);
  wallBody.position.y = 1.8;
  bellWall.add(wallBody);
  const villaDome = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    cobaltDomeMat
  );
  villaDome.position.set(0, 3.6, 0);
  bellWall.add(villaDome);
  group.add(bellWall);

  // Vibrant Bougainvillea magenta blossom clusters along left terrace wall
  const vineGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const vineMat = new THREE.MeshStandardMaterial({ color: 0xd92672, roughness: 0.75 });
  const blossoms = new THREE.InstancedMesh(vineGeo, vineMat, 28);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    bDummy.position.set(
      -3.8 + (i % 7) * 0.45 + Math.sin(i) * 0.2,
      1.1 + Math.floor(i / 7) * 0.42,
      -5.0 + (i % 3) * 0.25
    );
    bDummy.scale.setScalar(0.8 + (i % 4) * 0.18);
    bDummy.updateMatrix();
    blossoms.setMatrixAt(i, bDummy.matrix);
  }
  blossoms.instanceMatrix.needsUpdate = true;
  blossoms.computeBoundingSphere();
  group.add(blossoms);

  // Sun-warmed Marble Bench Ledge at exact seatPos [1.7, 0, -0.5] (height 0.46m)
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.46, 0.55), whitewashMat);
  bench.position.set(1.7, 0.23, -0.5);
  bench.rotation.y = -0.62;
  bench.castShadow = true;
  bench.receiveShadow = true;
  group.add(bench);

  // Santorini Town Life: outdoor cafe parasol & table, terracotta amphorae, parked scooter, tourists, & Aegean sailboats
  const parasolGroup = new THREE.Group();
  parasolGroup.position.set(-3.4, 0, -2.5);
  const pPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.35, 8), whitewashMat);
  pPole.position.y = 1.18;
  parasolGroup.add(pPole);
  const pShade = new THREE.Mesh(
    new THREE.ConeGeometry(1.25, 0.38, 12, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.65, side: THREE.DoubleSide })
  );
  pShade.position.y = 2.25;
  parasolGroup.add(pShade);
  const pTable = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 16), whitewashMat);
  pTable.position.y = 0.74;
  parasolGroup.add(pTable);
  group.add(parasolGroup);

  const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.78 });
  [-2.6, 2.8].forEach((px) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.46, 12), potMat);
    pot.position.set(px, 0.23, -4.7);
    group.add(pot);
  });

  const santoriniCrowd = createPedestrianCrowd(
    [
      { axis: 'x', min: -8.5, max: 8.5, fixedCoord: -4.15, y: 0, speed: 1.05, phase: 1.0, hasBag: true },
      { axis: 'x', min: -8.0, max: 8.0, fixedCoord: -3.55, y: 0, speed: 0.95, phase: 8.2, hasBag: false },
      { axis: 'z', min: -4.2, max: 5.5, fixedCoord: -4.8, y: 0, speed: 1.1, phase: 4.4, hasBag: true },
      { axis: 'z', min: -4.2, max: 5.5, fixedCoord: 4.9, y: 0, speed: 1.15, phase: 12.1, hasBag: true },
    ],
    [
      { x: -3.9, y: 0, z: -2.5, rotY: Math.PI / 2 },
      { x: -2.9, y: 0, z: -2.5, rotY: -Math.PI / 2 },
    ]
  );
  group.add(santoriniCrowd.group);

  const seaBoat1 = buildSailboat(0xffffff);
  seaBoat1.position.set(-14, -4.4, -36);
  seaBoat1.rotation.y = Math.PI / 2;
  group.add(seaBoat1);

  const seaBoat2 = buildSailboat(0xbae6fd);
  seaBoat2.position.set(16, -4.4, -52);
  seaBoat2.rotation.y = -Math.PI / 2;
  group.add(seaBoat2);

  let santoriniRaining = false;

  return {
    id: 'santorini',
    group,
    fog,
    skyColor,
    keyLight,
    hemiLight,
    rimLight,
    flareWorldPos: new THREE.Vector3(36, 38, 22),
    flareColor: new THREE.Color(0xfff1d0),
    flareBaseStrength: 0.85,
    baseLighting: {
      skyColor: skyColor.clone(),
      fogColor: fog.color.clone(),
      fogDensity: fog.density,
      keyIntensity: keyLight.intensity,
      keyColor: keyLight.color.clone(),
      hemiIntensity: hemiLight.intensity,
      rimIntensity: rimLight.intensity,
    },
    setWeatherState: (weather) => {
      santoriniRaining = weather === 'rain' || weather === 'storm';
    },
    walkBounds: { minX: -6.8, maxX: 6.8, minZ: -4.5, maxZ: 8.8 },
    groundHeightAt: (x, z) => groundHeightForBiome('santorini', x, z),
    update: (elapsed) => {
      aegeanSea.update(elapsed);
      santoriniCrowd.update(elapsed, santoriniRaining);
      seaBoat1.position.x = -26 + ((elapsed * 0.9) % 52);
      seaBoat2.position.x = 28 - ((elapsed * 0.72) % 56);
    },
  };
}

export function buildAllBiomes(
  maxAnisotropy: number,
  isDirectRender = false
): Record<BiomeId, BiomeSceneHandle> {
  return {
    beach: buildBeachBiome(maxAnisotropy, isDirectRender),
    paris: buildParisBiome(maxAnisotropy, isDirectRender),
    kyoto: buildKyotoBiome(maxAnisotropy, isDirectRender),
    santorini: buildSantoriniBiome(maxAnisotropy, isDirectRender),
    city: buildCityBiome(maxAnisotropy, isDirectRender),
    alley: buildAlleyBiome(maxAnisotropy, isDirectRender),
    forest: buildForestBiome(maxAnisotropy),
    savanna: buildSavannaBiome(maxAnisotropy),
    alpine: buildAlpineBiome(maxAnisotropy),
  };
}
