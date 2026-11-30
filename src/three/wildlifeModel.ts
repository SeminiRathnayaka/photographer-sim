import * as THREE from 'three';
import { PoseId } from '../types/photography';
import { POSE_MAP } from './poseLibrary';

export interface WildlifeRig {
  kind: 'lion' | 'stag';
  group: THREE.Group;
  body: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  eyeTarget: THREE.Object3D;
  headTopTarget: THREE.Object3D;
  hipTarget: THREE.Object3D;
  tail: THREE.Group;
  flLeg: THREE.Group;
  frLeg: THREE.Group;
  blLeg: THREE.Group;
  brLeg: THREE.Group;
  maneOrAntlerGroup: THREE.Group;
}

function buildAnimalEye(irisColor: number): THREE.Group {
  const g = new THREE.Group();
  const sclera = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xf5ecd8, roughness: 0.2 })
  );
  g.add(sclera);

  const iris = new THREE.Mesh(
    new THREE.CircleGeometry(0.014, 16),
    new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.25 })
  );
  iris.position.z = 0.019;
  g.add(iris);

  const pupil = new THREE.Mesh(
    new THREE.CircleGeometry(0.007, 14),
    new THREE.MeshBasicMaterial({ color: 0x070709 })
  );
  pupil.position.z = 0.0205;
  g.add(pupil);

  const cornea = new THREE.Mesh(
    new THREE.SphereGeometry(0.023, 14, 10),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.2,
    })
  );
  g.add(cornea);
  return g;
}

export function buildLionModel(shadowTexture: THREE.Texture): WildlifeRig {
  const root = new THREE.Group();

  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9964f,
    roughness: 0.82,
    sheen: 0.45,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0xf2cf8d),
  });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xdec08c, roughness: 0.86 });
  const maneMat = new THREE.MeshPhysicalMaterial({
    color: 0x4f2c14,
    roughness: 0.9,
    sheen: 0.35,
    sheenColor: new THREE.Color(0x87542c),
  });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1f1512, roughness: 0.35 });

  // Grounded radial contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.4),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Body group (center at y=0.72)
  const body = new THREE.Group();
  body.position.y = 0.72;
  root.add(body);

  const hipTarget = new THREE.Object3D();
  hipTarget.position.set(0, -0.05, 0);
  body.add(hipTarget);

  // Sculpted feline torso via LatheGeometry along Z
  const torsoGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.58),
      new THREE.Vector2(0.22, -0.45),
      new THREE.Vector2(0.2, -0.1),
      new THREE.Vector2(0.25, 0.28),
      new THREE.Vector2(0.28, 0.5),
      new THREE.Vector2(0.0, 0.6),
    ],
    22
  );
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(0.86, 1.04, 1.0);
  const torso = new THREE.Mesh(torsoGeo, furMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Belly undercoat
  const underbelly = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.65, 8, 12), bellyMat);
  underbelly.rotation.x = Math.PI / 2;
  underbelly.position.y = -0.1;
  body.add(underbelly);

  // Neck -> Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.14, 0.48);
  body.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.34, 16), maneMat);
  neckMesh.rotation.x = 0.55;
  neckMesh.position.set(0, 0.08, 0.08);
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.19, 0.22);
  neck.add(head);

  // Sculpted mane ruff (layered radial shaggy rings)
  const maneOrAntlerGroup = new THREE.Group();
  head.add(maneOrAntlerGroup);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.32, 7), maneMat);
    tuft.position.set(Math.cos(ang) * 0.17, Math.sin(ang) * 0.19, -0.02);
    tuft.rotation.z = ang - Math.PI / 2;
    tuft.rotation.x = -0.35;
    tuft.castShadow = true;
    maneOrAntlerGroup.add(tuft);
  }
  const maneBack = new THREE.Mesh(new THREE.SphereGeometry(0.27, 18, 16), maneMat);
  maneBack.scale.set(0.95, 1.1, 0.9);
  maneBack.position.set(0, 0.02, -0.06);
  maneBack.castShadow = true;
  maneOrAntlerGroup.add(maneBack);

  // Lion skull & muzzle
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.165, 20, 16), furMat);
  skull.scale.set(0.96, 0.94, 1.05);
  skull.position.set(0, 0.02, 0.05);
  skull.castShadow = true;
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 0.18), bellyMat);
  muzzle.position.set(0, -0.03, 0.18);
  muzzle.castShadow = true;
  head.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), noseMat);
  nose.scale.set(1.2, 0.8, 0.9);
  nose.position.set(0, 0.005, 0.27);
  head.add(nose);

  // Eyes (amber)
  const lEye = buildAnimalEye(0xd97706);
  lEye.position.set(-0.072, 0.05, 0.175);
  lEye.rotation.y = -0.22;
  head.add(lEye);

  const rEye = buildAnimalEye(0xd97706);
  rEye.position.set(0.072, 0.05, 0.175);
  rEye.rotation.y = 0.22;
  head.add(rEye);

  // Rounded ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), furMat);
    ear.scale.set(0.8, 1.1, 0.5);
    ear.position.set(s * 0.135, 0.14, 0.04);
    head.add(ear);
  });

  const eyeTarget = new THREE.Object3D();
  eyeTarget.position.set(0, 0.05, 0.19);
  head.add(eyeTarget);

  const headTopTarget = new THREE.Object3D();
  headTopTarget.position.set(0, 0.28, 0.02);
  head.add(headTopTarget);

  // Tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.08, -0.56);
  body.add(tail);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -0.18, -0.24),
    new THREE.Vector3(0.04, -0.35, -0.45),
    new THREE.Vector3(0.02, -0.24, -0.62),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 12, 0.024, 8, false), furMat);
  tail.add(tailMesh);
  const tuftEnd = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), maneMat);
  tuftEnd.scale.set(0.8, 0.8, 1.4);
  tuftEnd.position.set(0.02, -0.24, -0.64);
  tail.add(tuftEnd);

  // 4 Articulated Legs
  const buildLeg = (x: number, z: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.05, z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.062, 0.36, 12), furMat);
    upper.position.y = -0.18;
    upper.castShadow = true;
    leg.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.34, 12), furMat);
    lower.position.y = -0.49;
    lower.castShadow = true;
    leg.add(lower);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 8), bellyMat);
    paw.scale.set(1, 0.55, 1.3);
    paw.position.set(0, -0.65, 0.03);
    leg.add(paw);
    body.add(leg);
    return leg;
  };

  const flLeg = buildLeg(-0.16, 0.36);
  const frLeg = buildLeg(0.16, 0.36);
  const blLeg = buildLeg(-0.16, -0.4);
  const brLeg = buildLeg(0.16, -0.4);

  return {
    kind: 'lion',
    group: root,
    body,
    neck,
    head,
    eyeTarget,
    headTopTarget,
    hipTarget,
    tail,
    flLeg,
    frLeg,
    blLeg,
    brLeg,
    maneOrAntlerGroup,
  };
}

