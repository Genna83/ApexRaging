import * as THREE from 'three';
import {
  getAlpineRockTexture,
  getCabinEmissiveTexture,
  getCabinFacadeTexture,
  getCityTowerEmissiveTexture,
  getCityTowerTexture,
  getCyberBillboardTexture,
  getDeciduousFoliageTexture,
  getDesertSandstoneTexture,
  getHieroglyphTexture,
  getTimberWoodTexture,
} from './biomeTextures';
import { addBox } from './geometry';
import {
  addFlickerPointLight,
  addGlowHalo,
  addPulsePointLight,
  addSkySearchlight,
  addVolumetricSunbeam,
} from './lighting';
import { groundedMinY } from './marsBiome';
import { registerAmbientSound } from './types';
import {
  forkBranchHeading,
  getActiveRoadCircuit,
  roadElevation,
  roadHeading,
  roadPoint,
  roadSidePoint,
  roadSlopePitch,
  terrainHeight,
} from './road';
import {
  getFoliageTexture,
  getPbrMaterialSet,
  makeTextSprite,
} from './textures';
import { ROAD_HALF_WIDTH } from './types';
import {
  addAirplane,
  addBear,
  addButterflies,
  addCamel,
  addDeerOrFawn,
  addExpressTrain,
  addFerrisWheel,
  addFlappingBird,
  addParkBench,
  addPet,
  addPlayground,
  addSphinx,
  addWolf,
  type LandmarkZone,
  pickClearRoadSidePoint,
} from './worldProps';

export interface EarthBiomeAnimated {
  spinZ?: { obj: THREE.Object3D; speed: number }[];
  spinY?: { obj: THREE.Object3D; speed: number }[];
  rockX?: { obj: THREE.Object3D; amp: number; speed: number; phase: number }[];
  smokePlumes?: { meshes: THREE.Mesh[]; phase: number; height: number }[];
  orbiters?: {
    obj: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }[];
  shuttles?: {
    obj: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    spanX: number;
    speed: number;
    phase: number;
    angleY: number;
  }[];
  balloons?: {
    obj: THREE.Object3D;
    baseY: number;
    phase: number;
  }[];
  beacons?: THREE.MeshBasicMaterial[];
  fires?: THREE.Mesh[];
}

