import * as THREE from 'three';

export interface WalkerSpec {
  axis: 'x' | 'z';
  min: number;
  max: number;
  fixedCoord: number;
  y?: number;
  speed: number;
  phase: number;
  hasUmbrella?: boolean;
  hasBag?: boolean;
  coatColor?: number;
  pantsColor?: number;
  skinTone?: number;
}

export type NpcActivity =
  | 'walk'
  | 'brisk_walk'
  | 'check_phone'
  | 'sip_coffee'
  | 'browse_shop'
  | 'take_photo'
  | 'chat_gesture'
  | 'stretch_look';

export interface WalkerHandle {
  root: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  umbrella: THREE.Group | null;
  phoneProp: THREE.Group;
  coffeeProp: THREE.Group;
  cameraProp: THREE.Group;
  spec: WalkerSpec;
}

interface WalkerAgentState {
  posAlong: number;
  targetAlong: number;
  laneOffset: number;
  targetLaneOffset: number;
  dir: 1 | -1;
  yaw: number;
  activity: NpcActivity;
  lastActivity: NpcActivity;
  timer: number;
  stridePhase: number;
  speedScale: number;
  rngState: number;
  stepCount: number;
  browseSide: -1 | 1;
}

interface SeatedPatronHandle {
  root: THREE.Group;
  torso: THREE.Group;
  headPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  cup: THREE.Group;
  phone: THREE.Mesh;
  timer: number;
  mode: 'sip' | 'phone' | 'converse' | 'look_around' | 'lean_back';
  lastMode: string;
  rngState: number;
}

export interface CrowdController {
  group: THREE.Group;
  walkers: WalkerHandle[];
  seatedHeads: THREE.Object3D[];
  update: (elapsed: number, isRaining: boolean) => void;
}

const COAT_PALETTE = [
  0x1e293b, // charcoal wool coat
  0x2c3e50, // tailored navy blazer
  0x926239, // camel trench
  0x3f4f3c, // olive field parka
  0x581c2c, // burgundy overcoat
  0x374151, // heather slate hoodie
  0xd6d3d1, // cream ribbed knit
  0x1d4ed8, // cobalt windbreaker
  0x18181b, // matte black leather
  0x7c2d12, // burnt rust jacket
];

const SHIRT_PALETTE = [0xf8fafc, 0x0f172a, 0xe2e8f0, 0xfef3c7, 0x334155, 0x991b1b];
const PANTS_PALETTE = [0x1e293b, 0x0f172a, 0x334155, 0x3f3f46, 0x44403c, 0x273549];
const SKIN_PALETTE = [0xf2c8ad, 0xe4b293, 0xc68e6c, 0x8d5b42, 0xf6d4be, 0xb87e5c];
const HAIR_PALETTE = [0x141316, 0x2b1e16, 0x5c3e2a, 0x8f6b43, 0x4a3728, 0xc08a4c];
const UMBRELLA_PALETTE = [0xe2e8f0, 0x0ea5e9, 0xf43f5e, 0xfbbf24, 0x1e293b, 0x10b981];

function nextAgentRand(stateHolder: { rngState: number }, entropy = 0): number {
  let x = (stateHolder.rngState ^ Math.floor(entropy * 9973)) | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  stateHolder.rngState = x === 0 ? 0x6d2b79f5 : x;
  return ((stateHolder.rngState >>> 0) % 100000) / 100000;
}

function createSculptedNpcTorsoGeo(hasCoatHem: boolean): THREE.LatheGeometry {
  const profile = hasCoatHem
    ? [
        new THREE.Vector2(0.0, -0.31),
        new THREE.Vector2(0.165, -0.3),
        new THREE.Vector2(0.145, -0.14),
        new THREE.Vector2(0.118, 0.02),
        new THREE.Vector2(0.145, 0.17),
        new THREE.Vector2(0.158, 0.255),
        new THREE.Vector2(0.088, 0.29),
        new THREE.Vector2(0.0, 0.295),
      ]
    : [
        new THREE.Vector2(0.0, -0.26),
        new THREE.Vector2(0.132, -0.24),
        new THREE.Vector2(0.118, -0.05),
        new THREE.Vector2(0.146, 0.14),
        new THREE.Vector2(0.158, 0.255),
        new THREE.Vector2(0.088, 0.29),
        new THREE.Vector2(0.0, 0.295),
      ];
  const geo = new THREE.LatheGeometry(profile, 14);
  geo.scale(1.08, 1.0, 0.68);
  return geo;
}

function addVariedHairstyle(
  headPivot: THREE.Group,
  styleIdx: number,
  hairMat: THREE.Material,
  coatHex: number
): void {
  const style = styleIdx % 6;

  // Base hair cap on cranium
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.64),
    hairMat
  );
  cap.scale.set(0.9, 1.06, 0.98);
  cap.position.set(0, 0.095, -0.008);
  cap.rotation.x = -0.22;
  headPivot.add(cap);

  if (style === 0) {
    // Medium shoulder bob framing cheeks + back curtain
    [-1, 1].forEach((side) => {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.13, 4, 8), hairMat);
      lock.position.set(side * 0.082, 0.045, 0.005);
      lock.rotation.z = side * 0.12;
      headPivot.add(lock);
    });
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.098, 0.16, 10), hairMat);
    back.scale.set(0.96, 1, 0.52);
    back.position.set(0, 0.03, -0.058);
    headPivot.add(back);
  } else if (style === 2) {
    // High top-knot bun
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), hairMat);
    bun.position.set(0, 0.188, -0.045);
    headPivot.add(bun);
  } else if (style === 3) {
    // Ribbed knit beanie
    const beanieMat = new THREE.MeshStandardMaterial({
      color: styleIdx % 2 === 0 ? 0x991b1b : coatHex,
      roughness: 0.92,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.109, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      beanieMat
    );
    dome.scale.set(0.92, 1.08, 1.0);
    dome.position.set(0, 0.102, -0.01);
    dome.rotation.x = -0.18;
    headPivot.add(dome);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.016, 6, 16), beanieMat);
    cuff.rotation.x = Math.PI / 2 - 0.16;
    cuff.position.set(0, 0.115, -0.004);
    headPivot.add(cuff);
  } else if (style === 4) {
    // Low ponytail
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.15, 4, 8), hairMat);
    tail.position.set(0, 0.02, -0.095);
    tail.rotation.x = 0.25;
    headPivot.add(tail);
  } else if (style === 5) {
    // Casual baseball cap
    const capMat = new THREE.MeshStandardMaterial({
      color: styleIdx % 2 === 0 ? 0x0f172a : 0x334155,
      roughness: 0.85,
    });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    crown.scale.set(0.92, 0.96, 1.02);
    crown.position.set(0, 0.105, -0.004);
    headPivot.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.092, 0.012, 12, 1, false, -0.9, 1.8), capMat);
    brim.position.set(0, 0.115, 0.068);
    brim.rotation.x = 0.14;
    headPivot.add(brim);
  }
}

