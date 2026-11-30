import * as THREE from 'three';
import {
  APERTURE_STOPS,
  CameraSettings,
  ISO_STOPS,
  LensFocal,
  PICTURE_PROFILES,
  SHUTTER_STOPS,
} from '../types/photography';

export type CameraHandActionType =
  | 'idle'
  | 'aperture'
  | 'shutter'
  | 'iso'
  | 'focusDist'
  | 'focusMode'
  | 'lens'
  | 'profile'
  | 'drive'
  | 'hood'
  | 'speedlight'
  | 'reflector'
  | 'shutterClick';

interface FingerJoints {
  root: THREE.Group;
  proximal: THREE.Group;
  distal: THREE.Group;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
}

interface HandRig {
  root: THREE.Group;
  wrist: THREE.Group;
  thumb: FingerJoints;
  index: FingerJoints;
  middle: FingerJoints;
  ring: FingerJoints;
  pinky: FingerJoints;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
}

export interface CameraViewmodelRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  lensBarrel: THREE.Group;
  lensHood: THREE.Mesh;
  speedlightGroup: THREE.Group;
  flashLensMat: THREE.MeshStandardMaterial;
  flashLcdTexture: THREE.CanvasTexture;
  flashLcdCtx: CanvasRenderingContext2D;
  flashLcdCanvas: HTMLCanvasElement;
  lastFlashKey: string;
  lcdCanvas: HTMLCanvasElement;
  lcdCtx: CanvasRenderingContext2D;
  lcdTexture: THREE.CanvasTexture;
  topOledCanvas: HTMLCanvasElement;
  topOledCtx: CanvasRenderingContext2D;
  topOledTexture: THREE.CanvasTexture;
  lensBadgeCanvas: HTMLCanvasElement;
  lensBadgeCtx: CanvasRenderingContext2D;
  lensBadgeTexture: THREE.CanvasTexture;
  shutterButton: THREE.Mesh;
  frontDial: THREE.Mesh;
  rearDial: THREE.Mesh;
  isoDialGroup: THREE.Group;
  modeDialGroup: THREE.Group;
  driveLever: THREE.Mesh;
  afOnButton: THREE.Mesh;
  apertureRingGroup: THREE.Group;
  focusRingGroup: THREE.Group;
  irisBlades: THREE.Mesh[];
  rightHand: HandRig;
  leftHand: HandRig;
  textures: THREE.Texture[];
  lastLcdKey: string;
  lastTopOledKey: string;
  lastLensBadgeFocal: LensFocal | null;
  // Mechanical dial rotation states
  frontDialAngle: number;
  rearDialAngle: number;
  isoDialAngle: number;
  modeDialAngle: number;
  apertureRingAngle: number;
  focusRingAngle: number;
  hoodTwistAngle: number;
  lensSwapSpin: number;
  // Hand action state
  actionType: CameraHandActionType;
  actionDir: number;
  actionTimer: number;
  actionDuration: number;
  inspectBlend: number;
}

function createLeatherTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  cctx.fillStyle = '#14171d';
  cctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, size, size);

  // Subtle deterministic vulcanite pebble grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.1 + rand() * 1.9;
    const shade = Math.floor(14 + rand() * 18);
    cctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();

    const bShade = Math.floor(110 + rand() * 115);
    bctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
    bctx.beginPath();
    bctx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bctx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 2);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createDialScaleTexture(
  labels: string[],
  accentFirst: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, size, size);

  // Outer machined metallic ring
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.stroke();

  // Concentric brushed ring
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.25, 0, Math.PI * 2);
  ctx.stroke();

  const count = labels.length;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    const tx = cx + Math.cos(a) * (size * 0.36);
    const ty = cy + Math.sin(a) * (size * 0.36);

    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i === 0 && accentFirst ? '#f59e0b' : '#f1f5f9';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], 0, 0);
    ctx.restore();

    // Tick mark
    const rx1 = cx + Math.cos(a) * (size * 0.43);
    const ry1 = cy + Math.sin(a) * (size * 0.43);
    const rx2 = cx + Math.cos(a) * (size * 0.47);
    const ry2 = cy + Math.sin(a) * (size * 0.47);
    ctx.strokeStyle = i === 0 && accentFirst ? '#f59e0b' : '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx1, ry1);
    ctx.lineTo(rx2, ry2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBarrelScaleTexture(labels: string[], maxAniso: number): THREE.CanvasTexture {
  const w = 512;
  const h = 96;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#12141a';
  ctx.fillRect(0, 0, w, h);

  // Subtle top/bottom chamfer lines
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 2, w, 2);
  ctx.fillRect(0, h - 4, w, 2);

  // Fine knurl bars along edges
  ctx.fillStyle = '#1e222b';
  for (let x = 0; x < w; x += 6) {
    ctx.fillRect(x, 6, 3, 14);
    ctx.fillRect(x, h - 20, 3, 14);
  }

  const step = w / labels.length;
  for (let i = 0; i < labels.length; i++) {
    const cx = i * step + step * 0.5;
    ctx.fillStyle = i === 0 ? '#fbbf24' : '#f8fafc';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], cx, h * 0.52);

    ctx.fillStyle = i === 0 ? '#fbbf24' : '#94a3b8';
    ctx.fillRect(cx - 1.5, 18, 3, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function buildRoundedBodyGeometry(
  w: number,
  h: number,
  d: number,
  r: number,
  bevel: number
): THREE.ExtrudeGeometry {
  const hw = w / 2 - bevel;
  const hh = h / 2 - bevel;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.002, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

function buildFinger(
  len1: number,
  len2: number,
  radius: number,
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  basePos: THREE.Vector3,
  baseRot: THREE.Euler
): FingerJoints {
  const root = new THREE.Group();
  root.position.copy(basePos);
  root.rotation.copy(baseRot);

  const proximal = new THREE.Group();
  root.add(proximal);

  const seg1 = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius, Math.max(0.004, len1 - radius * 2), 6, 10),
    skinMat
  );
  seg1.position.z = -len1 * 0.5;
  seg1.rotation.x = Math.PI / 2;
  proximal.add(seg1);

  const knuckle = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.03, 10, 8), skinMat);
  knuckle.position.z = -len1;
  proximal.add(knuckle);

  const distal = new THREE.Group();
  distal.position.z = -len1;
  proximal.add(distal);

  const seg2 = new THREE.Mesh(
    new THREE.CapsuleGeometry(radius * 0.88, Math.max(0.004, len2 - radius * 1.6), 6, 10),
    skinMat
  );
  seg2.position.z = -len2 * 0.5;
  seg2.rotation.x = Math.PI / 2;
  distal.add(seg2);

  // Fingernail on top dorsal surface of fingertip
  const nail = new THREE.Mesh(
    new THREE.BoxGeometry(radius * 1.05, 0.0018, radius * 1.15),
    nailMat
  );
  nail.position.set(0, radius * 0.78, -len2 * 0.78);
  distal.add(nail);

  return {
    root,
    proximal,
    distal,
    basePos: basePos.clone(),
    baseRot: baseRot.clone(),
  };
}