function setInst(
  mesh: THREE.InstancedMesh,
  index: number,
  pos: THREE.Vector3,
  rot: THREE.Euler,
  scl: THREE.Vector3,
  dummy: THREE.Object3D,
) {
  dummy.position.copy(pos);
  dummy.rotation.copy(rot);
  dummy.scale.copy(scl);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

// ============================================================================
// 1. BOSCO (FOREST 4.0 — DENSE MIXED WOODLAND & GOLDEN GOD RAYS)
// ============================================================================
export function buildForestBiome(target: THREE.Group, random: () => number) {
  const anim: EarthBiomeAnimated = {
    spinZ: [],
    smokePlumes: [],
    orbiters: [],
    fires: [],
  };

  const barkPbr = getPbrMaterialSet('bark', 1, 2);
  const oakBarkPbr = getPbrMaterialSet('bark_oak', 1, 2);
  const pinePbr = getPbrMaterialSet('pine', 2, 2);
  const junglePbr = getPbrMaterialSet('jungle', 2, 2);
  const rockPbr = getPbrMaterialSet('rock', 2, 2);
  const mtnPbr = getPbrMaterialSet('rock', 4, 4);
  const woodPbr = getPbrMaterialSet('wood', 2, 2);
  const cabinTex = getCabinFacadeTexture();
  const cabinEmissiveTex = getCabinEmissiveTexture();

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- Rich dense evergreen pine forest (340 trees) ---
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: barkPbr.map,
    normalMap: barkPbr.normalMap,
    roughnessMap: barkPbr.roughnessMap,
    roughness: 0.96,
  });
  const oakTrunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: oakBarkPbr.map,
    normalMap: oakBarkPbr.normalMap,
    roughnessMap: oakBarkPbr.roughnessMap,
    roughness: 0.94,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pinePbr.map,
    normalMap: pinePbr.normalMap,
    roughnessMap: pinePbr.roughnessMap,
    roughness: 0.88,
  });
  const treeCount = 340;
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.48, 5.6, 6), trunkMat, treeCount);
  const tiers = [0, 1, 2].map((l) => new THREE.InstancedMesh(new THREE.ConeGeometry(3.0 - l * 0.58, 5.8, 7), leafMat, treeCount));
  const tints = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xd2ffd0),
    new THREE.Color(0xaef0b2),
    new THREE.Color(0xe6db86),
    new THREE.Color(0xc4e6a8),
  ];
  const forestZones: LandmarkZone[] = [
    ...[
      { z: 555, side: -1 as const, dist: 24, r: 18 },
      { z: 420, side: 1 as const, dist: 24, r: 18 },
      { z: 310, side: 1 as const, dist: 26, r: 18 },
      { z: 180, side: -1 as const, dist: 25, r: 18 },
      { z: 485, side: -1 as const, dist: 32, r: 16 },
      { z: 195, side: 1 as const, dist: 34, r: 16 },
      { z: 350, side: 1 as const, dist: 28, r: 22 },
      { z: 595, side: 1 as const, dist: 22, r: 18 },
      { z: 625, side: -1 as const, dist: 22, r: 18 },
      { z: 614, side: -1 as const, dist: 14.5, r: 10 },
      { z: 35, side: 1 as const, dist: 22, r: 22 },
      { z: 530, side: 1 as const, dist: 14, r: 18 },
      { z: 530, side: -1 as const, dist: 14, r: 18 },
      { z: 260, side: 1 as const, dist: 14, r: 16 },
      { z: 260, side: -1 as const, dist: 14, r: 16 },
    ].map((l) => ({ ...roadSidePoint(l.z, l.side, l.dist), r: l.r })),
  ];
  for (let i = 0; i < treeCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -235 + random() * 985;
    const pt = pickClearRoadSidePoint(z, side, 11, 112, random, forestZones, 3);
    const baseY = terrainHeight(pt.x, pt.z);
    const s = 0.65 + random() * 1.35;
    scl.set(s, s, s);
    rot.set(0, 0, 0);
    pos.set(pt.x, baseY + 1.5 * s, pt.z);
    setInst(trunks, i, pos, rot, scl, dummy);
    const tint = tints[Math.floor(random() * tints.length)];
    for (let l = 0; l < 3; l += 1) {
      pos.set(pt.x, baseY + (4.2 + l * 1.8) * s, pt.z);
      rot.set(0, random() * Math.PI, 0);
      setInst(tiers[l], i, pos, rot, scl, dummy);
      tiers[l].setColorAt(i, tint);
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  target.add(trunks);
  tiers.forEach((t) => {
    t.instanceMatrix.needsUpdate = true;
    if (t.instanceColor) t.instanceColor.needsUpdate = true;
    target.add(t);
  });

  // --- 140 Broad-Leaf Deciduous Oak & Autumn Maple Trees for rich silhouette variety ---
  const decMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: junglePbr.map,
    normalMap: junglePbr.normalMap,
    roughnessMap: junglePbr.roughnessMap,
    roughness: 0.86,
  });
  const decCount = 140;
  const decTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.55, 5.4, 7), oakTrunkMat, decCount);
  const decCrownsA = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.2, 1), decMat, decCount);
  const decCrownsB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.3, 1), decMat, decCount);
  const decTints = [
    new THREE.Color(0x9be070),
    new THREE.Color(0xcce870),
    new THREE.Color(0xf2b94c),
    new THREE.Color(0xe88642),
    new THREE.Color(0x7ac96b),
  ];
  for (let i = 0; i < decCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = pickClearRoadSidePoint(z, side, 12, 96, random, forestZones, 3);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.72 + random() * 1.15;
    const tint = decTints[Math.floor(random() * decTints.length)];
    rot.set(0, random() * Math.PI * 2, 0);
    scl.set(s, s, s);
    pos.set(pt.x, by + 2.0 * s, pt.z);
    setInst(decTrunks, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 5.6 * s, pt.z);
    scl.set(s * 1.15, s * 0.9, s * 1.15);
    setInst(decCrownsA, i, pos, rot, scl, dummy);
    decCrownsA.setColorAt(i, tint);
    pos.set(pt.x + 1.5 * s, by + 5.0 * s, pt.z + 1.1 * s);
    scl.set(s, s * 0.85, s);
    setInst(decCrownsB, i, pos, rot, scl, dummy);
    decCrownsB.setColorAt(i, tint);
  }
  [decTrunks, decCrownsA, decCrownsB].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    target.add(m);
  });

  // --- 220 Forest Floor Bushes, Ferns, Wildflower Clusters & Fallen Mossy Logs ---
  const bushCount = 190;
  const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.15, 1), decMat, bushCount);
  const bushTints = [new THREE.Color(0x6ec25a), new THREE.Color(0x4b9944), new THREE.Color(0xa6d96a), new THREE.Color(0xe6c85c)];
  for (let i = 0; i < bushCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = pickClearRoadSidePoint(z, side, 7.5, 44, random, forestZones, 1);
    const s = 0.65 + random() * 1.15;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.45 * s, pt.z);
    rot.set(0, random() * Math.PI, 0);
    scl.set(s * 1.2, s * 0.72, s * 1.2);
    setInst(bushes, i, pos, rot, scl, dummy);
    bushes.setColorAt(i, bushTints[Math.floor(random() * bushTints.length)]);
  }
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  target.add(bushes);

  // Fallen logs near roadside
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.38, 4.4, 7), trunkMat, 36);
  for (let i = 0; i < 36; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -200 + random() * 920;
    const pt = roadSidePoint(z, side, 9 + random() * 34);
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.25, pt.z);
    rot.set(Math.PI / 2, random() * Math.PI, (random() - 0.5) * 0.25);
    scl.set(1, 0.8 + random() * 0.7, 1);
    setInst(logs, i, pos, rot, scl, dummy);
  }
  logs.instanceMatrix.needsUpdate = true;
  target.add(logs);

  // --- Mossy boulders, distant peaks & clouds ---
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xb2b8ae,
    map: rockPbr.map,
    normalMap: rockPbr.normalMap,
    roughnessMap: rockPbr.roughnessMap,
    roughness: 0.94,
    flatShading: true,
  });
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.8, 0), rockMat, 140);
  for (let i = 0; i < 140; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = roadSidePoint(z, side, 8.5 + random() * 88);
    const rs = (0.9 + random() * 2.6) / 1.8;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.18, pt.z);
    rot.set(random() * 3, random() * 3, random() * 3);
    scl.set(rs, rs * (0.5 + random() * 0.75), rs);
    setInst(rocks, i, pos, rot, scl, dummy);
  }
  rocks.instanceMatrix.needsUpdate = true;
  target.add(rocks);

  const mtnMat = new THREE.MeshStandardMaterial({
    color: 0x7e9488,
    map: mtnPbr.map,
    normalMap: mtnPbr.normalMap,
    roughnessMap: mtnPbr.roughnessMap,
    roughness: 0.95,
    flatShading: true,
  });
  const mtns = new THREE.InstancedMesh(new THREE.ConeGeometry(28, 58, 6), mtnMat, 36);
  for (let i = 0; i < 36; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -220 + random() * 960;
    const pt = roadSidePoint(z, side, 128 + random() * 76);
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 12, pt.z);
    rot.set(0, random() * Math.PI, 0);
    scl.set((18 + random() * 24) / 28, (36 + random() * 48) / 58, (18 + random() * 24) / 28);
    setInst(mtns, i, pos, rot, scl, dummy);
  }
  mtns.instanceMatrix.needsUpdate = true;
  target.add(mtns);

  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfff5e6, transparent: true, opacity: 0.52 });
  const clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(5, 8, 6), cloudMat, 85);
  let pIdx = 0;
  for (let i = 0; i < 17; i += 1) {
    const cx = (random() - 0.5) * 340;
    const cy = 54 + random() * 34;
    const cz = -180 + random() * 920;
    for (let j = 0; j < 5; j += 1) {
      const ps = (3 + random() * 5) / 5;
      pos.set(cx + (random() - 0.5) * 18, cy + random() * 4, cz + (random() - 0.5) * 8);
      rot.set(0, 0, 0);
      scl.set(ps, ps * 0.35, ps);
      setInst(clouds, pIdx, pos, rot, scl, dummy);
      pIdx += 1;
    }
  }
  clouds.instanceMatrix.needsUpdate = true;
  target.add(clouds);

  // --- Slanted Golden-Hour Volumetric God-Ray Sunbeams piercing through the pines! ---
  for (const sbZ of [680, 590, 495, 410, 325, 240, 155, 65]) {
    const pt = roadPoint(sbZ, (sbZ % 2 === 0 ? -1 : 1) * 5);
    addVolumetricSunbeam(target, pt.x - 10, roadElevation(sbZ) - 1, pt.z, 0xffe096, 2.6, 11.5, 58, 0.22, -0.44, 0.13);
  }

  // --- Warm Rustic Wooden Roadside Lantern Posts lining the woodland road ---
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    roughnessMap: woodPbr.roughnessMap,
    roughness: 0.84,
  });
  const lanternBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3,
    emissive: 0xffa838,
    emissiveIntensity: 2.5,
    roughness: 0.2,
  });
  for (let z = 165; z <= 715; z += 55) {
    const side = Math.floor(z / 55) % 2 === 0 ? 1 : -1;
    const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 2.2));
    const elev = roadElevation(z);
    const post = new THREE.Group();
    post.position.set(pt.x, elev, pt.z);
    post.rotation.y = roadHeading(z);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.2, 0.28), timberMat);
    pole.position.y = 2.4;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 0.22), timberMat);
    arm.position.set(-side * 0.65, 4.75, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.62, 0.45), lanternBulbMat);
    lamp.position.set(-side * 1.2, 4.3, 0);
    post.add(pole, arm, lamp);
    addGlowHalo(post, -side * 1.2, 4.3, 0, 0xffb347, 4.2, 0.65, target);
    target.add(post);
  }

  // --- Covered Wooden Timber Highway Bridges spanning the road ---
  const roofWoodPbr = getPbrMaterialSet('wood', 2, 2);
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x7a4b3c,
    map: roofWoodPbr.map,
    normalMap: roofWoodPbr.normalMap,
    roughnessMap: roofWoodPbr.roughnessMap,
    roughness: 0.88,
  });
  for (const bz of [530, 265]) {
    const bridge = new THREE.Group();
    const pt = roadPoint(bz);
    bridge.position.set(pt.x, roadElevation(bz), pt.z);
    bridge.rotation.set(roadSlopePitch(bz), roadHeading(bz), 0, 'YXZ');

    for (const side of [-1, 1]) {
      const postA = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13, 1.1), timberMat);
      postA.position.set(side * (ROAD_HALF_WIDTH + 1.4), 3.2, -4.5);
      const postB = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13, 1.1), timberMat);
      postB.position.set(side * (ROAD_HALF_WIDTH + 1.4), 3.2, 4.5);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 10.5), timberMat);
      wall.position.set(side * (ROAD_HALF_WIDTH + 1.4), 6.2, 0);
      bridge.add(postA, postB, wall);
      addGlowHalo(bridge, side * (ROAD_HALF_WIDTH + 0.8), 7.5, 4.8, 0xffb84d, 4.6, 0.7, target);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.4, 0.9, 10.8), timberMat);
    beam.position.set(0, 8.6, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(ROAD_HALF_WIDTH + 3.6, 4.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.05, 1, 0.72);
    roof.position.set(0, 11.7, 0);
    bridge.add(beam, roof);
    addPulsePointLight(target, bridge, 0, 7.8, 0, 0xffb347, 36, 32, 1.5, 0);
    if (bz === 530) {
      const sign = makeTextSprite('PINE RIDGE BRIDGE', '#2d1c10', '#ffd166');
      sign.scale.set(8.6, 1.9, 1);
      sign.position.set(0, 7.0, 6.15);
      bridge.add(sign);
    }
    target.add(bridge);
  }

  // --- Woodland Log Cabins with REAL glowing emissive windows & animated chimney smoke ---
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cabinTex,
    bumpMap: cabinTex,
    bumpScale: 0.16,
    emissive: 0xffb85c,
    emissiveMap: cabinEmissiveTex,
    emissiveIntensity: 1.65,
    roughness: 0.72,
  });
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe6edf2, transparent: true, opacity: 0.34, depthWrite: false });
  for (const cs of [
    { z: 625, side: -1 as const, dist: 22, yaw: 0.5 },
    { z: 420, side: 1 as const, dist: 24, yaw: -0.6 },
    { z: 310, side: 1 as const, dist: 26, yaw: -0.45 },
    { z: 180, side: -1 as const, dist: 25, yaw: 0.35 },
  ]) {
    const pt = roadSidePoint(cs.z, cs.side, cs.dist);
    const cabin = new THREE.Group();
    cabin.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    cabin.rotation.y = cs.yaw;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(10.6, 7.0, 8.6), rockMat);
    plinth.position.y = -3.0;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 8), cabinMat);
    walls.position.y = 2.8;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.8, 4.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.4;
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.2, 1.2), rockMat);
    chimney.position.set(2.6, 7.6, -1.6);
    cabin.add(plinth, walls, roof, chimney);

    const puffs: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.8 + s * 0.25, 7, 5), smokeMat);
      puff.position.set(2.6, 10.2 + s * 1.4, -1.6);
      puff.userData.noMerge = true;
      cabin.add(puff);
      puffs.push(puff);
    }
    anim.smokePlumes!.push({ meshes: puffs, phase: cs.z * 0.01, height: 8.5 });
    target.add(cabin);
  }

  // --- Wooden Firewatch Lookout Towers anchored deep into hills ---
  for (const ft of [
    { z: 485, side: -1 as const, dist: 32 },
    { z: 195, side: 1 as const, dist: 34 },
  ]) {
    const pt = roadSidePoint(ft.z, ft.side, ft.dist);
    const tower = new THREE.Group();
    tower.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    for (const lx of [-2.2, 2.2]) {
      for (const lz of [-2.2, 2.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 22, 0.45), timberMat);
        leg.position.set(lx, 7, lz);
        tower.add(leg);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.6, 6.8), timberMat);
    deck.position.y = 17.8;
    const room = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 5.2), cabinMat);
    room.position.y = 19.8;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.6, 4), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 22.8;
    tower.add(deck, room, cap);
    addGlowHalo(tower, 0, 20.2, 0, 0xffba52, 7.5, 0.55, target);
    target.add(tower);
  }

  // --- Old Woodland Windmill with spinning sails (z = 350, right) ---
  {
    const pt = roadSidePoint(350, 1, 28);
    const mill = new THREE.Group();
    mill.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    mill.rotation.y = -0.8;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.8, 19, 8), cabinMat);
    body.position.y = 6.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.6, 8), roofMat);
    cap.position.y = 17.6;
    mill.add(body, cap);

    const rotor = new THREE.Group();
    rotor.position.set(0, 14.5, 3.6);
    rotor.userData.noMerge = true;
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf4ecd8, roughness: 0.9, side: THREE.DoubleSide });
    for (let b = 0; b < 4; b += 1) {
      const arm = new THREE.Group();
      arm.rotation.z = (b / 4) * Math.PI * 2;
      arm.userData.noMerge = true;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 8.8, 0.22), timberMat);
      spar.position.y = 4.4;
      spar.userData.noMerge = true;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 6.8), sailMat);
      cloth.position.set(0.95, 5.0, 0.08);
      cloth.userData.noMerge = true;
      arm.add(spar, cloth);
      rotor.add(arm);
    }
    mill.add(rotor);
    anim.spinZ!.push({ obj: rotor, speed: -1.1 });
    target.add(mill);
  }

  // --- Forest Campsites with colorful tents & real flickering campfire light ---
  const fireMat = new THREE.MeshStandardMaterial({
    color: 0xffa436,
    emissive: 0xff6e1a,
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });
  for (const camp of [
    { z: 580, side: 1 as const, dist: 16 },
    { z: 300, side: -1 as const, dist: 17 },
    { z: 135, side: 1 as const, dist: 18 },
  ]) {
    const pt = roadSidePoint(camp.z, camp.side, camp.dist);
    const g = new THREE.Group();
    g.position.set(pt.x, groundedMinY(pt.x, pt.z, 3.5), pt.z);
    const tentCanvasPbr = getPbrMaterialSet('sand', 2, 2);
    const tentMat = new THREE.MeshStandardMaterial({
      color: camp.side > 0 ? 0xe86b4a : 0x4ca4bc,
      map: tentCanvasPbr.map,
      normalMap: tentCanvasPbr.normalMap,
      roughnessMap: tentCanvasPbr.roughnessMap,
      roughness: 0.9,
    });
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.8, 4), tentMat);
    tent.position.set(0, 1.3, 0);
    tent.rotation.y = Math.PI / 4;
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.95 });
    const tentDoor = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.5, 0.15), doorMat);
    tentDoor.position.set(0, 0.75, 1.42);
    g.add(tent, tentDoor);
    // Stone ring + crossed firewood logs under the campfire flame
    const stoneRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.22, 6, 10),
      rockMat,
    );
    stoneRing.rotation.x = Math.PI / 2;
    stoneRing.position.set(3.2, 0.12, 1.2);
    const logA = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 6), trunkMat);
    logA.rotation.set(0, 0.4, Math.PI / 2);
    logA.position.set(3.2, 0.18, 1.2);
    const logB = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 6), trunkMat);
    logB.rotation.set(0, -0.8, Math.PI / 2);
    logB.position.set(3.2, 0.22, 1.2);
    g.add(stoneRing, logA, logB);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.75, 5), fireMat);
    flame.position.set(3.2, 0.85, 1.2);
    flame.userData.noMerge = true;
    g.add(flame);
    anim.fires!.push(flame);
    addFlickerPointLight(target, g, 3.2, 1.6, 1.2, 0xff8c24, 34, 28, 4.6);
    target.add(g);
  }

  // --- Soaring Forest Hawks with real flapping wings ---
  for (let b = 0; b < 8; b += 1) {
    addFlappingBird(
      target,
      (b - 3.5) * 24,
      24 + (b % 4) * 4,
      620 - b * 95,
      28 + (b % 3) * 5,
      24,
      b % 2 === 0 ? 0x4a3424 : 0x2c221b,
      1.15,
      0.46 + (b % 4) * 0.06,
      b * 1.3,
    );
  }

  // --- Meadows Butterflies (Monarch, Swallowtail & Azure!) ---
  const meadowPalette: [string, string][] = [
    ['#ff8c24', '#181412'],
    ['#ffe047', '#261e12'],
    ['#5ce1e6', '#102430'],
    ['#ff6b9d', '#24121b'],
  ];
  for (const bz of [655, 515, 470, 315, 220, 160]) {
    const pt = roadSidePoint(bz, bz % 2 === 0 ? 1 : -1, 12);
    addButterflies(target, pt.x, pt.z, 7, meadowPalette);
  }

  // --- Forest Wildlife ---
  const deerMeadows = [
    { z: 645, side: 1 as const, dist: 15 },
    { z: 445, side: -1 as const, dist: 16 },
    { z: 235, side: 1 as const, dist: 16 },
    { z: 110, side: -1 as const, dist: 16 },
  ];
  for (const dm of deerMeadows) {
    const pt = roadSidePoint(dm.z, dm.side, dm.dist);
    addDeerOrFawn(target, pt.x, pt.z, 0.7, 'stag');
    addDeerOrFawn(target, pt.x + dm.side * 3.4, pt.z - 2.5, -0.5, 'doe');
    addDeerOrFawn(target, pt.x + dm.side * 1.8, pt.z + 2.8, 1.2, 'fawn');
  }
  for (const bm of [
    { z: 545, side: -1 as const, dist: 19 },
    { z: 280, side: 1 as const, dist: 21 },
  ]) {
    const pt = roadSidePoint(bm.z, bm.side, bm.dist);
    addBear(target, pt.x, pt.z, bm.side * -0.8, false);
  }
  for (const wm of [
    { z: 390, side: -1 as const, dist: 17 },
    { z: 382, side: -1 as const, dist: 21 },
    { z: 145, side: 1 as const, dist: 18 },
  ]) {
    const pt = roadSidePoint(wm.z, wm.side, wm.dist);
    addWolf(target, pt.x, pt.z, 0.4);
  }
  {
    const parkPt = roadSidePoint(595, 1, 22);
    addPlayground(target, parkPt.x, parkPt.z, -0.4);
    addParkBench(target, parkPt.x - 10, parkPt.z + 4, 1.2);
    addParkBench(target, parkPt.x - 10, parkPt.z - 4, 1.5);
    addPet(target, parkPt.x - 8, parkPt.z + 1, 0.9, 'dog');
    addPet(target, parkPt.x - 9, parkPt.z - 6, -0.5, 'cat');
  }
  {
    const cabPt = roadSidePoint(614, -1, 14.5);
    addParkBench(target, cabPt.x, cabPt.z, 1.4);
    addPet(target, cabPt.x + 2, cabPt.z + 2.5, -0.4, 'dog');
  }

  // --- Express Forest Railway Train & Overhead Bush Airplane ---
  if (!getActiveRoadCircuit()) {
    addExpressTrain(target, 1, 52, -180, 690, 0x26734d);
  }
  addAirplane(target, -35, 62, 0xe84a3c, 42, 0.4);

  // --- Grounded Grandstand outside right fork ---
  const grandstand = new THREE.Group();
  addBox(grandstand, [18, 5.2, 8], [0, -1.4, 0], 0x59636b, { metalness: 0.4 });
  for (let row = 0; row < 5; row += 1) {
    addBox(grandstand, [18, 0.35, 1.2], [0, 1.2 + row * 0.65, -row * 1.25], row % 2 ? 0xe84a3c : 0xf4f1de);
  }
  const gp = roadSidePoint(35, 1, 22);
  grandstand.position.set(gp.x, terrainHeight(gp.x, gp.z), gp.z);
  grandstand.rotation.y = forkBranchHeading(35, 1) - 0.25;
  target.add(grandstand);

  target.userData.earthAnim = anim;
}

