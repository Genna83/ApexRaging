import * as THREE from 'three';
import {
  getAlienEmissiveTexture,
  getAlienSkinTexture,
  getButterflyWingTexture,
  getFurTexture,
  getHieroglyphTexture,
  getIglooBlockTexture,
  getSphinxLimestoneTexture,
  getSphinxNemesTexture,
  getTimberWoodTexture,
} from './biomeTextures';
import { addFlickerPointLight, addGlowHalo, addPulsePointLight } from './lighting';
import { groundedMinY } from './marsBiome';
import { getActiveRoadCircuit, roadElevation, roadSidePoint, terrainHeight } from './road';
import { getPbrMaterialSet, getSolarCellTexture } from './textures';
import { registerAmbientSound } from './types';

export interface WorldPropAnimState {
  butterflies: {
    group: THREE.Group;
    wingL: THREE.Object3D;
    wingR: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    radius: number;
    speed: number;
    phase: number;
  }[];
  flappingBirds: {
    group: THREE.Group;
    wingL: THREE.Object3D;
    wingR: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }[];
  animals: {
    group: THREE.Group;
    head?: THREE.Object3D;
    tail?: THREE.Object3D;
    baseY: number;
    phase: number;
    mode: 'graze' | 'sway' | 'wag' | 'prowl';
  }[];
  swings: { obj: THREE.Object3D; phase: number }[];
  wheels: { wheel: THREE.Object3D; cabs: THREE.Object3D[]; speed: number }[];
  planes: {
    group: THREE.Group;
    baseX: number;
    baseY: number;
    startZ: number;
    endZ: number;
    speed: number;
    phase: number;
  }[];
  trains: {
    cars: THREE.Object3D[];
    side: 1 | -1;
    dist: number;
    zMin: number;
    zMax: number;
    step: number;
    profileY: number[];
    speed: number;
    phase: number;
  }[];
  satellites: {
    group: THREE.Group;
    cx: number;
    cy: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }[];
  monsters: {
    group: THREE.Group;
    legs: THREE.Object3D[];
    tentacles: THREE.Object3D[];
    mandibles: THREE.Object3D[];
    cx: number;
    cz: number;
    radius: number;
    speed: number;
    phase: number;
  }[];
  brazierFlames: THREE.Mesh[];
}

function getAnimState(target: THREE.Group): WorldPropAnimState {
  let state = target.userData.worldPropAnim as WorldPropAnimState | undefined;
  if (!state) {
    state = {
      butterflies: [],
      flappingBirds: [],
      animals: [],
      swings: [],
      wheels: [],
      planes: [],
      trains: [],
      satellites: [],
      monsters: [],
      brazierFlames: [],
    };
    target.userData.worldPropAnim = state;
  }
  return state;
}

function markDynamic(obj: THREE.Object3D) {
  obj.traverse((child) => {
    child.userData.noMerge = true;
  });
}

// ============================================================================
// SCULPTED TEXTURED ANIMALS
// ============================================================================

/** Sculpted Deer Stag (with branching antlers) or Spotted Fawn (cerbiatto). */
export function addDeerOrFawn(
  target: THREE.Group,
  x: number,
  z: number,
  yaw: number,
  kind: 'stag' | 'doe' | 'fawn',
) {
  const scale = kind === 'fawn' ? 0.62 : kind === 'doe' ? 0.92 : 1.1;
  const furTex =
    kind === 'fawn'
      ? getFurTexture('#b87442', 'rgba(130,72,32,0.4)', true)
      : getFurTexture('#8f5932', 'rgba(65,36,18,0.45)', false);
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTex, bumpMap: furTex, bumpScale: 0.04, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.8 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.9 });
  const antlerMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.75 });

  const g = new THREE.Group();
  const baseY = terrainHeight(x, z);
  g.position.set(x, baseY, z);
  g.rotation.y = yaw;
  g.scale.setScalar(scale);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.95, 6, 10), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 1.28, 0);
  g.add(body);

  for (const lx of [-0.26, 0.26]) {
    for (const lz of [-0.46, 0.46]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.055, 1.35, 7), furMat);
      leg.position.set(lx, 0.62, lz);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.14, 6), darkMat);
      hoof.position.set(lx, 0.02, lz);
      g.add(leg, hoof);
    }
  }

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 6), whiteMat);
  tail.rotation.x = -0.85;
  tail.position.set(0, 1.38, 0.72);
  g.add(tail);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.48, -0.58);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.78, 8), furMat);
  neck.position.set(0, 0.34, -0.14);
  neck.rotation.x = 0.35;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7), furMat);
  head.scale.set(0.85, 0.85, 1.35);
  head.position.set(0, 0.74, -0.34);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), darkMat);
  nose.position.set(0, 0.72, -0.62);
  headPivot.add(neck, head, nose);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.26, 5), furMat);
    ear.position.set(side * 0.18, 0.92, -0.2);
    ear.rotation.z = -side * 0.65;
    headPivot.add(ear);

    if (kind === 'stag') {
      const mainBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.72, 6), antlerMat);
      mainBeam.position.set(side * 0.24, 1.18, -0.22);
      mainBeam.rotation.set(-0.22, 0, -side * 0.55);
      const tineA = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.34, 5), antlerMat);
      tineA.position.set(side * 0.42, 1.38, -0.32);
      tineA.rotation.set(0.35, 0, -side * 0.2);
      const tineB = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 5), antlerMat);
      tineB.position.set(side * 0.32, 1.24, -0.36);
      tineB.rotation.set(0.55, 0, -side * 0.4);
      headPivot.add(mainBeam, tineA, tineB);
    }
  }
  g.add(headPivot);
  markDynamic(g);
  target.add(g);
  getAnimState(target).animals.push({ group: g, head: headPivot, baseY, phase: x * 0.13 + z * 0.07, mode: 'graze' });
  registerAmbientSound(target, { kind: 'animal', object: g, maxDist: 75 });
}

/** Sculpted Brown Bear (Forest/Mountain) or Polar Bear (Antarctica). */
export function addBear(target: THREE.Group, x: number, z: number, yaw: number, polar = false) {
  const furTex = polar
    ? getFurTexture('#eef4f7', 'rgba(185,210,225,0.45)')
    : getFurTexture('#523522', 'rgba(32,18,10,0.55)');
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTex, bumpMap: furTex, bumpScale: 0.06, roughness: 0.92 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.5 });

  const g = new THREE.Group();
  const baseY = terrainHeight(x, z);
  g.position.set(x, baseY, z);
  g.rotation.y = yaw;
  g.scale.setScalar(polar ? 1.18 : 1.05);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.15, 7, 12), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 1.25, 0);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), furMat);
  hump.position.set(0, 1.52, -0.42);
  g.add(torso, hump);

  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.58, 0.58]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 1.25, 8), furMat);
      leg.position.set(lx, 0.55, lz);
      g.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.42, -0.95);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), furMat);
  head.position.set(0, 0.08, -0.2);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.34, 8), furMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, -0.02, -0.58);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 6), noseMat);
  nose.position.set(0, 0.01, -0.76);
  headPivot.add(head, snout, nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), furMat);
    ear.position.set(side * 0.3, 0.4, -0.14);
    headPivot.add(ear);
  }
  g.add(headPivot);
  markDynamic(g);
  target.add(g);
  getAnimState(target).animals.push({ group: g, head: headPivot, baseY, phase: x * 0.1 + z * 0.1, mode: 'sway' });
  registerAmbientSound(target, { kind: 'animal', object: g, maxDist: 75 });
}