function buildPhotographerHands(
  skinMat: THREE.Material,
  nailMat: THREE.Material,
  sleeveMat: THREE.Material,
  watchMetalMat: THREE.Material,
  watchDialMat: THREE.Material
): { rightHand: HandRig; leftHand: HandRig } {
  // ---- RIGHT HAND (wraps right grip, index on shutter/front dial, thumb on rear dial/AF-ON) ----
  const rBasePos = new THREE.Vector3(0.072, -0.012, 0.015);
  const rBaseRot = new THREE.Euler(0.18, 0.05, -0.14);
  const rRoot = new THREE.Group();
  rRoot.position.copy(rBasePos);
  rRoot.rotation.copy(rBaseRot);

  const rWrist = new THREE.Group();
  rRoot.add(rWrist);

  // Palm gripping right camera handle
  const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.078, 0.054), skinMat);
  rPalm.position.set(0.006, -0.006, 0.006);
  rPalm.rotation.set(0.1, -0.22, -0.06);
  rWrist.add(rPalm);

  // Forearm & jacket cuff extending backward-right (+Z, +X, -Y)
  const rForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.033, 0.24, 14),
    skinMat
  );
  rForearm.rotation.set(Math.PI * 0.42, 0, -0.32);
  rForearm.position.set(0.052, -0.048, 0.135);
  rWrist.add(rForearm);

  const rSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.041, 0.18, 14),
    sleeveMat
  );
  rSleeve.rotation.copy(rForearm.rotation);
  rSleeve.position.set(0.078, -0.066, 0.195);
  rWrist.add(rSleeve);

  const rThumb = buildFinger(
    0.03,
    0.024,
    0.0085,
    skinMat,
    nailMat,
    new THREE.Vector3(-0.012, 0.036, 0.022),
    new THREE.Euler(-0.35, 0.55, 0.25)
  );
  rWrist.add(rThumb.root);

  const rIndex = buildFinger(
    0.034,
    0.025,
    0.0074,
    skinMat,
    nailMat,
    new THREE.Vector3(-0.002, 0.048, -0.006),
    new THREE.Euler(-0.42, 0.22, 0.08)
  );
  rWrist.add(rIndex.root);

  const rMiddle = buildFinger(
    0.036,
    0.025,
    0.0075,
    skinMat,
    nailMat,
    new THREE.Vector3(-0.002, 0.02, -0.016),
    new THREE.Euler(0.08, 0.65, 0.05)
  );
  rMiddle.proximal.rotation.x = -0.35;
  rMiddle.distal.rotation.x = -0.95;
  rWrist.add(rMiddle.root);

  const rRing = buildFinger(
    0.033,
    0.023,
    0.0071,
    skinMat,
    nailMat,
    new THREE.Vector3(-0.002, -0.002, -0.016),
    new THREE.Euler(0.08, 0.68, 0.05)
  );
  rRing.proximal.rotation.x = -0.4;
  rRing.distal.rotation.x = -0.98;
  rWrist.add(rRing.root);

  const rPinky = buildFinger(
    0.026,
    0.019,
    0.0064,
    skinMat,
    nailMat,
    new THREE.Vector3(-0.001, -0.023, -0.014),
    new THREE.Euler(0.1, 0.72, 0.08)
  );
  rPinky.proximal.rotation.x = -0.45;
  rPinky.distal.rotation.x = -1.0;
  rWrist.add(rPinky.root);

  const rightHand: HandRig = {
    root: rRoot,
    wrist: rWrist,
    thumb: rThumb,
    index: rIndex,
    middle: rMiddle,
    ring: rRing,
    pinky: rPinky,
    basePos: rBasePos,
    baseRot: rBaseRot,
  };

  // ---- LEFT HAND (cradles lens barrel underneath, thumb & fingers roll focus/aperture rings + wristwatch!) ----
  const lBasePos = new THREE.Vector3(-0.032, -0.044, -0.072);
  const lBaseRot = new THREE.Euler(0.08, -0.25, 0.35);
  const lRoot = new THREE.Group();
  lRoot.position.copy(lBasePos);
  lRoot.rotation.copy(lBaseRot);

  const lWrist = new THREE.Group();
  lRoot.add(lWrist);

  // Palm cupping underside of prime lens barrel
  const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.026, 0.056), skinMat);
  lPalm.position.set(0.008, -0.008, 0.002);
  lPalm.rotation.set(0.1, 0.14, -0.22);
  lWrist.add(lPalm);

  // Left forearm & tailored cuff
  const lForearm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.033, 0.25, 14),
    skinMat
  );
  lForearm.rotation.set(Math.PI * 0.42, 0, 0.36);
  lForearm.position.set(-0.048, -0.045, 0.125);
  lWrist.add(lForearm);

  const lSleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.041, 0.18, 14),
    sleeveMat
  );
  lSleeve.rotation.copy(lForearm.rotation);
  lSleeve.position.set(-0.076, -0.068, 0.188);
  lWrist.add(lSleeve);

  // Mechanical Field Watch on left wrist (visible right behind palm!)
  const watchGroup = new THREE.Group();
  watchGroup.position.set(-0.018, -0.006, 0.054);
  watchGroup.rotation.set(0.32, 0.12, -0.28);
  lWrist.add(watchGroup);

  const watchBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0285, 0.0285, 0.018, 16),
    sleeveMat
  );
  watchBand.rotation.x = Math.PI / 2;
  watchGroup.add(watchBand);

  const watchCase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.007, 18),
    watchMetalMat
  );
  watchCase.position.set(-0.012, 0.023, 0);
  watchCase.rotation.z = 0.45;
  watchGroup.add(watchCase);

  const watchFace = new THREE.Mesh(new THREE.CircleGeometry(0.013, 18), watchDialMat);
  watchFace.position.set(-0.0138, 0.0265, 0);
  watchFace.rotation.x = -Math.PI / 2;
  watchFace.rotation.y = -0.45;
  watchGroup.add(watchFace);

  const lThumb = buildFinger(
    0.03,
    0.023,
    0.0082,
    skinMat,
    nailMat,
    new THREE.Vector3(-0.016, 0.014, 0.006),
    new THREE.Euler(0.38, -0.42, -0.48)
  );
  lThumb.proximal.rotation.x = 0.25;
  lThumb.distal.rotation.x = 0.3;
  lWrist.add(lThumb.root);

  const lIndex = buildFinger(
    0.034,
    0.024,
    0.0073,
    skinMat,
    nailMat,
    new THREE.Vector3(0.032, 0.004, -0.016),
    new THREE.Euler(0.3, -1.2, 0.28)
  );
  lIndex.proximal.rotation.x = 0.55;
  lIndex.distal.rotation.x = 0.72;
  lWrist.add(lIndex.root);

  const lMiddle = buildFinger(
    0.036,
    0.025,
    0.0074,
    skinMat,
    nailMat,
    new THREE.Vector3(0.034, 0.001, -0.002),
    new THREE.Euler(0.28, -1.3, 0.25)
  );
  lMiddle.proximal.rotation.x = 0.58;
  lMiddle.distal.rotation.x = 0.78;
  lWrist.add(lMiddle.root);

  const lRing = buildFinger(
    0.033,
    0.022,
    0.007,
    skinMat,
    nailMat,
    new THREE.Vector3(0.031, -0.002, 0.012),
    new THREE.Euler(0.24, -1.35, 0.22)
  );
  lRing.proximal.rotation.x = 0.62;
  lRing.distal.rotation.x = 0.8;
  lWrist.add(lRing.root);

  const lPinky = buildFinger(
    0.026,
    0.019,
    0.0063,
    skinMat,
    nailMat,
    new THREE.Vector3(0.025, -0.005, 0.025),
    new THREE.Euler(0.2, -1.4, 0.2)
  );
  lPinky.proximal.rotation.x = 0.65;
  lPinky.distal.rotation.x = 0.85;
  lWrist.add(lPinky.root);

  const leftHand: HandRig = {
    root: lRoot,
    wrist: lWrist,
    thumb: lThumb,
    index: lIndex,
    middle: lMiddle,
    ring: lRing,
    pinky: lPinky,
    basePos: lBasePos,
    baseRot: lBaseRot,
  };

  return { rightHand, leftHand };
}