// ============================================================================
// 2. DESERTO (DESERT 4.0 — MONUMENTAL SPHINX FACING ROAD, GIZA & SUNSET)
// ============================================================================
export function buildDesertBiome(target: THREE.Group, random: () => number) {
  const anim: EarthBiomeAnimated = {
    rockX: [],
    balloons: [],
    orbiters: [],
    fires: [],
  };

  const sandTex = getDesertSandstoneTexture();
  const hieroTex = getHieroglyphTexture();
  const desertRockPbr = getPbrMaterialSet('rock', 3, 3);
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandTex,
    normalMap: desertRockPbr.normalMap,
    roughnessMap: desertRockPbr.roughnessMap,
    roughness: 0.88,
  });
  const hieroMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hieroTex, bumpMap: hieroTex, bumpScale: 0.4, roughness: 0.82 });
  const goldCapMat = new THREE.MeshStandardMaterial({
    color: 0xf5c84c,
    emissive: 0x805010,
    emissiveIntensity: 0.45,
    metalness: 0.88,
    roughness: 0.2,
  });

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- Monument Valley Sandstone Mesas (38 mesas) ---
  const mesaCount = 38;
  const mesaBase = new THREE.InstancedMesh(new THREE.CylinderGeometry(16, 26, 26, 7), sandstoneMat, mesaCount);
  const mesaTop = new THREE.InstancedMesh(new THREE.CylinderGeometry(13, 15.5, 10, 7), sandstoneMat, mesaCount);
  const desertZones: LandmarkZone[] = [
    { ...roadSidePoint(465, 1, 34), r: 34 },
    { ...roadSidePoint(415, -1, 30), r: 24 },
    { ...roadSidePoint(615, -1, 18), r: 12 },
    { ...roadSidePoint(615, 1, 18), r: 12 },
    { ...roadSidePoint(35, 1, 22), r: 22 },
  ];
  for (let i = 0; i < mesaCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -220 + (i / mesaCount) * 940 + (random() - 0.5) * 30;
    const pt = pickClearRoadSidePoint(z, side, 72, 92, random, desertZones, 22);
    const by = groundedMinY(pt.x, pt.z, 18) - 4;
    const rx = 0.85 + random() * 1.45;
    const ry = 0.8 + random() * 1.35;
    rot.set(0, random() * Math.PI * 2, 0);
    scl.set(rx, ry, rx);
    pos.set(pt.x, by + 13 * ry, pt.z);
    setInst(mesaBase, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 29 * ry, pt.z);
    setInst(mesaTop, i, pos, rot, scl, dummy);
  }
  mesaBase.instanceMatrix.needsUpdate = true;
  mesaTop.instanceMatrix.needsUpdate = true;
  target.add(mesaBase, mesaTop);

  // --- Great Giza Pyramids with gleaming golden pyramidion capstones! ---
  const pyrCount = 18;
  const pyramids = new THREE.InstancedMesh(new THREE.ConeGeometry(16, 20, 4), sandstoneMat, pyrCount);
  const pyrCaps = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 3.25, 4), goldCapMat, pyrCount);
  for (let i = 0; i < pyrCount; i += 1) {
    const side = i % 2 ? 1 : -1;
    const z = -195 + (i / pyrCount) * 910;
    const pt = pickClearRoadSidePoint(z, side, 44, 58, random, desertZones, 20);
    const s = 0.9 + random() * 1.45;
    const yaw = Math.PI / 4 + (random() - 0.5) * 0.35;
    const baseCenterY = groundedMinY(pt.x, pt.z, 14 * s) + 7 * s;
    pos.set(pt.x, baseCenterY, pt.z);
    rot.set(0, yaw, 0);
    scl.set(s, s, s);
    setInst(pyramids, i, pos, rot, scl, dummy);
    pos.set(pt.x, baseCenterY + 8.45 * s, pt.z);
    setInst(pyrCaps, i, pos, rot, scl, dummy);
  }
  pyramids.instanceMatrix.needsUpdate = true;
  pyrCaps.instanceMatrix.needsUpdate = true;
  target.add(pyramids, pyrCaps);

  // --- 180 Desert Sandstone Boulders, Hoodoos & Dry Scrub Bushes ---
  const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.7, 0), sandstoneMat, 110);
  for (let i = 0; i < 110; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = pickClearRoadSidePoint(z, side, 9, 78, random, desertZones, 2);
    const s = 0.55 + random() * 1.45;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.35 * s, pt.z);
    rot.set(random() * 3, random() * 3, random() * 3);
    scl.set(s * 1.2, s * (0.5 + random() * 0.6), s);
    setInst(boulders, i, pos, rot, scl, dummy);
  }
  boulders.instanceMatrix.needsUpdate = true;
  target.add(boulders);

  const scrubFoliagePbr = getPbrMaterialSet('pine', 2, 2);
  const desertJunglePbr = getPbrMaterialSet('jungle', 1, 2);
  const scrubMat = new THREE.MeshStandardMaterial({
    color: 0xc2b86e,
    map: scrubFoliagePbr.map,
    normalMap: scrubFoliagePbr.normalMap,
    roughnessMap: scrubFoliagePbr.roughnessMap,
    roughness: 0.92,
  });
  const scrubs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.85, 0), scrubMat, 120);
  for (let i = 0; i < 120; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -220 + random() * 950;
    const pt = roadSidePoint(z, side, 8 + random() * 52);
    const s = 0.55 + random() * 0.95;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.3 * s, pt.z);
    rot.set(0, random() * Math.PI, 0);
    scl.set(s * 1.3, s * 0.65, s * 1.3);
    setInst(scrubs, i, pos, rot, scl, dummy);
  }
  scrubs.instanceMatrix.needsUpdate = true;
  target.add(scrubs);

  // --- Natural Sandstone Arch & Illuminated Route 66 Neon Archway spanning the road ---
  {
    const archGroup = new THREE.Group();
    const pt = roadPoint(525);
    archGroup.position.set(pt.x, roadElevation(525), pt.z);
    archGroup.rotation.y = roadHeading(525);
    const span = new THREE.Mesh(new THREE.TorusGeometry(18.5, 3.0, 6, 16, Math.PI), sandstoneMat);
    span.position.y = -1.2;
    archGroup.add(span);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.4, 18, 6), sandstoneMat);
      leg.position.set(side * 19.2, -1, 0);
      archGroup.add(leg);
    }
    target.add(archGroup);
  }
  {
    const r66 = new THREE.Group();
    const pt = roadPoint(310);
    r66.position.set(pt.x, roadElevation(310), pt.z);
    r66.rotation.set(roadSlopePitch(310), roadHeading(310), 0, 'YXZ');
    for (const side of [-1, 1]) {
      addBox(r66, [0.75, 13, 0.75], [side * (ROAD_HALF_WIDTH + 1.4), 3.5, 0], 0x8b3a2b, { metalness: 0.45 });
      addBox(r66, [0.24, 6.4, 0.28], [side * (ROAD_HALF_WIDTH + 0.95), 4.8, 0], 0xffd166, {
        emissive: 0xffa824,
        emissiveIntensity: 2.3,
      });
      addGlowHalo(r66, side * (ROAD_HALF_WIDTH + 0.95), 7.8, 0.2, 0xffb347, 5.2, 0.78, target);
    }
    addBox(r66, [ROAD_HALF_WIDTH * 2 + 3.6, 0.85, 0.85], [0, 9.6, 0], 0x8b3a2b, { metalness: 0.45 });
    addPulsePointLight(target, r66, 0, 8.8, 0.8, 0xffb84d, 48, 38, 2.0, 0);
    const sign = makeTextSprite('ROUTE 66 · OASIS', '#1c120d', '#ffd166');
    sign.scale.set(11.5, 2.7, 1);
    sign.position.set(0, 11.6, 0.45);
    r66.add(sign);
    target.add(r66);
  }

  // --- Hieroglyphic Obelisks & Flaming Torch Pillars flanking the desert highway ---
  const torchMat = new THREE.MeshStandardMaterial({
    color: 0xffb338,
    emissive: 0xff7314,
    emissiveIntensity: 3.2,
    roughness: 0.2,
  });
  for (const ob of [
    { z: 615, side: -1 as const, dist: 18 },
    { z: 615, side: 1 as const, dist: 18 },
    { z: 495, side: -1 as const, dist: 17 },
    { z: 435, side: -1 as const, dist: 17 },
    { z: 215, side: -1 as const, dist: 19 },
    { z: 215, side: 1 as const, dist: 19 },
  ]) {
    const pt = roadSidePoint(ob.z, ob.side, ob.dist);
    const g = new THREE.Group();
    g.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    const ped = new THREE.Mesh(new THREE.BoxGeometry(3.6, 5.0, 3.6), sandstoneMat);
    ped.position.y = -1.6;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.75, 17, 4), hieroMat);
    shaft.position.y = 6.0;
    shaft.rotation.y = Math.PI / 4;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.6, 4), goldCapMat);
    tip.position.y = 15.8;
    tip.rotation.y = Math.PI / 4;
    g.add(ped, shaft, tip);
    addGlowHalo(g, 0, 16.5, 0, 0xffd166, 4.8, 0.65, target);
    target.add(g);
  }

  // --- Bedouin Oasis (turquoise pool + palm trees + colorful bazaar tents + campfire!) ---
  {
    const origin = roadSidePoint(415, -1, 30);
    const oasisY = groundedMinY(origin.x, origin.z, 12);
    const oasis = new THREE.Group();
    oasis.position.set(origin.x, oasisY, origin.z);

    const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x26b8c9, roughness: 0.08, metalness: 0.18, clearcoat: 1 });
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 15, 3.4, 22), waterMat);
    pool.position.y = -1.2;
    oasis.add(pool);

    const palmBarkPbr = getPbrMaterialSet('bark_palm', 1, 3);
    const palmTrunkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: palmBarkPbr.map,
      normalMap: palmBarkPbr.normalMap,
      roughnessMap: palmBarkPbr.roughnessMap,
      roughness: 0.94,
    });
    const palmLeafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: desertJunglePbr.map,
      normalMap: desertJunglePbr.normalMap,
      roughnessMap: desertJunglePbr.roughnessMap,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    for (let p = 0; p < 10; p += 1) {
      const ang = (p / 10) * Math.PI * 2;
      const px = Math.cos(ang) * 13.0;
      const pz = Math.sin(ang) * 13.0;
      const palm = new THREE.Group();
      palm.position.set(px, 0, pz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 9.8, 6), palmTrunkMat);
      trunk.position.y = 3.8;
      trunk.rotation.z = (p % 2 === 0 ? 1 : -1) * 0.16;
      palm.add(trunk);
      for (let f = 0; f < 6; f += 1) {
        const frond = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.6), palmLeafMat);
        const fa = (f / 6) * Math.PI * 2;
        frond.position.set(Math.cos(fa) * 1.8, 8.4, Math.sin(fa) * 1.8);
        frond.rotation.set(0.55, fa, 0, 'YXZ');
        palm.add(frond);
      }
      oasis.add(palm);
    }
    const oasisCanvasPbr = getPbrMaterialSet('sand', 2, 2);
    const tentMatA = new THREE.MeshStandardMaterial({
      color: 0xd95b46,
      map: oasisCanvasPbr.map,
      normalMap: oasisCanvasPbr.normalMap,
      roughnessMap: oasisCanvasPbr.roughnessMap,
      roughness: 0.9,
    });
    const tentMatB = new THREE.MeshStandardMaterial({
      color: 0xe6ad48,
      map: oasisCanvasPbr.map,
      normalMap: oasisCanvasPbr.normalMap,
      roughnessMap: oasisCanvasPbr.roughnessMap,
      roughness: 0.9,
    });
    const tentA = new THREE.Mesh(new THREE.ConeGeometry(4.4, 3.8, 5), tentMatA);
    tentA.position.set(-14, 1.5, 5);
    const tentB = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.2, 5), tentMatB);
    tentB.position.set(-11, 1.3, -6);
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.9, 6), torchMat);
    fire.position.set(-9.5, 0.95, 0.5);
    fire.userData.noMerge = true;
    anim.fires!.push(fire);
    oasis.add(tentA, tentB, fire);
    addFlickerPointLight(target, oasis, -9.5, 2.0, 0.5, 0xff942e, 40, 34, 5.2);
    target.add(oasis);
  }

  // --- Animated Oil Pumpjacks (nodding horsehead beams!) ---
  const pumpMetalPbr = getPbrMaterialSet('metal_clean', 2, 2);
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8e98a2,
    map: pumpMetalPbr.map,
    normalMap: pumpMetalPbr.normalMap,
    roughnessMap: pumpMetalPbr.roughnessMap,
    metalness: 0.65,
    roughness: 0.42,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0xe5a229, metalness: 0.35, roughness: 0.45 });
  for (const pj of [
    { z: 560, side: 1 as const, dist: 26 },
    { z: 260, side: 1 as const, dist: 28 },
  ]) {
    const pt = roadSidePoint(pj.z, pj.side, pj.dist);
    const rig = new THREE.Group();
    rig.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    rig.rotation.y = 0.4;
    const base = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.2, 9.5), steelMat);
    base.position.y = -2.1;
    const post = new THREE.Mesh(new THREE.BoxGeometry(1.1, 7.6, 1.2), accentMat);
    post.position.set(0, 4.0, 0);
    rig.add(base, post);

    const beam = new THREE.Group();
    beam.position.set(0, 7.8, 0);
    beam.userData.noMerge = true;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 8.6), accentMat);
    bar.userData.noMerge = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.8, 1.8), steelMat);
    head.position.set(0, -0.4, -4.4);
    head.userData.noMerge = true;
    beam.add(bar, head);
    rig.add(beam);
    anim.rockX!.push({ obj: beam, amp: 0.32, speed: 1.6, phase: pj.z * 0.02 });
    target.add(rig);
    registerAmbientSound(target, { kind: 'pumpjack', object: rig, maxDist: 145 });
  }

  // --- Animated Hot Air Balloons floating high in the sunset sky (with glowing burner!) ---
  const balloonColors = [0xff5a36, 0x5ce1e6, 0xffd166, 0xb388ff, 0xff6b9d, 0x39e58c];
  for (let b = 0; b < 6; b += 1) {
    const pt = roadSidePoint(670 - b * 145, b % 2 === 0 ? 1 : -1, 48 + (b % 2) * 24);
    const balloon = new THREE.Group();
    const baseY = 36 + (b % 3) * 12;
    balloon.position.set(pt.x, baseY, pt.z);
    balloon.userData.noMerge = true;
    const envMat = new THREE.MeshStandardMaterial({ color: balloonColors[b], roughness: 0.48 });
    const env = new THREE.Mesh(new THREE.SphereGeometry(6.8, 16, 12), envMat);
    env.scale.set(1, 1.25, 1);
    env.userData.noMerge = true;
    const basket = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 2.2), new THREE.MeshStandardMaterial({ color: 0x6b4528 }));
    basket.position.y = -10.4;
    basket.userData.noMerge = true;
    balloon.add(env, basket);
    addGlowHalo(balloon, 0, -7.8, 0, 0xffb347, 5.4, 0.65);
    target.add(balloon);
    anim.balloons!.push({ obj: balloon, baseY, phase: b * 1.5 });
  }

  // --- Dense Saguaro Cacti (200 cacti) ---
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x4b7a37, roughness: 0.94 });
  const cCount = 200;
  const cTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.65, 7.2, 7), cactusMat, cCount);
  const cArms = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 2.6, 6), cactusMat, cCount * 2);
  for (let i = 0; i < cCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = roadSidePoint(z, side, 11 + random() * 88);
    const by = terrainHeight(pt.x, pt.z);
    const hs = (4.8 + random() * 4.4) / 7.2;
    pos.set(pt.x, by + 2.2 * hs, pt.z);
    rot.set(0, 0, 0);
    scl.set(1, hs, 1);
    setInst(cTrunks, i, pos, rot, scl, dummy);
    for (let arm = 0; arm < 2; arm += 1) {
      pos.set(pt.x + (arm ? 1 : -1) * 1.1, by + 2 + arm, pt.z);
      rot.set(0, 0, Math.PI / 2);
      scl.set(1, 1, 1);
      setInst(cArms, i * 2 + arm, pos, rot, scl, dummy);
    }
  }
  cTrunks.instanceMatrix.needsUpdate = true;
  cArms.instanceMatrix.needsUpdate = true;
  target.add(cTrunks, cArms);

  // --- MONUMENTAL GREAT SPHINX OF GIZA FACING DIRECTLY TOWARD THE HIGHWAY! (z = 465, right) ---
  {
    const pt = roadSidePoint(465, 1, 34);
    const roadAim = roadPoint(480); // Aimed toward the road & approaching driver!
    const dx = roadAim.x - pt.x;
    const dz = roadAim.z - pt.z;
    // Sphinx face & outstretched paws point to local -Z => atan2(-dx, -dz) faces the road directly!
    const sphinxYaw = Math.atan2(-dx, -dz);
    addSphinx(target, pt.x, pt.z, sphinxYaw, 1.2);
  }

  // --- Camel Caravans crossing the Oasis & Dunes ---
  for (const cm of [
    { z: 435, side: -1 as const, dist: 16, yaw: 0.1 },
    { z: 426, side: -1 as const, dist: 18, yaw: 0.15 },
    { z: 417, side: -1 as const, dist: 17, yaw: 0.08 },
    { z: 585, side: 1 as const, dist: 18, yaw: -0.4 },
    { z: 576, side: 1 as const, dist: 21, yaw: -0.35 },
    { z: 245, side: -1 as const, dist: 17, yaw: 0.3 },
    { z: 236, side: -1 as const, dist: 20, yaw: 0.25 },
  ]) {
    const pt = roadSidePoint(cm.z, cm.side, cm.dist);
    addCamel(target, pt.x, pt.z, cm.yaw);
  }

  // --- Desert Airplane & Soaring Vultures with flapping wings ---
  addAirplane(target, 42, 72, 0xffb732, 48, 1.2);
  for (let b = 0; b < 6; b += 1) {
    addFlappingBird(target, (b - 2.5) * 30, 28 + (b % 3) * 5, 560 - b * 120, 32, 26, 0x3b2a20, 1.2, 0.4, b * 1.6);
  }

  target.userData.earthAnim = anim;
}

