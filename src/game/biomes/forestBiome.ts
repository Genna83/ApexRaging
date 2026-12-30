import * as THREE from 'three';
import { getCabinEmissiveTexture, getCabinFacadeTexture } from '../biomeTextures';
import { addBox } from '../geometry';
import { addFlickerPointLight, addGlowHalo, addPulsePointLight, addVolumetricSunbeam } from '../lighting';
import { groundedMinY } from '../marsBiome';
import { forkBranchHeading, getActiveRoadCircuit, roadElevation, roadHeading, roadPoint, roadSidePoint, roadSlopePitch, terrainHeight } from '../road';
import { getPbrMaterialSet, makeTextBoard } from '../textures';
import { ROAD_HALF_WIDTH } from '../types';
import { addAirplane, addBear, addButterflies, addDeerOrFawn, addExpressTrain, addFlappingBird, addParkBench, addPet, addPlayground, addWolf, type LandmarkZone, pickClearRoadSidePoint } from '../worldProps';
import { type EarthBiomeAnimated, setInst } from './earthShared';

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
      const sign = makeTextBoard('PINE RIDGE BRIDGE', '#2d1c10', '#ffd166', 8.6, 1.9, 0.28);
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