export function buildCameraViewmodel(maxAniso = 4): CameraViewmodelRig {
  const textures: THREE.Texture[] = [];
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const leatherTex = createLeatherTextures(maxAniso);
  textures.push(leatherTex.map, leatherTex.bumpMap);

  const isoDialTex = createDialScaleTexture(
    ['100', '200', '400', '800', '1600', '3200', '6400', 'A'],
    true,
    maxAniso
  );
  textures.push(isoDialTex);

  const modeDialTex = createDialScaleTexture(
    ['STD', 'FILM', 'CINE', 'B&W', 'M', 'Av'],
    true,
    maxAniso
  );
  textures.push(modeDialTex);

  const apertureScaleTex = createBarrelScaleTexture(
    ['1.4', '1.8', '2.0', '2.8', '4.0', '5.6', '8', '11', '16'],
    maxAniso
  );
  textures.push(apertureScaleTex);

  const focusScaleTex = createBarrelScaleTexture(
    ['0.8m', '1.2', '2.0', '3.0', '5.0', '10m', '∞'],
    maxAniso
  );
  textures.push(focusScaleTex);

  // Materials with clear physical contrast
  const magnesiumMat = new THREE.MeshStandardMaterial({
    color: 0x1e222b,
    roughness: 0.42,
    metalness: 0.68,
  });
  const topTitaniumMat = new THREE.MeshPhysicalMaterial({
    color: 0xb8c2cf,
    roughness: 0.24,
    metalness: 0.92,
    anisotropy: 0.78,
    clearcoat: 0.15,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    map: leatherTex.map,
    bumpMap: leatherTex.bumpMap,
    bumpScale: 0.0018,
    roughness: 0.84,
    metalness: 0.05,
  });
  const brushedAlumMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.22,
    metalness: 0.92,
  });
  const knurledMetalMat = new THREE.MeshStandardMaterial({
    color: 0x262a33,
    roughness: 0.36,
    metalness: 0.82,
  });
  const goldContactMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.2,
    metalness: 0.94,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.25,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.94,
    metalness: 0.02,
  });

  // 1. Chamfered Main Camera Chassis + Brushed Titanium Top Plate
  const chassis = new THREE.Mesh(
    buildRoundedBodyGeometry(0.146, 0.086, 0.042, 0.009, 0.003),
    magnesiumMat
  );
  chassis.position.set(0, -0.003, 0);
  bodyGroup.add(chassis);

  const topPlate = new THREE.Mesh(
    buildRoundedBodyGeometry(0.147, 0.015, 0.043, 0.008, 0.002),
    topTitaniumMat
  );
  topPlate.position.set(0, 0.041, 0);
  bodyGroup.add(topPlate);

  // Pebbled Vulcanite Front & Side Wrap
  const frontWrap = new THREE.Mesh(
    buildRoundedBodyGeometry(0.148, 0.064, 0.036, 0.008, 0.002),
    leatherMat
  );
  frontWrap.position.set(0, -0.009, 0);
  bodyGroup.add(frontWrap);

  // Sculpted Deep Right-Hand Grip + Signature Red Accent Stripe + Rear Thumb Rest
  const gripCore = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.08, 20), leatherMat);
  gripCore.position.set(0.063, -0.008, -0.017);
  bodyGroup.add(gripCore);

  const gripShoulder = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.022, 0.032),
    magnesiumMat
  );
  gripShoulder.position.set(0.058, 0.035, -0.016);
  gripShoulder.rotation.x = 0.28;
  bodyGroup.add(gripShoulder);

  const gripStripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0035, 0.006), crimsonMat);
  gripStripe.position.set(0.062, 0.022, -0.036);
  bodyGroup.add(gripStripe);

  const thumbRest = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.014, 0.008), rubberMat);
  thumbRest.position.set(0.056, 0.023, 0.023);
  bodyGroup.add(thumbRest);

  // Strap Eyelets + Dark Woven Neck Strap Stubs
  for (const side of [-1, 1]) {
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.008, 12), brushedAlumMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(side * 0.076, 0.03, 0.002);
    bodyGroup.add(lug);

    const strapAnchor = new THREE.Mesh(
      new THREE.BoxGeometry(0.005, 0.016, 0.014),
      rubberMat
    );
    strapAnchor.position.set(side * 0.082, 0.018, 0.014);
    strapAnchor.rotation.set(0.45, 0, side * -0.25);
    bodyGroup.add(strapAnchor);
  }

  // 2. Pentaprism / EVF Hump + Eyecup + Diopter Wheel + Hotshoe Contacts
  const evfBase = new THREE.Mesh(
    buildRoundedBodyGeometry(0.054, 0.034, 0.058, 0.006, 0.0025),
    magnesiumMat
  );
  evfBase.position.set(0, 0.058, 0.002);
  bodyGroup.add(evfBase);

  const evfCap = new THREE.Mesh(
    buildRoundedBodyGeometry(0.048, 0.008, 0.054, 0.005, 0.0018),
    topTitaniumMat
  );
  evfCap.position.set(0, 0.075, 0.001);
  bodyGroup.add(evfCap);

  const eyecup = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0048, 12, 24), rubberMat);
  eyecup.position.set(0, 0.057, 0.033);
  bodyGroup.add(eyecup);

  const evfGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.011, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      iridescence: 0.8,
      iridescenceIOR: 1.4,
    })
  );
  evfGlass.position.set(0, 0.057, 0.0315);
  bodyGroup.add(evfGlass);

  const diopterWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 14),
    knurledMetalMat
  );
  diopterWheel.rotation.z = Math.PI / 2;
  diopterWheel.position.set(0.028, 0.058, 0.016);
  bodyGroup.add(diopterWheel);

  const hotshoe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.0035, 0.022), brushedAlumMat);
  hotshoe.position.set(0, 0.08, 0.002);
  bodyGroup.add(hotshoe);

  const shoeCenterPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0022, 0.0022, 0.0015, 10),
    goldContactMat
  );
  shoeCenterPin.position.set(0, 0.082, 0.002);
  bodyGroup.add(shoeCenterPin);

  // 3. Hotshoe Speedlight Flash Unit (Detailed + Backlit Status LCD)
  const speedlightGroup = new THREE.Group();
  speedlightGroup.position.set(0, 0.082, 0.002);
  speedlightGroup.visible = false;
  bodyGroup.add(speedlightGroup);

  const flashFoot = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.026), rubberMat);
  flashFoot.position.y = 0.006;
  speedlightGroup.add(flashFoot);

  const flashLockWheel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.006, 16),
    knurledMetalMat
  );
  flashLockWheel.position.y = 0.014;
  speedlightGroup.add(flashLockWheel);

  const flashNeck = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.032), magnesiumMat);
  flashNeck.position.set(0, 0.048, 0.004);
  flashNeck.rotation.x = 0.08;
  speedlightGroup.add(flashNeck);

  // Backlit Speedlight Status LCD facing photographer
  const flashLcdCanvas = document.createElement('canvas');
  flashLcdCanvas.width = 128;
  flashLcdCanvas.height = 64;
  const flashLcdCtx = flashLcdCanvas.getContext('2d')!;
  const flashLcdTexture = new THREE.CanvasTexture(flashLcdCanvas);
  flashLcdTexture.colorSpace = THREE.SRGBColorSpace;
  flashLcdTexture.anisotropy = maxAniso;
  textures.push(flashLcdTexture);

  const flashLcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.032, 0.018),
    new THREE.MeshBasicMaterial({ map: flashLcdTexture })
  );
  flashLcdScreen.position.set(0, 0.046, 0.0215);
  flashLcdScreen.rotation.x = 0.08;
  speedlightGroup.add(flashLcdScreen);

  const flashHead = new THREE.Group();
  flashHead.position.set(0, 0.086, -0.01);
  flashHead.rotation.x = 0.14;
  speedlightGroup.add(flashHead);

  const flashHousing = new THREE.Mesh(
    buildRoundedBodyGeometry(0.066, 0.038, 0.056, 0.006, 0.002),
    leatherMat
  );
  flashHead.add(flashHousing);

  const flashLensMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.14,
    roughness: 0.25,
    metalness: 0.08,
  });
  const flashLens = new THREE.Mesh(new THREE.PlaneGeometry(0.056, 0.028), flashLensMat);
  flashLens.position.set(0, 0, -0.0285);
  flashLens.rotation.y = Math.PI;
  flashHead.add(flashLens);

  const redAfWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.028, 0.016, 0.006),
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0x991b1b,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    })
  );
  redAfWin.position.set(0, 0.04, -0.015);
  speedlightGroup.add(redAfWin);

  const readyLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0028, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  readyLed.position.set(0.015, 0.062, 0.021);
  speedlightGroup.add(readyLed);

  // 4. Top-Plate Mechanical Dials, OLED Status & Shutter Deck
  // Mode / Film Profile Dial (Left Top)
  const modeDialGroup = new THREE.Group();
  modeDialGroup.position.set(-0.048, 0.053, 0.0);
  bodyGroup.add(modeDialGroup);

  const modeDialKnurl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0135, 0.014, 0.009, 24),
    knurledMetalMat
  );
  modeDialGroup.add(modeDialKnurl);

  const modeDialTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.013, 24),
    new THREE.MeshStandardMaterial({ map: modeDialTex, roughness: 0.35, metalness: 0.45 })
  );
  modeDialTop.rotation.x = -Math.PI / 2;
  modeDialTop.position.y = 0.0046;
  modeDialGroup.add(modeDialTop);

  // White index marker beside Mode dial
  const modeIndexMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.002, 0.001, 0.004),
    brushedAlumMat
  );
  modeIndexMark.position.set(-0.048, 0.049, 0.0165);
  bodyGroup.add(modeIndexMark);

  // Drive Mode Selector Lever (next to Mode dial)
  const driveLever = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.004, 0.014), brushedAlumMat);
  driveLever.position.set(-0.032, 0.05, 0.012);
  bodyGroup.add(driveLever);

  // ISO Dial (Right Top)
  const isoDialGroup = new THREE.Group();
  isoDialGroup.position.set(0.038, 0.053, 0.006);
  bodyGroup.add(isoDialGroup);

  const isoDialKnurl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.0125, 0.009, 24),
    knurledMetalMat
  );
  isoDialGroup.add(isoDialKnurl);

  const isoDialTop = new THREE.Mesh(
    new THREE.CircleGeometry(0.0115, 24),
    new THREE.MeshStandardMaterial({ map: isoDialTex, roughness: 0.35, metalness: 0.45 })
  );
  isoDialTop.rotation.x = -Math.PI / 2;
  isoDialTop.position.y = 0.0046;
  isoDialGroup.add(isoDialTop);

  const isoLockPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0032, 0.0032, 0.0025, 12),
    brushedAlumMat
  );
  isoLockPin.position.y = 0.0055;
  isoDialGroup.add(isoLockPin);

  const isoIndexMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.002, 0.001, 0.004),
    crimsonMat
  );
  isoIndexMark.position.set(0.038, 0.049, 0.0205);
  bodyGroup.add(isoIndexMark);

  // Top-Plate Monochrome OLED Status Display
  const topOledCanvas = document.createElement('canvas');
  topOledCanvas.width = 192;
  topOledCanvas.height = 96;
  const topOledCtx = topOledCanvas.getContext('2d')!;
  const topOledTexture = new THREE.CanvasTexture(topOledCanvas);
  topOledTexture.colorSpace = THREE.SRGBColorSpace;
  topOledTexture.anisotropy = maxAniso;
  textures.push(topOledTexture);

  const topOledBezel = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.002, 0.015), rubberMat);
  topOledBezel.position.set(0.054, 0.049, 0.006);
  bodyGroup.add(topOledBezel);

  const topOledScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.022, 0.012),
    new THREE.MeshBasicMaterial({ map: topOledTexture })
  );
  topOledScreen.rotation.x = -Math.PI / 2;
  topOledScreen.position.set(0.054, 0.0502, 0.006);
  bodyGroup.add(topOledScreen);

  // Shutter Release Button + Red Collar + Power Collar
  const shutterCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0085, 0.009, 0.004, 18),
    crimsonMat
  );
  shutterCollar.position.set(0.06, 0.047, -0.019);
  shutterCollar.rotation.x = 0.24;
  bodyGroup.add(shutterCollar);

  const shutterButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0062, 0.0064, 0.006, 18),
    brushedAlumMat
  );
  shutterButton.position.set(0.06, 0.05, -0.02);
  shutterButton.rotation.x = 0.24;
  bodyGroup.add(shutterButton);

  // Front Command Dial (under right index finger -> Aperture)
  const frontDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0105, 0.0105, 0.0055, 22),
    knurledMetalMat
  );
  frontDial.rotation.x = 0.35;
  frontDial.position.set(0.061, 0.029, -0.032);
  bodyGroup.add(frontDial);

  // Rear Command Dial (under right thumb -> Shutter Speed)
  const rearDial = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0105, 0.0105, 0.0055, 22),
    knurledMetalMat
  );
  rearDial.rotation.x = Math.PI * 0.42;
  rearDial.position.set(0.056, 0.042, 0.022);
  bodyGroup.add(rearDial);

  // 5. Rear Controls & Tilting High-Res Live LCD Screen
  const lcdPivot = new THREE.Group();
  lcdPivot.position.set(-0.015, -0.007, 0.023);
  lcdPivot.rotation.x = 0.24; // Tilted smoothly upward toward photographer eyes!
  bodyGroup.add(lcdPivot);

  const lcdBezel = new THREE.Mesh(
    buildRoundedBodyGeometry(0.088, 0.057, 0.006, 0.004, 0.0012),
    rubberMat
  );
  lcdPivot.add(lcdBezel);

  const lcdCanvas = document.createElement('canvas');
  lcdCanvas.width = 512;
  lcdCanvas.height = 320;
  const lcdCtx = lcdCanvas.getContext('2d')!;
  const lcdTexture = new THREE.CanvasTexture(lcdCanvas);
  lcdTexture.colorSpace = THREE.SRGBColorSpace;
  lcdTexture.anisotropy = maxAniso;
  textures.push(lcdTexture);

  const lcdScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.05),
    new THREE.MeshBasicMaterial({ map: lcdTexture })
  );
  lcdScreen.position.z = 0.0033;
  lcdPivot.add(lcdScreen);

  // Rear Tactile Buttons: AF-ON, Joystick, D-Pad Wheel, MENU, PLAY
  const afOnButton = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0048, 0.005, 0.004, 14),
    knurledMetalMat
  );
  afOnButton.rotation.x = Math.PI / 2;
  afOnButton.position.set(0.037, 0.028, 0.0225);
  bodyGroup.add(afOnButton);

  const joystick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0042, 0.0035, 0.005, 12),
    rubberMat
  );
  joystick.rotation.x = Math.PI / 2;
  joystick.position.set(0.041, 0.012, 0.0228);
  bodyGroup.add(joystick);

  const dpadWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.0105, 0.0024, 8, 20),
    knurledMetalMat
  );
  dpadWheel.position.set(0.044, -0.014, 0.0218);
  bodyGroup.add(dpadWheel);

  const dpadSetBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 14),
    magnesiumMat
  );
  dpadSetBtn.rotation.x = Math.PI / 2;
  dpadSetBtn.position.set(0.044, -0.014, 0.022);
  bodyGroup.add(dpadSetBtn);

  const tallyLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.0018, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x34d399 })
  );
  tallyLed.position.set(0.034, -0.032, 0.0225);
  bodyGroup.add(tallyLed);

  // 6. Bayonet Mount & Detailed Prime Lens Barrel
  const mountRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0365, 0.0365, 0.01, 28),
    brushedAlumMat
  );
  mountRing.rotation.x = Math.PI / 2;
  mountRing.position.set(0, -0.001, -0.024);
  bodyGroup.add(mountRing);

  const mountDot = new THREE.Mesh(new THREE.SphereGeometry(0.0018, 8, 8), crimsonMat);
  mountDot.position.set(0, 0.037, -0.023);
  bodyGroup.add(mountDot);

  const lensBarrel = new THREE.Group();
  lensBarrel.position.set(0, -0.001, -0.028);
  bodyGroup.add(lensBarrel);

  const barrelBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.035, 0.084, 32),
    magnesiumMat
  );
  barrelBase.rotation.x = Math.PI / 2;
  barrelBase.position.z = -0.042;
  lensBarrel.add(barrelBase);

  // Lens Nameplate Badge (dynamically shows mounted focal length: 35 / 50 / 85 / 135mm)
  const lensBadgeCanvas = document.createElement('canvas');
  lensBadgeCanvas.width = 256;
  lensBadgeCanvas.height = 48;
  const lensBadgeCtx = lensBadgeCanvas.getContext('2d')!;
  const lensBadgeTexture = new THREE.CanvasTexture(lensBadgeCanvas);
  lensBadgeTexture.colorSpace = THREE.SRGBColorSpace;
  lensBadgeTexture.anisotropy = maxAniso;
  textures.push(lensBadgeTexture);

  const lensBadgeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.046, 0.009),
    new THREE.MeshBasicMaterial({ map: lensBadgeTexture })
  );
  lensBadgeMesh.position.set(0, 0.0366, -0.072);
  lensBadgeMesh.rotation.x = -Math.PI / 2;
  lensBarrel.add(lensBadgeMesh);

  // Rotating Mechanical Aperture Ring (with engraved f-stop scale)
  const apertureRingGroup = new THREE.Group();
  apertureRingGroup.position.z = -0.015;
  lensBarrel.add(apertureRingGroup);

  const apertureRingMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0372, 0.0372, 0.017, 32, 1, true),
    new THREE.MeshStandardMaterial({
      map: apertureScaleTex,
      roughness: 0.42,
      metalness: 0.55,
    })
  );
  apertureRingMesh.rotation.x = Math.PI / 2;
  apertureRingGroup.add(apertureRingMesh);

  // Static alignment dot next to Aperture Ring
  const apIndexDot = new THREE.Mesh(new THREE.BoxGeometry(0.0018, 0.0015, 0.004), goldContactMat);
  apIndexDot.position.set(0, 0.0372, -0.026);
  lensBarrel.add(apIndexDot);

  // Rotating Ribbed Focus Ring + Focus Distance Scale
  const focusRingGroup = new THREE.Group();
  focusRingGroup.position.z = -0.046;
  lensBarrel.add(focusRingGroup);

  const focusScaleBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0368, 0.0368, 0.011, 32, 1, true),
    new THREE.MeshStandardMaterial({
      map: focusScaleTex,
      roughness: 0.35,
      metalness: 0.4,
    })
  );
  focusScaleBand.rotation.x = Math.PI / 2;
  focusScaleBand.position.z = 0.013;
  focusRingGroup.add(focusScaleBand);

  const focusGripCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0378, 0.0378, 0.025, 32),
    rubberMat
  );
  focusGripCore.rotation.x = Math.PI / 2;
  focusGripCore.position.z = -0.004;
  focusRingGroup.add(focusGripCore);

  // 20 tactile vertical rubberized ribs on the Focus Ring so rotation is clearly visible!
  const ribGeo = new THREE.BoxGeometry(0.0022, 0.0022, 0.023);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, knurledMetalMat);
    rib.position.set(Math.cos(a) * 0.038, Math.sin(a) * 0.038, -0.004);
    rib.rotation.z = a;
    focusRingGroup.add(rib);
  }

  // Gold signature optical trim ring
  const accentRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.0366, 0.0018, 10, 32),
    goldContactMat
  );
  accentRing.position.z = -0.068;
  lensBarrel.add(accentRing);

  // Front Filter Thread Rim + Optical Glass Element + 8 Physical Iris Aperture Blades!
  const filterRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.0345, 0.0025, 10, 32),
    knurledMetalMat
  );
  filterRim.position.z = -0.084;
  lensBarrel.add(filterRim);

  const frontGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.033, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.32),
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1626,
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      iridescence: 0.9,
      iridescenceIOR: 1.35,
      transparent: true,
      opacity: 0.85,
    })
  );
  frontGlass.rotation.x = -Math.PI / 2;
  frontGlass.position.z = -0.064;
  lensBarrel.add(frontGlass);

  const irisBlades: THREE.Mesh[] = [];
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0x111318,
    roughness: 0.85,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const bladeGeo = new THREE.PlaneGeometry(0.022, 0.015);
  for (let i = 0; i < 8; i++) {
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.z = -0.072;
    lensBarrel.add(blade);
    irisBlades.push(blade);
  }

  // Bayonet Lens Hood (attaches & twists when settings.lensHood is enabled)
  const lensHood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.043, 0.0375, 0.038, 32, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x13151b, roughness: 0.72, side: THREE.DoubleSide })
  );
  lensHood.rotation.x = Math.PI / 2;
  lensHood.position.z = -0.098;
  lensBarrel.add(lensHood);

  // 7. Articulated Photographer Left & Right Hands + Field Watch
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd19a78,
    roughness: 0.62,
    metalness: 0.02,
  });
  const nailMat = new THREE.MeshStandardMaterial({
    color: 0xe6c3b0,
    roughness: 0.38,
    metalness: 0.04,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0x1f242c,
    roughness: 0.92,
    metalness: 0.03,
  });
  const watchDialMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.25,
    metalness: 0.6,
  });

  const { rightHand, leftHand } = buildPhotographerHands(
    skinMat,
    nailMat,
    sleeveMat,
    brushedAlumMat,
    watchDialMat
  );
  bodyGroup.add(rightHand.root);
  bodyGroup.add(leftHand.root);

  return {
    group,
    bodyGroup,
    lensBarrel,
    lensHood,
    speedlightGroup,
    flashLensMat,
    flashLcdTexture,
    flashLcdCtx,
    flashLcdCanvas,
    lastFlashKey: '',
    lcdCanvas,
    lcdCtx,
    lcdTexture,
    topOledCanvas,
    topOledCtx,
    topOledTexture,
    lensBadgeCanvas,
    lensBadgeCtx,
    lensBadgeTexture,
    shutterButton,
    frontDial,
    rearDial,
    isoDialGroup,
    modeDialGroup,
    driveLever,
    afOnButton,
    apertureRingGroup,
    focusRingGroup,
    irisBlades,
    rightHand,
    leftHand,
    textures,
    lastLcdKey: '',
    lastTopOledKey: '',
    lastLensBadgeFocal: null,
    frontDialAngle: 0,
    rearDialAngle: 0,
    isoDialAngle: 0,
    modeDialAngle: 0,
    apertureRingAngle: 0,
    focusRingAngle: 0,
    hoodTwistAngle: 0,
    lensSwapSpin: 0,
    actionType: 'idle',
    actionDir: 1,
    actionTimer: 0,
    actionDuration: 0.55,
    inspectBlend: 0,
  };
}