// ============================================================================
// 3. MONTAGNA (MOUNTAIN 4.0 — DOLOMITES ALPENGLOW & SWISS ALPS)
// ============================================================================
export function buildMountainBiome(target: THREE.Group, random: () => number) {
  const anim: EarthBiomeAnimated = {
    spinY: [],
    smokePlumes: [],
    shuttles: [],
    beacons: [],
  };

  const peakPbr = getPbrMaterialSet('rock', 3, 3);
  const snowPbr = getPbrMaterialSet('snow', 3, 3);
  const mtnBarkPbr = getPbrMaterialSet('bark', 1, 2);
  const mtnWoodPbr = getPbrMaterialSet('wood', 2, 2);
  const mtnFoliagePbr = getPbrMaterialSet('pine', 2, 2);
  const cabinTex = getCabinFacadeTexture();
  const cabinEmissiveTex = getCabinEmissiveTexture();

  const peakMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd4,
    map: peakPbr.map,
    normalMap: peakPbr.normalMap,
    roughnessMap: peakPbr.roughnessMap,
    roughness: 0.86,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    map: snowPbr.map,
    normalMap: snowPbr.normalMap,
    roughnessMap: snowPbr.roughnessMap,
    roughness: 0.62,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mtnFoliagePbr.map,
    normalMap: mtnFoliagePbr.normalMap,
    roughnessMap: mtnFoliagePbr.roughnessMap,
    roughness: 0.88,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mtnBarkPbr.map,
    normalMap: mtnBarkPbr.normalMap,
    roughnessMap: mtnBarkPbr.roughnessMap,
    roughness: 0.96,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mtnWoodPbr.map,
    normalMap: mtnWoodPbr.normalMap,
    roughnessMap: mtnWoodPbr.roughnessMap,
    roughness: 0.8,
  });
  const chaletMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cabinTex,
    bumpMap: cabinTex,
    bumpScale: 0.16,
    emissive: 0xffba52,
    emissiveMap: cabinEmissiveTex,
    emissiveIntensity: 1.75,
    roughness: 0.7,
  });

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- Dense Snow-covered Pines (260 trees) ---
  const pineCount = 260;
  const pTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.42, 4.8, 6), trunkMat, pineCount);
  const pLow = new THREE.InstancedMesh(new THREE.ConeGeometry(2.7, 5.4, 7), pineMat, pineCount);
  const pMid = new THREE.InstancedMesh(new THREE.ConeGeometry(2.15, 5.1, 7), pineMat, pineCount);
  const pTop = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 4.9, 7), snowMat, pineCount);
  const mountainZones: LandmarkZone[] = [
    { z: 620, side: 1 as const, dist: 24, r: 18 },
    { z: 608, side: 1 as const, dist: 14, r: 10 },
    { z: 390, side: 1 as const, dist: 27, r: 18 },
    { z: 230, side: -1 as const, dist: 26, r: 18 },
    { z: 325, side: 1 as const, dist: 42, r: 16 },
    { z: 325, side: -1 as const, dist: 42, r: 16 },
  ].map((l) => ({ ...roadSidePoint(l.z, l.side, l.dist), r: l.r }));
  for (let i = 0; i < pineCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = pickClearRoadSidePoint(z, side, 12, 107, random, mountainZones, 3);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.75 + random() * 1.1;
    rot.set(0, random() * Math.PI, 0);
    scl.set(s, s, s);
    pos.set(pt.x, by + 1.0 * s, pt.z);
    setInst(pTrunks, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 3.0 * s, pt.z);
    setInst(pLow, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 4.7 * s, pt.z);
    setInst(pMid, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 6.2 * s, pt.z);
    setInst(pTop, i, pos, rot, scl, dummy);
  }
  [pTrunks, pLow, pMid, pTop].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    target.add(m);
  });

  // --- 150 Alpine Granite Boulders & Snowdrifts along the mountain pass ---
  const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.9, 0), peakMat, 110);
  for (let i = 0; i < 110; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = roadSidePoint(z, side, 9.5 + random() * 76);
    const s = 0.6 + random() * 1.65;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.3 * s, pt.z);
    rot.set(random() * 3, random() * 3, random() * 3);
    scl.set(s * 1.1, s * (0.55 + random() * 0.65), s);
    setInst(boulders, i, pos, rot, scl, dummy);
  }
  boulders.instanceMatrix.needsUpdate = true;
  target.add(boulders);

  // --- Red-White Alpine Snow-Depth Guide Poles lining the pass ---
  const poleCount = 46;
  const snowPoleBase = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6),
    new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.4 }),
    poleCount * 2,
  );
  const snowPoleTip = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.09, 0.09, 0.65, 6),
    new THREE.MeshStandardMaterial({ color: 0xff4233, emissive: 0x8f160e, emissiveIntensity: 0.8 }),
    poleCount * 2,
  );
  let spIdx = 0;
  for (let i = 0; i < poleCount; i += 1) {
    const z = 152 + i * 12.6;
    const elev = roadElevation(z);
    rot.set(0, 0, 0);
    scl.set(1, 1, 1);
    for (const side of [-1, 1]) {
      const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 1.55));
      pos.set(pt.x, elev + 1.15, pt.z);
      setInst(snowPoleBase, spIdx, pos, rot, scl, dummy);
      pos.set(pt.x, elev + 2.35, pt.z);
      setInst(snowPoleTip, spIdx, pos, rot, scl, dummy);
      spIdx += 1;
    }
  }
  snowPoleBase.instanceMatrix.needsUpdate = true;
  snowPoleTip.instanceMatrix.needsUpdate = true;
  target.add(snowPoleBase, snowPoleTip);

  // --- Jagged Dolomite Granite Peaks (38 towering textured peaks!) ---
  const peaks = new THREE.InstancedMesh(new THREE.ConeGeometry(30, 72, 6), peakMat, 38);
  for (let i = 0; i < 38; i += 1) {
    const side = i % 2 ? 1 : -1;
    const z = -220 + (i / 38) * 960;
    const pt = roadSidePoint(z, side, 112 + random() * 72);
    const rs = 0.8 + random() * 1.15;
    const hs = 0.85 + random() * 1.25;
    pos.set(pt.x, 12, pt.z);
    rot.set(0, random() * Math.PI, 0);
    scl.set(rs, hs, rs);
    setInst(peaks, i, pos, rot, scl, dummy);
  }
  peaks.instanceMatrix.needsUpdate = true;
  target.add(peaks);

  // --- Illuminated Alpine Avalanche Snow-Shed Gallery Arches (z = 420..500) ---
  for (let z = 420; z <= 495; z += 15) {
    const shed = new THREE.Group();
    const pt = roadPoint(z);
    shed.position.set(pt.x, roadElevation(z), pt.z);
    shed.rotation.set(roadSlopePitch(z), roadHeading(z), 0, 'YXZ');

    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 13.5, 1.2), peakMat);
      col.position.set(side * (ROAD_HALF_WIDTH + 1.45), 3.4, 0);
      shed.add(col);
      addGlowHalo(shed, side * (ROAD_HALF_WIDTH + 0.6), 7.8, 0.2, 0xffd178, 4.2, 0.72, target);
    }
    const roofBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.4, 1.1, 4.2), timberMat);
    roofBeam.position.set(0, 9.2, 0);
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.2, 0.55, 4.0), snowMat);
    snowCap.position.set(0, 9.95, 0);
    shed.add(roofBeam, snowCap);
    if (z === 480 || z === 435) {
      addPulsePointLight(target, shed, 0, 8.2, 0, 0xffca72, 34, 34, 1.4, 0);
    }
    if (z === 495) {
      const sign = makeTextSprite('PASSO STELVIO · 2758m', '#1b2b38', '#ffd166');
      sign.scale.set(11, 2.5, 1);
      sign.position.set(0, 11.6, 2.2);
      shed.add(sign);
    }
    target.add(shed);
  }

  // --- ANIMATED Alpine Cable Car / Ski Gondola crossing overhead (z = 325) ---
  {
    const center = roadPoint(325);
    const elev = roadElevation(325);
    const cableGroup = new THREE.Group();
    cableGroup.position.set(center.x, elev, center.z);
    cableGroup.rotation.y = roadHeading(325);

    const gondolaMetalPbr = getPbrMaterialSet('metal_clean', 2, 2);
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x8d97a1,
      map: gondolaMetalPbr.map,
      normalMap: gondolaMetalPbr.normalMap,
      roughnessMap: gondolaMetalPbr.roughnessMap,
      metalness: 0.68,
      roughness: 0.36,
    });
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.45, 34, 8), steelMat);
      pylon.position.set(side * 42, 10, 0);
      const crossArm = new THREE.Mesh(new THREE.BoxGeometry(8, 0.8, 1.2), steelMat);
      crossArm.position.set(side * 42, 24.5, 0);
      cableGroup.add(pylon, crossArm);
    }
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 86, 6), steelMat);
    cable.rotation.z = Math.PI / 2;
    cable.position.set(0, 24.5, 0);
    cableGroup.add(cable);
    target.add(cableGroup);

    const gondolaColors = [0xe84a3c, 0xffd166];
    for (let g = 0; g < 2; g += 1) {
      const cabin = new THREE.Group();
      cabin.userData.noMerge = true;
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.22), steelMat);
      hanger.position.y = -1.8;
      hanger.userData.noMerge = true;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.8, 2.4),
        new THREE.MeshStandardMaterial({
          color: gondolaColors[g],
          map: gondolaMetalPbr.map,
          normalMap: gondolaMetalPbr.normalMap,
          roughnessMap: gondolaMetalPbr.roughnessMap,
          roughness: 0.36,
          metalness: 0.35,
        }),
      );
      body.position.y = -4.6;
      body.userData.noMerge = true;
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 1.2, 1.8),
        new THREE.MeshStandardMaterial({ color: 0xffe8a3, emissive: 0xffc857, emissiveIntensity: 1.8 }),
      );
      win.position.y = -4.3;
      win.userData.noMerge = true;
      cabin.add(hanger, body, win);
      target.add(cabin);
      anim.shuttles!.push({
        obj: cabin,
        cx: center.x,
        cy: elev + 24.5,
        cz: center.z,
        spanX: 34,
        speed: 0.35,
        phase: g * Math.PI,
        angleY: roadHeading(325),
      });
    }
  }

  // --- Swiss Mountain Chalets with glowing windows, snow roofs & animated chimney smoke ---
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xf0f6fa, transparent: true, opacity: 0.35, depthWrite: false });
  for (const ch of [
    { z: 620, side: 1 as const, dist: 24, yaw: -0.5 },
    { z: 390, side: 1 as const, dist: 27, yaw: -0.4 },
    { z: 230, side: -1 as const, dist: 26, yaw: 0.45 },
  ]) {
    const pt = roadSidePoint(ch.z, ch.side, ch.dist);
    const chalet = new THREE.Group();
    chalet.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    chalet.rotation.y = ch.yaw;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.6, 8.0, 9.6), peakMat);
    plinth.position.y = -3.4;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(11, 5.6, 9), chaletMat);
    walls.position.y = 3.0;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.8, 4.4, 4), snowMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.8;
    chalet.add(plinth, walls, roof);

    const puffs: THREE.Mesh[] = [];
    for (let s = 0; s < 4; s += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.8 + s * 0.25, 7, 5), smokeMat);
      puff.position.set(2.4, 10.2 + s * 1.4, -1.6);
      puff.userData.noMerge = true;
      chalet.add(puff);
      puffs.push(puff);
    }
    anim.smokePlumes!.push({ meshes: puffs, phase: ch.z * 0.01, height: 8.5 });
    target.add(chalet);
  }

  // --- Rotating High-Altitude Astronomical Observatory Dome (z = 560, left ridge) ---
  {
    const pt = roadSidePoint(560, -1, 46);
    const obs = new THREE.Group();
    obs.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 10.5, 14, 14), peakMat);
    base.position.y = 1.5;
    obs.add(base);

    const domePivot = new THREE.Group();
    domePivot.position.y = 8.5;
    domePivot.userData.noMerge = true;
    const domeMat = new THREE.MeshStandardMaterial({ color: 0xe6eef4, metalness: 0.72, roughness: 0.22 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(8.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.userData.noMerge = true;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 5.5, 8.6), new THREE.MeshStandardMaterial({ color: 0x151d26 }));
    slit.position.set(0, 4.2, 2.2);
    slit.userData.noMerge = true;
    domePivot.add(dome, slit);
    obs.add(domePivot);
    anim.spinY!.push({ obj: domePivot, speed: 0.28 });

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), beaconMat);
    light.position.y = 17.2;
    light.userData.noMerge = true;
    obs.add(light);
    addGlowHalo(obs, 0, 17.2, 0, 0xff2b2b, 5.2, 0.8, target);
    anim.beacons!.push(beaconMat);
    target.add(obs);
  }

  // --- Mountain Wildlife ---
  for (const st of [
    { z: 650, side: -1 as const, dist: 16 },
    { z: 375, side: 1 as const, dist: 18 },
  ]) {
    const pt = roadSidePoint(st.z, st.side, st.dist);
    addDeerOrFawn(target, pt.x, pt.z, 0.6, 'stag');
    addDeerOrFawn(target, pt.x + st.side * 3.5, pt.z - 2.2, -0.4, 'fawn');
  }
  {
    const pt = roadSidePoint(515, 1, 19);
    addBear(target, pt.x, pt.z, -0.7, false);
  }
  for (const wp of [
    { z: 270, side: -1 as const, dist: 16 },
    { z: 263, side: -1 as const, dist: 19 },
    { z: 256, side: -1 as const, dist: 17 },
  ]) {
    const pt = roadSidePoint(wp.z, wp.side, wp.dist);
    addWolf(target, pt.x, pt.z, 0.5);
  }
  {
    const pt = roadSidePoint(608, 1, 14);
    addParkBench(target, pt.x, pt.z, -1.4);
  }
  for (let e = 0; e < 6; e += 1) {
    addFlappingBird(target, (e - 2.5) * 28, 34 + (e % 3) * 6, 610 - e * 120, 34, 28, 0x453124, 1.35, 0.42 + e * 0.05, e * 1.4);
  }
  if (!getActiveRoadCircuit()) {
    addExpressTrain(target, -1, 52, -160, 680, 0xd93026);
  }
  addAirplane(target, 28, 84, 0x2c82d4, 52, 2.1);

  target.userData.earthAnim = anim;
}