/** Sculpted Timber Wolf (Forest & Mountain). */
export function addWolf(target: THREE.Group, x: number, z: number, yaw: number) {
  const furTex = getFurTexture('#6e757d', 'rgba(34,38,44,0.55)');
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTex, bumpMap: furTex, bumpScale: 0.05, roughness: 0.9 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.7 });

  const g = new THREE.Group();
  const baseY = terrainHeight(x, z);
  g.position.set(x, baseY, z);
  g.rotation.y = yaw;

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.85, 6, 10), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.92, 0);
  g.add(body);
  for (const lx of [-0.2, 0.2]) {
    for (const lz of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.95, 7), furMat);
      leg.position.set(lx, 0.44, lz);
      g.add(leg);
    }
  }
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.68, 7), furMat);
  tail.rotation.x = -2.2;
  tail.position.set(0, 0.82, 0.75);
  g.add(tail);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.08, -0.52);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7), furMat);
  head.position.set(0, 0.14, -0.15);
  const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 7), furMat);
  muzzle.rotation.x = -Math.PI / 2;
  muzzle.position.set(0, 0.09, -0.45);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), darkMat);
  nose.position.set(0, 0.09, -0.62);
  headPivot.add(head, muzzle, nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), furMat);
    ear.position.set(side * 0.15, 0.38, -0.1);
    headPivot.add(ear);
  }
  g.add(headPivot);
  markDynamic(g);
  target.add(g);
  getAnimState(target).animals.push({ group: g, head: headPivot, tail, baseY, phase: x * 0.17, mode: 'wag' });
  registerAmbientSound(target, { kind: 'animal', object: g, maxDist: 75 });
}

/** Sculpted Desert Camel with curved neck & hump. */
export function addCamel(target: THREE.Group, x: number, z: number, yaw: number) {
  const furTex = getFurTexture('#c89c62', 'rgba(130,86,42,0.45)');
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTex, bumpMap: furTex, bumpScale: 0.06, roughness: 0.92 });
  const saddleMat = new THREE.MeshStandardMaterial({ color: 0xb82e28, roughness: 0.85 });

  const g = new THREE.Group();
  const baseY = terrainHeight(x, z);
  g.position.set(x, baseY, z);
  g.rotation.y = yaw;
  g.scale.setScalar(1.15);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.15, 7, 10), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 1.65, 0);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), furMat);
  hump.scale.set(0.85, 1.18, 1.05);
  hump.position.set(0, 2.25, 0.05);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.45, 0.95), saddleMat);
  blanket.position.set(0, 2.1, 0.05);
  g.add(body, hump, blanket);

  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.55, 0.55]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 1.75, 7), furMat);
      leg.position.set(lx, 0.82, lz);
      g.add(leg);
    }
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.68, -0.78);
  const neckLow = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.85, 8), furMat);
  neckLow.rotation.x = 0.85;
  neckLow.position.set(0, 0.05, -0.35);
  const neckHigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.95, 8), furMat);
  neckHigh.rotation.x = -0.22;
  neckHigh.position.set(0, 0.65, -0.74);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.68), furMat);
  head.position.set(0, 1.12, -1.04);
  headPivot.add(neckLow, neckHigh, head);
  g.add(headPivot);
  markDynamic(g);
  target.add(g);
  getAnimState(target).animals.push({ group: g, head: headPivot, baseY, phase: z * 0.05, mode: 'sway' });
  registerAmbientSound(target, { kind: 'animal', object: g, maxDist: 75 });
}

/** Friendly Dog (wagging tail!) or Cat (swishing curved tail!) for City parks & Forest cabins. */
export function addPet(target: THREE.Group, x: number, z: number, yaw: number, pet: 'dog' | 'cat') {
  const furTex =
    pet === 'dog'
      ? getFurTexture('#c98e4c', 'rgba(120,70,25,0.4)')
      : getFurTexture('#e88b3a', 'rgba(180,82,22,0.5)');
  const furMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: furTex, roughness: 0.88 });
  const scale = pet === 'dog' ? 0.72 : 0.48;

  const g = new THREE.Group();
  const baseY = terrainHeight(x, z);
  g.position.set(x, baseY, z);
  g.rotation.y = yaw;
  g.scale.setScalar(scale);

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.72, 6, 8), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.72, 0);
  g.add(body);
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.72, 6), furMat);
      leg.position.set(lx, 0.34, lz);
      g.add(leg);
    }
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.58, 6), furMat);
  tail.position.set(0, 0.96, 0.56);
  tail.rotation.x = pet === 'cat' ? 0.3 : 0.75;
  g.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.92, -0.48);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 7), furMat);
  head.add(skull);
  if (pet === 'dog') {
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.28), furMat);
    snout.position.set(0, -0.04, -0.26);
    head.add(snout);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), furMat);
      ear.position.set(s * 0.24, 0.02, -0.02);
      head.add(ear);
    }
  } else {
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 4), furMat);
      ear.position.set(s * 0.14, 0.26, 0);
      head.add(ear);
    }
  }
  g.add(head);
  markDynamic(g);
  target.add(g);
  getAnimState(target).animals.push({ group: g, head, tail, baseY, phase: x * 0.23, mode: 'wag' });
  registerAmbientSound(target, { kind: 'animal', object: g, maxDist: 75 });
}

/**
 * Enhanced Bioluminescent 6-Legged Martian Canyon Monster!
 * Head & mandibles face local -Z; updated in animation loop to ALWAYS prowl head-first!
 */