export function triggerCameraRigAction(
  rig: CameraViewmodelRig,
  action: CameraHandActionType,
  dir = 1
): void {
  rig.actionType = action;
  rig.actionDir = dir >= 0 ? 1 : -1;
  const durations: Record<CameraHandActionType, number> = {
    idle: 0.2,
    shutterClick: 0.24,
    aperture: 0.56,
    shutter: 0.56,
    iso: 0.64,
    focusDist: 0.42,
    focusMode: 0.46,
    lens: 0.78,
    profile: 0.62,
    drive: 0.48,
    hood: 0.62,
    speedlight: 0.58,
    reflector: 0.44,
  };
  rig.actionDuration = durations[action];
  rig.actionTimer = rig.actionDuration;

  // Immediate mechanical wheel steps for incremental dials
  if (action === 'aperture') {
    rig.frontDialAngle += rig.actionDir * 0.45;
  } else if (action === 'shutter') {
    rig.rearDialAngle += rig.actionDir * 0.45;
  } else if (action === 'lens') {
    rig.lensSwapSpin += 0.55;
  }
}

export function disposeCameraViewmodel(rig: CameraViewmodelRig): void {
  for (const tex of rig.textures) {
    tex.dispose();
  }
}

function redrawRearLcd(
  rig: CameraViewmodelRig,
  settings: CameraSettings,
  eyeLocked: boolean,
  eyeDist: number,
  evMeter: number
): void {
  const key = `${settings.lens}|${settings.aperture}|${settings.shutter}|${settings.iso}|${settings.focusMode}|${settings.profile}|${settings.driveMode}|${settings.lensHood}|${settings.speedlight}|${settings.softboxes}|${eyeLocked}|${eyeDist.toFixed(1)}|${evMeter.toFixed(1)}`;
  if (key === rig.lastLcdKey) return;
  rig.lastLcdKey = key;

  const { lcdCtx: ctx, lcdCanvas: c } = rig;
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle camera UI frame
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  // Top strip: Focus Mode + Focal + Profile + Drive
  ctx.fillStyle = eyeLocked ? '#34d399' : '#f59e0b';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(settings.focusMode === 'eye-af' ? 'AF-C EYE' : 'MF', 24, 48);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`${settings.lens}mm`, 210, 48);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(settings.profile.toUpperCase().slice(0, 4), 330, 48);

  ctx.fillStyle = settings.driveMode === 'burst' ? '#fbbf24' : '#94a3b8';
  ctx.fillText(settings.driveMode === 'burst' ? '3X' : '1X', 442, 48);

  // Primary Exposure Row
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`1/${settings.shutter}`, 24, 132);

  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`f/${settings.aperture.toFixed(1)}`, 270, 132);

  // ISO & Distance Row
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 28px monospace';
  ctx.fillText(`ISO ${settings.iso}`, 24, 186);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`DIST ${eyeDist.toFixed(1)}m`, 270, 186);

  // Mini EV Scale Bar (-2 .. 0 .. +2)
  const barX = 24;
  const barY = 216;
  const barW = 464;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, barY, barW, 18);
  for (let i = -2; i <= 2; i++) {
    const tx = barX + barW * 0.5 + (i / 2) * (barW * 0.44);
    ctx.fillStyle = i === 0 ? '#ffffff' : '#64748b';
    ctx.fillRect(tx - 1, barY + 2, 2, 14);
  }
  const evNorm = THREE.MathUtils.clamp(evMeter / 2, -1, 1);
  const needleX = barX + barW * 0.5 + evNorm * (barW * 0.44);
  ctx.fillStyle = Math.abs(evMeter) < 0.45 ? '#34d399' : '#f59e0b';
  ctx.fillRect(needleX - 5, barY - 2, 10, 22);

  // Bottom Accessory Strip
  const tags: string[] = [];
  if (settings.lensHood) tags.push('HOOD');
  if (settings.speedlight !== 'off') tags.push(`FLASH:${settings.speedlight.toUpperCase()}`);
  if (settings.softboxes !== 'off') tags.push(`BOX:${settings.softboxes.toUpperCase()}`);
  if (settings.reflector !== 'off') tags.push(`REFL:${settings.reflector.toUpperCase()}`);

  ctx.fillStyle = tags.length > 0 ? '#a7f3d0' : '#38bdf8';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(
    tags.length > 0 ? tags.join(' · ') : 'RIGHT-CLICK OR [C] RAISE TO EYE',
    24,
    284
  );

  rig.lcdTexture.needsUpdate = true;
}