export function buildStagModel(shadowTexture: THREE.Texture): WildlifeRig {
  const root = new THREE.Group();

  const coatMat = new THREE.MeshPhysicalMaterial({
    color: 0x6e5644,
    roughness: 0.84,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xc8b5a4),
  });
  const neckManeMat = new THREE.MeshStandardMaterial({ color: 0x3b2e26, roughness: 0.9 });
  const rumpMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.85 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd9cdb8, roughness: 0.55 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.4 });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 1.3),
    new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const body = new THREE.Group();
  body.position.y = 0.96;
  root.add(body);

  const hipTarget = new THREE.Object3D();
  body.add(hipTarget);

  const torsoGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.64),
      new THREE.Vector2(0.24, -0.48),
      new THREE.Vector2(0.23, 0.0),
      new THREE.Vector2(0.27, 0.44),
      new THREE.Vector2(0.0, 0.62),
    ],
    20
  );
  torsoGeo.rotateX(Math.PI / 2);
  torsoGeo.scale(0.82, 1.05, 1.0);
  const torso = new THREE.Mesh(torsoGeo, coatMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Neck -> Head
  const neck = new THREE.Group();
  neck.position.set(0, 0.14, 0.46);
  body.add(neck);

  const neckGeo = new THREE.CylinderGeometry(0.11, 0.19, 0.52, 16);
  const neckMesh = new THREE.Mesh(neckGeo, neckManeMat);
  neckMesh.position.set(0, 0.22, 0.1);
  neckMesh.rotation.x = 0.42;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.44, 0.22);
  neck.add(head);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), coatMat);
  cranium.scale.set(0.82, 0.92, 1.15);
  cranium.castShadow = true;
  head.add(cranium);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.2, 12), coatMat);
  snout.rotation.x = Math.PI / 2 + 0.15;
  snout.position.set(0, -0.04, 0.14);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), hoofMat);
  nose.position.set(0, -0.06, 0.24);
  head.add(nose);

  const lEye = buildAnimalEye(0x2b1d12);
  lEye.position.set(-0.07, 0.03, 0.08);
  lEye.rotation.y = -0.45;
  head.add(lEye);

  const rEye = buildAnimalEye(0x2b1d12);
  rEye.position.set(0.07, 0.03, 0.08);
  rEye.rotation.y = 0.45;
  head.add(rEye);

  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 8), coatMat);
    ear.position.set(s * 0.11, 0.09, -0.02);
    ear.rotation.z = -s * 0.65;
    ear.rotation.x = -0.2;
    head.add(ear);
  });

  // Sculpted 10-point Antler Crown (TubeGeometry)
  const maneOrAntlerGroup = new THREE.Group();
  maneOrAntlerGroup.position.set(0, 0.08, -0.01);
  head.add(maneOrAntlerGroup);

  [-1, 1].forEach((s) => {
    const mainBeam = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.04, 0, 0),
      new THREE.Vector3(s * 0.14, 0.18, -0.05),
      new THREE.Vector3(s * 0.28, 0.38, -0.14),
      new THREE.Vector3(s * 0.34, 0.56, -0.06),
      new THREE.Vector3(s * 0.26, 0.68, 0.08),
    ]);
    const beamMesh = new THREE.Mesh(new THREE.TubeGeometry(mainBeam, 16, 0.016, 7, false), antlerMat);
    beamMesh.castShadow = true;
    maneOrAntlerGroup.add(beamMesh);

    // Tines branching forward/upward
    const tines: Array<[THREE.Vector3, THREE.Vector3]> = [
      [new THREE.Vector3(s * 0.11, 0.12, -0.03), new THREE.Vector3(s * 0.14, 0.24, 0.14)],
      [new THREE.Vector3(s * 0.22, 0.3, -0.1), new THREE.Vector3(s * 0.26, 0.48, 0.06)],
      [new THREE.Vector3(s * 0.32, 0.48, -0.1), new THREE.Vector3(s * 0.42, 0.64, -0.16)],
    ];
    tines.forEach(([p0, p1]) => {
      const c = new THREE.CatmullRomCurve3([p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(0, 0.02, 0)), p1]);
      const tineMesh = new THREE.Mesh(new THREE.TubeGeometry(c, 8, 0.01, 6, false), antlerMat);
      tineMesh.castShadow = true;
      maneOrAntlerGroup.add(tineMesh);
    });
  });

  const eyeTarget = new THREE.Object3D();
  eyeTarget.position.set(0, 0.03, 0.12);
  head.add(eyeTarget);

  const headTopTarget = new THREE.Object3D();
  headTopTarget.position.set(0, 0.72, 0);
  head.add(headTopTarget);

  // Short white tail
  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -0.62);
  body.add(tail);
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 8), rumpMat);
  tailMesh.rotation.x = -2.4;
  tail.add(tailMesh);

  // Slender deer legs
  const buildLeg = (x: number, z: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, -0.05, z);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.04, 0.46, 10), coatMat);
    upper.position.y = -0.23;
    upper.castShadow = true;
    leg.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.026, 0.44, 10), coatMat);
    lower.position.y = -0.68;
    lower.castShadow = true;
    leg.add(lower);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.06, 10), hoofMat);
    hoof.position.y = -0.9;
    leg.add(hoof);
    body.add(leg);
    return leg;
  };

  const flLeg = buildLeg(-0.15, 0.38);
  const frLeg = buildLeg(0.15, 0.38);
  const blLeg = buildLeg(-0.15, -0.44);
  const brLeg = buildLeg(0.15, -0.44);

  return {
    kind: 'stag',
    group: root,
    body,
    neck,
    head,
    eyeTarget,
    headTopTarget,
    hipTarget,
    tail,
    flLeg,
    frLeg,
    blLeg,
    brLeg,
    maneOrAntlerGroup,
  };
}