export function addMartianMonster(target: THREE.Group, cx: number, cz: number, radius = 9) {
  const skinTex = getAlienSkinTexture();
  const emissiveTex = getAlienEmissiveTexture();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: skinTex,
    bumpMap: skinTex,
    bumpScale: 0.26,
    emissive: 0x45ffca,
    emissiveMap: emissiveTex,
    emissiveIntensity: 1.4,
    roughness: 0.36,
    metalness: 0.42,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x2a1430,
    roughness: 0.3,
    metalness: 0.55,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x7affea,
    emissive: 0x4dffdb,
    emissiveIntensity: 3.2,
    roughness: 0.1,
  });
  const crestMat = new THREE.MeshStandardMaterial({
    color: 0x42ffaa,
    emissive: 0x20e88a,
    emissiveIntensity: 2.2,
    roughness: 0.25,
  });

  const g = new THREE.Group();
  g.position.set(cx, terrainHeight(cx, cz), cz);

  // Armored segmented thorax
  const carapace = new THREE.Mesh(new THREE.SphereGeometry(1.95, 16, 12), bodyMat);
  carapace.scale.set(1.18, 0.78, 1.45);
  carapace.position.set(0, 2.45, 0);
  g.add(carapace);

  // Segmented glowing rear abdomen (+Z behind thorax)
  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 10), bodyMat);
  abdomen.scale.set(0.95, 0.76, 1.45);
  abdomen.position.set(0, 2.25, 2.75);
  g.add(abdomen);
  const stinger = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.6, 8), crestMat);
  stinger.rotation.x = 0.75;
  stinger.position.set(0, 2.85, 4.45);
  g.add(stinger);

  // 5 Glowing dorsal bio-spines along the back
  for (let s = 0; s < 5; s += 1) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.45 - s * 0.12, 7), crestMat);
    spike.position.set(0, 3.6 - s * 0.08, -1.2 + s * 0.9);
    spike.rotation.x = 0.24;
    g.add(spike);
  }

  // Sculpted armored alien head (-Z front!) + brow crest + 6 glowing eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.22, 12, 10), bodyMat);
  head.scale.set(1.08, 0.85, 1.28);
  head.position.set(0, 2.55, -2.75);
  g.add(head);

  const headPlate = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.4, 6), armorMat);
  headPlate.rotation.x = -Math.PI * 0.35;
  headPlate.position.set(0, 3.25, -2.6);
  g.add(headPlate);

  const eyeOffsets: [number, number, number, number][] = [
    [-0.58, 2.72, -3.72, 0.16],
    [-0.24, 2.78, -3.98, 0.21],
    [0.24, 2.78, -3.98, 0.21],
    [0.58, 2.72, -3.72, 0.16],
    [-0.4, 2.48, -3.86, 0.12],
    [0.4, 2.48, -3.86, 0.12],
  ];
  for (const [ex, ey, ez, er] of eyeOffsets) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 8, 6), eyeMat);
    eye.position.set(ex, ey, ez);
    g.add(eye);
  }
  addGlowHalo(g, 0, 2.7, -3.9, 0x4dffdb, 4.4, 0.62);

  // 2 Articulated pinching mandibles (-Z front)
  const mandibles: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const mPivot = new THREE.Group();
    mPivot.position.set(side * 0.58, 2.15, -3.65);
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 6), armorMat);
    fang.rotation.set(-Math.PI * 0.45, 0, side * 0.32);
    fang.position.set(side * 0.15, -0.1, -0.58);
    mPivot.add(fang);
    g.add(mPivot);
    mandibles.push(mPivot);
  }

  // 2 Swaying glowing feeler tentacles
  const tentacles: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const tPivot = new THREE.Group();
    tPivot.position.set(side * 0.92, 2.65, -2.75);
    const tMesh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.6, 7), crestMat);
    tMesh.rotation.set(-0.62, 0, -side * 0.45);
    tMesh.position.set(side * 0.6, 0.65, -0.95);
    tPivot.add(tMesh);
    g.add(tPivot);
    tentacles.push(tPivot);
  }

  // 6 Articulated spider-like strider legs with glowing knee nodes
  const legs: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    for (const lz of [-1.4, 0.1, 1.6]) {
      const lPivot = new THREE.Group();
      lPivot.position.set(side * 1.5, 2.2, lz);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 2.2, 7), bodyMat);
      upper.rotation.z = side * 0.95;
      upper.position.set(side * 0.9, 0.4, 0);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 6), crestMat);
      knee.position.set(side * 1.82, 0.85, 0);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.08, 3.25, 7), armorMat);
      lower.rotation.z = -side * 0.16;
      lower.position.set(side * 2.02, -0.78, 0);
      lPivot.add(upper, knee, lower);
      g.add(lPivot);
      legs.push(lPivot);
    }
  }

  // Subtle eerie bioluminescent under-glow on Martian sand
  addGlowHalo(g, 0, 1.2, 0, 0x20e88a, 6.2, 0.32);

  markDynamic(g);
  target.add(g);
  getAnimState(target).monsters.push({
    group: g,
    legs,
    tentacles,
    mandibles,
    cx,
    cz,
    radius,
    speed: 0.45,
    phase: cx * 0.11 + cz * 0.07,
  });
}

/** Flock of animated flapping Butterflies fluttering over meadows & jungle clearings! */
export function addButterflies(
  target: THREE.Group,
  cx: number,
  cz: number,
  count: number,
  palette: [string, string][],
) {
  const baseY = terrainHeight(cx, cz);
  const anim = getAnimState(target);
  for (let i = 0; i < count; i += 1) {
    const [primary, trim] = palette[i % palette.length];
    const tex = getButterflyWingTexture(primary, trim);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
    const g = new THREE.Group();
    const wingGeo = new THREE.PlaneGeometry(0.62, 0.62);
    const wingL = new THREE.Group();
    const ml = new THREE.Mesh(wingGeo, mat);
    ml.position.x = -0.31;
    ml.rotation.x = -Math.PI / 2;
    wingL.add(ml);

    const wingR = new THREE.Group();
    const mr = new THREE.Mesh(wingGeo, mat);
    mr.position.x = 0.31;
    mr.scale.x = -1;
    mr.rotation.x = -Math.PI / 2;
    wingR.add(mr);

    g.add(wingL, wingR);
    markDynamic(g);
    target.add(g);
    anim.butterflies.push({
      group: g,
      wingL,
      wingR,
      cx: cx + (i - count / 2) * 2.2,
      cy: baseY + 1.4 + (i % 3) * 0.7,
      cz: cz + ((i * 3) % count) * 1.8 - count,
      radius: 2.8 + (i % 3) * 1.4,
      speed: 1.1 + (i % 4) * 0.22,
      phase: i * 1.35,
    });
  }
}

/** Articulated Bird with real flapping wings soaring overhead (fixed forward flight)! */
export function addFlappingBird(
  target: THREE.Group,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  rz: number,
  color: number,
  scale = 1,
  speed = 0.5,
  phase = 0,
) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.68, side: THREE.DoubleSide });
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  // Cone tip points to -Z (forward nose!)
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.55, 7), mat);
  body.rotation.x = -Math.PI / 2;
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 5), mat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0, 0.92);
  g.add(body, tail);

  const wingL = new THREE.Group();
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.66), mat);
  wl.rotation.x = -Math.PI / 2;
  wl.position.x = -0.9;
  wingL.add(wl);

  const wingR = new THREE.Group();
  const wr = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.66), mat);
  wr.rotation.x = -Math.PI / 2;
  wr.position.x = 0.9;
  wingR.add(wr);

  g.add(wingL, wingR);
  markDynamic(g);
  target.add(g);
  getAnimState(target).flappingBirds.push({ group: g, wingL, wingR, cx, cy, cz, rx, rz, speed, phase });
}

// ============================================================================
// ICONIC LANDMARKS, VEHICLES, PARKS & STRUCTURES
// ============================================================================

/**
 * MONUMENTAL GREAT SPHINX OF GIZA:
 * Clean, iconic horizontal lion proportions with an unobstructed sculpted Pharaoh face,
 * swept trapezoidal Nemes headdress framing the head from behind, outstretched sandstone
 * forelegs & paws, Dream Stele between the paws, and twin temple braziers.
 * Faces local -Z so yaw = Math.atan2(-(roadX - x), -(roadZ - z)) gazes directly at the road.
 */