function redrawTopOled(rig: CameraViewmodelRig, settings: CameraSettings): void {
  const key = `${settings.aperture}|${settings.shutter}|${settings.iso}|${settings.focusMode}`;
  if (key === rig.lastTopOledKey) return;
  rig.lastTopOledKey = key;

  const { topOledCtx: ctx, topOledCanvas: c } = rig;
  ctx.fillStyle = '#04060a';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`f/${settings.aperture.toFixed(1)}  1/${settings.shutter}`, 12, 36);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`ISO ${settings.iso}`, 12, 74);

  ctx.fillStyle = '#34d399';
  ctx.fillText(settings.focusMode === 'eye-af' ? 'AF' : 'MF', 148, 74);

  rig.topOledTexture.needsUpdate = true;
}

function redrawLensBadge(rig: CameraViewmodelRig, lens: LensFocal): void {
  if (rig.lastLensBadgeFocal === lens) return;
  rig.lastLensBadgeFocal = lens;

  const { lensBadgeCtx: ctx, lensBadgeCanvas: c } = rig;
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, c.width - 4, c.height - 4);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxAp = lens === 135 ? '1:1.8' : '1:1.4';
  ctx.fillText(`${lens}mm ${maxAp} PRO`, c.width / 2, c.height / 2);

  rig.lensBadgeTexture.needsUpdate = true;
}