function buildProceduralPedestrian(
  spec: WalkerSpec,
  idx: number
): WalkerHandle {
  const root = new THREE.Group();
  const scale = 0.92 + (idx % 6) * 0.028;
  root.scale.setScalar(scale);

  const coatHex = spec.coatColor ?? COAT_PALETTE[idx % COAT_PALETTE.length];
  const shirtHex = SHIRT_PALETTE[(idx * 3 + 1) % SHIRT_PALETTE.length];
  const pantsHex = spec.pantsColor ?? PANTS_PALETTE[(idx + 2) % PANTS_PALETTE.length];
  const skinHex = spec.skinTone ?? SKIN_PALETTE[idx % SKIN_PALETTE.length];
  const hairHex = HAIR_PALETTE[(idx * 5 + 1) % HAIR_PALETTE.length];

  const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.78 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.84 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: idx % 4 === 0 ? 0xe2e8f0 : 0x111317, // Mix of sneakers and dark leather shoes
    roughness: 0.58,
  });

  // Soft grounded contact shadow
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.28, 12),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);

  // Articulated Torso Group (pivots at hip height y = 0.88)
  const torso = new THREE.Group();
  torso.position.y = 0.88;
  root.add(torso);

  const hasLongCoat = idx % 3 !== 1;
  const torsoMesh = new THREE.Mesh(createSculptedNpcTorsoGeo(hasLongCoat), coatMat);
  torsoMesh.position.y = 0.25;
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Inner shirt collar / turtleneck visible at neckline
  const collarShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.09, 10), shirtMat);
  collarShirt.position.set(0, 0.51, 0.014);
  torso.add(collarShirt);

  // Coat lapels or scarf detail
  if (idx % 3 === 0) {
    const scarfMat = new THREE.MeshStandardMaterial({
      color: idx % 2 === 0 ? 0x991b1b : 0xd97706,
      roughness: 0.9,
    });
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.022, 7, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2 + 0.12;
    scarf.position.set(0, 0.53, 0.008);
    torso.add(scarf);
  }

  // Neck + Sculpted Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.555, 0);
  torso.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.075, 10), skinMat);
  neck.position.y = 0.02;
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.098, 14, 12), skinMat);
  head.scale.set(0.88, 1.08, 0.96);
  head.position.set(0, 0.098, 0);
  head.castShadow = true;
  headPivot.add(head);

  // Subtle nose bridge so face silhouette reads cleanly in profile
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.022), skinMat);
  nose.position.set(0, 0.092, 0.092);
  headPivot.add(nose);

  addVariedHairstyle(headPivot, idx, hairMat, coatHex);

  // Backpack or shoulder tote attached to torso
  if (spec.hasBag) {
    const bagMat = new THREE.MeshStandardMaterial({
      color: idx % 3 === 0 ? 0x1e293b : idx % 3 === 1 ? 0x7c2d12 : 0x3f6212,
      roughness: 0.72,
    });
    if (idx % 2 === 0) {
      const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.3, 0.11), bagMat);
      backpack.position.set(0, 0.3, -0.135);
      backpack.castShadow = true;
      torso.add(backpack);
    } else {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.01, 6, 16), bagMat);
      strap.scale.set(0.45, 1.35, 0.85);
      strap.position.set(0.12, 0.25, 0);
      torso.add(strap);
      const tote = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.24), bagMat);
      tote.position.set(0.185, 0.0, 0.03);
      tote.castShadow = true;
      torso.add(tote);
    }
  }

  // Two-Segment Articulated Legs (Thigh -> Knee -> Calf -> Sculpted Shoe)
  const buildLeg = (side: number) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.082, 0.87, 0);

    const thighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.048, 0.42, 10), pantsMat);
    thighMesh.position.y = -0.21;
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.y = -0.42;
    thigh.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.047, 10, 8), pantsMat);
    knee.add(kneeCap);

    const calfMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.034, 0.39, 10), pantsMat);
    calfMesh.position.y = -0.195;
    calfMesh.castShadow = true;
    knee.add(calfMesh);

    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.033, 0.1, 4, 8), shoeMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.0, 1.0, 0.68);
    shoeUpper.position.set(0, -0.415, 0.042);
    knee.add(shoeUpper);

    root.add(thigh);
    return { thigh, knee };
  };
  const lLeg = buildLeg(-1);
  const rLeg = buildLeg(1);

  // Two-Segment Articulated Arms (Upper Arm -> Elbow -> Forearm -> Hand)
  const buildArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.185, 0.47, 0);
    torso.add(arm);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), coatMat);
    arm.add(shoulderCap);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.25, 10), coatMat);
    upperArm.position.y = -0.125;
    upperArm.castShadow = true;
    arm.add(upperArm);

    const forearm = new THREE.Group();
    forearm.position.y = -0.25;
    arm.add(forearm);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), coatMat);
    forearm.add(elbowCap);

    const lowerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.027, 0.23, 10), coatMat);
    lowerArm.position.y = -0.115;
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.029, 8, 8), skinMat);
    hand.scale.set(0.75, 1.15, 0.85);
    hand.position.y = -0.24;
    forearm.add(hand);

    return { arm, forearm };
  };
  const lArm = buildArm(-1);
  const rArm = buildArm(1);

  // Hand Prop 1: Glowing Smartphone (right hand)
  const phoneProp = new THREE.Group();
  phoneProp.position.set(0, -0.25, 0.042);
  const phoneCase = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.088, 0.009),
    new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.35 })
  );
  phoneProp.add(phoneCase);
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.042, 0.078),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
  );
  phoneScreen.position.z = 0.0055;
  phoneProp.add(phoneScreen);
  phoneProp.visible = false;
  rArm.forearm.add(phoneProp);

  // Hand Prop 2: Takeaway Coffee Cup (left hand)
  const coffeeProp = new THREE.Group();
  coffeeProp.position.set(0, -0.24, 0.036);
  const cupBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.025, 0.095, 10),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 })
  );
  coffeeProp.add(cupBody);
  const sleeve = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.029, 0.042, 10),
    new THREE.MeshStandardMaterial({ color: 0x926239, roughness: 0.9 })
  );
  coffeeProp.add(sleeve);
  const cupLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.015, 10),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 })
  );
  cupLid.position.y = 0.052;
  coffeeProp.add(cupLid);
  coffeeProp.visible = false;
  lArm.forearm.add(coffeeProp);

  // Hand Prop 3: Compact Tourist Camera (right hand)
  const cameraProp = new THREE.Group();
  cameraProp.position.set(0, -0.24, 0.048);
  const camBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.058, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.4 })
  );
  cameraProp.add(camBody);
  const camLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.038, 12),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.25 })
  );
  camLens.rotation.x = Math.PI / 2;
  camLens.position.z = 0.028;
  cameraProp.add(camLens);
  cameraProp.visible = false;
  rArm.forearm.add(cameraProp);

  // Optional Rain Umbrella held by right hand
  let umbrella: THREE.Group | null = null;
  if (spec.hasUmbrella !== false) {
    umbrella = new THREE.Group();
    umbrella.position.set(0.02, -0.22, 0.06);
    umbrella.rotation.x = 0.24;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.009, 0.009, 0.88, 6),
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7 })
    );
    shaft.position.y = 0.44;
    umbrella.add(shaft);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.54, 0.2, 12, 1, true),
      new THREE.MeshStandardMaterial({
        color: UMBRELLA_PALETTE[idx % UMBRELLA_PALETTE.length],
        roughness: 0.35,
        side: THREE.DoubleSide,
      })
    );
    canopy.position.y = 0.84;
    umbrella.add(canopy);
    umbrella.visible = false;
    rArm.forearm.add(umbrella);
  }

  return {
    root,
    torso,
    headPivot,
    leftLeg: lLeg.thigh,
    rightLeg: rLeg.thigh,
    leftKnee: lLeg.knee,
    rightKnee: rLeg.knee,
    leftArm: lArm.arm,
    rightArm: rArm.arm,
    leftForearm: lArm.forearm,
    rightForearm: rArm.forearm,
    umbrella,
    phoneProp,
    coffeeProp,
    cameraProp,
    spec,
  };
}