export function addSphinx(target: THREE.Group, x: number, z: number, yaw: number, scale = 1.15) {
  const limestoneTex = getSphinxLimestoneTexture();
  const nemesTex = getSphinxNemesTexture();
  const hieroTex = getHieroglyphTexture();

  const sphinxRockPbr = getPbrMaterialSet('rock', 3, 3);
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: limestoneTex,
    normalMap: sphinxRockPbr.normalMap,
    roughnessMap: sphinxRockPbr.roughnessMap,
    roughness: 0.88,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0xc29356,
    map: limestoneTex,
    normalMap: sphinxRockPbr.normalMap,
    roughnessMap: sphinxRockPbr.roughnessMap,
    roughness: 0.92,
  });
  const nemesMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b8,
    map: nemesTex,
    bumpMap: nemesTex,
    bumpScale: 0.16,
    metalness: 0.18,
    roughness: 0.68,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe3b144,
    metalness: 0.72,
    roughness: 0.28,
  });
  const lapisMat = new THREE.MeshStandardMaterial({
    color: 0x1a4480,
    metalness: 0.3,
    roughness: 0.45,
  });
  const kohlMat = new THREE.MeshStandardMaterial({
    color: 0x241c14,
    roughness: 0.55,
  });
  const hieroMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hieroTex,
    bumpMap: hieroTex,
    bumpScale: 0.35,
    roughness: 0.84,
  });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffb338,
    emissive: 0xff7b14,
    emissiveIntensity: 3.2,
    roughness: 0.2,
  });

  const g = new THREE.Group();
  g.position.set(x, groundedMinY(x, z, 18 * scale), z);
  g.rotation.y = yaw;
  g.scale.setScalar(scale);

  // 1. Stepped Limestone Sanctuary Plinth (deeply anchored into dunes)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(19.0, 10.0, 42.0), darkStoneMat);
  foundation.position.set(0, -4.6, 0);
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(16.8, 1.1, 39.0), stoneMat);
  terrace.position.set(0, 0.9, 0);
  g.add(foundation, terrace);

  // Low flanking sanctuary walls
  for (const side of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 28.0), hieroMat);
    wall.position.set(side * 7.8, 2.2, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.35, 28.4), darkStoneMat);
    cap.position.set(side * 7.8, 3.1, 0);
    g.add(wall, cap);
  }

  // 2. Long, Low, Majestic Reclining Lion Body (classic Giza horizontal silhouette)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.2, 18.0), stoneMat);
  mainBody.position.set(0, 4.0, 3.0);
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.8, 17.5, 14), stoneMat);
  spine.rotation.x = Math.PI / 2;
  spine.scale.set(1.05, 1.0, 0.72);
  spine.position.set(0, 6.2, 3.0);
  // Broad chest & muscular shoulders
  const chest = new THREE.Mesh(new THREE.BoxGeometry(7.4, 5.8, 6.4), stoneMat);
  chest.position.set(0, 4.6, -5.8);
  const shoulderArch = new THREE.Mesh(new THREE.SphereGeometry(4.0, 14, 10), stoneMat);
  shoulderArch.scale.set(1.02, 0.95, 1.0);
  shoulderArch.position.set(0, 6.8, -5.2);
  g.add(mainBody, spine, chest, shoulderArch);

  // Rear haunches & tucked hind legs
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(3.3, 12, 10), stoneMat);
    haunch.scale.set(0.75, 1.0, 1.35);
    haunch.position.set(side * 3.1, 4.6, 10.6);
    const hindLeg = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.0, 7.6), stoneMat);
    hindLeg.position.set(side * 4.4, 2.4, 8.2);
    g.add(haunch, hindLeg);
  }

  // Carved stone lion tail curving around right flank
  const tail = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.52, 8, 16, Math.PI * 0.65), darkStoneMat);
  tail.rotation.x = Math.PI / 2;
  tail.rotation.z = -0.25;
  tail.position.set(1.6, 2.3, 12.0);
  g.add(tail);

  // 3. Elongated Straight Lion Forelegs & Clean Sandstone Paws (-Z front)
  for (const side of [-1, 1]) {
    const foreleg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 11.2), stoneMat);
    foreleg.position.set(side * 3.4, 2.5, -12.6);
    const forelegTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 10.8, 10), stoneMat);
    forelegTop.rotation.x = Math.PI / 2;
    forelegTop.scale.set(1.0, 0.65, 1.0);
    forelegTop.position.set(side * 3.4, 3.45, -12.6);
    const pawFront = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 2.6), darkStoneMat);
    pawFront.position.set(side * 3.4, 2.35, -18.2);
    g.add(foreleg, forelegTop, pawFront);
  }

  // 4. Dream Stele between the outstretched paws
  const stele = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 0.6), hieroMat);
  stele.position.set(0, 3.2, -14.8);
  const steleTop = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.6, 12, 1, false, 0, Math.PI), hieroMat);
  steleTop.rotation.set(0, Math.PI / 2, Math.PI / 2);
  steleTop.position.set(0, 5.0, -14.8);
  g.add(stele, steleTop);

  // 5. Monumental Neck & Sculpted Pharaoh Head (with completely unobstructed face!)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.9, 3.4, 12), stoneMat);
  neck.position.set(0, 9.2, -6.2);
  g.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 12.2, -6.5);

  // Clean sculpted Pharaoh face protruding forward (-Z)
  const face = new THREE.Mesh(new THREE.SphereGeometry(2.35, 18, 14), stoneMat);
  face.scale.set(0.88, 1.14, 0.96);
  face.position.set(0, 0, -0.55);
  const chin = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.15, 1.5, 12), stoneMat);
  chin.position.set(0, -1.55, -0.95);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.4, 0.9), stoneMat);
  brow.position.set(0, 0.72, -2.25);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.95, 0.52), darkStoneMat);
  nose.rotation.x = 0.16;
  nose.position.set(0, 0.0, -2.65);
  const lips = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.3), darkStoneMat);
  lips.position.set(0, -1.05, -2.42);
  headGroup.add(face, chin, brow, nose, lips);

  // Serene kohl-lined eyes & carved ears
  for (const side of [-1, 1]) {
    const eyeLine = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 0.22), kohlMat);
    eyeLine.position.set(side * 0.8, 0.36, -2.52);
    eyeLine.rotation.y = -side * 0.22;
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.05, 0.65), stoneMat);
    ear.position.set(side * 2.08, 0.0, -0.5);
    headGroup.add(eyeLine, ear);
  }

  // Iconic Nemes Headdress — cleanly positioned BEHIND & AROUND the face (never covering it!)
  const nemesCrown = new THREE.Mesh(new THREE.SphereGeometry(2.55, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), nemesMat);
  nemesCrown.scale.set(1.06, 1.0, 1.15);
  nemesCrown.position.set(0, 0.55, 0.45);
  const nemesBack = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 3.2, 4.6, 12), nemesMat);
  nemesBack.position.set(0, -0.65, 1.35);
  headGroup.add(nemesCrown, nemesBack);

  // Swept trapezoidal Nemes side-flaps framing the face on left & right (angled outward like Giza)
  for (const side of [-1, 1]) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.6, 2.5), nemesMat);
    flap.rotation.set(0.08, -side * 0.22, side * 0.26);
    flap.position.set(side * 2.65, -0.75, 0.05);
    const lappet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.4, 0.85), nemesMat);
    lappet.rotation.x = 0.14;
    lappet.position.set(side * 1.9, -2.9, -1.05);
    headGroup.add(flap, lappet);
  }

  // Rear Nemes braid queue
  const queue = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.4, 3.8, 8), nemesMat);
  queue.rotation.x = -0.3;
  queue.position.set(0, -2.8, 2.9);
  headGroup.add(queue);

  // Thin royal forehead band & Uraeus cobra high on the brow
  const band = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 0.45), goldMat);
  band.position.set(0, 1.55, -2.02);
  const cobra = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.25, 8), goldMat);
  cobra.rotation.x = 0.2;
  cobra.position.set(0, 2.2, -2.18);
  const cobraGem = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lapisMat);
  cobraGem.position.set(0, 2.55, -2.35);
  headGroup.add(band, cobra, cobraGem);

  // Ceremonial Pharaoh beard (slim vertical chin-beard)
  const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.26, 2.2, 8), goldMat);
  beard.rotation.x = 0.12;
  beard.position.set(0, -2.8, -1.85);
  headGroup.add(beard);

  g.add(headGroup);

  // 6. Twin Flaming Temple Braziers flanking the forecourt
  const animState = getAnimState(target);
  for (const side of [-1, 1]) {
    const bx = side * 6.8;
    const bz = -17.5;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.05, 3.2, 8), hieroMat);
    ped.position.set(bx, 3.0, bz);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.7, 0.8, 10), goldMat);
    bowl.position.set(bx, 4.9, bz);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.1, 7), flameMat);
    flame.position.set(bx, 6.1, bz);
    flame.userData.noMerge = true;
    g.add(ped, bowl, flame);
    animState.brazierFlames.push(flame);
    addFlickerPointLight(target, g, bx, 6.6, bz, 0xff942e, 42, 36, 4.8);
  }

  target.add(g);
}

