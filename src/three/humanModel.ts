import * as THREE from 'three';
import { BiomeId, PoseId } from '../types/photography';
import {
  ModelNavState,
  createInitialNavState,
  findBenchWaypoint,
  findWaypointPath,
  getWaypointById,
  pickNextRoamWaypoint,
} from './modelPathfinding';
import { POSE_MAP } from './poseLibrary';

export interface FashionModelRig {
  group: THREE.Group;
  hips: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  eyeTarget: THREE.Object3D;
  headTopTarget: THREE.Object3D;
  hipTarget: THREE.Object3D;
  leftShoulder: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  rightShoulder: THREE.Group;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  leftThigh: THREE.Group;
  leftCalf: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightCalf: THREE.Group;
  rightFoot: THREE.Group;
  hairSwayGroup: THREE.Group;
  skirtHem: THREE.Object3D;
  contactShadow: THREE.Mesh;
  leftEyeBall: THREE.Group;
  rightEyeBall: THREE.Group;
  nav: ModelNavState;
}

function clamp255(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function createSkinTextures(skinHex: number): {
  bodyMap: THREE.CanvasTexture;
  faceMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [sr, sg, sb] = hexToRgb(skinHex);

  // Micro-pore skin bump map (linear data texture)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 256;
  bumpCanvas.height = 256;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(256, 256);
  for (let i = 0; i < bImg.data.length; i += 4) {
    const pore = 122 + (Math.random() - 0.5) * 32;
    bImg.data[i] = pore;
    bImg.data[i + 1] = pore;
    bImg.data[i + 2] = pore;
    bImg.data[i + 3] = 255;
  }
  bCtx.putImageData(bImg, 0, 0);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);

  // Body skin albedo with warm subsurface tone & micro grain
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = 256;
  bodyCanvas.height = 256;
  const bodyCtx = bodyCanvas.getContext('2d')!;
  bodyCtx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;
  bodyCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    bodyCtx.fillStyle =
      Math.random() > 0.5
        ? `rgba(${clamp255(sr - 18)}, ${clamp255(sg - 22)}, ${clamp255(sb - 20)}, 0.08)`
        : `rgba(${clamp255(sr + 16)}, ${clamp255(sg + 12)}, ${clamp255(sb + 10)}, 0.07)`;
    bodyCtx.fillRect(x, y, 2, 2);
  }
  const bodyMap = new THREE.CanvasTexture(bodyCanvas);
  bodyMap.colorSpace = THREE.SRGBColorSpace;

  // Sculpted Face UV albedo aligned to SphereGeometry (+Z front sits at u = 0.25)
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 512;
  const fCtx = faceCanvas.getContext('2d')!;
  fCtx.fillStyle = `rgb(${sr}, ${sg}, ${sb})`;
  fCtx.fillRect(0, 0, 512, 512);

  // Soft warm forehead / nose-bridge / cheekbone highlight
  const centerX = 512 * 0.25;
  const cheekL = fCtx.createRadialGradient(centerX - 30, 278, 3, centerX - 30, 278, 32);
  cheekL.addColorStop(0, `rgba(${clamp255(sr + 14)}, ${clamp255(sg - 24)}, ${clamp255(sb - 22)}, 0.28)`);
  cheekL.addColorStop(1, 'rgba(0,0,0,0)');
  fCtx.fillStyle = cheekL;
  fCtx.fillRect(0, 0, 512, 512);

  const cheekR = fCtx.createRadialGradient(centerX + 30, 278, 3, centerX + 30, 278, 32);
  cheekR.addColorStop(0, `rgba(${clamp255(sr + 14)}, ${clamp255(sg - 24)}, ${clamp255(sb - 22)}, 0.28)`);
  cheekR.addColorStop(1, 'rgba(0,0,0,0)');
  fCtx.fillStyle = cheekR;
  fCtx.fillRect(0, 0, 512, 512);

  // Subtle orbital / eye socket warmth & lash-line shadow
  [-22, 22].forEach((dx) => {
    const eyeShade = fCtx.createRadialGradient(centerX + dx, 246, 2, centerX + dx, 246, 20);
    eyeShade.addColorStop(0, `rgba(${clamp255(sr - 34)}, ${clamp255(sg - 38)}, ${clamp255(sb - 34)}, 0.36)`);
    eyeShade.addColorStop(1, 'rgba(0,0,0,0)');
    fCtx.fillStyle = eyeShade;
    fCtx.fillRect(0, 0, 512, 512);
  });

  // Subtle T-zone highlight (forehead + nose bridge + chin)
  const noseGlow = fCtx.createLinearGradient(centerX, 200, centerX, 290);
  noseGlow.addColorStop(0, `rgba(${clamp255(sr + 22)}, ${clamp255(sg + 18)}, ${clamp255(sb + 14)}, 0.16)`);
  noseGlow.addColorStop(1, 'rgba(0,0,0,0)');
  fCtx.fillStyle = noseGlow;
  fCtx.fillRect(centerX - 18, 190, 36, 105);

  // Jawline & neck underside ambient occlusion contour
  const jawShade = fCtx.createLinearGradient(0, 325, 0, 440);
  jawShade.addColorStop(0, 'rgba(0,0,0,0)');
  jawShade.addColorStop(1, `rgba(${clamp255(sr - 38)}, ${clamp255(sg - 42)}, ${clamp255(sb - 38)}, 0.32)`);
  fCtx.fillStyle = jawShade;
  fCtx.fillRect(0, 325, 512, 120);

  // Micro skin pores & natural freckles
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    fCtx.fillStyle =
      Math.random() > 0.5
        ? `rgba(${clamp255(sr - 16)}, ${clamp255(sg - 20)}, ${clamp255(sb - 18)}, 0.06)`
        : `rgba(${clamp255(sr + 14)}, ${clamp255(sg + 10)}, ${clamp255(sb + 8)}, 0.05)`;
    fCtx.fillRect(x, y, 2, 2);
  }

  const faceMap = new THREE.CanvasTexture(faceCanvas);
  faceMap.colorSpace = THREE.SRGBColorSpace;

  return { bodyMap, faceMap, bumpMap };
}

function createIrisTexture(irisHex: number): THREE.CanvasTexture {
  const [ir, ig, ib] = hexToRgb(irisHex);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;

  // Outer limbal ring
  ctx.fillStyle = `rgb(${clamp255(ir * 0.25)}, ${clamp255(ig * 0.25)}, ${clamp255(ib * 0.25)})`;
  ctx.beginPath();
  ctx.arc(cx, cy, 126, 0, Math.PI * 2);
  ctx.fill();

  // Base iris gradient
  const grad = ctx.createRadialGradient(cx, cy, 32, cx, cy, 118);
  grad.addColorStop(0, `rgb(${clamp255(ir * 1.25 + 24)}, ${clamp255(ig * 1.15 + 14)}, ${clamp255(ib * 0.9)})`);
  grad.addColorStop(0.55, `rgb(${ir}, ${ig}, ${ib})`);
  grad.addColorStop(1, `rgb(${clamp255(ir * 0.38)}, ${clamp255(ig * 0.38)}, ${clamp255(ib * 0.38)})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris stroma fibers
  for (let i = 0; i < 140; i++) {
    const a = (i / 140) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
    const r0 = 38 + Math.random() * 14;
    const r1 = 98 + Math.random() * 18;
    ctx.strokeStyle =
      i % 3 === 0
        ? `rgba(${clamp255(ir + 55)}, ${clamp255(ig + 42)}, ${clamp255(ib + 22)}, 0.28)`
        : `rgba(${clamp255(ir * 0.45)}, ${clamp255(ig * 0.45)}, ${clamp255(ib * 0.45)}, 0.32)`;
    ctx.lineWidth = 1.2 + Math.random() * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Deep pupil
  ctx.fillStyle = '#07070a';
  ctx.beginPath();
  ctx.arc(cx, cy, 44, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHairTextures(hairHex: number, ombreHex?: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [r1, g1, b1] = hexToRgb(hairHex);
  const [r2, g2, b2] = hexToRgb(ombreHex ?? hairHex);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Root-to-tip ombre gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, `rgb(${r1}, ${g1}, ${b1})`);
  grad.addColorStop(0.45, `rgb(${clamp255(r1 * 0.7 + r2 * 0.3)}, ${clamp255(g1 * 0.7 + g2 * 0.3)}, ${clamp255(b1 * 0.7 + b2 * 0.3)})`);
  grad.addColorStop(1, `rgb(${r2}, ${g2}, ${b2})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 256;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 256, 512);

  // Fine longitudinal hair strands
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const isLight = Math.random() > 0.45;
    ctx.strokeStyle = isLight
      ? `rgba(${clamp255(r2 + 48)}, ${clamp255(g2 + 34)}, ${clamp255(b2 + 22)}, 0.22)`
      : `rgba(${clamp255(r1 * 0.45)}, ${clamp255(g1 * 0.45)}, ${clamp255(b1 * 0.45)}, 0.28)`;
    ctx.lineWidth = 0.8 + Math.random() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (Math.random() - 0.5) * 10, 170, x + (Math.random() - 0.5) * 10, 340, x, 512);
    ctx.stroke();

    bCtx.strokeStyle = isLight ? 'rgba(225,225,225,0.28)' : 'rgba(55,55,55,0.28)';
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, 512);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  return { map, bumpMap };
}