export function createPedestrianCrowd(
  specs: WalkerSpec[],
  seatedSpots: Array<{ x: number; y: number; z: number; rotY: number }> = []
): CrowdController {
  const group = new THREE.Group();
  const walkers = specs.map((spec, i) => {
    const w = buildProceduralPedestrian(spec, i);
    group.add(w.root);
    return w;
  });

  const agents: WalkerAgentState[] = specs.map((spec, idx) => {
    const span = Math.max(1.5, spec.max - spec.min);
    const t = ((spec.phase * 0.37 + idx * 0.21) % 1 + 1) % 1;
    const startAlong = spec.min + t * span;
    const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
    const initialActivities: NpcActivity[] = ['walk', 'brisk_walk', 'check_phone', 'sip_coffee', 'walk'];
    const activity = initialActivities[idx % initialActivities.length];
    return {
      posAlong: startAlong,
      targetAlong: dir === 1 ? spec.max - 0.5 : spec.min + 0.5,
      laneOffset: ((idx % 3) - 1) * 0.22,
      targetLaneOffset: ((idx % 3) - 1) * 0.22,
      dir,
      yaw: spec.axis === 'z' ? (dir === 1 ? 0 : Math.PI) : (dir === 1 ? Math.PI / 2 : -Math.PI / 2),
      activity,
      lastActivity: activity,
      timer: 2.2 + ((idx * 1.9 + spec.phase) % 6.5),
      stridePhase: spec.phase * 3.1,
      speedScale: 0.92 + (idx % 5) * 0.07,
      rngState: (idx + 1) * 2654435761 ^ Math.floor(spec.phase * 10007),
      stepCount: 0,
      browseSide: idx % 2 === 0 ? 1 : -1,
    };
  });

  const seatedHeads: THREE.Object3D[] = [];
  const seatedPatrons: SeatedPatronHandle[] = [];

  seatedSpots.forEach((spot, i) => {
    const patron = new THREE.Group();
    patron.position.set(spot.x, spot.y, spot.z);
    patron.rotation.y = spot.rotY;

    const coatHex = COAT_PALETTE[(i + 3) % COAT_PALETTE.length];
    const coatMat = new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: PANTS_PALETTE[(i + 1) % PANTS_PALETTE.length],
      roughness: 0.84,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: SKIN_PALETTE[i % SKIN_PALETTE.length],
      roughness: 0.62,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: HAIR_PALETTE[(i + 2) % HAIR_PALETTE.length],
      roughness: 0.7,
    });

    const torso = new THREE.Group();
    torso.position.y = 0.52;
    patron.add(torso);

    const torsoMesh = new THREE.Mesh(createSculptedNpcTorsoGeo(false), coatMat);
    torsoMesh.position.y = 0.24;
    torsoMesh.castShadow = true;
    torso.add(torsoMesh);

    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.36), pantsMat);
    thigh.position.set(0, 0.49, 0.14);
    patron.add(thigh);

    const shins = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 0.11), pantsMat);
    shins.position.set(0, 0.25, 0.29);
    patron.add(shins);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.53, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.07, 8), skinMat);
    neck.position.y = 0.02;
    headPivot.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 10), skinMat);
    head.scale.set(0.88, 1.08, 0.96);
    head.position.y = 0.095;
    headPivot.add(head);
    addVariedHairstyle(headPivot, i + 2, hairMat, coatHex);
    torso.add(headPivot);
    seatedHeads.push(headPivot);

    const buildSeatedArm = (side: number) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.175, 0.45, 0);
      torso.add(arm);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.23, 8), coatMat);
      upper.position.y = -0.115;
      arm.add(upper);
      const forearm = new THREE.Group();
      forearm.position.y = -0.23;
      arm.add(forearm);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.026, 0.21, 8), coatMat);
      lower.position.y = -0.105;
      forearm.add(lower);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), skinMat);
      hand.position.y = -0.22;
      forearm.add(hand);
      return { arm, forearm };
    };
    const lArm = buildSeatedArm(-1);
    const rArm = buildSeatedArm(1);

    const cup = new THREE.Group();
    cup.position.set(0, -0.22, 0.03);
    cup.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.022, 0.065, 8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      )
    );
    rArm.forearm.add(cup);

    const phone = new THREE.Mesh(
      new THREE.PlaneGeometry(0.042, 0.075),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    phone.position.set(0, -0.22, 0.036);
    phone.visible = false;
    lArm.forearm.add(phone);

    group.add(patron);
    const modes: SeatedPatronHandle['mode'][] = ['sip', 'phone', 'converse', 'look_around', 'lean_back'];
    seatedPatrons.push({
      root: patron,
      torso,
      headPivot,
      leftArm: lArm.arm,
      rightArm: rArm.arm,
      leftForearm: lArm.forearm,
      rightForearm: rArm.forearm,
      cup,
      phone,
      timer: 2.5 + i * 1.4,
      mode: modes[i % modes.length],
      lastMode: modes[i % modes.length],
      rngState: (i + 7) * 1103515245,
    });
  });

  const pickNextActivity = (
    agent: WalkerAgentState,
    spec: WalkerSpec,
    elapsed: number,
    isRaining: boolean
  ) => {
    agent.stepCount++;
    const span = Math.max(1.5, spec.max - spec.min);
    // Time-of-session evolution shifts crowd mood smoothly across minutes
    const cityPhase = Math.floor(elapsed / 28) % 4;

    const candidates: Array<{ act: NpcActivity; w: number; minT: number; maxT: number }> = isRaining
      ? [
          { act: 'brisk_walk', w: 0.52, minT: 5.0, maxT: 11.0 },
          { act: 'walk', w: 0.28, minT: 4.5, maxT: 9.5 },
          { act: 'check_phone', w: 0.1, minT: 2.4, maxT: 4.2 },
          { act: 'browse_shop', w: 0.1, minT: 2.6, maxT: 4.8 },
        ]
      : [
          { act: 'walk', w: cityPhase === 0 ? 0.34 : 0.24, minT: 4.5, maxT: 10.5 },
          { act: 'brisk_walk', w: cityPhase === 0 ? 0.24 : 0.14, minT: 4.0, maxT: 8.5 },
          { act: 'check_phone', w: cityPhase === 1 ? 0.22 : 0.14, minT: 3.0, maxT: 6.2 },
          { act: 'sip_coffee', w: cityPhase === 1 ? 0.2 : 0.13, minT: 3.2, maxT: 6.5 },
          { act: 'browse_shop', w: cityPhase === 2 ? 0.24 : 0.14, minT: 3.0, maxT: 6.8 },
          { act: 'take_photo', w: cityPhase === 2 ? 0.16 : 0.08, minT: 2.8, maxT: 5.2 },
          { act: 'chat_gesture', w: cityPhase === 3 ? 0.18 : 0.08, minT: 2.8, maxT: 5.5 },
          { act: 'stretch_look', w: 0.06, minT: 2.4, maxT: 4.2 },
        ];

    // Prevent repeating the exact same stationary activity twice in a row
    const filtered = candidates.filter(
      (c) => c.act !== agent.lastActivity || c.act === 'walk' || c.act === 'brisk_walk'
    );
    const totalW = filtered.reduce((acc, c) => acc + c.w, 0);
    let roll = nextAgentRand(agent, elapsed * 17.3) * totalW;
    let chosen = filtered[0];
    for (const c of filtered) {
      roll -= c.w;
      if (roll <= 0) {
        chosen = c;
        break;
      }
    }

    agent.lastActivity = agent.activity;
    agent.activity = chosen.act;
    const durR = nextAgentRand(agent, elapsed * 31.1);
    agent.timer = chosen.minT + durR * (chosen.maxT - chosen.minT);
    agent.speedScale = 0.85 + nextAgentRand(agent, elapsed * 7.9) * 0.35;

    // Pick new non-repeating waypoint and subtle lane drift when moving
    if (chosen.act === 'walk' || chosen.act === 'brisk_walk') {
      const nearStart = agent.posAlong < spec.min + span * 0.22;
      const nearEnd = agent.posAlong > spec.max - span * 0.22;
      if (nearStart) agent.dir = 1;
      else if (nearEnd) agent.dir = -1;
      else if (nextAgentRand(agent, elapsed * 5.7) < 0.28) {
        agent.dir = agent.dir === 1 ? -1 : 1;
      }
      const distFrac = 0.25 + nextAgentRand(agent, elapsed * 13.9) * 0.72;
      agent.targetAlong = THREE.MathUtils.clamp(
        agent.posAlong + agent.dir * span * distFrac,
        spec.min + 0.2,
        spec.max - 0.2
      );
      agent.targetLaneOffset = (nextAgentRand(agent, elapsed * 19.7) - 0.5) * 0.78;
    } else if (chosen.act === 'browse_shop' || chosen.act === 'take_photo') {
      agent.browseSide = nextAgentRand(agent, elapsed * 23.3) > 0.5 ? 1 : -1;
    }
  };

  let prevElapsed = -1;

  const update = (elapsed: number, isRaining: boolean) => {
    const dt =
      prevElapsed < 0 ? 0.016 : THREE.MathUtils.clamp(elapsed - prevElapsed, 0.001, 0.05);
    prevElapsed = elapsed;

    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const a = agents[i];
      const { axis, min, max, fixedCoord, y = 0, speed } = w.spec;

      a.timer -= dt;
      if (a.timer <= 0) {
        pickNextActivity(a, w.spec, elapsed, isRaining);
      }

      const isMoving = a.activity === 'walk' || a.activity === 'brisk_walk';
      const moveSpeed =
        a.activity === 'brisk_walk'
          ? speed * 1.28 * a.speedScale * (isRaining ? 1.15 : 1.0)
          : a.activity === 'walk'
          ? speed * a.speedScale * (isRaining ? 1.1 : 1.0)
          : 0;

      if (isMoving) {
        const diff = a.targetAlong - a.posAlong;
        if (Math.abs(diff) < 0.25) {
          // Arrived at waypoint: transition immediately to a fresh non-walking action
          a.timer = 0;
        } else {
          a.dir = diff >= 0 ? 1 : -1;
          a.posAlong = THREE.MathUtils.clamp(a.posAlong + a.dir * moveSpeed * dt, min, max);
          a.laneOffset = THREE.MathUtils.damp(a.laneOffset, a.targetLaneOffset, 1.8, dt);
          a.stridePhase += moveSpeed * dt * 4.6;
        }
      }

      // Target heading based on activity
      const travelYaw =
        axis === 'z' ? (a.dir === 1 ? 0 : Math.PI) : a.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      let targetYaw = travelYaw;
      if (a.activity === 'browse_shop' || a.activity === 'take_photo') {
        targetYaw = travelYaw + a.browseSide * 1.38;
      }

      let yawDiff = targetYaw - a.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      a.yaw += yawDiff * (1 - Math.exp(-5.5 * dt));

      if (axis === 'z') {
        w.root.position.set(fixedCoord + a.laneOffset, y, a.posAlong);
      } else {
        w.root.position.set(a.posAlong, y, fixedCoord + a.laneOffset);
      }
      w.root.rotation.y = a.yaw;

      // Upper/Lower body articulation driven by current non-repeating activity
      const stride = isMoving ? Math.sin(a.stridePhase) : 0;
      const bounce = isMoving ? Math.abs(Math.cos(a.stridePhase)) * 0.022 : 0;

      let lThighX = stride * 0.44;
      let rThighX = -stride * 0.44;
      let lKneeX = isMoving ? Math.max(0, -stride * 0.62 + 0.08) : 0.03;
      let rKneeX = isMoving ? Math.max(0, stride * 0.62 + 0.08) : 0.03;

      let lArmX = -stride * 0.34;
      let lArmZ = 0.1;
      let lForeX = isMoving ? -0.28 - Math.max(0, stride * 0.25) : -0.18;

      let rArmX = stride * 0.34;
      let rArmZ = -0.1;
      let rForeX = isMoving ? -0.28 - Math.max(0, -stride * 0.25) : -0.18;

      let torsoX = isMoving ? 0.04 : 0.0;
      let torsoY = isMoving ? -stride * 0.06 : 0.0;
      let headY = Math.sin(elapsed * 0.9 + i * 2.1) * 0.14;
      let headX = 0.0;

      if (!isMoving) {
        // Relaxed asymmetrical standing stance when paused
        lThighX = -0.05;
        rThighX = 0.06;
        lKneeX = 0.08;
        rKneeX = 0.02;
      }

      if (a.activity === 'check_phone') {
        rArmX = -0.58;
        rArmZ = -0.18;
        rForeX = -1.18;
        headX = 0.34;
        headY = -0.08 + Math.sin(elapsed * 1.4 + i) * 0.05;
        torsoX = 0.05;
      } else if (a.activity === 'sip_coffee') {
        const sipWave = Math.max(0, Math.sin(elapsed * 1.55 + i));
        lArmX = -0.45 - sipWave * 0.32;
        lArmZ = 0.16;
        lForeX = -1.05 - sipWave * 0.38;
        headX = -0.06 * sipWave;
      } else if (a.activity === 'browse_shop') {
        headY = Math.sin(elapsed * 1.15 + i * 1.7) * 0.32;
        headX = -0.08 + Math.sin(elapsed * 0.75 + i) * 0.06;
        rArmX = -0.22;
        rForeX = -0.82;
      } else if (a.activity === 'take_photo') {
        rArmX = -1.05;
        rArmZ = -0.22;
        rForeX = -1.25;
        lArmX = -0.95;
        lArmZ = 0.22;
        lForeX = -1.22;
        headX = 0.05;
        headY = Math.sin(elapsed * 0.8 + i) * 0.08;
      } else if (a.activity === 'chat_gesture') {
        const g1 = Math.sin(elapsed * 3.1 + i);
        const g2 = Math.cos(elapsed * 2.4 + i * 1.3);
        rArmX = -0.48 + g1 * 0.18;
        rForeX = -0.92 + g2 * 0.25;
        lArmX = -0.32 - g2 * 0.14;
        lForeX = -0.75 + g1 * 0.2;
        headY = Math.sin(elapsed * 1.9 + i) * 0.22;
        headX = Math.sin(elapsed * 2.7 + i) * 0.1;
      } else if (a.activity === 'stretch_look') {
        torsoX = -0.06;
        headY = Math.sin(elapsed * 0.7 + i) * 0.45;
        headX = -0.14;
        rArmX = -0.18;
        rForeX = -0.55;
      }

      // Rain overrides right arm with open umbrella
      if (w.umbrella) {
        w.umbrella.visible = isRaining;
        if (isRaining) {
          rArmX = -1.12;
          rArmZ = -0.1;
          rForeX = -0.38;
          torsoX += 0.06;
        }
      }

      // Context-sensitive handheld props
      w.phoneProp.visible = !isRaining && a.activity === 'check_phone';
      w.coffeeProp.visible = a.activity === 'sip_coffee';
      w.cameraProp.visible = !isRaining && a.activity === 'take_photo';

      w.torso.position.y = 0.88 + bounce;
      w.torso.rotation.x = THREE.MathUtils.damp(w.torso.rotation.x, torsoX, 7, dt);
      w.torso.rotation.y = THREE.MathUtils.damp(w.torso.rotation.y, torsoY, 7, dt);
      w.headPivot.rotation.y = THREE.MathUtils.damp(w.headPivot.rotation.y, headY, 6, dt);
      w.headPivot.rotation.x = THREE.MathUtils.damp(w.headPivot.rotation.x, headX, 6, dt);

      w.leftLeg.rotation.x = THREE.MathUtils.damp(w.leftLeg.rotation.x, lThighX, 10, dt);
      w.rightLeg.rotation.x = THREE.MathUtils.damp(w.rightLeg.rotation.x, rThighX, 10, dt);
      w.leftKnee.rotation.x = THREE.MathUtils.damp(w.leftKnee.rotation.x, lKneeX, 10, dt);
      w.rightKnee.rotation.x = THREE.MathUtils.damp(w.rightKnee.rotation.x, rKneeX, 10, dt);

      w.leftArm.rotation.x = THREE.MathUtils.damp(w.leftArm.rotation.x, lArmX, 8, dt);
      w.leftArm.rotation.z = THREE.MathUtils.damp(w.leftArm.rotation.z, lArmZ, 8, dt);
      w.leftForearm.rotation.x = THREE.MathUtils.damp(w.leftForearm.rotation.x, lForeX, 8, dt);

      w.rightArm.rotation.x = THREE.MathUtils.damp(w.rightArm.rotation.x, rArmX, 8, dt);
      w.rightArm.rotation.z = THREE.MathUtils.damp(w.rightArm.rotation.z, rArmZ, 8, dt);
      w.rightForearm.rotation.x = THREE.MathUtils.damp(w.rightForearm.rotation.x, rForeX, 8, dt);
    }

    // Update seated patrons with independent non-repeating actions
    const modeList: SeatedPatronHandle['mode'][] = [
      'sip',
      'phone',
      'converse',
      'look_around',
      'lean_back',
    ];
    for (let i = 0; i < seatedPatrons.length; i++) {
      const p = seatedPatrons[i];
      p.timer -= dt;
      if (p.timer <= 0) {
        const pool = modeList.filter((m) => m !== p.lastMode);
        const pick = pool[Math.floor(nextAgentRand(p, elapsed * 11.3) * pool.length) % pool.length];
        p.lastMode = p.mode;
        p.mode = pick;
        p.timer = 3.2 + nextAgentRand(p, elapsed * 19.1) * 5.8;
      }

      let tX = 0.04;
      let hY = Math.sin(elapsed * 0.7 + i * 2.1) * 0.2;
      let hX = 0;
      let lArmX = -0.65;
      let lForeX = -0.75;
      let rArmX = -0.65;
      let rForeX = -0.75;

      if (p.mode === 'sip') {
        const lift = Math.max(0, Math.sin(elapsed * 1.4 + i));
        rArmX = -0.7 - lift * 0.35;
        rForeX = -0.9 - lift * 0.45;
        hX = -0.05 * lift;
      } else if (p.mode === 'phone') {
        lArmX = -0.68;
        lForeX = -1.15;
        hX = 0.32;
        hY = 0.1;
      } else if (p.mode === 'converse') {
        const g = Math.sin(elapsed * 2.9 + i);
        lArmX = -0.55 + g * 0.22;
        lForeX = -0.85 - g * 0.22;
        hY = 0.25 + Math.sin(elapsed * 1.8 + i) * 0.18;
        hX = Math.sin(elapsed * 2.5 + i) * 0.08;
        tX = 0.08;
      } else if (p.mode === 'look_around') {
        hY = Math.sin(elapsed * 0.55 + i * 1.9) * 0.48;
        hX = -0.06;
      } else if (p.mode === 'lean_back') {
        tX = -0.12;
        lArmX = -0.35;
        rArmX = -0.38;
        lForeX = -0.5;
        rForeX = -0.55;
      }

      p.phone.visible = p.mode === 'phone';
      p.cup.visible = p.mode !== 'phone';

      p.torso.rotation.x = THREE.MathUtils.damp(p.torso.rotation.x, tX, 5, dt);
      p.headPivot.rotation.y = THREE.MathUtils.damp(p.headPivot.rotation.y, hY, 5, dt);
      p.headPivot.rotation.x = THREE.MathUtils.damp(p.headPivot.rotation.x, hX, 5, dt);
      p.leftArm.rotation.x = THREE.MathUtils.damp(p.leftArm.rotation.x, lArmX, 6, dt);
      p.leftForearm.rotation.x = THREE.MathUtils.damp(p.leftForearm.rotation.x, lForeX, 6, dt);
      p.rightArm.rotation.x = THREE.MathUtils.damp(p.rightArm.rotation.x, rArmX, 6, dt);
      p.rightForearm.rotation.x = THREE.MathUtils.damp(p.rightForearm.rotation.x, rForeX, 6, dt);
    }
  };

  return { group, walkers, seatedHeads, update };
}