/** Giant Illuminated City Ferris Wheel (36m tall, 16 spokes, 12 colorful glowing gondolas!). */
export function addFerrisWheel(target: THREE.Group, x: number, z: number, yaw: number) {
  const g = new THREE.Group();
  g.position.set(x, groundedMinY(x, z, 12), z);
  g.rotation.y = yaw;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2eaf0, metalness: 0.72, roughness: 0.28 });
  const rimNeon = new THREE.MeshStandardMaterial({
    color: 0x5ce1e6,
    emissive: 0x2cd8e6,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const hubNeon = new THREE.MeshStandardMaterial({
    color: 0xff5a8a,
    emissive: 0xff3b7a,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(22, 8, 16), new THREE.MeshStandardMaterial({ color: 0x26303b, roughness: 0.7 }));
  deck.position.y = -3.4;
  g.add(deck);

  for (const lz of [-3.6, 3.6]) {
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 24, 8), steelMat);
      leg.position.set(side * 5.2, 11, lz);
      leg.rotation.z = side * 0.36;
      g.add(leg);
    }
  }

  const wheel = new THREE.Group();
  wheel.position.set(0, 21.5, 0);
  const rimOuter = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.38, 8, 36), rimNeon);
  const rimInner = new THREE.Mesh(new THREE.TorusGeometry(14.0, 0.28, 8, 28), steelMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 8.2, 14), hubNeon);
  hub.rotation.x = Math.PI / 2;
  wheel.add(rimOuter, rimInner, hub);
  addGlowHalo(wheel, 0, 0, 4.4, 0xff5a8a, 10, 0.72);
  addPulsePointLight(target, g, 0, 21.5, 4.5, 0x5ce1e6, 75, 58, 1.8, 0);

  for (let s = 0; s < 16; s += 1) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 30.8, 5), steelMat);
    spoke.rotation.z = (s / 16) * Math.PI;
    wheel.add(spoke);
  }

  const cabColors = [0xff5a36, 0xffd166, 0x5ce1e6, 0xb388ff, 0x39e58c, 0xff5a8a];
  const cabs: THREE.Object3D[] = [];
  for (let c = 0; c < 12; c += 1) {
    const ang = (c / 12) * Math.PI * 2;
    const cabPivot = new THREE.Group();
    cabPivot.position.set(Math.cos(ang) * 15.2, Math.sin(ang) * 15.2, 0);
    const col = cabColors[c % cabColors.length];
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2.4, 2.6),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.2 }),
    );
    cab.position.y = -1.4;
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(2.28, 0.9, 1.8),
      new THREE.MeshStandardMaterial({ color: 0xfff0b3, emissive: 0xffd86b, emissiveIntensity: 1.8 }),
    );
    win.position.y = -1.1;
    cabPivot.add(cab, win);
    wheel.add(cabPivot);
    cabs.push(cabPivot);
  }
  markDynamic(wheel);
  g.add(wheel);
  target.add(g);
  getAnimState(target).wheels.push({ wheel, cabs, speed: 0.32 });
}

/** Wooden & Cast-Iron Park Bench (grounded cleanly). */
export function addParkBench(target: THREE.Group, x: number, z: number, yaw: number) {
  const woodPbr = getPbrMaterialSet('wood', 2, 2);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    roughnessMap: woodPbr.roughnessMap,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x20262e, metalness: 0.75, roughness: 0.4 });
  const g = new THREE.Group();
  g.position.set(x, terrainHeight(x, z), z);
  g.rotation.y = yaw;

  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.78), woodMat);
  seat.position.set(0, 0.62, 0);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.56, 0.12), woodMat);
  back.position.set(0, 1.05, 0.34);
  back.rotation.x = -0.18;
  g.add(seat, back);
  for (const lx of [-1.15, 1.15]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.72), ironMat);
    leg.position.set(lx, 0.05, 0);
    g.add(leg);
  }
  target.add(g);
}

/** Colorful Playground (slide, animated swinging swing-set, seesaw, benches & lawn pad!). */
export function addPlayground(target: THREE.Group, x: number, z: number, yaw: number) {
  const g = new THREE.Group();
  g.position.set(x, groundedMinY(x, z, 8), z);
  g.rotation.y = yaw;

  const padMat = new THREE.MeshStandardMaterial({ color: 0x4f8c44, roughness: 0.95 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe84a3c, roughness: 0.35 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.35 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x2c82d4, roughness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, metalness: 0.7, roughness: 0.3 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(18, 6, 15), padMat);
  pad.position.y = -2.7;
  g.add(pad);

  const plat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 2.8), blueMat);
  plat.position.set(-4.5, 3.0, -2.5);
  for (const lx of [-5.7, -3.3]) {
    for (const lz of [-3.7, -1.3]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 6), redMat);
      post.position.set(lx, 1.4, lz);
      g.add(post);
    }
  }
  const chute = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 4.8), yellowMat);
  chute.position.set(-4.5, 1.6, 0.8);
  chute.rotation.x = 0.62;
  g.add(plat, chute);

  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.4, 8), redMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(3.5, 4.1, -1.5);
  g.add(topBar);
  for (const sx of [0.4, 6.6]) {
    for (const sz of [-2.8, -0.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 4.6, 6), blueMat);
      leg.position.set(sx, 2.0, sz);
      leg.rotation.x = sz < -1.5 ? 0.26 : -0.26;
      g.add(leg);
    }
  }
  for (let sw = 0; sw < 2; sw += 1) {
    const swPivot = new THREE.Group();
    swPivot.position.set(2.3 + sw * 2.4, 4.05, -1.5);
    const ropeL = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 4), steelMat);
    ropeL.position.set(-0.45, -1.4, 0);
    const ropeR = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 4), steelMat);
    ropeR.position.set(0.45, -1.4, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.45), yellowMat);
    seat.position.set(0, -2.8, 0);
    swPivot.add(ropeL, ropeR, seat);
    markDynamic(swPivot);
    g.add(swPivot);
    getAnimState(target).swings.push({ obj: swPivot, phase: sw * 1.9 + x * 0.1 });
  }

  const pivot = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 4), redMat);
  pivot.position.set(0, 0.5, 4.0);
  const plank = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.16, 0.55), yellowMat);
  plank.position.set(0, 1.0, 4.0);
  plank.rotation.z = 0.16;
  g.add(pivot, plank);

  target.add(g);
}

/** Carved Snow-Brick Igloo with arched tunnel & warm glowing hearth lantern! */
export function addIgloo(target: THREE.Group, x: number, z: number, yaw: number) {
  const igTex = getIglooBlockTexture();
  const snowPbr = getPbrMaterialSet('snow', 2, 2);
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: igTex,
    normalMap: snowPbr.normalMap,
    roughnessMap: snowPbr.roughnessMap,
    roughness: 0.68,
  });
  const warmMat = new THREE.MeshStandardMaterial({
    color: 0xffd278,
    emissive: 0xff9f38,
    emissiveIntensity: 2.2,
    roughness: 0.3,
  });

  const g = new THREE.Group();
  g.position.set(x, groundedMinY(x, z, 5), z);
  g.rotation.y = yaw;

  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 4.4, 14), blockMat);
  base.position.y = -1.9;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), blockMat);
  dome.position.y = 0.2;
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 3.2, 10, 1, false, 0, Math.PI), blockMat);
  tunnel.rotation.set(0, Math.PI / 2, Math.PI / 2);
  tunnel.position.set(0, 0.2, 4.4);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.2, 10), warmMat);
  glow.position.set(0, 0.95, 5.82);

  g.add(base, dome, tunnel, glow);
  addGlowHalo(g, 0, 1.2, 6.2, 0xffaa44, 5.2, 0.65, target);
  target.add(g);
}