// ============================================================================
// 4. CITTÀ (CITY 4.0 — NEO-TOKYO CYBER TWILIGHT, EMISSIVE SKYLINE & SEARCHLIGHTS)
// ============================================================================
export function buildCityBiome(target: THREE.Group, random: () => number) {
  const anim: EarthBiomeAnimated = {
    shuttles: [],
    orbiters: [],
    beacons: [],
  };

  const cityMetalPbr = getPbrMaterialSet('metal_clean', 2, 4);
  const towerMats = ([0, 1, 2] as const).map((v) => {
    const tex = getCityTowerTexture(v);
    const emTex = getCityTowerEmissiveTexture(v);
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      normalMap: cityMetalPbr.normalMap,
      roughnessMap: cityMetalPbr.roughnessMap,
      emissive: 0xffffff,
      emissiveMap: emTex,
      emissiveIntensity: 1.45,
      roughness: 0.34,
      metalness: 0.62,
    });
  });

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- 210 Glowing Emissive Skyscrapers (3 architectural variants) ---
  const perVariant = 70;
  const towerMeshes = towerMats.map((m) => new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, perVariant));
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  anim.beacons!.push(beaconMat);

  for (let v = 0; v < 3; v += 1) {
    for (let i = 0; i < perVariant; i += 1) {
      const side = random() > 0.5 ? 1 : -1;
      const z = -230 + random() * 970;
      const pt = roadSidePoint(z, side, 15 + random() * 96);
      const w = 6 + random() * 9.5;
      const h = 18 + random() * 52;
      const d = 6 + random() * 9.5;
      const by = groundedMinY(pt.x, pt.z, Math.max(w, d) * 0.5) - 3;
      pos.set(pt.x, by + h / 2, pt.z);
      rot.set(0, 0, 0);
      scl.set(w, h, d);
      setInst(towerMeshes[v], i, pos, rot, scl, dummy);

      if (h > 46 && i % 3 === 0) {
        addBox(target, [0.35, 10, 0.35], [pt.x, by + h + 5, pt.z], 0x9aa6b2, { metalness: 0.75 });
        const led = new THREE.Mesh(new THREE.SphereGeometry(0.48, 6, 6), beaconMat);
        led.position.set(pt.x, by + h + 10.2, pt.z);
        led.userData.noMerge = true;
        target.add(led);
      }
    }
    towerMeshes[v].instanceMatrix.needsUpdate = true;
    target.add(towerMeshes[v]);
  }

  // --- 8 Dramatic Sweeping Skyward Neon Searchlights across the Twilight Metropolis! ---
  const searchColors = [0x4de8ff, 0xff4d94, 0xffd166, 0xa86bff];
  for (let s = 0; s < 8; s += 1) {
    const side = s % 2 === 0 ? -1 : 1;
    const z = 670 - s * 105;
    const pt = roadSidePoint(z, side, 36 + (s % 3) * 14);
    addSkySearchlight(
      target,
      pt.x,
      terrainHeight(pt.x, pt.z) + 12,
      pt.z,
      searchColors[s % searchColors.length],
      165,
      0.38 + (s % 3) * 0.14,
      s * 1.4,
    );
  }

  // --- Floating Glowing Cyber Billboards & Roadside Holographic Ad Totems ---
  const billboardMats = ([0, 1, 2] as const).map(
    (v) =>
      new THREE.MeshStandardMaterial({
        map: getCyberBillboardTexture(v),
        emissive: 0xffffff,
        emissiveMap: getCyberBillboardTexture(v),
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }),
  );
  for (let i = 0; i < 12; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 685 - i * 74;
    const pt = roadSidePoint(z, side, 12.5);
    const by = terrainHeight(pt.x, pt.z);
    const totem = new THREE.Group();
    totem.position.set(pt.x, by, pt.z);
    totem.rotation.y = side > 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
    addBox(totem, [0.55, 11.5, 0.55], [0, 3.8, 0], 0x202832, { metalness: 0.8 });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.4, 0.32), billboardMats[i % 3]);
    panel.position.set(0, 7.6, 0);
    totem.add(panel);
    addGlowHalo(totem, 0, 7.6, 0.35, searchColors[i % 3], 6.5, 0.55, target);
    target.add(totem);
  }

  // --- Glowing Highway Streetlamps with additive light halos! ---
  const lampCount = 46;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a333d, metalness: 0.78, roughness: 0.28 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0x9bf6ff,
    emissive: 0x5ce1e6,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const poles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 9.2, 0.24), poleMat, lampCount * 2);
  const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.18, 0.24), poleMat, lampCount * 2);
  const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.18, 0.38), glowMat, lampCount * 2);
  let lIdx = 0;
  for (let i = 0; i < lampCount; i += 1) {
    const z = 152 + i * 13.0;
    const elev = roadElevation(z);
    const yaw = roadHeading(z);
    rot.set(0, yaw, 0);
    scl.set(1, 1, 1);
    for (const side of [-1, 1]) {
      const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 1.8));
      pos.set(pt.x, elev + 3.2, pt.z);
      setInst(poles, lIdx, pos, rot, scl, dummy);
      const armPt = roadPoint(z, side * (ROAD_HALF_WIDTH + 0.6));
      pos.set(armPt.x, elev + 7.6, armPt.z);
      setInst(arms, lIdx, pos, rot, scl, dummy);
      const bulbPt = roadPoint(z, side * (ROAD_HALF_WIDTH - 0.1));
      pos.set(bulbPt.x, elev + 7.45, bulbPt.z);
      setInst(bulbs, lIdx, pos, rot, scl, dummy);
      if (i % 2 === 0) {
        addGlowHalo(target, bulbPt.x, elev + 7.25, bulbPt.z, side === -1 ? 0x5ce1e6 : 0xff70a6, 4.4, 0.62, target);
      }
      lIdx += 1;
    }
  }
  [poles, arms, bulbs].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    target.add(m);
  });

  // --- Neon Highway Overpass Arches with Digital Billboards & real colored neon point lights! ---
  const billboards = [
    { z: 585, text: 'APEX GP · NEO CITY', bg: '#0c1824', fg: '#5ce1e6', lightCol: 0x5ce1e6 },
    { z: 335, text: 'TURBO DISTRICT', bg: '#240f1c', fg: '#ff5a8a', lightCol: 0xff4d94 },
    { z: 185, text: 'HYPERWAY EXIT', bg: '#1e190c', fg: '#ffd166', lightCol: 0xffd166 },
  ];
  for (const bb of billboards) {
    const g = new THREE.Group();
    const pt = roadPoint(bb.z);
    g.position.set(pt.x, roadElevation(bb.z), pt.z);
    g.rotation.set(roadSlopePitch(bb.z), roadHeading(bb.z), 0, 'YXZ');
    for (const side of [-1, 1]) {
      addBox(g, [0.95, 13.5, 1.1], [side * (ROAD_HALF_WIDTH + 1.8), 3.6, 0], 0x202830, { metalness: 0.72 });
      addBox(g, [0.24, 6.6, 0.28], [side * (ROAD_HALF_WIDTH + 1.25), 5.2, 0], bb.lightCol, {
        emissive: bb.lightCol,
        emissiveIntensity: 2.4,
      });
    }
    addBox(g, [ROAD_HALF_WIDTH * 2 + 4.8, 1.2, 1.2], [0, 9.6, 0], 0x202830, { metalness: 0.72 });
    addBox(g, [ROAD_HALF_WIDTH * 1.8, 0.22, 0.35], [0, 8.95, 0], bb.lightCol, {
      emissive: bb.lightCol,
      emissiveIntensity: 2.4,
    });
    addPulsePointLight(target, g, 0, 8.4, 0, bb.lightCol, 68, 46, 2.2, 7.2);
    const sign = makeTextSprite(bb.text, bb.bg, bb.fg);
    sign.scale.set(12.2, 2.9, 1);
    sign.position.set(0, 11.4, 0.4);
    g.add(sign);
    target.add(g);
  }

  // --- Elevated Monorail Viaduct crossing OVER the highway + ANIMATED High-Speed Train (z = 455) ---
  if (!getActiveRoadCircuit()) {
    const center = roadPoint(455);
    const elev = roadElevation(455);
    const yaw = roadHeading(455);
    const viaduct = new THREE.Group();
    viaduct.position.set(center.x, elev, center.z);
    viaduct.rotation.y = yaw;
    addBox(viaduct, [110, 1.8, 4.4], [0, 13.0, 0], 0x3b444e, { metalness: 0.55 });
    addBox(viaduct, [110, 0.26, 0.28], [0, 13.9, 2.15], 0x5ce1e6, {
      emissive: 0x32d9e6,
      emissiveIntensity: 2.2,
    });
    for (const px of [-26, 26]) {
      addBox(viaduct, [2.4, 19, 3.4], [px, 3.5, 0], 0x2c343d, { metalness: 0.55 });
    }
    addPulsePointLight(target, viaduct, 0, 12.0, 0, 0x5ce1e6, 56, 44, 1.9, 0);
    target.add(viaduct);

    const train = new THREE.Group();
    train.userData.noMerge = true;
    const trainMat = new THREE.MeshStandardMaterial({ color: 0xeef5fa, metalness: 0.65, roughness: 0.2 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0x7ef6ff, emissive: 0x3be0f0, emissiveIntensity: 2.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(24, 2.8, 3.0), trainMat);
    body.position.y = 1.6;
    body.userData.noMerge = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(24.2, 0.75, 3.1), winMat);
    stripe.position.y = 1.9;
    stripe.userData.noMerge = true;
    train.add(body, stripe);
    target.add(train);
    anim.shuttles!.push({
      obj: train,
      cx: center.x,
      cy: elev + 13.9,
      cz: center.z,
      spanX: 44,
      speed: 0.95,
      phase: 0,
      angleY: yaw,
    });
    registerAmbientSound(target, { kind: 'metro', object: train, maxDist: 185 });
  }

  // --- 7 Animated Flying Cyber-Traffic Drones weaving between skyscrapers (fixed forward orientation!) ---
  for (let d = 0; d < 7; d += 1) {
    const drone = new THREE.Group();
    drone.userData.noMerge = true;
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 4.4), poleMat);
    hull.userData.noMerge = true;
    const accentCol = d % 2 === 0 ? 0x5ce1e6 : 0xff5a8a;
    const headLight = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.24, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c8, emissiveIntensity: 3.0 }),
    );
    headLight.position.set(0, 0.05, -2.25);
    headLight.userData.noMerge = true;
    const tailGlow = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.28, 0.35),
      new THREE.MeshStandardMaterial({ color: accentCol, emissive: accentCol, emissiveIntensity: 3.0 }),
    );
    tailGlow.position.set(0, 0.05, 2.25);
    tailGlow.userData.noMerge = true;
    drone.add(hull, headLight, tailGlow);
    addGlowHalo(drone, 0, 0.1, 2.5, accentCol, 4.2, 0.75);
    target.add(drone);
    anim.orbiters!.push({
      obj: drone,
      cx: (d % 2 === 0 ? -1 : 1) * 18,
      cy: 22 + (d % 4) * 6,
      cz: 610 - d * 105,
      rx: 34,
      rz: 26,
      speed: 0.58 + (d % 3) * 0.12,
      phase: d * 1.5,
    });
  }

  // --- Giant Illuminated City Ferris Wheel (z = 525, right skyline!) ---
  {
    const pt = roadSidePoint(525, 1, 32);
    addFerrisWheel(target, pt.x, pt.z, 0.35);
  }

  // --- Urban Park with Animated Playground, Park Benches, Dogs & Cats (z = 385, left) ---
  {
    const pk = roadSidePoint(385, -1, 24);
    addPlayground(target, pk.x, pk.z, 0.25);
    addParkBench(target, pk.x + 11, pk.z + 5, -1.5);
    addParkBench(target, pk.x + 11, pk.z - 3, -1.5);
    addPet(target, pk.x + 8, pk.z + 1, 0.6, 'dog');
    addPet(target, pk.x + 9, pk.z - 6, -0.8, 'cat');
  }
  for (const bz of [630, 260, 150]) {
    const side: -1 | 1 = bz % 20 === 0 ? 1 : -1;
    const pt = roadSidePoint(bz, side, 11.5);
    addParkBench(target, pt.x, pt.z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    addPet(target, pt.x - side * 1.8, pt.z + 2.2, 0.4, bz === 260 ? 'cat' : 'dog');
  }

  // --- Commercial Passenger Jet with contrails + City Birds ---
  addAirplane(target, -18, 76, 0x5ce1e6, 56, 0.7);
  for (let b = 0; b < 5; b += 1) {
    addFlappingBird(target, (b - 2) * 24, 22 + b * 4, 540 - b * 110, 24, 22, 0xd8e0e6, 0.85, 0.62, b * 1.2);
  }

  target.userData.earthAnim = anim;
}