export interface VehicleSpec {
  kind: 'taxi' | 'sedan' | 'van' | 'scooter';
  laneZ: number;
  dir: 1 | -1;
  speed: number;
  startX: number;
  minX: number;
  maxX: number;
  bodyColor?: number;
}

export interface TrafficController {
  group: THREE.Group;
  update: (dt: number) => void;
}

function buildVehicleMesh(spec: VehicleSpec): {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  tailMat: THREE.MeshBasicMaterial;
} {
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.85 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.08,
    metalness: 0.2,
    clearcoat: 1.0,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a44 });

  if (spec.kind === 'scooter') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: spec.bodyColor ?? 0xef4444,
      roughness: 0.35,
      metalness: 0.3,
    });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.45, 0.38), bodyMat);
    frame.position.y = 0.52;
    frame.castShadow = true;
    root.add(frame);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.72, 8), bodyMat);
    stem.position.set(0.45, 0.88, 0);
    stem.rotation.z = 0.22;
    root.add(stem);

    const riderJacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
    );
    riderJacket.position.set(-0.08, 1.04, 0);
    riderJacket.rotation.z = -0.18;
    root.add(riderJacket);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 })
    );
    helmet.position.set(0.02, 1.4, 0);
    root.add(helmet);

    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), headMat);
    headlight.position.set(0.55, 0.92, 0);
    root.add(headlight);

    const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.14), tailMat);
    taillight.position.set(-0.74, 0.65, 0);
    root.add(taillight);

    [-0.5, 0.52].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), tireMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.22, 0);
      root.add(w);
      wheels.push(w);
    });
    return { root, wheels, tailMat };
  }

  const isVan = spec.kind === 'van';
  const isTaxi = spec.kind === 'taxi';
  const bodyHex = isTaxi
    ? 0xfacc15
    : isVan
    ? 0xe2e8f0
    : spec.bodyColor ?? 0x1e293b;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyHex,
    roughness: 0.28,
    metalness: 0.45,
    clearcoat: 0.8,
    clearcoatRoughness: 0.18,
  });

  const len = isVan ? 3.85 : 4.25;
  const bodyH = isVan ? 1.15 : 0.62;
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(len, bodyH, 1.72), paintMat);
  chassis.position.y = 0.28 + bodyH / 2;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // Cabin upper structure
  const cabinLen = isVan ? 2.85 : 2.15;
  const cabinH = isVan ? 0.62 : 0.52;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinLen, cabinH, 1.5), glassMat);
  cabin.position.set(isVan ? -0.15 : -0.18, 0.28 + bodyH + cabinH / 2 - 0.04, 0);
  root.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(cabinLen - 0.12, 0.08, 1.46), paintMat);
  roof.position.set(cabin.position.x, 0.28 + bodyH + cabinH - 0.03, 0);
  root.add(roof);

  if (isTaxi) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.15, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    sign.position.set(0.05, roof.position.y + 0.11, 0);
    root.add(sign);
  }

  // Headlights (+X front) & Taillights (-X rear)
  [-0.58, 0.58].forEach((lz) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.26), headMat);
    hl.position.set(len / 2 + 0.01, 0.58, lz);
    root.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.3), tailMat);
    tl.position.set(-len / 2 - 0.01, 0.62, lz);
    root.add(tl);
  });

  // 4 Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14);
  const wheelOffset = len * 0.32;
  [
    [-wheelOffset, -0.82],
    [-wheelOffset, 0.82],
    [wheelOffset, -0.82],
    [wheelOffset, 0.82],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.3, wz);
    root.add(w);
    wheels.push(w);
  });

  return { root, wheels, tailMat };
}