/** Animated Express Passenger Train gliding smoothly along hillside rails & sleek viaduct supports! */
export function addExpressTrain(
  target: THREE.Group,
  side: 1 | -1,
  dist: number,
  zMin: number,
  zMax: number,
  liveryColor = 0xd93829,
) {
  const activeCircuit = getActiveRoadCircuit();
  if (activeCircuit) {
    side = activeCircuit.outerSide;
  }
  const trainMetalPbr = getPbrMaterialSet('metal_clean', 2, 2);
  const trainWoodPbr = getPbrMaterialSet('wood', 1, 2);
  const trainRockPbr = getPbrMaterialSet('rock', 2, 2);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xd0dce6,
    map: trainMetalPbr.map,
    normalMap: trainMetalPbr.normalMap,
    roughnessMap: trainMetalPbr.roughnessMap,
    metalness: 0.75,
    roughness: 0.28,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0x7c5c42,
    map: trainWoodPbr.map,
    normalMap: trainWoodPbr.normalMap,
    roughnessMap: trainWoodPbr.roughnessMap,
    roughness: 0.9,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x8e867c,
    map: trainRockPbr.map,
    normalMap: trainRockPbr.normalMap,
    roughnessMap: trainRockPbr.roughnessMap,
    roughness: 0.96,
  });
  const pierMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ae,
    map: trainMetalPbr.map,
    normalMap: trainMetalPbr.normalMap,
    roughnessMap: trainMetalPbr.roughnessMap,
    metalness: 0.35,
    roughness: 0.6,
  });

  // Sample & smooth the hillside elevation profile along the curved roadside track
  const step = 6;
  const sampleCount = Math.max(2, Math.floor((zMax - zMin) / step) + 1);
  const groundY: number[] = new Array(sampleCount);
  const profileY: number[] = new Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    const z = zMin + i * step;
    const pt = roadSidePoint(z, side, dist);
    const g = terrainHeight(pt.x, pt.z);
    groundY[i] = g;
    profileY[i] = g + 0.32;
  }
  for (let pass = 0; pass < 5; pass += 1) {
    const next = profileY.slice();
    for (let i = 1; i < sampleCount - 1; i += 1) {
      const avg = (profileY[i - 1] + profileY[i] * 2 + profileY[i + 1]) * 0.25;
      next[i] = Math.max(groundY[i] + 0.28, avg);
    }
    for (let i = 1; i < sampleCount - 1; i += 1) profileY[i] = next[i];
  }

  const segCount = sampleCount - 1;
  const ballastMeshes = new THREE.InstancedMesh(new THREE.BoxGeometry(3.8, 0.38, step + 0.6), ballastMat, segCount);
  const railsL = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.18, step + 0.5), railMat, segCount);
  const railsR = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.18, step + 0.5), railMat, segCount);
  const sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.14, 0.42), sleeperMat, segCount * 2);

  // Count elevated segments that need sleek viaduct girders & piers
  const bridgeSegs: number[] = [];
  const pierSegs: number[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const clear = (profileY[i] + profileY[i + 1]) * 0.5 - (groundY[i] + groundY[i + 1]) * 0.5;
    if (clear > 0.65) bridgeSegs.push(i);
    if (clear > 0.95 && i % 4 === 0) pierSegs.push(i);
  }

  const dummy = new THREE.Object3D();
  for (let i = 0; i < segCount; i += 1) {
    const zA = zMin + i * step;
    const zB = zA + step;
    const zMid = (zA + zB) * 0.5;
    const pA = roadSidePoint(zA, side, dist);
    const pB = roadSidePoint(zB, side, dist);
    const pMid = roadSidePoint(zMid, side, dist);
    const yA = profileY[i];
    const yB = profileY[i + 1];
    const yMid = (yA + yB) * 0.5;
    const dx = pB.x - pA.x;
    const dz = pB.z - pA.z;
    const horiz = Math.hypot(dx, dz) || step;
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.atan2(yB - yA, horiz);
    const perpX = Math.cos(yaw) * 1.15;
    const perpZ = -Math.sin(yaw) * 1.15;

    dummy.rotation.set(pitch, yaw, 0, 'YXZ');
    dummy.scale.set(1, 1, 1);

    dummy.position.set(pMid.x, yMid - 0.18, pMid.z);
    dummy.updateMatrix();
    ballastMeshes.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pMid.x + perpX, yMid + 0.14, pMid.z + perpZ);
    dummy.updateMatrix();
    railsL.setMatrixAt(i, dummy.matrix);

    dummy.position.set(pMid.x - perpX, yMid + 0.14, pMid.z - perpZ);
    dummy.updateMatrix();
    railsR.setMatrixAt(i, dummy.matrix);

    for (let s = 0; s < 2; s += 1) {
      const f = s === 0 ? 0.25 : 0.75;
      const zs = zA + step * f;
      const ps = roadSidePoint(zs, side, dist);
      const ys = yA + (yB - yA) * f;
      dummy.position.set(ps.x, ys + 0.02, ps.z);
      dummy.updateMatrix();
      sleepers.setMatrixAt(i * 2 + s, dummy.matrix);
    }
  }
  ballastMeshes.instanceMatrix.needsUpdate = true;
  railsL.instanceMatrix.needsUpdate = true;
  railsR.instanceMatrix.needsUpdate = true;
  sleepers.instanceMatrix.needsUpdate = true;
  target.add(ballastMeshes, sleepers, railsL, railsR);

  if (bridgeSegs.length > 0) {
    const girders = new THREE.InstancedMesh(new THREE.BoxGeometry(2.7, 0.48, step + 0.5), pierMat, bridgeSegs.length);
    for (let k = 0; k < bridgeSegs.length; k += 1) {
      const i = bridgeSegs[k];
      const zA = zMin + i * step;
      const zB = zA + step;
      const pA = roadSidePoint(zA, side, dist);
      const pB = roadSidePoint(zB, side, dist);
      const pMid = roadSidePoint((zA + zB) * 0.5, side, dist);
      const yMid = (profileY[i] + profileY[i + 1]) * 0.5;
      const dx = pB.x - pA.x;
      const dz = pB.z - pA.z;
      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(profileY[i + 1] - profileY[i], Math.hypot(dx, dz) || step);
      dummy.rotation.set(pitch, yaw, 0, 'YXZ');
      dummy.scale.set(1, 1, 1);
      dummy.position.set(pMid.x, yMid - 0.42, pMid.z);
      dummy.updateMatrix();
      girders.setMatrixAt(k, dummy.matrix);
    }
    girders.instanceMatrix.needsUpdate = true;
    target.add(girders);
  }

  if (pierSegs.length > 0) {
    const piers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 1, 0.75), pierMat, pierSegs.length);
    const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 0.36, 1.15), pierMat, pierSegs.length);
    for (let k = 0; k < pierSegs.length; k += 1) {
      const i = pierSegs[k];
      const z = zMin + i * step;
      const pt = roadSidePoint(z, side, dist);
      const ptNext = roadSidePoint(z + step, side, dist);
      const yaw = Math.atan2(ptNext.x - pt.x, ptNext.z - pt.z);
      const topY = profileY[i] - 0.6;
      const botY = groundY[i] - 1.5;
      const h = Math.max(1.2, topY - botY);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, h, 1);
      dummy.position.set(pt.x, botY + h * 0.5, pt.z);
      dummy.updateMatrix();
      piers.setMatrixAt(k, dummy.matrix);

      dummy.scale.set(1, 1, 1);
      dummy.position.set(pt.x, topY - 0.1, pt.z);
      dummy.updateMatrix();
      caps.setMatrixAt(k, dummy.matrix);
    }
    piers.instanceMatrix.needsUpdate = true;
    caps.instanceMatrix.needsUpdate = true;
    target.add(piers, caps);
  }

  const bodyMat = new THREE.MeshStandardMaterial({
    color: liveryColor,
    map: trainMetalPbr.map,
    normalMap: trainMetalPbr.normalMap,
    roughnessMap: trainMetalPbr.roughnessMap,
    metalness: 0.45,
    roughness: 0.32,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xeef3f7,
    map: trainMetalPbr.map,
    normalMap: trainMetalPbr.normalMap,
    roughnessMap: trainMetalPbr.roughnessMap,
    metalness: 0.4,
    roughness: 0.34,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3,
    emissive: 0xffc857,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5d6,
    emissiveIntensity: 3.0,
  });

  const cars: THREE.Group[] = [];
  for (let c = 0; c < 4; c += 1) {
    const carGroup = new THREE.Group();
    const car = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 14.2), bodyMat);
    car.position.set(0, 2.0, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 14.0), roofMat);
    roof.position.set(0, 3.7, 0);
    const wins = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.95, 11.8), winMat);
    wins.position.set(0, 2.45, 0);
    carGroup.add(car, roof, wins);
    if (c === 0) {
      const nose = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.2, 4), bodyMat);
      nose.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
      nose.position.set(0, 1.85, -9.0);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), headMat);
      lamp.position.set(0, 1.9, -10.6);
      carGroup.add(nose, lamp);
      addGlowHalo(carGroup, 0, 1.9, -11.1, 0xfff2cc, 5.5, 0.8);
    }
    markDynamic(carGroup);
    target.add(carGroup);
    cars.push(carGroup);
  }
  getAnimState(target).trains.push({
    cars,
    side,
    dist,
    zMin,
    zMax,
    step,
    profileY,
    speed: 28,
    phase: 0,
  });
  if (cars[0]) {
    registerAmbientSound(target, { kind: 'train', object: cars[0], maxDist: 210 });
  }
}