export function updateEarthBiomeAnimations(environment: THREE.Group, worldTime: number, dt: number) {
  const anim = environment.userData.earthAnim as EarthBiomeAnimated | undefined;
  if (!anim) return;

  anim.spinZ?.forEach((s) => {
    s.obj.rotation.z += dt * s.speed;
  });
  anim.spinY?.forEach((s) => {
    s.obj.rotation.y += dt * s.speed;
  });
  anim.rockX?.forEach((r) => {
    r.obj.rotation.x = Math.sin(worldTime * r.speed + r.phase) * r.amp;
  });
  anim.smokePlumes?.forEach((sp) => {
    for (let i = 0; i < sp.meshes.length; i += 1) {
      const c = (worldTime * 0.45 + sp.phase + i * 0.25) % 1;
      const m = sp.meshes[i];
      m.position.set(2.6 + c * 2.5, 9.8 + c * sp.height, -1.6 + Math.sin(worldTime + i) * 0.6);
      m.scale.setScalar(0.55 + c * 1.35);
    }
  });
  anim.orbiters?.forEach((o) => {
    const a = worldTime * o.speed + o.phase;
    const vx = -Math.sin(a) * o.rx;
    const vz = Math.cos(a) * o.rz;
    o.obj.position.set(o.cx + Math.cos(a) * o.rx, o.cy + Math.sin(a * 2) * 1.2, o.cz + Math.sin(a) * o.rz);
    // Forward is -Z => atan2(-vx, -vz) flies nose-first!
    o.obj.rotation.y = Math.atan2(-vx, -vz);
  });
  anim.shuttles?.forEach((sh) => {
    const t = Math.sin(worldTime * sh.speed + sh.phase) * sh.spanX;
    const cos = Math.cos(sh.angleY);
    const sin = Math.sin(sh.angleY);
    sh.obj.position.set(sh.cx + cos * t, sh.cy, sh.cz - sin * t);
    sh.obj.rotation.y = sh.angleY;
  });
  anim.balloons?.forEach((b) => {
    b.obj.position.y = b.baseY + Math.sin(worldTime * 0.7 + b.phase) * 3.2;
    b.obj.rotation.y += dt * 0.15;
  });
  if (anim.beacons && anim.beacons.length > 0) {
    const on = Math.sin(worldTime * 4.2) > 0.15;
    anim.beacons.forEach((m) => m.color.setHex(on ? 0xff2b2b : 0x450a0a));
  }
  anim.fires?.forEach((f, idx) => {
    const s = 0.85 + Math.sin(worldTime * 14 + idx * 2) * 0.22;
    f.scale.set(s, 0.8 + Math.cos(worldTime * 18 + idx) * 0.3, s);
  });
}