export function createTrafficStream(specs: VehicleSpec[]): TrafficController {
  const group = new THREE.Group();
  const entries = specs.map((spec, idx) => {
    const { root, wheels, tailMat } = buildVehicleMesh(spec);
    root.position.set(spec.startX, 0, spec.laneZ);
    root.rotation.y = spec.dir === 1 ? 0 : Math.PI;
    group.add(root);
    return {
      spec,
      root,
      wheels,
      tailMat,
      rngState: (idx + 3) * 1664525 + 1013904223,
      speedMod: 1.0,
      pauseTimer: 0,
      simTime: idx * 1.7,
    };
  });

  const update = (dt: number) => {
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      e.simTime += dt;

      if (e.pauseTimer > 0) {
        e.pauseTimer = Math.max(0, e.pauseTimer - dt);
        e.tailMat.color.setHex(0xff5566);
        continue;
      }

      // Organic speed variation & subtle braking glow near center crosswalk
      const nearCrosswalk = Math.abs(e.root.position.x) < 4.0;
      const slowWave = 0.82 + 0.22 * Math.sin(e.simTime * 0.43 + i * 2.1);
      const crosswalkFactor = nearCrosswalk ? 0.72 : 1.0;
      const activeSpeed = e.spec.speed * e.speedMod * slowWave * crosswalkFactor;

      e.tailMat.color.setHex(nearCrosswalk || slowWave < 0.75 ? 0xff4b5e : 0xcc1830);

      e.root.position.x += e.spec.dir * activeSpeed * dt;
      if (e.spec.dir === 1 && e.root.position.x > e.spec.maxX) {
        const gap = nextAgentRand(e, e.simTime) * 14;
        e.root.position.x = e.spec.minX - gap;
        e.speedMod = 0.85 + nextAgentRand(e, e.simTime * 3.1) * 0.35;
        e.pauseTimer = nextAgentRand(e, e.simTime * 7.3) < 0.35 ? 1.2 + nextAgentRand(e) * 2.5 : 0;
      } else if (e.spec.dir === -1 && e.root.position.x < e.spec.minX) {
        const gap = nextAgentRand(e, e.simTime) * 14;
        e.root.position.x = e.spec.maxX + gap;
        e.speedMod = 0.85 + nextAgentRand(e, e.simTime * 3.1) * 0.35;
        e.pauseTimer = nextAgentRand(e, e.simTime * 7.3) < 0.35 ? 1.2 + nextAgentRand(e) * 2.5 : 0;
      }
      const spin = activeSpeed * dt * 2.8;
      for (let w = 0; w < e.wheels.length; w++) {
        e.wheels[w].rotation.y -= spin;
      }
    }
  };

  return { group, update };
}