const _wildWorld = new THREE.Vector3();
const _toCamWild = new THREE.Vector3();

export function updateWildlifePose(
  rig: WildlifeRig,
  pose: PoseId,
  dt: number,
  elapsed: number,
  cameraWorldPos: THREE.Vector3,
  standAnchor: THREE.Vector3,
  standYaw: number,
  seatAnchor: THREE.Vector3,
  seatYaw: number
): void {
  const lambda = 6.5;
  const breath = Math.sin(elapsed * 1.6);
  const wildScan = Math.sin(elapsed * 0.58) * 0.55 + Math.sin(elapsed * 1.07 + 1.4) * 0.45;
  const pawShift = Math.cos(elapsed * 0.73) * 0.04;

  const entry = POSE_MAP[pose] ?? POSE_MAP.casual;
  const kin = entry.kin;
  const w = kin.wild ?? {};
  const isSeat = kin.anchor === 'seat';

  const targetAnchor = isSeat ? seatAnchor : standAnchor;
  const yawBias = w.yawOffset ?? kin.yawOffset * 0.65;
  const targetYaw = (isSeat ? seatYaw : standYaw) + yawBias + wildScan * 0.08;

  rig.group.position.x = THREE.MathUtils.damp(rig.group.position.x, targetAnchor.x, lambda, dt);
  rig.group.position.y = THREE.MathUtils.damp(rig.group.position.y, targetAnchor.y, lambda, dt);
  rig.group.position.z = THREE.MathUtils.damp(rig.group.position.z, targetAnchor.z, lambda, dt);

  let yawDiff = targetYaw - rig.group.rotation.y;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  rig.group.rotation.y += yawDiff * (1 - Math.exp(-lambda * dt));

  const baseBodyY = rig.kind === 'lion' ? 0.72 : 0.96;
  const preset =
    w.preset ??
    (isSeat
      ? 'bed'
      : kin.motion === 'walk'
      ? 'walk'
      : kin.motion === 'runway' || kin.motion === 'spin' || kin.motion === 'hop'
      ? 'trot'
      : 'stand');

  let bodyY = baseBodyY + (w.bodyYOffset ?? 0);
  let neckRotX = w.neckX ?? kin.head.pitch * 0.75;
  let flX = pawShift;
  let frX = -pawShift;
  let blX = -pawShift * 0.5;
  let brX = pawShift * 0.5;

  if (preset === 'bed') {
    bodyY = rig.kind === 'lion' ? 0.34 : 0.46;
    flX = -1.25;
    frX = -1.18;
    blX = 1.15;
    brX = 1.22;
    neckRotX = w.neckX ?? -0.15 + wildScan * 0.04;
  } else if (preset === 'walk') {
    const s = Math.sin(elapsed * 2.5);
    bodyY = baseBodyY + Math.abs(Math.cos(elapsed * 2.5)) * 0.03;
    flX = s * 0.32;
    frX = -s * 0.32;
    blX = -s * 0.32;
    brX = s * 0.32;
  } else if (preset === 'trot') {
    const s = Math.sin(elapsed * 3.8);
    bodyY = baseBodyY + Math.abs(Math.cos(elapsed * 3.8)) * 0.05;
    flX = s * 0.42;
    frX = -s * 0.42;
    blX = -s * 0.42;
    brX = s * 0.42;
  } else if (preset === 'stalk') {
    bodyY = Math.max(rig.kind === 'lion' ? 0.46 : 0.65, baseBodyY + (w.bodyYOffset ?? -0.14));
    neckRotX = w.neckX ?? 0.22 + wildScan * 0.04;
    flX = -0.45;
    frX = 0.22;
    blX = 0.35;
    brX = -0.2;
  } else if (preset === 'alert') {
    bodyY = baseBodyY + (w.bodyYOffset ?? 0.03);
    neckRotX = w.neckX ?? -0.14 + wildScan * 0.03;
    flX = -0.1;
    frX = -0.06;
    blX = 0.1;
    brX = 0.1;
  }

  rig.body.position.y = THREE.MathUtils.damp(rig.body.position.y, bodyY + breath * 0.012, lambda, dt);
  rig.flLeg.rotation.x = THREE.MathUtils.damp(rig.flLeg.rotation.x, flX, lambda, dt);
  rig.frLeg.rotation.x = THREE.MathUtils.damp(rig.frLeg.rotation.x, frX, lambda, dt);
  rig.blLeg.rotation.x = THREE.MathUtils.damp(rig.blLeg.rotation.x, blX, lambda, dt);
  rig.brLeg.rotation.x = THREE.MathUtils.damp(rig.brLeg.rotation.x, brX, lambda, dt);

  rig.tail.rotation.y = Math.sin(elapsed * 2.1) * 0.22 + Math.sin(elapsed * 3.7) * 0.1;

  rig.group.getWorldPosition(_wildWorld);
  _toCamWild.subVectors(cameraWorldPos, _wildWorld);
  const camYaw = Math.atan2(_toCamWild.x, _toCamWild.z);
  let relYaw = camYaw - rig.group.rotation.y;
  while (relYaw > Math.PI) relYaw -= Math.PI * 2;
  while (relYaw < -Math.PI) relYaw += Math.PI * 2;
  const glanceGate = Math.max(0, Math.sin(elapsed * 0.49 + 1.2) - 0.8) / 0.2;
  const scanOffset = glanceGate * 0.35 * Math.sign(Math.cos(elapsed * 0.27));
  const clampedYaw = THREE.MathUtils.clamp((relYaw + scanOffset) * 0.78, -1.15, 1.15);

  rig.neck.rotation.y = THREE.MathUtils.damp(rig.neck.rotation.y, clampedYaw * 0.45, 5, dt);
  rig.neck.rotation.x = THREE.MathUtils.damp(rig.neck.rotation.x, neckRotX, 5, dt);
  rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, clampedYaw * 0.55, 5, dt);
  rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, (w.neckZ ?? kin.head.tiltZ * 0.6) + wildScan * 0.04, 5, dt);
}