function redrawFlashLcd(rig: CameraViewmodelRig, settings: CameraSettings): void {
  const key = `${settings.speedlight}|${settings.lens}`;
  if (key === rig.lastFlashKey) return;
  rig.lastFlashKey = key;

  const { flashLcdCtx: ctx, flashLcdCanvas: c } = rig;
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(settings.speedlight === 'high' ? 'M 1/1' : 'ETTL', 10, 26);
  ctx.font = '16px monospace';
  ctx.fillText(`${settings.lens}mm`, 10, 52);
  rig.flashLcdTexture.needsUpdate = true;
}

function dampFinger(
  f: FingerJoints,
  px: number,
  py: number,
  pz: number,
  rx: number,
  ry: number,
  rz: number,
  proxX: number,
  distX: number,
  speed: number,
  dt: number
): void {
  f.root.position.x = THREE.MathUtils.damp(f.root.position.x, px, speed, dt);
  f.root.position.y = THREE.MathUtils.damp(f.root.position.y, py, speed, dt);
  f.root.position.z = THREE.MathUtils.damp(f.root.position.z, pz, speed, dt);
  f.root.rotation.x = THREE.MathUtils.damp(f.root.rotation.x, rx, speed, dt);
  f.root.rotation.y = THREE.MathUtils.damp(f.root.rotation.y, ry, speed, dt);
  f.root.rotation.z = THREE.MathUtils.damp(f.root.rotation.z, rz, speed, dt);
  f.proximal.rotation.x = THREE.MathUtils.damp(f.proximal.rotation.x, proxX, speed, dt);
  f.distal.rotation.x = THREE.MathUtils.damp(f.distal.rotation.x, distX, speed, dt);
}