function createVendingMachineTexture(accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 128, 192);

  // Illuminated beverage display window
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 12, 108, 96);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(14, 16, 100, 88);

  const canColors = ['#ef4444', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1', '#ec4899'];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      ctx.fillStyle = canColors[(row * 3 + col) % canColors.length];
      ctx.fillRect(18 + col * 15, 22 + row * 26, 10, 18);
    }
  }

  // Brand stripe & pickup bay
  ctx.fillStyle = accent;
  ctx.fillRect(10, 114, 108, 22);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('DRINKS 24H', 24, 129);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(14, 146, 100, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildVendingMachine(accent = '#ef4444'): THREE.Group {
  const vm = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: accent === '#ef4444' ? 0xdc2626 : 0x0284c7,
    roughness: 0.35,
    metalness: 0.25,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.7), bodyMat);
  body.position.y = 0.925;
  body.castShadow = true;
  vm.add(body);

  const frontTex = createVendingMachineTexture(accent);
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    emissiveMap: frontTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.72,
    roughness: 0.25,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.72), frontMat);
  face.position.set(0, 0.94, 0.355);
  vm.add(face);
  return vm;
}

export function buildParkedBicycle(color = 0x38bdf8): THREE.Group {
  const bike = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.7 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.85 });

  [-0.5, 0.5].forEach((wx) => {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 8, 18), tireMat);
    wheel.position.set(wx, 0.34, 0);
    bike.add(wheel);
  });

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6), frameMat);
  bar.rotation.z = Math.PI / 2 - 0.12;
  bar.position.set(0, 0.62, 0);
  bike.add(bar);

  const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.52, 6), frameMat);
  seatPost.position.set(-0.22, 0.56, 0);
  seatPost.rotation.z = 0.22;
  bike.add(seatPost);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.64, 6), frameMat);
  fork.position.set(0.42, 0.58, 0);
  fork.rotation.z = 0.25;
  bike.add(fork);

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6), tireMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.34, 0.88, 0);
  bike.add(handlebar);

  return bike;
}