function createFabricTextures(
  baseHex: string,
  style: 'linen' | 'breton' | 'denim' | 'silk' | 'vinyl'
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bCtx = bCanvas.getContext('2d')!;

  if (style === 'denim') {
    // Rich dark indigo denim with subtle thigh whiskering & diagonal twill
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, '#1e2c42');
    grad.addColorStop(0.28, '#324a6b');
    grad.addColorStop(0.5, '#253752');
    grad.addColorStop(0.75, '#334d6e');
    grad.addColorStop(1, '#1d2b40');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 512, 512);

    // Diagonal twill lines
    for (let i = -512; i < 1024; i += 4) {
      ctx.strokeStyle = i % 8 === 0 ? 'rgba(185, 210, 240, 0.08)' : 'rgba(12, 18, 30, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 512, 512);
      ctx.stroke();

      bCtx.strokeStyle = i % 8 === 0 ? 'rgba(200,200,200,0.22)' : 'rgba(70,70,70,0.22)';
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.moveTo(i, 0);
      bCtx.lineTo(i + 512, 512);
      bCtx.stroke();
    }

    // Subtle fabric fold / knee fade highlights
    const kneeFade = ctx.createRadialGradient(145, 250, 8, 145, 250, 75);
    kneeFade.addColorStop(0, 'rgba(140, 175, 215, 0.18)');
    kneeFade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = kneeFade;
    ctx.fillRect(0, 0, 512, 512);
  } else if (style === 'breton') {
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#1b263b';
    for (let y = 0; y < 512; y += 34) {
      ctx.fillRect(0, y, 512, 12);
    }
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512; i += 4) {
      bCtx.fillStyle = 'rgba(220,220,220,0.16)';
      bCtx.fillRect(0, i, 512, 1);
    }
  } else {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, 512, 512);

    const alpha = style === 'vinyl' ? 0.03 : 0.09;
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 512; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();

      if (style !== 'vinyl') {
        bCtx.fillStyle = i % 10 === 0 ? 'rgba(210,210,210,0.22)' : 'rgba(65,65,65,0.22)';
        bCtx.fillRect(i, 0, 1, 512);
        bCtx.fillRect(0, i, 512, 1);
      }
    }

    // Subtle soft vertical drape fold shading for realistic blouse/cloth depth
    if (style === 'linen' || style === 'silk') {
      for (let f = 0; f < 6; f++) {
        const fx = (f + 0.5) * (512 / 6);
        const fGrad = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
        fGrad.addColorStop(0, 'rgba(0,0,0,0)');
        fGrad.addColorStop(0.5, 'rgba(0,0,0,0.045)');
        fGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(fx - 26, 0, 52, 512);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  if (style !== 'denim' && style !== 'breton') {
    map.repeat.set(2, 2);
  }

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  if (style !== 'denim' && style !== 'breton') {
    bumpMap.repeat.set(2, 2);
  }

  return { map, bumpMap };
}

/**
 * Generates a tapered 3D hair lock along a CatmullRomCurve3 with root-to-tip UVs.
 */
function createTaperedStrandGeometry(
  curve: THREE.CatmullRomCurve3,
  tubularSegments: number,
  radiusStart: number,
  radiusMid: number,
  radiusEnd: number,
  radialSegments = 7
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    // Smooth feather taper: root -> lush mid-volume -> fine tip
    const r =
      t < 0.45
        ? THREE.MathUtils.lerp(radiusStart, radiusMid, THREE.MathUtils.smoothstep(t / 0.45, 0, 1))
        : THREE.MathUtils.lerp(radiusMid, radiusEnd, THREE.MathUtils.smoothstep((t - 0.45) / 0.55, 0, 1));

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      // Slightly flattened ribbon cross-section (1.25 wide x 0.72 thick) looks far more like real hair locks
      normal.x = cos * N.x * 1.2 + sin * B.x * 0.75;
      normal.y = cos * N.y * 1.2 + sin * B.y * 0.75;
      normal.z = cos * N.z * 1.2 + sin * B.z * 0.75;

      vertices.push(p.x + r * normal.x, p.y + r * normal.y, p.z + r * normal.z);
      uvs.push(j / radialSegments, 1 - t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpts a continuous anatomical head mesh with recessed eye sockets, cheekbones,
 * tapered chin & jawline, subtle philtrum, and nasal bridge.
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.098, 44, 36);
  const pos = geo.attributes.position;
  const gauss = (dx: number, dy: number, dz: number, sx: number, sy: number, sz: number) =>
    Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy) - (dz * dz) / (2 * sz * sz));

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Base human cranium proportions
    x *= 0.86;
    y *= 1.13;
    z *= 0.96;

    // Narrow temples slightly
    const temple = gauss(Math.abs(x) - 0.068, y - 0.025, z - 0.025, 0.022, 0.032, 0.035);
    x *= 1 - temple * 0.07;

    // Tapered chin & refined female jawline below y = 0
    if (y < 0.01) {
      const jawT = THREE.MathUtils.smoothstep(-y, 0, 0.11);
      const frontBias = THREE.MathUtils.smoothstep(z, -0.04, 0.08);
      x *= 1 - jawT * (0.24 + 0.18 * frontBias);
      z += jawT * frontBias * 0.014;
      // Subtle chin tip point
      const chinPeak = gauss(x, y + 0.095, z - 0.062, 0.022, 0.02, 0.025);
      z += chinPeak * 0.014;
      y -= chinPeak * 0.008;
    }

    // Recessed orbital eye sockets (left & right)
    const socketL = gauss(x + 0.031, y - 0.004, z - 0.078, 0.018, 0.014, 0.03);
    const socketR = gauss(x - 0.031, y - 0.004, z - 0.078, 0.018, 0.014, 0.03);
    z -= (socketL + socketR) * 0.014;

    // Brow ridge fullness above sockets
    const browL = gauss(x + 0.03, y - 0.022, z - 0.08, 0.02, 0.009, 0.025);
    const browR = gauss(x - 0.03, y - 0.022, z - 0.08, 0.02, 0.009, 0.025);
    z += (browL + browR) * 0.007;

    // Soft sculpted cheekbones (zygomatic arches)
    const cheekL = gauss(x + 0.043, y + 0.02, z - 0.068, 0.022, 0.016, 0.026);
    const cheekR = gauss(x - 0.043, y + 0.02, z - 0.068, 0.022, 0.016, 0.026);
    z += (cheekL + cheekR) * 0.008;
    x += (cheekR - cheekL) * 0.005;

    // Subtle hollow below cheekbones for sculptural editorial contour
    const hollowL = gauss(x + 0.042, y + 0.046, z - 0.052, 0.018, 0.016, 0.025);
    const hollowR = gauss(x - 0.042, y + 0.046, z - 0.052, 0.018, 0.016, 0.025);
    x -= (hollowR - hollowL) * 0.004;

    // Smooth sculpted nasal bridge & nasal tip
    const noseBridge = gauss(x, y + 0.008, z - 0.086, 0.01, 0.022, 0.025);
    const noseTip = gauss(x, y + 0.024, z - 0.092, 0.011, 0.009, 0.022);
    z += noseBridge * 0.014 + noseTip * 0.018;

    // Subtle nostrils (alary wings)
    const wingL = gauss(x + 0.011, y + 0.026, z - 0.086, 0.006, 0.006, 0.018);
    const wingR = gauss(x - 0.011, y + 0.026, z - 0.086, 0.006, 0.006, 0.018);
    z += (wingL + wingR) * 0.006;
    x += (wingR - wingL) * 0.004;

    // Gentle mouth muzzle support
    const muzzle = gauss(x, y + 0.052, z - 0.08, 0.026, 0.015, 0.025);
    z += muzzle * 0.007;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildEyeAssembly(irisTexture: THREE.Texture, lashMat: THREE.Material, skinMat: THREE.Material): THREE.Group {
  const eyeGroup = new THREE.Group();

  // Sclera
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xf7f4ef,
    roughness: 0.16,
    metalness: 0.0,
  });
  const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.0138, 22, 18), scleraMat);
  eyeGroup.add(sclera);

  // Detailed radial Iris disc
  const irisMat = new THREE.MeshStandardMaterial({
    map: irisTexture,
    roughness: 0.25,
    metalness: 0.04,
  });
  const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0072, 24), irisMat);
  iris.position.z = 0.0129;
  eyeGroup.add(iris);

  // Glossy cornea dome for crisp portrait catchlights
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.2,
  });
  const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.0144, 18, 14), corneaMat);
  eyeGroup.add(cornea);

  // Curved upper eyelid & almond lash rim
  const upperLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0145, -0.001, 0.009),
    new THREE.Vector3(-0.006, 0.0065, 0.0145),
    new THREE.Vector3(0.006, 0.0065, 0.0145),
    new THREE.Vector3(0.0145, -0.0005, 0.009),
  ]);
  const upperLid = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 12, 0.0032, 7, false),
    skinMat
  );
  upperLid.position.y = 0.0018;
  eyeGroup.add(upperLid);

  const lashLine = new THREE.Mesh(
    new THREE.TubeGeometry(upperLidCurve, 12, 0.0016, 6, false),
    lashMat
  );
  lashLine.position.z = 0.0008;
  eyeGroup.add(lashLine);

  // Subtle lower eyelid rim
  const lowerLidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0135, -0.0015, 0.009),
    new THREE.Vector3(0, -0.0068, 0.0138),
    new THREE.Vector3(0.0135, -0.001, 0.009),
  ]);
  const lowerLid = new THREE.Mesh(
    new THREE.TubeGeometry(lowerLidCurve, 10, 0.0022, 6, false),
    skinMat
  );
  eyeGroup.add(lowerLid);

  return eyeGroup;
}