/** Animated Passenger Jet / Bush Airplane cruising high across the sky with white contrails & nav lights! */
export function addAirplane(
  target: THREE.Group,
  baseX: number,
  baseY: number,
  accentColor = 0xe84a3c,
  speed = 46,
  phase = 0,
) {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, metalness: 0.45, roughness: 0.25 });
  const accMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35 });
  const contrailMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });

  const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.15, 15, 10), whiteMat);
  fus.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.6, 10), whiteMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -9.3;
  const wings = new THREE.Mesh(new THREE.BoxGeometry(19, 0.28, 3.2), whiteMat);
  wings.position.set(0, -0.1, -0.6);
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 3.0), accMat);
  tailFin.position.set(0, 2.0, 6.2);
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 1.8), whiteMat);
  tailWing.position.set(0, 0.2, 6.4);
  g.add(fus, nose, wings, tailFin, tailWing);

  // Port (red) and Starboard (green) aviation wingtip strobes
  addGlowHalo(g, -9.6, -0.1, -0.6, 0xff3b30, 3.2, 0.85);
  addGlowHalo(g, 9.6, -0.1, -0.6, 0x39ff88, 3.2, 0.85);

  for (const ex of [-4.2, 4.2]) {
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 2.4, 8), accMat);
    engine.rotation.x = Math.PI / 2;
    engine.position.set(ex, -0.65, -1.2);
    const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.35, 38, 6), contrailMat);
    trail.rotation.x = Math.PI / 2;
    trail.position.set(ex, -0.65, 20);
    g.add(engine, trail);
  }
  markDynamic(g);
  target.add(g);
  getAnimState(target).planes.push({ group: g, baseX, baseY, startZ: 880, endZ: -420, speed, phase });
  registerAmbientSound(target, { kind: 'airplane', object: g, maxDist: 210 });
}

/** Orbiting Gold-Foil Space Satellite with blue solar wings & telemetry dish (Moon & Mars). */
export function addOrbitingSatellite(
  target: THREE.Group,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  rz: number,
  speed = 0.35,
  phase = 0,
) {
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b53a, metalness: 0.88, roughness: 0.24 });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: getSolarCellTexture(), metalness: 0.65, roughness: 0.18, clearcoat: 1 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f8, roughness: 0.35, side: THREE.DoubleSide });

  const g = new THREE.Group();
  const bus = new THREE.Mesh(new THREE.OctahedronGeometry(1.7, 0), goldMat);
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 2.2), solarMat);
  wingL.position.x = -5.2;
  const wingR = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 2.2), solarMat);
  wingR.position.x = 5.2;
  const dish = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.7, 10, 1, true), dishMat);
  dish.position.set(0, -1.8, 0);
  const led = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 6, 6),
    new THREE.MeshStandardMaterial({ color: 0x5ce1e6, emissive: 0x5ce1e6, emissiveIntensity: 3.0 }),
  );
  led.position.set(0, 1.9, 0);
  g.add(bus, wingL, wingR, dish, led);
  addGlowHalo(g, 0, 2.1, 0, 0x5ce1e6, 3.6, 0.85);
  markDynamic(g);
  target.add(g);
  getAnimState(target).satellites.push({ group: g, cx, cy, cz, rx, rz, speed, phase });
}

/** Apollo Astronaut in white EVA suit & gold reflective visor standing beside the Lunar LEM. */
export function addApolloAstronaut(target: THREE.Group, x: number, y: number, z: number, yaw: number) {
  const suitMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.52 });
  const visorMat = new THREE.MeshPhysicalMaterial({ color: 0xe8b53a, metalness: 0.92, roughness: 0.12, clearcoat: 1 });
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  g.scale.setScalar(1.35);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 6, 8), suitMat);
  torso.position.y = 1.15;
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.32), suitMat);
  pack.position.set(0, 1.2, 0.34);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), suitMat);
  helmet.position.y = 1.78;
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), visorMat);
  visor.position.set(0, 1.78, -0.11);
  g.add(torso, pack, helmet, visor);
  for (const sx of [-0.18, 0.18]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.85, 6), suitMat);
    leg.position.set(sx, 0.42, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.65, 6), suitMat);
    arm.position.set(sx * 2.2, 1.2, -0.08);
    arm.rotation.z = sx > 0 ? -0.45 : 0.45;
    g.add(leg, arm);
  }
  target.add(g);
}