export function buildTrafficSignalPole(side: -1 | 1): THREE.Group {
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 10), poleMat);
  pole.position.y = 2.7;
  pole.castShadow = true;
  group.add(pole);

  // Horizontal mast arm toward street center
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.8, 8), poleMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(-side * 1.4, 4.9, 0);
  group.add(arm);

  // Traffic head housing with glowing Red/Amber/Green lamps
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.38, 0.24), boxMat);
  head.position.set(-side * 1.9, 4.9, 0.08);
  group.add(head);

  const lampCols = [0xef4444, 0xf59e0b, 0x22c55e];
  lampCols.forEach((hex, idx) => {
    const active = idx === (side > 0 ? 2 : 0);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.11, 12),
      new THREE.MeshBasicMaterial({ color: active ? hex : 0x1e293b })
    );
    lens.position.set(-side * 1.9 + (idx - 1) * 0.33, 4.9, 0.205);
    group.add(lens);
  });

  // Lower pedestrian walk signal box
  const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 0.22), boxMat);
  pedBox.position.set(-side * 0.15, 2.65, 0);
  group.add(pedBox);

  const pedWalk = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.18),
    new THREE.MeshBasicMaterial({ color: side > 0 ? 0x38bdf8 : 0xf97316 })
  );
  pedWalk.position.set(-side * 0.15, 2.55, 0.115);
  group.add(pedWalk);

  return group;
}