function buildArticulatedHand(side: -1 | 1, skinMat: THREE.Material): THREE.Group {
  const hand = new THREE.Group();

  // Palm metacarpal block
  const palmGeo = new THREE.SphereGeometry(0.021, 14, 12);
  palmGeo.scale(0.54, 1.38, 0.92);
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.y = -0.025;
  palm.castShadow = true;
  hand.add(palm);

  // 4 individually proportioned fingers (index, middle, ring, pinky)
  const fingerSpecs = [
    { z: 0.012, len: 0.042, r: 0.0046, curl: 0.22 },
    { z: 0.004, len: 0.047, r: 0.0047, curl: 0.28 },
    { z: -0.004, len: 0.043, r: 0.0044, curl: 0.34 },
    { z: -0.012, len: 0.034, r: 0.0038, curl: 0.4 },
  ];

  fingerSpecs.forEach((f) => {
    const fRoot = new THREE.Group();
    fRoot.position.set(0, -0.049, f.z);
    fRoot.rotation.z = -side * f.curl;

    const seg1 = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r, f.len * 0.48, 4, 8),
      skinMat
    );
    seg1.position.y = -f.len * 0.26;
    seg1.castShadow = true;
    fRoot.add(seg1);

    const seg2 = new THREE.Mesh(
      new THREE.CapsuleGeometry(f.r * 0.82, f.len * 0.42, 4, 8),
      skinMat
    );
    seg2.position.set(-side * 0.004, -f.len * 0.72, 0);
    seg2.rotation.z = -side * (f.curl * 0.75);
    seg2.castShadow = true;
    fRoot.add(seg2);

    hand.add(fRoot);
  });

  // Opposable thumb
  const thumbGroup = new THREE.Group();
  thumbGroup.position.set(-side * 0.006, -0.022, 0.018);
  thumbGroup.rotation.x = 0.48;
  thumbGroup.rotation.z = -side * 0.35;
  const thumbSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.028, 4, 8), skinMat);
  thumbSeg.position.y = -0.016;
  thumbSeg.castShadow = true;
  thumbGroup.add(thumbSeg);
  hand.add(thumbGroup);

  return hand;
}