// ============================================================================
// UNIFIED LIVE ANIMATION LOOP FOR ALL WORLD PROPS
// ============================================================================
export function updateWorldPropAnimations(environment: THREE.Group, worldTime: number, dt: number) {
  const state = environment.userData.worldPropAnim as WorldPropAnimState | undefined;
  if (!state) return;

  for (const b of state.butterflies) {
    const t = worldTime * b.speed + b.phase;
    const nx = b.cx + Math.sin(t) * b.radius;
    const nz = b.cz + Math.sin(t * 2) * (b.radius * 0.65);
    const ny = b.cy + Math.sin(t * 3.1) * 0.55;
    const vx = Math.cos(t) * b.radius;
    const vz = Math.cos(t * 2) * b.radius * 1.3;
    b.group.position.set(nx, ny, nz);
    // Forward is -Z => atan2(-vx, -vz) aligns -Z with velocity!
    b.group.rotation.y = Math.atan2(-vx, -vz);
    const flap = Math.sin(worldTime * 22 + b.phase) * 0.95;
    b.wingL.rotation.z = flap;
    b.wingR.rotation.z = -flap;
  }

  for (const bird of state.flappingBirds) {
    const a = worldTime * bird.speed + bird.phase;
    const vx = -Math.sin(a) * bird.rx;
    const vz = Math.cos(a) * bird.rz;
    bird.group.position.set(
      bird.cx + Math.cos(a) * bird.rx,
      bird.cy + Math.sin(a * 2) * 1.6,
      bird.cz + Math.sin(a) * bird.rz,
    );
    // Bird nose is -Z => atan2(-vx, -vz) flies HEAD-FIRST along the elliptical tangent!
    bird.group.rotation.y = Math.atan2(-vx, -vz);
    bird.group.rotation.z = 0.22;
    const flap = Math.sin(worldTime * 9.5 + bird.phase) * 0.55;
    bird.wingL.rotation.z = flap;
    bird.wingR.rotation.z = -flap;
  }

  for (const ani of state.animals) {
    if (ani.mode === 'graze' && ani.head) {
      ani.head.rotation.x = -0.35 + Math.sin(worldTime * 1.3 + ani.phase) * 0.42;
    } else if (ani.mode === 'sway') {
      ani.group.rotation.z = Math.sin(worldTime * 1.4 + ani.phase) * 0.05;
      if (ani.head) ani.head.rotation.y = Math.sin(worldTime * 0.9 + ani.phase) * 0.25;
    } else if (ani.mode === 'wag') {
      if (ani.tail) ani.tail.rotation.z = Math.sin(worldTime * 11 + ani.phase) * 0.45;
      if (ani.head) ani.head.rotation.y = Math.sin(worldTime * 1.5 + ani.phase) * 0.22;
    }
  }

  for (const sw of state.swings) {
    sw.obj.rotation.x = Math.sin(worldTime * 2.4 + sw.phase) * 0.48;
  }

  for (const fw of state.wheels) {
    fw.wheel.rotation.z += dt * fw.speed;
    for (const cab of fw.cabs) {
      cab.rotation.z = -fw.wheel.rotation.z;
    }
  }

  for (const pl of state.planes) {
    const span = pl.startZ - pl.endZ;
    const travel = ((worldTime * pl.speed + pl.phase * 120) % span + span) % span;
    pl.group.position.set(
      pl.baseX + Math.sin(worldTime * 0.4 + pl.phase) * 12,
      pl.baseY + Math.cos(worldTime * 0.5 + pl.phase) * 2.5,
      pl.startZ - travel,
    );
  }

  for (const tr of state.trains) {
    const safeMin = tr.zMin + 56;
    const safeMax = tr.zMax - 56;
    const span = safeMax - safeMin;
    const cycle = ((worldTime * tr.speed + tr.phase * 100) % (span * 2) + span * 2) % (span * 2);
    const forward = cycle <= span;
    const rawU = forward ? cycle / span : (cycle - span) / span;
    // Smooth cosine ease at track ends so the train glides & turns gracefully without jerky reversals
    const easedU = 0.5 - 0.5 * Math.cos(Math.PI * rawU);
    const headZ = forward ? safeMax - easedU * span : safeMin + easedU * span;
    const dir = forward ? -1 : 1;

    const sampleY = (z: number) => {
      const f = Math.max(0, Math.min(tr.profileY.length - 1.001, (z - tr.zMin) / tr.step));
      const idx = Math.floor(f);
      const frac = f - idx;
      return tr.profileY[idx] * (1 - frac) + tr.profileY[idx + 1] * frac;
    };

    for (let c = 0; c < tr.cars.length; c += 1) {
      const carZ = headZ - dir * c * 15.2;
      const pt = roadSidePoint(carZ, tr.side, tr.dist);
      const ptBack = roadSidePoint(carZ - dir * 5.2, tr.side, tr.dist);
      const ptFront = roadSidePoint(carZ + dir * 5.2, tr.side, tr.dist);
      const yMid = sampleY(carZ) + 0.16;
      const yBack = sampleY(carZ - dir * 5.2) + 0.16;
      const yFront = sampleY(carZ + dir * 5.2) + 0.16;
      const dx = ptFront.x - ptBack.x;
      const dz = ptFront.z - ptBack.z;
      const horiz = Math.hypot(dx, dz) || 1;
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(yFront - yBack, horiz);
      tr.cars[c].position.set(pt.x, yMid, pt.z);
      tr.cars[c].rotation.set(pitch, yaw, 0, 'YXZ');
    }
  }

  for (const sat of state.satellites) {
    const a = worldTime * sat.speed + sat.phase;
    const vx = -Math.sin(a) * sat.rx;
    const vz = Math.cos(a) * sat.rz;
    sat.group.position.set(
      sat.cx + Math.cos(a) * sat.rx,
      sat.cy + Math.sin(a * 1.6) * 2.4,
      sat.cz + Math.sin(a) * sat.rz,
    );
    sat.group.rotation.y = Math.atan2(-vx, -vz);
    sat.group.rotation.x = Math.sin(worldTime * 0.8 + sat.phase) * 0.15;
  }

  for (const m of state.monsters) {
    const a = worldTime * m.speed + m.phase;
    const nx = m.cx + Math.cos(a) * m.radius;
    const nz = m.cz + Math.sin(a) * m.radius;
    const vx = -Math.sin(a) * m.radius;
    const vz = Math.cos(a) * m.radius;
    m.group.position.set(nx, terrainHeight(nx, nz), nz);
    // Monster head/eyes/mandibles face local -Z => atan2(-vx, -vz) walks HEAD-FIRST!
    m.group.rotation.y = Math.atan2(-vx, -vz);
    for (let i = 0; i < m.legs.length; i += 1) {
      m.legs[i].rotation.x = Math.sin(worldTime * 7.2 + i * 1.45 + m.phase) * 0.34;
    }
    for (let i = 0; i < m.tentacles.length; i += 1) {
      m.tentacles[i].rotation.y = Math.sin(worldTime * 4.5 + i * 2 + m.phase) * 0.45;
    }
    for (let i = 0; i < m.mandibles.length; i += 1) {
      const side = i === 0 ? -1 : 1;
      m.mandibles[i].rotation.y = side * (0.14 + Math.sin(worldTime * 5.2 + m.phase) * 0.18);
    }
  }

  for (let i = 0; i < state.brazierFlames.length; i += 1) {
    const f = state.brazierFlames[i];
    const s = 0.84 + Math.sin(worldTime * 15 + i * 2.3) * 0.22;
    f.scale.set(s, 0.8 + Math.cos(worldTime * 19 + i * 1.7) * 0.32, s);
  }
}

export interface LandmarkZone {
  x: number;
  z: number;
  r: number;
}

/** Picks a roadside point that stays clear of foreground landmark exclusion circles. */
export function pickClearRoadSidePoint(
  z: number,
  side: 1 | -1,
  minDist: number,
  spanDist: number,
  random: () => number,
  zones: LandmarkZone[],
  extraPad = 0,
): { x: number; z: number } {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const candZ = attempt === 0 ? z : z + (random() - 0.5) * 48;
    const candDist = minDist + random() * spanDist + (attempt >= 3 ? 28 : 0);
    const pt = roadSidePoint(candZ, side, candDist);
    let blocked = false;
    for (let i = 0; i < zones.length; i += 1) {
      const zone = zones[i];
      const dx = pt.x - zone.x;
      const dz = pt.z - zone.z;
      const minR = zone.r + extraPad;
      if (dx * dx + dz * dz < minR * minR) {
        blocked = true;
        break;
      }
    }
    if (!blocked) return pt;
  }
  return roadSidePoint(z, side, minDist + spanDist + 36);
}