export function buildCurbGuardRail(length = 6.2): THREE.Group {
  const rail = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.65 });
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, length, 8), metalMat);
  topBar.rotation.x = Math.PI / 2;
  topBar.position.y = 0.78;
  rail.add(topBar);

  const midBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, length, 8), metalMat);
  midBar.rotation.x = Math.PI / 2;
  midBar.position.y = 0.44;
  rail.add(midBar);

  const posts = 4;
  for (let i = 0; i < posts; i++) {
    const pz = -length / 2 + (i / (posts - 1)) * length;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.82, 8), metalMat);
    p.position.set(0, 0.41, pz);
    rail.add(p);
  }
  return rail;
}

export function buildSailboat(sailColor = 0xf8fafc): THREE.Group {
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.42, 2.5),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
  );
  hull.position.y = 0.16;
  boat.add(hull);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 2.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6 })
  );
  mast.position.y = 1.55;
  boat.add(mast);

  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(1.25, 0.1);
  sailShape.lineTo(0.05, 2.35);
  sailShape.closePath();
  const sail = new THREE.Mesh(
    new THREE.ShapeGeometry(sailShape),
    new THREE.MeshStandardMaterial({ color: sailColor, roughness: 0.6, side: THREE.DoubleSide })
  );
  sail.rotation.y = Math.PI / 2;
  sail.position.set(0, 0.45, 0.08);
  boat.add(sail);

  return boat;
}