export function buildFashionModel(
  biome: BiomeId,
  shadowTexture: THREE.Texture
): FashionModelRig {
  const root = new THREE.Group();

  // Biome-tailored editorial styling
  const palette =
    biome === 'beach'
      ? {
          skin: 0xdfb294, // Natural sun-kissed peach (reference Sophia tone)
          lip: 0xc26e75, // Soft rose-pink natural lip
          hair: 0x4b2a19, // Rich chestnut roots
          ombre: 0x8f5633, // Warm caramel-chestnut ombre ends
          iris: 0x463225, // Warm espresso brown eyes
          topHex: '#f6f4ef', // Sleeveless ivory wrap blouse
          topColor: 0xf6f4ef,
          skirtColor: 0x293f5d, // Dark indigo denim
          shoeColor: 0xe6d6c3, // Cream espadrille wedge
          metalColor: 0xd8c394,
          sheen: 0.22,
          coatLength: 0.34,
          fabricStyle: 'linen' as const,
          wearsDenim: true,
          sleeveless: true,
        }
      : biome === 'paris'
      ? {
          skin: 0xebd1c0,
          lip: 0xb8293d,
          hair: 0x2c1b12,
          ombre: 0x523120,
          iris: 0x5c6b50,
          topHex: '#f0ece3',
          topColor: 0xf0ece3,
          skirtColor: 0x1c2541,
          shoeColor: 0x1a1517,
          metalColor: 0xe8c56b,
          sheen: 0.25,
          coatLength: 0.54,
          fabricStyle: 'breton' as const,
          wearsDenim: false,
          sleeveless: false,
        }
      : biome === 'kyoto'
      ? {
          skin: 0xf0d6c6,
          lip: 0xc23646,
          hair: 0x131118,
          ombre: 0x241d29,
          iris: 0x3d2a20,
          topHex: '#1b2b48',
          topColor: 0x1b2b48,
          skirtColor: 0x23395d,
          shoeColor: 0x3b2216,
          metalColor: 0xd9383a,
          sheen: 0.55,
          coatLength: 0.64,
          fabricStyle: 'silk' as const,
          wearsDenim: false,
          sleeveless: false,
        }
      : biome === 'santorini'
      ? {
          skin: 0xd89f78,
          lip: 0xb45c53,
          hair: 0x4b2a17,
          ombre: 0x7d4b2b,
          iris: 0x386641,
          topHex: '#c85a3a',
          topColor: 0xc85a3a,
          skirtColor: 0xd46a49,
          shoeColor: 0x8c5b3a,
          metalColor: 0xf2c94c,
          sheen: 0.25,
          coatLength: 0.62,
          fabricStyle: 'linen' as const,
          wearsDenim: false,
          sleeveless: true,
        }
      : biome === 'city'
      ? {
          skin: 0xe3b9a0,
          lip: 0x9c464a,
          hair: 0x18141c,
          ombre: 0x2f2536,
          iris: 0x3e5c76,
          topHex: '#1f232c',
          topColor: 0x1f232c,
          skirtColor: 0xc29b6f,
          shoeColor: 0x141418,
          metalColor: 0xd4d8e0,
          sheen: 0.15,
          coatLength: 0.56,
          fabricStyle: 'linen' as const,
          wearsDenim: false,
          sleeveless: false,
        }
      : biome === 'alley'
      ? {
          skin: 0xdfbaa8,
          lip: 0xa8325e,
          hair: 0xb8c4d4,
          ombre: 0xe2e8f0,
          iris: 0x38bdf8,
          topHex: '#11131a',
          topColor: 0x11131a,
          skirtColor: 0x151822,
          shoeColor: 0x0b0c10,
          metalColor: 0xe2e8f0,
          sheen: 0.35,
          coatLength: 0.58,
          fabricStyle: 'vinyl' as const,
          wearsDenim: false,
          sleeveless: false,
        }
      : {
          skin: 0xe8c1ab,
          lip: 0xb05c5c,
          hair: 0x61321c,
          ombre: 0x914e2e,
          iris: 0x5c7a47,
          topHex: '#164a3b',
          topColor: 0x164a3b,
          skirtColor: 0x1e2623,
          shoeColor: 0x4a2c1d,
          metalColor: 0xf0ead6,
          sheen: 0.75,
          coatLength: 0.52,
          fabricStyle: 'linen' as const,
          wearsDenim: false,
          sleeveless: false,
        };

  const skinTextures = createSkinTextures(palette.skin);
  const irisTex = createIrisTexture(palette.iris);
  const hairTextures = createHairTextures(palette.hair, palette.ombre);
  const topTextures = createFabricTextures(palette.topHex, palette.fabricStyle);
  const denimTextures = palette.wearsDenim
    ? createFabricTextures('#2a405e', 'denim')
    : null;

  const faceSkinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: skinTextures.faceMap,
    bumpMap: skinTextures.bumpMap,
    bumpScale: 0.001,
    roughness: 0.54,
    metalness: 0.0,
    sheen: 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xffb599),
    clearcoat: biome === 'alley' ? 0.12 : 0.03,
    clearcoatRoughness: 0.48,
    envMapIntensity: 0.42,
  });

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: skinTextures.bodyMap,
    bumpMap: skinTextures.bumpMap,
    bumpScale: 0.001,
    roughness: 0.56,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xffb599),
    clearcoat: biome === 'alley' ? 0.12 : 0.03,
    clearcoatRoughness: 0.48,
    envMapIntensity: 0.42,
  });

  const lipMat = new THREE.MeshPhysicalMaterial({
    color: palette.lip,
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.32,
    clearcoatRoughness: 0.25,
    envMapIntensity: 0.5,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: hairTextures.map,
    bumpMap: hairTextures.bumpMap,
    bumpScale: 0.0035,
    roughness: 0.38,
    metalness: 0.06,
    sheen: 0.45,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(palette.ombre).lerp(new THREE.Color(0xffffff), 0.28),
    clearcoat: 0.14,
    clearcoatRoughness: 0.35,
    envMapIntensity: 0.58,
  });

  const lashMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.hair).multiplyScalar(0.35),
    roughness: 0.6,
  });

  const isVinyl = biome === 'alley';
  const topMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: topTextures.map,
    bumpMap: topTextures.bumpMap,
    bumpScale: isVinyl ? 0.0005 : 0.0022,
    roughness: isVinyl ? 0.24 : 0.78,
    metalness: isVinyl ? 0.12 : 0.01,
    clearcoat: isVinyl ? 0.85 : 0.0,
    clearcoatRoughness: 0.16,
    sheen: palette.sheen,
    sheenRoughness: 0.58,
    sheenColor: new THREE.Color(palette.topColor).lerp(new THREE.Color(0xffffff), 0.35),
    side: THREE.DoubleSide,
  });

  const denimMat = denimTextures
    ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: denimTextures.map,
        bumpMap: denimTextures.bumpMap,
        bumpScale: 0.003,
        roughness: 0.84,
        metalness: 0.0,
        sheen: 0.28,
        sheenRoughness: 0.75,
        sheenColor: new THREE.Color(0x6d8bb3),
      })
    : null;

  const skirtMat = new THREE.MeshPhysicalMaterial({
    color: palette.skirtColor,
    bumpMap: topTextures.bumpMap,
    bumpScale: isVinyl ? 0.0005 : 0.002,
    roughness: isVinyl ? 0.22 : 0.74,
    metalness: isVinyl ? 0.14 : 0.02,
    clearcoat: isVinyl ? 0.85 : 0.0,
    clearcoatRoughness: 0.16,
    sheen: palette.sheen * 0.6,
    side: THREE.DoubleSide,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: palette.shoeColor,
    roughness: palette.wearsDenim ? 0.62 : 0.28,
    metalness: palette.wearsDenim ? 0.04 : 0.12,
  });

  const espadrilleSoleMat = new THREE.MeshStandardMaterial({
    color: 0xc2a882,
    roughness: 0.86,
  });

  const accentMetalMat = new THREE.MeshStandardMaterial({
    color: palette.metalColor,
    roughness: 0.22,
    metalness: 0.88,
  });

  // Contact shadow grounded at y=0.012
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.012;
  root.add(contactShadow);

  // Hips root (y = 0.92m standing)
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const hipTarget = new THREE.Object3D();
  hips.add(hipTarget);

  // Anatomical pelvis / hip silhouette
  const pelvisGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.075),
      new THREE.Vector2(0.132, -0.04),
      new THREE.Vector2(0.144, 0.02),
      new THREE.Vector2(0.118, 0.092),
      new THREE.Vector2(0.0, 0.104),
    ],
    28
  );
  pelvisGeo.scale(1.06, 1.0, 0.78);
  const pelvisMat = denimMat ?? (biome === 'city' ? topMat : skirtMat);
  const pelvisMesh = new THREE.Mesh(pelvisGeo, pelvisMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hips.add(pelvisMesh);

  // Flowing skirt / asymmetric wrap peplum hem / trench coat tail
  let skirtHem: THREE.Object3D;
  if (palette.wearsDenim) {
    // Asymmetric belted wrap blouse peplum hem + tied sash ribbons (like reference Sophia)
    const peplumGroup = new THREE.Group();
    const peplumGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.112, 0.095),
        new THREE.Vector2(0.138, 0.02),
        new THREE.Vector2(0.168, -0.08),
        new THREE.Vector2(0.184, -0.155),
      ],
      32
    );
    peplumGeo.scale(1.07, 1, 0.8);
    // Sculpt an asymmetric wrap slit at front-center & scalloped side points
    const pPos = peplumGeo.attributes.position;
    for (let i = 0; i < pPos.count; i++) {
      const px = pPos.getX(i);
      const py = pPos.getY(i);
      const pz = pPos.getZ(i);
      if (py < 0.03 && pz > 0.06) {
        const notch = Math.exp(-(px * px) / (2 * 0.045 * 0.045));
        pPos.setY(i, py + notch * 0.075);
      }
    }
    peplumGeo.computeVertexNormals();
    const peplumMesh = new THREE.Mesh(peplumGeo, topMat);
    peplumMesh.castShadow = true;
    peplumMesh.receiveShadow = true;
    peplumGroup.add(peplumMesh);

    // Tied wrap sash ribbons hanging from front ring buckle
    [-1, 1].forEach((side) => {
      const tieCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.01, 0.088, 0.104),
        new THREE.Vector3(side * 0.028, 0.02, 0.125),
        new THREE.Vector3(side * 0.024, -0.085, 0.132),
        new THREE.Vector3(side * 0.014, -0.165, 0.126),
      ]);
      const tieGeo = createTaperedStrandGeometry(
        tieCurve,
        10,
        0.014,
        side === 1 ? 0.028 : 0.022,
        0.008,
        6
      );
      const tieMesh = new THREE.Mesh(tieGeo, topMat);
      tieMesh.castShadow = true;
      peplumGroup.add(tieMesh);
    });

    hips.add(peplumGroup);
    skirtHem = peplumGroup;
  } else {
    const hemProfile = [
      new THREE.Vector2(0.124, 0.05),
      new THREE.Vector2(0.155, -0.12),
      new THREE.Vector2(0.195, -palette.coatLength * 0.65),
      new THREE.Vector2(0.23, -palette.coatLength),
    ];
    const skirtGeo = new THREE.LatheGeometry(
      hemProfile,
      30,
      0,
      biome === 'city' ? Math.PI * 1.78 : Math.PI * 2
    );
    skirtGeo.scale(1.04, 1, 0.82);
    const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    if (biome === 'city') {
      skirtMesh.rotation.y = Math.PI * 0.61;
    }
    skirtMesh.castShadow = true;
    skirtMesh.receiveShadow = true;
    hips.add(skirtMesh);
    skirtHem = skirtMesh;
  }

  // Waist sash / belt / obi
  const belt = new THREE.Mesh(
    biome === 'kyoto'
      ? new THREE.CylinderGeometry(0.126, 0.126, 0.12, 24)
      : new THREE.TorusGeometry(0.118, palette.wearsDenim ? 0.013 : 0.011, 10, 30),
    biome === 'kyoto'
      ? accentMetalMat
      : palette.wearsDenim
      ? topMat
      : shoeMat
  );
  if (biome !== 'kyoto') belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.05, biome === 'kyoto' ? 1 : 0.78, biome === 'kyoto' ? 0.78 : 1);
  belt.position.y = biome === 'kyoto' ? 0.1 : 0.09;
  hips.add(belt);

  if (palette.wearsDenim) {
    // Delicate fabric-covered ring buckle at front waist
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0042, 8, 20), accentMetalMat);
    ring.position.set(0.008, 0.09, 0.104);
    hips.add(ring);
  } else if (biome !== 'kyoto') {
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.015), accentMetalMat);
    buckle.position.set(0, 0.088, 0.102);
    hips.add(buckle);
  }

  // Spine -> Chest
  const spine = new THREE.Group();
  spine.position.y = 0.09;
  hips.add(spine);

  const chest = new THREE.Group();
  chest.position.y = 0.14;
  spine.add(chest);

  // Sculpted anatomical torso (slim waist -> natural bust/ribcage -> sloped shoulders)
  const torsoGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.14),
      new THREE.Vector2(0.102, -0.11),
      new THREE.Vector2(0.114, -0.02),
      new THREE.Vector2(0.142, 0.085),
      new THREE.Vector2(0.148, 0.175),
      new THREE.Vector2(0.085, 0.24),
      new THREE.Vector2(0.0, 0.25),
    ],
    32
  );
  torsoGeo.scale(1.07, 1, 0.72);
  // Subtle natural bust & V-neck drape contour on front vertices
  const tPos = torsoGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const tx = tPos.getX(i);
    const ty = tPos.getY(i);
    const tz = tPos.getZ(i);
    if (tz > 0.03) {
      const bustL = Math.exp(-((tx + 0.058) ** 2) / 0.0022 - ((ty - 0.095) ** 2) / 0.003);
      const bustR = Math.exp(-((tx - 0.058) ** 2) / 0.0022 - ((ty - 0.095) ** 2) / 0.003);
      tPos.setZ(i, tz + (bustL + bustR) * 0.028);
    }
  }
  torsoGeo.computeVertexNormals();
  const torsoMesh = new THREE.Mesh(torsoGeo, topMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  chest.add(torsoMesh);

  // Exposed collarbone & V-neck skin decollete plate
  if (biome === 'beach' || biome === 'santorini' || biome === 'paris') {
    const decolleteGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.13),
        new THREE.Vector2(0.068, 0.18),
        new THREE.Vector2(0.072, 0.242),
        new THREE.Vector2(0.048, 0.258),
        new THREE.Vector2(0.0, 0.26),
      ],
      22
    );
    decolleteGeo.scale(1.12, 1, 0.76);
    const decollete = new THREE.Mesh(decolleteGeo, skinMat);
    decollete.position.z = 0.008;
    decollete.castShadow = true;
    chest.add(decollete);

    // Subtle sculpted collarbones (clavicles)
    [-1, 1].forEach((side) => {
      const clavCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.015, 0.232, 0.062),
        new THREE.Vector3(side * 0.065, 0.236, 0.052),
        new THREE.Vector3(side * 0.125, 0.225, 0.02),
      ]);
      const clav = new THREE.Mesh(
        new THREE.TubeGeometry(clavCurve, 8, 0.007, 6, false),
        skinMat
      );
      chest.add(clav);
    });
  }

  // Wrap blouse crossing lapel folds (for sleeveless wrap top) or trench lapels
  if (biome === 'beach') {
    [-1, 1].forEach((side) => {
      const wrapCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.088, 0.242, 0.032),
        new THREE.Vector3(side * 0.048, 0.155, 0.106),
        new THREE.Vector3(-side * 0.025, 0.045, 0.104),
        new THREE.Vector3(-side * 0.06, -0.055, 0.095),
      ]);
      const wrapFold = new THREE.Mesh(
        createTaperedStrandGeometry(wrapCurve, 12, 0.028, 0.038, 0.022, 6),
        topMat
      );
      wrapFold.castShadow = true;
      chest.add(wrapFold);
    });
  } else if (biome === 'city' || biome === 'forest') {
    const lapelMat = biome === 'city' ? skirtMat : topMat;
    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.2, 0.018), lapelMat);
      lapel.position.set(side * 0.048, 0.13, 0.105);
      lapel.rotation.z = -side * 0.24;
      lapel.rotation.y = side * 0.18;
      lapel.castShadow = true;
      chest.add(lapel);
    });
  } else if (biome === 'santorini') {
    const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.003, 8, 24), accentMetalMat);
    necklace.rotation.x = Math.PI / 2 + 0.35;
    necklace.position.set(0, 0.24, 0.025);
    chest.add(necklace);
  }

  // Neck
  const neck = new THREE.Group();
  neck.position.y = 0.25;
  chest.add(neck);

  const neckGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.054, -0.015),
      new THREE.Vector2(0.043, 0.045),
      new THREE.Vector2(0.042, 0.098),
    ],
    20
  );
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  // Head
  const head = new THREE.Group();
  head.position.y = 0.096;
  neck.add(head);

  const headGeo = createSculptedHeadGeometry();
  const headMesh = new THREE.Mesh(headGeo, faceSkinMat);
  headMesh.position.y = 0.088;
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Almond Eyes inside orbital sockets (y = 0.092 local to head)
  const leftEyeBall = buildEyeAssembly(irisTex, lashMat, faceSkinMat);
  leftEyeBall.position.set(-0.0295, 0.092, 0.073);
  leftEyeBall.rotation.y = -0.1;
  head.add(leftEyeBall);

  const rightEyeBall = buildEyeAssembly(irisTex, lashMat, faceSkinMat);
  rightEyeBall.position.set(0.0295, 0.092, 0.073);
  rightEyeBall.rotation.y = 0.1;
  head.add(rightEyeBall);

  // Tapered natural arched eyebrows
  [-1, 1].forEach((side) => {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.015, 0.111, 0.085),
      new THREE.Vector3(side * 0.032, 0.117, 0.083),
      new THREE.Vector3(side * 0.047, 0.111, 0.072),
    ]);
    const brow = new THREE.Mesh(
      createTaperedStrandGeometry(browCurve, 8, 0.0028, 0.0024, 0.001, 5),
      lashMat
    );
    head.add(brow);
  });

  // Sculpted Cupid's-Bow Upper & Soft Lower Lips
  const upperLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.021, 0.041, 0.076),
    new THREE.Vector3(-0.008, 0.0465, 0.0855),
    new THREE.Vector3(0, 0.0445, 0.0875),
    new THREE.Vector3(0.008, 0.0465, 0.0855),
    new THREE.Vector3(0.021, 0.041, 0.076),
  ]);
  const upperLip = new THREE.Mesh(
    createTaperedStrandGeometry(upperLipCurve, 12, 0.0018, 0.0044, 0.0018, 7),
    lipMat
  );
  head.add(upperLip);

  const lowerLipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.018, 0.039, 0.076),
    new THREE.Vector3(-0.007, 0.0355, 0.085),
    new THREE.Vector3(0.007, 0.0355, 0.085),
    new THREE.Vector3(0.018, 0.039, 0.076),
  ]);
  const lowerLip = new THREE.Mesh(
    createTaperedStrandGeometry(lowerLipCurve, 10, 0.0018, 0.0052, 0.0018, 7),
    lipMat
  );
  head.add(lowerLip);

  // Subtle sculpted ears & delicate earrings
  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), faceSkinMat);
    ear.scale.set(0.42, 1.18, 0.68);
    ear.position.set(side * 0.082, 0.084, -0.006);
    head.add(ear);

    if (biome !== 'beach') {
      const earring = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 10, 10), accentMetalMat);
      earring.position.set(side * 0.085, 0.064, -0.003);
      head.add(earring);
    }
  });

  // Eye-AF target right at the bridge between the eyes
  const eyeTarget = new THREE.Object3D();
  eyeTarget.position.set(0, 0.092, 0.084);
  head.add(eyeTarget);

  const headTopTarget = new THREE.Object3D();
  headTopTarget.position.set(0, 0.21, 0);
  head.add(headTopTarget);

  // Styled Layered Hair Crown + Center-Parted Framing Locks + Shoulder Drape
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.096, 30, 24, 0, Math.PI * 2, 0, Math.PI * 0.66),
    hairMat
  );
  hairCap.scale.set(0.92, 1.09, 1.0);
  hairCap.position.set(0, 0.098, -0.012);
  hairCap.rotation.x = -0.26;
  hairCap.castShadow = true;
  head.add(hairCap);

  // Sculpted center-parted front hairline & temple waves (left & right)
  [-1, 1].forEach((side) => {
    const mainSweep = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.004, 0.195, 0.025),
      new THREE.Vector3(side * 0.048, 0.175, 0.066),
      new THREE.Vector3(side * 0.078, 0.115, 0.056),
      new THREE.Vector3(side * 0.086, 0.035, 0.036),
      new THREE.Vector3(side * 0.078, -0.055, 0.026),
    ]);
    const mainMesh = new THREE.Mesh(
      createTaperedStrandGeometry(mainSweep, 14, 0.015, 0.022, 0.011, 7),
      hairMat
    );
    mainMesh.castShadow = true;
    head.add(mainMesh);

    const innerLayer = new THREE.Mesh(
      createTaperedStrandGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.006, 0.192, 0.034),
          new THREE.Vector3(side * 0.042, 0.162, 0.072),
          new THREE.Vector3(side * 0.074, 0.085, 0.048),
          new THREE.Vector3(side * 0.088, -0.02, 0.032),
        ]),
        12,
        0.011,
        0.017,
        0.008,
        6
      ),
      hairMat
    );
    innerLayer.castShadow = true;
    head.add(innerLayer);
  });

  // Front shoulder-draping chestnut locks resting organically over the collarbones (like reference photo!)
  if (biome !== 'city') {
    [-1, 1].forEach((side) => {
      const shoulderSpecs = [
        { ox: 0.095, midX: 0.088, endX: 0.062, endY: 0.105, endZ: 0.095, r: 0.02 },
        { ox: 0.118, midX: 0.11, endX: 0.095, endY: 0.125, endZ: 0.078, r: 0.016 },
        { ox: 0.076, midX: 0.074, endX: 0.048, endY: 0.135, endZ: 0.092, r: 0.015 },
      ];
      shoulderSpecs.forEach((s) => {
        const drapeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * s.ox, 0.34, -0.02),
          new THREE.Vector3(side * s.midX, 0.255, 0.048),
          new THREE.Vector3(side * (s.endX + 0.012), 0.185, s.endZ * 0.92),
          new THREE.Vector3(side * s.endX, s.endY, s.endZ),
        ]);
        const drapeMesh = new THREE.Mesh(
          createTaperedStrandGeometry(drapeCurve, 12, s.r * 0.85, s.r, 0.004, 7),
          hairMat
        );
        drapeMesh.castShadow = true;
        chest.add(drapeMesh);
      });
    });
  }

  const hairSwayGroup = new THREE.Group();
  hairSwayGroup.position.set(0, 0.11, -0.058);
  head.add(hairSwayGroup);

  if (biome === 'city') {
    // Sleek editorial high ponytail
    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 8, 16), accentMetalMat);
    hairTie.position.set(0, 0.03, -0.034);
    hairTie.rotation.x = Math.PI / 3;
    hairSwayGroup.add(hairTie);

    for (let i = -2; i <= 2; i++) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.03, -0.034),
        new THREE.Vector3(i * 0.018, -0.04, -0.085),
        new THREE.Vector3(i * 0.024, -0.19, -0.068),
        new THREE.Vector3(i * 0.015, -0.32, -0.04),
      ]);
      const tailMesh = new THREE.Mesh(
        createTaperedStrandGeometry(tailCurve, 14, 0.018, 0.02, 0.005, 7),
        hairMat
      );
      tailMesh.castShadow = true;
      hairSwayGroup.add(tailMesh);
    }
  } else {
    // Full layered back cascade waves with soft curl tips
    for (let i = -3; i <= 3; i++) {
      const offset = i * 0.024;
      const waveCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(offset * 0.8, 0.035, 0.015),
        new THREE.Vector3(offset * 1.15, -0.08, -0.038),
        new THREE.Vector3(offset * 1.28, -0.21, -0.028),
        new THREE.Vector3(offset * 1.05, -0.31, -0.004),
      ]);
      const waveMesh = new THREE.Mesh(
        createTaperedStrandGeometry(waveCurve, 14, 0.02, 0.023, 0.006, 7),
        hairMat
      );
      waveMesh.castShadow = true;
      hairSwayGroup.add(waveMesh);
    }
  }

  // Paris beret / Kyoto kanzashi hairpin accent
  if (biome === 'paris') {
    const beretMat = new THREE.MeshStandardMaterial({ color: 0x9b1b30, roughness: 0.85 });
    const beret = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 14), beretMat);
    beret.scale.set(1.12, 0.42, 1.12);
    beret.position.set(0.02, 0.185, -0.01);
    beret.rotation.z = -0.22;
    beret.castShadow = true;
    head.add(beret);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.022, 6), beretMat);
    stem.position.set(0.03, 0.225, -0.01);
    head.add(stem);
  } else if (biome === 'kyoto') {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.003, 0.15, 8), accentMetalMat);
    pin.position.set(0.06, 0.145, -0.055);
    pin.rotation.z = -0.75;
    head.add(pin);
    const blossom = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), accentMetalMat);
    blossom.position.set(0.095, 0.175, -0.055);
    head.add(blossom);
  }

  // Sculpted Anatomical Arms + Articulated Hands
  function buildArm(side: -1 | 1) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.156, 0.205, 0);
    chest.add(shoulder);

    const sleeveMat = palette.sleeveless ? skinMat : topMat;
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 14), sleeveMat);
    shoulderCap.scale.set(0.96, 1.05, 0.94);
    shoulderCap.castShadow = true;
    shoulder.add(shoulderCap);

    // Sleeveless armhole strap trim for ivory wrap blouse
    if (biome === 'beach') {
      const capTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.041, 0.007, 8, 18),
        topMat
      );
      capTrim.rotation.y = Math.PI / 2;
      capTrim.position.x = -side * 0.012;
      shoulder.add(capTrim);
    }

    const arm = new THREE.Group();
    shoulder.add(arm);

    const upperArmGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.039, 0.0),
        new THREE.Vector2(0.037, -0.08),
        new THREE.Vector2(0.034, -0.18),
        new THREE.Vector2(0.029, -0.265),
      ],
      18
    );
    const upperArmMesh = new THREE.Mesh(upperArmGeo, sleeveMat);
    upperArmMesh.castShadow = true;
    arm.add(upperArmMesh);

    const forearm = new THREE.Group();
    forearm.position.y = -0.265;
    arm.add(forearm);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.0285, 14, 12), sleeveMat);
    forearm.add(elbowJoint);

    const forearmGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.029, 0.0),
        new THREE.Vector2(0.032, -0.055),
        new THREE.Vector2(0.026, -0.15),
        new THREE.Vector2(0.021, -0.24),
      ],
      18
    );
    const forearmMesh = new THREE.Mesh(forearmGeo, palette.sleeveless ? skinMat : sleeveMat);
    forearmMesh.castShadow = true;
    forearm.add(forearmMesh);

    const hand = buildArticulatedHand(side, skinMat);
    hand.position.y = -0.24;
    forearm.add(hand);

    return { shoulder, arm, forearm };
  }

  const leftArmRig = buildArm(-1);
  const rightArmRig = buildArm(1);

  // Sculpted Anatomical Legs + Ankle-Strap Espadrilles / Boots
  function buildLeg(side: -1 | 1) {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.086, -0.02, 0);
    hips.add(thigh);

    const thighMat = denimMat ?? (biome === 'city' ? topMat : skinMat);

    const thighGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.072, 0.0),
        new THREE.Vector2(0.068, -0.11),
        new THREE.Vector2(0.056, -0.28),
        new THREE.Vector2(0.046, -0.43),
      ],
      22
    );
    const thighMesh = new THREE.Mesh(thighGeo, thighMat);
    thighMesh.castShadow = true;
    thighMesh.receiveShadow = true;
    thigh.add(thighMesh);

    const calf = new THREE.Group();
    calf.position.y = -0.43;
    thigh.add(calf);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), thighMat);
    calf.add(knee);

    const calfMat = denimMat ?? (biome === 'beach' || biome === 'santorini' ? skinMat : shoeMat);
    const calfGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.046, 0.0),
        new THREE.Vector2(0.05, -0.11),
        new THREE.Vector2(0.04, -0.26),
        new THREE.Vector2(0.032, -0.39),
        new THREE.Vector2(0.029, -0.41),
      ],
      22
    );
    const calfMesh = new THREE.Mesh(calfGeo, calfMat);
    calfMesh.castShadow = true;
    calfMesh.receiveShadow = true;
    calf.add(calfMesh);

    // Subtle ankle transition below jeans hem for beach denim
    if (palette.wearsDenim) {
      const ankleSkin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.027, 0.04, 14),
        skinMat
      );
      ankleSkin.position.y = -0.4;
      calf.add(ankleSkin);
    }

    const foot = new THREE.Group();
    foot.position.y = -0.41;
    calf.add(foot);

    if (palette.wearsDenim || biome === 'santorini') {
      // Cream / tan ankle-strap espadrille wedge (matches reference shoe!)
      const footSkin = new THREE.Mesh(
        new THREE.SphereGeometry(0.029, 12, 10),
        skinMat
      );
      footSkin.scale.set(0.95, 0.55, 1.55);
      footSkin.position.set(0, -0.024, 0.03);
      foot.add(footSkin);

      // Ankle strap & tiny metallic buckle
      const ankleStrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.031, 0.0045, 8, 20),
        shoeMat
      );
      ankleStrap.rotation.x = Math.PI / 2;
      ankleStrap.position.set(0, -0.005, 0.004);
      foot.add(ankleStrap);

      // Closed canvas toe upper
      const toeUpper = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.029, 0.055, 8, 12),
        shoeMat
      );
      toeUpper.rotation.x = Math.PI / 2;
      toeUpper.scale.set(1.02, 1.0, 0.68);
      toeUpper.position.set(0, -0.036, 0.072);
      toeUpper.castShadow = true;
      foot.add(toeUpper);

      // Woven jute espadrille sole grounded flush at y = -0.06 (world y = 0.00)
      const sole = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.03, 0.115, 8, 12),
        espadrilleSoleMat
      );
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.04, 1.0, 0.42);
      sole.position.set(0, -0.047, 0.046);
      sole.castShadow = true;
      foot.add(sole);
    } else {
      const shoeGeo = new THREE.CapsuleGeometry(0.031, 0.112, 8, 12);
      shoeGeo.rotateX(Math.PI / 2);
      shoeGeo.scale(1.0, 0.72, 1.0);
      shoeGeo.translate(0, -0.034, 0.046);
      const shoeMesh = new THREE.Mesh(shoeGeo, shoeMat);
      shoeMesh.castShadow = true;
      foot.add(shoeMesh);
    }

    return { thigh, calf, foot };
  }

  const leftLegRig = buildLeg(-1);
  const rightLegRig = buildLeg(1);

  return {
    group: root,
    hips,
    spine,
    chest,
    neck,
    head,
    eyeTarget,
    headTopTarget,
    hipTarget,
    leftShoulder: leftArmRig.shoulder,
    leftArm: leftArmRig.arm,
    leftForearm: leftArmRig.forearm,
    rightShoulder: rightArmRig.shoulder,
    rightArm: rightArmRig.arm,
    rightForearm: rightArmRig.forearm,
    leftThigh: leftLegRig.thigh,
    leftCalf: leftLegRig.calf,
    leftFoot: leftLegRig.foot,
    rightThigh: rightLegRig.thigh,
    rightCalf: rightLegRig.calf,
    rightFoot: rightLegRig.foot,
    hairSwayGroup,
    skirtHem,
    contactShadow,
    leftEyeBall,
    rightEyeBall,
    nav: createInitialNavState(biome),
  };
}