export function updateCameraViewmodel(
  rig: CameraViewmodelRig,
  raiseProgress: number,
  settings: CameraSettings,
  eyeLocked: boolean,
  eyeDist: number,
  walkSpeedNorm: number,
  elapsed: number,
  dt: number,
  shutterPressed: boolean,
  flashPulse = 0,
  evMeter = 0
): void {
  redrawRearLcd(rig, settings, eyeLocked, eyeDist, evMeter);
  redrawTopOled(rig, settings);
  redrawLensBadge(rig, settings.lens);
  if (settings.speedlight !== 'off') {
    redrawFlashLcd(rig, settings);
  }

  // Hide physical 3D camera once raised cleanly to eye so EVF overlay is unobstructed
  rig.group.visible = raiseProgress < 0.84;
  rig.lensHood.visible = settings.lensHood;
  rig.speedlightGroup.visible = settings.speedlight !== 'off';
  rig.flashLensMat.emissiveIntensity = 0.14 + flashPulse * 6.5;

  // Advance action envelope
  if (rig.actionTimer > 0) {
    rig.actionTimer = Math.max(0, rig.actionTimer - dt);
    if (rig.actionTimer === 0) {
      rig.actionType = 'idle';
    }
  }
  const actPhase =
    rig.actionTimer > 0 && rig.actionDuration > 0
      ? 1 - rig.actionTimer / rig.actionDuration
      : 0;
  // Bell curve envelope 0 -> 1 -> 0 during gesture
  const actEnv = rig.actionTimer > 0 ? Math.sin(actPhase * Math.PI) : 0;
  const strokeOsc =
    rig.actionTimer > 0 ? Math.sin(actPhase * Math.PI * 2.0) * rig.actionDir : 0;

  // Lens physical length & left-hand barrel support position by mounted focal length
  const lensLengthScale: Record<LensFocal, number> = {
    35: 0.76,
    50: 0.98,
    85: 1.34,
    135: 1.88,
  };
  const targetLen = lensLengthScale[settings.lens];
  rig.lensBarrel.scale.z = THREE.MathUtils.damp(rig.lensBarrel.scale.z, targetLen, 10, dt);
  rig.lensSwapSpin = THREE.MathUtils.damp(rig.lensSwapSpin, 0, 8, dt);
  rig.lensBarrel.rotation.z = rig.lensSwapSpin;

  // Physical Mechanical Dial Targets
  const isoIdx = Math.max(0, ISO_STOPS.indexOf(settings.iso as (typeof ISO_STOPS)[number]));
  const targetIsoAngle = -(isoIdx / 8) * Math.PI * 2;
  rig.isoDialAngle = THREE.MathUtils.damp(rig.isoDialAngle, targetIsoAngle, 14, dt);
  rig.isoDialGroup.rotation.y = rig.isoDialAngle;

  const profIdx = Math.max(0, PICTURE_PROFILES.findIndex((p) => p.id === settings.profile));
  const targetModeAngle = -(profIdx / 6) * Math.PI * 2;
  rig.modeDialAngle = THREE.MathUtils.damp(rig.modeDialAngle, targetModeAngle, 14, dt);
  rig.modeDialGroup.rotation.y = rig.modeDialAngle;

  rig.driveLever.rotation.y = THREE.MathUtils.damp(
    rig.driveLever.rotation.y,
    settings.driveMode === 'burst' ? -0.45 : 0.25,
    16,
    dt
  );

  rig.frontDial.rotation.y = THREE.MathUtils.damp(
    rig.frontDial.rotation.y,
    rig.frontDialAngle,
    16,
    dt
  );
  rig.rearDial.rotation.z = THREE.MathUtils.damp(
    rig.rearDial.rotation.z,
    rig.rearDialAngle,
    16,
    dt
  );

  // Aperture Ring angle + Live Internal 8-Blade Optical Iris Opening!
  const apIdx = Math.max(
    0,
    APERTURE_STOPS.indexOf(settings.aperture as (typeof APERTURE_STOPS)[number])
  );
  const apNorm = apIdx / (APERTURE_STOPS.length - 1); // 0 = f/1.4 wide open, 1 = f/16 stopped down
  rig.apertureRingAngle = THREE.MathUtils.damp(
    rig.apertureRingAngle,
    (apNorm - 0.15) * 1.4,
    14,
    dt
  );
  rig.apertureRingGroup.rotation.z = rig.apertureRingAngle;

  const irisRadius = THREE.MathUtils.lerp(0.029, 0.0115, apNorm);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + apNorm * 0.38;
    const blade = rig.irisBlades[i];
    blade.position.x = Math.cos(a) * irisRadius;
    blade.position.y = Math.sin(a) * irisRadius;
    blade.rotation.z = a + Math.PI / 2 + apNorm * 0.22;
  }

  // Focus Ring rotation maps active focus distance (0.8m -> 12m)
  const activeDist =
    settings.focusMode === 'eye-af' ? eyeDist : settings.manualFocusDist;
  const focusNorm = THREE.MathUtils.clamp((activeDist - 0.8) / 11.2, 0, 1);
  rig.focusRingAngle = THREE.MathUtils.damp(rig.focusRingAngle, focusNorm * 2.2, 12, dt);
  rig.focusRingGroup.rotation.z = rig.focusRingAngle;

  // Hood twist settle
  rig.hoodTwistAngle = THREE.MathUtils.damp(
    rig.hoodTwistAngle,
    settings.lensHood ? 0 : -0.65,
    14,
    dt
  );
  rig.lensHood.rotation.y = rig.hoodTwistAngle;

  // Shutter button & AF-ON physical depression
  const pressShutter = shutterPressed || (rig.actionType === 'shutterClick' && actEnv > 0.2);
  rig.shutterButton.position.y = THREE.MathUtils.damp(
    rig.shutterButton.position.y,
    pressShutter ? 0.0472 : 0.05,
    26,
    dt
  );
  rig.afOnButton.position.z = THREE.MathUtils.damp(
    rig.afOnButton.position.z,
    rig.actionType === 'focusMode' && actEnv > 0.25 ? 0.0205 : 0.0225,
    24,
    dt
  );

  // ---- ARTICULATED HAND ANIMATIONS ----
  const isTopInspect =
    rig.actionTimer > 0 &&
    (rig.actionType === 'iso' ||
      rig.actionType === 'profile' ||
      rig.actionType === 'drive' ||
      rig.actionType === 'shutter' ||
      rig.actionType === 'aperture' ||
      rig.actionType === 'focusMode' ||
      rig.actionType === 'focusDist' ||
      rig.actionType === 'lens' ||
      rig.actionType === 'hood' ||
      rig.actionType === 'speedlight');
  rig.inspectBlend = THREE.MathUtils.damp(rig.inspectBlend, isTopInspect ? 1 : 0, 10, dt);

  const breathe = Math.sin(elapsed * 2.1) * 0.015;
  const speed = 15;

  // Right Hand base position & gesture targets
  const rh = rig.rightHand;
  let rHandPosX = rh.basePos.x;
  let rHandPosY = rh.basePos.y;
  let rHandPosZ = rh.basePos.z;
  let rHandRotX = rh.baseRot.x;
  let rHandRotY = rh.baseRot.y;

  // Neutral right fingers
  let rIdxPos = rh.index.basePos;
  let rIdxRot = rh.index.baseRot;
  let rIdxProx = -0.35;
  let rIdxDist = -0.58;

  let rThPos = rh.thumb.basePos;
  let rThRot = rh.thumb.baseRot;
  let rThProx = -0.15;
  let rThDist = -0.25;

  if (rig.actionType === 'shutterClick' || pressShutter) {
    const press = Math.max(actEnv, pressShutter ? 1 : 0);
    rIdxProx = THREE.MathUtils.lerp(-0.35, -0.56, press);
    rIdxDist = THREE.MathUtils.lerp(-0.58, -0.82, press);
  } else if (rig.actionType === 'shutter') {
    // Right thumb reaches up onto Rear Command Dial and flicks it
    rThPos = new THREE.Vector3(-0.014, 0.048, 0.014);
    rThRot = new THREE.Euler(-0.2 + strokeOsc * 0.35, 0.4, 0.15);
    rThProx = -0.28 + strokeOsc * 0.25;
    rThDist = -0.45;
  } else if (rig.actionType === 'iso') {
    // Right thumb & index pinch and turn the Top ISO Dial!
    rHandPosX += -0.016 * actEnv;
    rHandPosY += 0.022 * actEnv;
    rHandPosZ += -0.008 * actEnv;
    rHandRotX += -0.18 * actEnv;

    rIdxPos = new THREE.Vector3(-0.02, 0.056, -0.012);
    rIdxRot = new THREE.Euler(-0.65, 0.4 + strokeOsc * 0.28, 0.12);
    rIdxProx = -0.45;
    rIdxDist = -0.75;

    rThPos = new THREE.Vector3(-0.02, 0.05, 0.014);
    rThRot = new THREE.Euler(-0.35, 0.65 - strokeOsc * 0.28, 0.2);
    rThProx = -0.3;
    rThDist = -0.45;
  } else if (rig.actionType === 'focusMode') {
    // Right thumb slides inward and presses AF-ON button
    rThPos = new THREE.Vector3(-0.032, 0.038, 0.015);
    rThRot = new THREE.Euler(-0.1, 0.85, 0.12);
    rThProx = -0.38 - actEnv * 0.18;
    rThDist = -0.42;
  } else if (rig.actionType === 'aperture') {
    // Right index finger also rolls Front Command Dial in coordination with left hand
    rIdxPos = new THREE.Vector3(-0.006, 0.042, -0.026);
    rIdxRot = new THREE.Euler(-0.65 + strokeOsc * 0.28, 0.25, 0.1);
    rIdxProx = -0.52;
    rIdxDist = -0.72;
  }

  rh.root.position.x = THREE.MathUtils.damp(rh.root.position.x, rHandPosX, speed, dt);
  rh.root.position.y = THREE.MathUtils.damp(rh.root.position.y, rHandPosY, speed, dt);
  rh.root.position.z = THREE.MathUtils.damp(rh.root.position.z, rHandPosZ, speed, dt);
  rh.root.rotation.x = THREE.MathUtils.damp(rh.root.rotation.x, rHandRotX + breathe, speed, dt);
  rh.root.rotation.y = THREE.MathUtils.damp(rh.root.rotation.y, rHandRotY, speed, dt);

  dampFinger(
    rh.index,
    rIdxPos.x,
    rIdxPos.y,
    rIdxPos.z,
    rIdxRot.x,
    rIdxRot.y,
    rIdxRot.z,
    rIdxProx,
    rIdxDist,
    18,
    dt
  );
  dampFinger(
    rh.thumb,
    rThPos.x,
    rThPos.y,
    rThPos.z,
    rThRot.x,
    rThRot.y,
    rThRot.z,
    rThProx,
    rThDist,
    18,
    dt
  );

  // Left Hand base position tracks lens barrel length!
  const lh = rig.leftHand;
  const barrelSupportZ = -0.028 - 0.045 * targetLen;
  let lHandPosX = lh.basePos.x;
  let lHandPosY = lh.basePos.y;
  let lHandPosZ = barrelSupportZ;
  let lHandRotX = lh.baseRot.x;
  let lHandRotY = lh.baseRot.y;
  let lHandRotZ = lh.baseRot.z;

  let lThProx = 0.25;
  let lThDist = 0.3;
  let lIdxProx = 0.55;
  let lIdxDist = 0.72;
  let lMidProx = 0.58;
  let lMidDist = 0.78;

  if (rig.actionType === 'focusDist') {
    // Left hand rotates wrist/fingers around ribbed Focus Ring
    lHandRotZ += strokeOsc * 0.28;
    lThProx = 0.32 + strokeOsc * 0.22;
    lIdxProx = 0.65 - strokeOsc * 0.2;
    lMidProx = 0.68 - strokeOsc * 0.18;
  } else if (rig.actionType === 'aperture') {
    // Left hand slides back slightly to the Aperture Ring at lens base and turns it
    lHandPosZ = THREE.MathUtils.lerp(barrelSupportZ, -0.044, actEnv);
    lHandRotZ += strokeOsc * 0.32;
    lThProx = 0.42;
    lIdxProx = 0.72;
  } else if (rig.actionType === 'lens') {
    // Left hand grips barrel and twists to swap & mount new prime lens
    lHandPosY += -0.012 * actEnv;
    lHandRotZ += Math.sin(actPhase * Math.PI * 2) * 0.42;
    lIdxProx = 0.72;
    lMidProx = 0.76;
  } else if (rig.actionType === 'hood') {
    // Left hand reaches forward to bayonet front & twists lens hood
    lHandPosZ = THREE.MathUtils.lerp(barrelSupportZ, -0.028 - 0.095 * targetLen, actEnv);
    lHandPosY += 0.016 * actEnv;
    lHandRotZ += strokeOsc * 0.4;
  } else if (rig.actionType === 'profile' || rig.actionType === 'drive') {
    // Left hand lifts gracefully to the top-left Mode/Film dial and twists it!
    lHandPosX = THREE.MathUtils.lerp(lh.basePos.x, -0.068, actEnv);
    lHandPosY = THREE.MathUtils.lerp(lh.basePos.y, 0.056, actEnv);
    lHandPosZ = THREE.MathUtils.lerp(barrelSupportZ, 0.008, actEnv);
    lHandRotX = THREE.MathUtils.lerp(lh.baseRot.x, -0.22, actEnv);
    lHandRotY = THREE.MathUtils.lerp(lh.baseRot.y, -0.55, actEnv);
    lHandRotZ = THREE.MathUtils.lerp(lh.baseRot.z, -0.35 + strokeOsc * 0.32, actEnv);
    lThProx = 0.45;
    lIdxProx = 0.78;
  } else if (rig.actionType === 'speedlight') {
    // Left hand rises to adjust hotshoe Speedlight unit
    lHandPosX = THREE.MathUtils.lerp(lh.basePos.x, -0.042, actEnv);
    lHandPosY = THREE.MathUtils.lerp(lh.basePos.y, 0.115, actEnv);
    lHandPosZ = THREE.MathUtils.lerp(barrelSupportZ, 0.012, actEnv);
    lHandRotZ = THREE.MathUtils.lerp(lh.baseRot.z, -0.25, actEnv);
  } else if (rig.actionType === 'reflector') {
    // Quick left thumb/index flick gesture
    lHandPosY += 0.02 * actEnv;
    lThProx = 0.1 + actEnv * 0.35;
  }

  lh.root.position.x = THREE.MathUtils.damp(lh.root.position.x, lHandPosX, speed, dt);
  lh.root.position.y = THREE.MathUtils.damp(lh.root.position.y, lHandPosY, speed, dt);
  lh.root.position.z = THREE.MathUtils.damp(lh.root.position.z, lHandPosZ, speed, dt);
  lh.root.rotation.x = THREE.MathUtils.damp(lh.root.rotation.x, lHandRotX + breathe, speed, dt);
  lh.root.rotation.y = THREE.MathUtils.damp(lh.root.rotation.y, lHandRotY, speed, dt);
  lh.root.rotation.z = THREE.MathUtils.damp(lh.root.rotation.z, lHandRotZ, speed, dt);

  dampFinger(
    lh.thumb,
    lh.thumb.basePos.x,
    lh.thumb.basePos.y,
    lh.thumb.basePos.z,
    lh.thumb.baseRot.x,
    lh.thumb.baseRot.y,
    lh.thumb.baseRot.z,
    lThProx,
    lThDist,
    18,
    dt
  );
  dampFinger(
    lh.index,
    lh.index.basePos.x,
    lh.index.basePos.y,
    lh.index.basePos.z,
    lh.index.baseRot.x,
    lh.index.baseRot.y,
    lh.index.baseRot.z,
    lIdxProx,
    lIdxDist,
    18,
    dt
  );
  dampFinger(
    lh.middle,
    lh.middle.basePos.x,
    lh.middle.basePos.y,
    lh.middle.basePos.z,
    lh.middle.baseRot.x,
    lh.middle.baseRot.y,
    lh.middle.baseRot.z,
    lMidProx,
    lMidDist,
    18,
    dt
  );

  // ---- GLOBAL CAMERA VIEWMODEL FRAMING & HANDLING MOTION ----
  const swayAmp = (1 - raiseProgress) * (0.0022 + walkSpeedNorm * 0.0085);
  const bobX = Math.cos(elapsed * (walkSpeedNorm > 0.1 ? 6.5 : 1.7)) * swayAmp;
  const bobY = Math.sin(elapsed * (walkSpeedNorm > 0.1 ? 13.0 : 2.3)) * swayAmp;

  // Positioned cleanly in lower-right foreground so rear LCD, top dials, lens, & both hands are clearly visible!
  const handPosX = 0.092 - 0.028 * rig.inspectBlend;
  const handPosY = -0.108 + 0.018 * rig.inspectBlend;
  const handPosZ = -0.355 + 0.025 * rig.inspectBlend;

  const eyePosX = 0.0;
  const eyePosY = -0.056;
  const eyePosZ = -0.06;

  const t = THREE.MathUtils.smoothstep(raiseProgress, 0, 1);
  rig.group.position.set(
    THREE.MathUtils.lerp(handPosX, eyePosX, t) + bobX,
    THREE.MathUtils.lerp(handPosY, eyePosY, t) + bobY,
    THREE.MathUtils.lerp(handPosZ, eyePosZ, t)
  );

  // Natural wrist cant when held; pitches top dials slightly toward eyes during dial adjustments!
  const basePitch = 0.12 - 0.14 * rig.inspectBlend;
  const baseYaw = -0.22 + 0.06 * rig.inspectBlend;
  const baseRoll = 0.04;

  rig.group.rotation.set(
    THREE.MathUtils.lerp(basePitch, 0.0, t) + bobY * 1.3 + (pressShutter ? -0.015 : 0),
    THREE.MathUtils.lerp(baseYaw, 0.0, t),
    THREE.MathUtils.lerp(baseRoll, 0.0, t) + bobX * 1.1
  );
}