const _modelWorldPos = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _navAnchor = new THREE.Vector3();

export interface ModelPathfindingOptions {
  biomeId: BiomeId;
  groundHeightAt: (x: number, z: number) => number;
  liveRoaming: boolean;
  onNavPoseChange?: (pose: PoseId) => void;
}

export function updateModelPose(
  rig: FashionModelRig,
  pose: PoseId,
  dt: number,
  elapsed: number,
  cameraWorldPos: THREE.Vector3,
  standAnchor: THREE.Vector3,
  standYaw: number,
  seatAnchor: THREE.Vector3,
  seatYaw: number,
  seatHeight: number,
  navOptions?: ModelPathfindingOptions
): void {
  const lambda = 7.5;
  const breath = Math.sin(elapsed * 1.9);
  const breeze = Math.sin(elapsed * 1.35) * 0.5 + Math.sin(elapsed * 2.4) * 0.5;
  const swayA = Math.sin(elapsed * 0.67) * 0.55 + Math.sin(elapsed * 1.13 + 1.2) * 0.45;
  const swayB = Math.cos(elapsed * 0.51 + 0.7) * 0.6 + Math.sin(elapsed * 0.89) * 0.4;
  const microHand = Math.sin(elapsed * 1.43 + 0.4) * 0.5 + Math.cos(elapsed * 2.17) * 0.5;

  const entry = POSE_MAP[pose] ?? POSE_MAP.casual;
  const kin = entry.kin;
  const motion = kin.motion ?? 'sway';

  const isSeatRequested = kin.anchor === 'seat';

  // ---- Waypoint Pathfinding & Prop Interaction Controller ----
  let targetAnchor = isSeatRequested ? seatAnchor : standAnchor;
  let targetYaw = (isSeatRequested ? seatYaw : standYaw) + kin.yawOffset;
  let isWalkingPath = false;
  let activeInteractionKind: 'hero' | 'bench' | 'shop' | 'cafe' | 'scenic' = 'hero';

  if (navOptions) {
    const { biomeId, groundHeightAt, liveRoaming, onNavPoseChange } = navOptions;
    const nav = rig.nav;

    if (isSeatRequested) {
      // Walk along waypoints to the biome bench before sitting down!
      const benchWp = findBenchWaypoint(biomeId);
      if (benchWp) {
        const distToBench = Math.hypot(nav.x - benchWp.x, nav.z - benchWp.z);
        if (distToBench > 0.24) {
          if (nav.targetWaypointId !== benchWp.id || nav.pathQueue.length === 0) {
            nav.targetWaypointId = benchWp.id;
            nav.pathQueue = findWaypointPath(biomeId, nav.currentWaypointId, benchWp.id);
          }
        } else {
          nav.x = THREE.MathUtils.damp(nav.x, seatAnchor.x, 8, dt);
          nav.z = THREE.MathUtils.damp(nav.z, seatAnchor.z, 8, dt);
          nav.y = seatAnchor.y;
          nav.currentWaypointId = benchWp.id;
          nav.targetWaypointId = benchWp.id;
          nav.pathQueue = [];
          activeInteractionKind = 'bench';
        }
      }
    } else if (liveRoaming) {
      if (nav.pathQueue.length === 0) {
        nav.dwellTimer -= dt;
        if (nav.dwellTimer <= 0) {
          const nextWp = pickNextRoamWaypoint(biomeId, nav.currentWaypointId);
          if (nextWp) {
            nav.targetWaypointId = nextWp.id;
            nav.pathQueue = findWaypointPath(biomeId, nav.currentWaypointId, nextWp.id);
          }
          nav.dwellTimer = 5.5 + Math.random() * 3.5;
        }
      }
    } else {
      // Held / manually directed standing pose: finish stopping in place cleanly
      nav.pathQueue = [];
    }

    // Advance along active waypoint queue
    if (nav.pathQueue.length > 0) {
      isWalkingPath = true;
      const wp = nav.pathQueue[0];
      const dx = wp.x - nav.x;
      const dz = wp.z - nav.z;
      const dist = Math.hypot(dx, dz);
      const walkSpeed = 1.05;

      if (dist < 0.16) {
        nav.x = wp.x;
        nav.z = wp.z;
        nav.currentWaypointId = wp.id;
        nav.pathQueue.shift();
        if (nav.pathQueue.length === 0) {
          nav.dwellTimer = 5.8 + Math.random() * 3.6;
          if (wp.suggestedPoses.length > 0 && liveRoaming) {
            const chosen =
              wp.suggestedPoses[Math.floor(Math.random() * wp.suggestedPoses.length)];
            if (chosen && POSE_MAP[chosen]) {
              onNavPoseChange?.(chosen);
            }
          }
        }
      } else {
        const step = Math.min(dist, walkSpeed * dt);
        nav.x += (dx / dist) * step;
        nav.z += (dz / dist) * step;
        const moveHeading = Math.atan2(dx, dz);
        let hDiff = moveHeading - nav.yaw;
        while (hDiff > Math.PI) hDiff -= Math.PI * 2;
        while (hDiff < -Math.PI) hDiff += Math.PI * 2;
        nav.yaw += hDiff * (1 - Math.exp(-8.5 * dt));
      }

      nav.y = groundHeightAt(nav.x, nav.z);
      _navAnchor.set(nav.x, nav.y, nav.z);
      targetAnchor = _navAnchor;
      targetYaw = nav.yaw;
    } else if (!isSeatRequested) {
      const curWp = getWaypointById(biomeId, nav.currentWaypointId);
      activeInteractionKind = curWp?.interaction ?? 'hero';
      nav.y = groundHeightAt(nav.x, nav.z);
      _navAnchor.set(nav.x, nav.y, nav.z);
      targetAnchor = _navAnchor;
      const baseFace = curWp ? curWp.faceYaw : standYaw;
      targetYaw = baseFace + kin.yawOffset;
      nav.yaw = rig.group.rotation.y;
    }

    nav.walkBlend = THREE.MathUtils.damp(nav.walkBlend, isWalkingPath ? 1 : 0, 10, dt);
  } else {
    rig.nav.walkBlend = 0;
  }

  const isSeat = isSeatRequested && !isWalkingPath;
  const walkBlend = rig.nav.walkBlend;

  let hipsRotX = isWalkingPath ? 0.02 : kin.hips.rx;
  let hipsRotY = isWalkingPath ? 0 : kin.hips.ry;
  let hipsRotZ = isWalkingPath ? 0 : kin.hips.rz;
  let spineRotX = isWalkingPath ? 0.03 : kin.spine.rx;
  let spineRotY = isWalkingPath ? 0 : kin.spine.ry;
  let spineRotZ = isWalkingPath ? 0 : kin.spine.rz;
  let chestRotX = isWalkingPath ? 0.02 : kin.chest.rx;
  let chestRotY = isWalkingPath ? 0 : kin.chest.ry;

  let lArmX = isWalkingPath ? 0.05 : kin.lArm.rx;
  let lArmY = isWalkingPath ? 0 : kin.lArm.ry;
  let lArmZ = isWalkingPath ? 0.08 : kin.lArm.rz;
  let lForeX = isWalkingPath ? -0.25 : kin.lArm.foreX;

  let rArmX = isWalkingPath ? 0.05 : kin.rArm.rx;
  let rArmY = isWalkingPath ? 0 : kin.rArm.ry;
  let rArmZ = isWalkingPath ? -0.08 : kin.rArm.rz;
  let rForeX = isWalkingPath ? -0.25 : kin.rArm.foreX;

  let lThighX = isWalkingPath ? 0 : kin.lLeg.thighX;
  let lThighZ = isWalkingPath ? 0.03 : kin.lLeg.thighZ;
  let lCalfX = isWalkingPath ? 0.06 : kin.lLeg.calfX;
  const lFootX = isWalkingPath ? 0 : kin.lLeg.footX;

  let rThighX = isWalkingPath ? 0 : kin.rLeg.thighX;
  let rThighZ = isWalkingPath ? -0.03 : kin.rLeg.thighZ;
  let rCalfX = isWalkingPath ? 0.06 : kin.rLeg.calfX;
  const rFootX = isWalkingPath ? 0 : kin.rLeg.footX;

  let skirtScaleZ = isWalkingPath ? 1.08 : kin.skirt?.scaleZ ?? 1.0;
  let skirtRotX = isWalkingPath ? 0 : kin.skirt?.rotX ?? 0;
  let hopLift = 0;

  if (walkBlend > 0.05) {
    const stride = Math.sin(elapsed * 5.2);
    const strideCos = Math.cos(elapsed * 5.2);
    hopLift += Math.abs(strideCos) * 0.024 * walkBlend;
    hipsRotY += stride * 0.14 * walkBlend;
    hipsRotZ += stride * 0.04 * walkBlend;
    chestRotY -= stride * 0.16 * walkBlend;
    lThighX += stride * 0.4 * walkBlend;
    lCalfX += Math.max(0, -stride * 0.52 + 0.14) * walkBlend;
    rThighX -= stride * 0.4 * walkBlend;
    rCalfX += Math.max(0, stride * 0.52 + 0.14) * walkBlend;
    lArmX -= stride * 0.28 * walkBlend;
    lForeX -= Math.max(0, stride * 0.22) * walkBlend;
    rArmX += stride * 0.28 * walkBlend;
    rForeX -= Math.max(0, -stride * 0.22) * walkBlend;
  } else if (motion === 'walk') {
    const stride = Math.sin(elapsed * 2.6);
    const strideCos = Math.cos(elapsed * 2.6);
    hopLift = Math.abs(strideCos) * 0.025;
    hipsRotY += stride * 0.14;
    hipsRotZ += stride * 0.04;
    chestRotY -= stride * 0.18;
    lThighX += stride * 0.36;
    lCalfX += Math.max(0, -stride * 0.48 + 0.12);
    rThighX -= stride * 0.36;
    rCalfX += Math.max(0, stride * 0.48 + 0.12);
    if (kin.lArm.rx === 0.05) {
      lArmX = -stride * 0.28;
      lForeX = -0.28 - Math.max(0, stride * 0.25);
    }
    if (kin.rArm.rx === 0.05) {
      rArmX = stride * 0.28;
      rForeX = -0.28 - Math.max(0, -stride * 0.25);
    }
  } else if (motion === 'runway') {
    const stride = Math.sin(elapsed * 3.1);
    const strideCos = Math.cos(elapsed * 3.1);
    hopLift = Math.abs(strideCos) * 0.028;
    hipsRotY += stride * 0.2;
    hipsRotZ += stride * 0.065;
    chestRotY -= stride * 0.24;
    lThighX += stride * 0.42;
    lThighZ -= Math.max(0, stride) * 0.08;
    lCalfX += Math.max(0, -stride * 0.52 + 0.12);
    rThighX -= stride * 0.42;
    rThighZ += Math.max(0, -stride) * 0.08;
    rCalfX += Math.max(0, stride * 0.52 + 0.12);
    lArmX -= stride * 0.24;
    rArmX += stride * 0.24;
  } else if (motion === 'spin') {
    const spin = Math.sin(elapsed * 1.45);
    hopLift = Math.abs(spin) * 0.02;
    hipsRotY += spin * 0.65;
    chestRotY += spin * 0.32;
    spineRotZ -= spin * 0.06;
    lArmZ += spin * 0.14;
    rArmZ += spin * 0.14;
    skirtScaleZ = Math.max(skirtScaleZ, 1.18);
  } else if (motion === 'hop') {
    const bounce = Math.abs(Math.sin(elapsed * 3.2));
    hopLift = bounce * 0.065;
    lArmZ += bounce * 0.12;
    rArmZ -= bounce * 0.12;
    lCalfX += bounce * 0.16;
  } else if (motion === 'hair') {
    hipsRotZ += swayA * 0.025;
    hipsRotY += swayB * 0.06;
    chestRotY -= swayB * 0.05;
    rForeX += Math.sin(elapsed * 1.65) * 0.09;
    lForeX += microHand * 0.08;
  } else {
    // Organic contrapposto & hand micro-choreography
    targetYaw += swayB * 0.08;
    hipsRotZ += swayA * 0.024;
    hipsRotY += swayB * 0.065;
    spineRotZ -= swayA * 0.018;
    chestRotY -= swayB * 0.05;
    lArmX += breath * 0.014 + microHand * 0.035;
    rArmX += breath * 0.014 - microHand * 0.035;
    lForeX += swayA * 0.06;
    rForeX -= swayB * 0.06;
  }

  // Trigonometric foot-grounding solver ensures planted foot touches y = 0 cleanly
  let hipsY: number;
  if (isSeat) {
    hipsY = seatHeight + 0.06;
  } else {
    const dropL = 0.43 * Math.cos(lThighX) + 0.41 * Math.cos(lThighX + lCalfX);
    const dropR = 0.43 * Math.cos(rThighX) + 0.41 * Math.cos(rThighX + rCalfX);
    hipsY = THREE.MathUtils.clamp(0.08 + Math.max(dropL, dropR), 0.42, 0.94) + hopLift;
  }

  rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, targetAnchor.x, lambda, dt);
  rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, targetAnchor.y, lambda, dt);
  rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, targetAnchor.z, lambda, dt);

  let yawDiff = targetYaw - rig.group.rotation.y;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  rig.group.rotation.y += yawDiff * (1 - Math.exp(-lambda * dt));

  // Subtle shop-window / café gaze curiosity before locking eyes back onto camera lens
  if (activeInteractionKind === 'shop' && !isWalkingPath) {
    const windowPeek = Math.max(0, Math.sin(elapsed * 0.85)) * 0.36;
    rig.neck.rotation.y = THREE.MathUtils.damp(rig.neck.rotation.y, windowPeek, 4, dt);
  }

  rig.hips.position.y = THREE.MathUtils.damp(rig.hips.position.y, hipsY, lambda, dt);
  rig.hips.rotation.x = THREE.MathUtils.damp(rig.hips.rotation.x, hipsRotX, lambda, dt);
  rig.hips.rotation.y = THREE.MathUtils.damp(rig.hips.rotation.y, hipsRotY, lambda, dt);
  rig.hips.rotation.z = THREE.MathUtils.damp(rig.hips.rotation.z, hipsRotZ, lambda, dt);

  rig.spine.rotation.x = THREE.MathUtils.damp(rig.spine.rotation.x, spineRotX, lambda, dt);
  rig.spine.rotation.y = THREE.MathUtils.damp(rig.spine.rotation.y, spineRotY, lambda, dt);
  rig.spine.rotation.z = THREE.MathUtils.damp(rig.spine.rotation.z, spineRotZ, lambda, dt);

  rig.chest.rotation.x = THREE.MathUtils.damp(rig.chest.rotation.x, chestRotX + breath * 0.022, lambda, dt);
  rig.chest.rotation.y = THREE.MathUtils.damp(rig.chest.rotation.y, chestRotY, lambda, dt);

  rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, lArmX, lambda, dt);
  rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, lArmY, lambda, dt);
  rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, lArmZ, lambda, dt);
  rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, lForeX, lambda, dt);

  rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, rArmX, lambda, dt);
  rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, rArmY, lambda, dt);
  rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, rArmZ, lambda, dt);
  rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, rForeX, lambda, dt);

  rig.leftThigh.rotation.x = THREE.MathUtils.damp(rig.leftThigh.rotation.x, lThighX, lambda, dt);
  rig.leftThigh.rotation.z = THREE.MathUtils.damp(rig.leftThigh.rotation.z, lThighZ, lambda, dt);
  rig.leftCalf.rotation.x = THREE.MathUtils.damp(rig.leftCalf.rotation.x, lCalfX, lambda, dt);
  rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, lFootX, lambda, dt);

  rig.rightThigh.rotation.x = THREE.MathUtils.damp(rig.rightThigh.rotation.x, rThighX, lambda, dt);
  rig.rightThigh.rotation.z = THREE.MathUtils.damp(rig.rightThigh.rotation.z, rThighZ, lambda, dt);
  rig.rightCalf.rotation.x = THREE.MathUtils.damp(rig.rightCalf.rotation.x, rCalfX, lambda, dt);
  rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, rFootX, lambda, dt);

  rig.skirtHem.rotation.x = THREE.MathUtils.damp(rig.skirtHem.rotation.x, skirtRotX + breeze * 0.02, lambda, dt);
  rig.skirtHem.scale.z = THREE.MathUtils.damp(rig.skirtHem.scale.z, skirtScaleZ, lambda, dt);

  // Subtle breeze hair sway
  rig.hairSwayGroup.rotation.z = breeze * 0.04;
  rig.hairSwayGroup.rotation.x = Math.sin(elapsed * 1.8) * 0.022;

  // Natural head/eye connection toward camera with organic chin-tilt & candid brief glance moments
  rig.group.getWorldPosition(_modelWorldPos);
  _toCam.subVectors(cameraWorldPos, _modelWorldPos);
  const camYaw = Math.atan2(_toCam.x, _toCam.z);
  const bodyWorldYaw = rig.group.rotation.y + rig.hips.rotation.y + rig.chest.rotation.y;
  let relYaw = camYaw - bodyWorldYaw;
  while (relYaw > Math.PI) relYaw -= Math.PI * 2;
  while (relYaw < -Math.PI) relYaw += Math.PI * 2;

  // Occasional brief editorial glance off-lens (~every 8-11s) before locking eyes right back
  const glanceGate = Math.max(0, Math.sin(elapsed * 0.57 + 0.8) - 0.86) / 0.14;
  const candidGlanceOffset = glanceGate * 0.24 * Math.sign(Math.sin(elapsed * 0.23));

  const neckTargetYaw = THREE.MathUtils.clamp(
    (relYaw + candidGlanceOffset + kin.head.lookOffset) * 0.72,
    -1.08,
    1.08
  );
  const camPitch =
    THREE.MathUtils.clamp((1.55 - cameraWorldPos.y) * 0.14, -0.22, 0.22) +
    kin.head.pitch +
    swayA * 0.04;
  const tiltZ = kin.head.tiltZ + swayB * 0.045;

  rig.neck.rotation.y = THREE.MathUtils.damp(rig.neck.rotation.y, neckTargetYaw * 0.45, 6, dt);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, neckTargetYaw * 0.55, 6, dt);
  rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, camPitch, 6, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, tiltZ, 6, dt);

  const eyeYaw = THREE.MathUtils.clamp((relYaw - neckTargetYaw) * 0.35, -0.18, 0.18);
  rig.leftEyeBall.rotation.y = -0.06 + eyeYaw;
  rig.rightEyeBall.rotation.y = 0.06 + eyeYaw;

  // Natural non-periodic eye blink every ~3.5-5.5 seconds
  const blinkWave = Math.sin(elapsed * 1.37) * Math.sin(elapsed * 0.47 + 1.1);
  const blinkScaleY = blinkWave > 0.94 ? 0.12 : 1.0;
  rig.leftEyeBall.scale.y = THREE.MathUtils.damp(rig.leftEyeBall.scale.y, blinkScaleY, 28, dt);
  rig.rightEyeBall.scale.y = THREE.MathUtils.damp(rig.rightEyeBall.scale.y, blinkScaleY, 28, dt);
}
