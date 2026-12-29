import * as THREE from 'three';
import {
  getEarthTexture,
  getGlacialIceTexture,
  getLunarRockTexture,
  getMayanStoneTexture,
  getPolarPodEmissiveTexture,
  getPolarPodTexture,
  getTropicalBarkTexture,
  getTropicalCanopyTexture,
  getUsFlagTexture,
} from './biomeTextures';
import { getPbrMaterialSet } from './textures';
import { addBox } from './geometry';
import {
  addFlickerPointLight,
  addGlowHalo,
  addPulsePointLight,
  addVolumetricSunbeam,
} from './lighting';
import { groundedMinY } from './marsBiome';
import { registerAmbientSound } from './types';
import {
  forkBranchHeading,
  roadElevation,
  roadHeading,
  roadPoint,
  roadSidePoint,
  roadSlopePitch,
  terrainHeight,
} from './road';
import {
  getSciFiMetalTexture,
  getSolarCellTexture,
  getSpaceshipHullTexture,
  makeTextSprite,
} from './textures';
import { ROAD_HALF_WIDTH } from './types';
import {
  addApolloAstronaut,
  addBear,
  addButterflies,
  addFlappingBird,
  addIgloo,
  addOrbitingSatellite,
  type LandmarkZone,
  pickClearRoadSidePoint,
} from './worldProps';

export interface ExoticBiomeAnimated {
  auroras?: { mesh: THREE.Mesh; basePos: Float32Array; phase: number }[];
  spinZ?: { obj: THREE.Object3D; speed: number }[];
  spinY?: { obj: THREE.Object3D; speed: number }[];
  waddle?: { obj: THREE.Object3D; phase: number }[];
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
  pulseRings?: THREE.MeshStandardMaterial[];
  beacons?: THREE.MeshBasicMaterial[];
  torches?: THREE.Mesh[];
  earth?: THREE.Mesh;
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
// 5. ANTARTIDE (ANTARCTICA 4.0 — 5-CURTAIN AURORA, GLACIAL ARCHES & POLAR BASE)
// ============================================================================
export function buildAntarcticaBiome(target: THREE.Group, random: () => number) {
  const anim: ExoticBiomeAnimated = {
    auroras: [],
    spinZ: [],
    waddle: [],
    beacons: [],
  };

  const iceTex = getGlacialIceTexture();
  const podTex = getPolarPodTexture();
  const podEmissiveTex = getPolarPodEmissiveTexture();
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: iceTex,
    bumpMap: iceTex,
    bumpScale: 0.42,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 1,
    transparent: true,
    opacity: 0.88,
  });
  const snowPbr = getPbrMaterialSet('snow', 3, 3);
  const solidIceMat = new THREE.MeshStandardMaterial({
    color: 0xe6f8ff,
    map: iceTex,
    normalMap: snowPbr.normalMap,
    roughnessMap: snowPbr.roughnessMap,
    roughness: 0.24,
  });
  const podMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: podTex,
    emissive: 0xffc66e,
    emissiveMap: podEmissiveTex,
    emissiveIntensity: 1.85,
    roughness: 0.4,
    metalness: 0.3,
  });

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- 5 Vivid Multi-Layered Shimmering Aurora Australis Curtains across the polar sky ---
  const auroraColors = [0x38ff9c, 0x3ce8ff, 0x9b6bff, 0x52ffbe, 0xff5ad9];
  for (let a = 0; a < 5; a += 1) {
    const geo = new THREE.PlaneGeometry(380, 52, 36, 2);
    const basePos = new Float32Array(geo.attributes.position.array);
    const mat = new THREE.MeshBasicMaterial({
      color: auroraColors[a],
      transparent: true,
      opacity: a < 3 ? 0.26 : 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const ribbon = new THREE.Mesh(geo, mat);
    ribbon.position.set((a - 2) * 48, 108 + a * 16, 320 - a * 165);
    ribbon.rotation.y = (a - 2) * 0.22;
    ribbon.userData.noMerge = true;
    target.add(ribbon);
    anim.auroras!.push({ mesh: ribbon, basePos, phase: a * 1.7 });
  }

  // --- Towering Faceted Glacial Icebergs (48 icebergs) ---
  const bergCount = 48;
  const bergs = new THREE.InstancedMesh(new THREE.ConeGeometry(18, 38, 5), solidIceMat, bergCount);
  for (let i = 0; i < bergCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -220 + (i / bergCount) * 950 + (random() - 0.5) * 26;
    const pt = roadSidePoint(z, side, 60 + random() * 94);
    const rx = 0.75 + random() * 1.45;
    const ry = 0.75 + random() * 1.35;
    pos.set(pt.x, groundedMinY(pt.x, pt.z, 14) + 12 * ry, pt.z);
    rot.set((random() - 0.5) * 0.22, random() * Math.PI * 2, (random() - 0.5) * 0.22);
    scl.set(rx, ry, rx);
    setInst(bergs, i, pos, rot, scl, dummy);
  }
  bergs.instanceMatrix.needsUpdate = true;
  target.add(bergs);

  // --- 165 Crystalline Ice Spires & 120 Snowdrifts/Ice Boulders ---
  const crystals = new THREE.InstancedMesh(new THREE.ConeGeometry(1.8, 10, 5), iceMat, 165);
  for (let i = 0; i < 165; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = roadSidePoint(z, side, 9.5 + random() * 82);
    const rs = (0.9 + random() * 2.0) / 1.8;
    const hs = (4.5 + random() * 9.5) / 10;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 1.4 * hs, pt.z);
    rot.set(0, random() * Math.PI, (random() - 0.5) * 0.45);
    scl.set(rs, hs, rs);
    setInst(crystals, i, pos, rot, scl, dummy);
  }
  crystals.instanceMatrix.needsUpdate = true;
  target.add(crystals);

  const iceBoulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.6, 0), solidIceMat, 120);
  for (let i = 0; i < 120; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -220 + random() * 950;
    const pt = roadSidePoint(z, side, 8.5 + random() * 68);
    const s = 0.55 + random() * 1.4;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.25 * s, pt.z);
    rot.set(random() * 3, random() * 3, random() * 3);
    scl.set(s * 1.25, s * 0.6, s);
    setInst(iceBoulders, i, pos, rot, scl, dummy);
  }
  iceBoulders.instanceMatrix.needsUpdate = true;
  target.add(iceBoulders);

  // --- Glowing Polar Runway Guide Beacons lining the icy highway ---
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x36424d, metalness: 0.72, roughness: 0.35 });
  const polarBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xffa638,
    emissive: 0xff7b14,
    emissiveIntensity: 2.5,
  });
  const beaconCount = 34;
  const bPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.14, 1.8, 6), steelMat, beaconCount * 2);
  const bLamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 8, 6), polarBeaconMat, beaconCount * 2);
  let bi = 0;
  for (let i = 0; i < beaconCount; i += 1) {
    const z = 154 + i * 17.2;
    const elev = roadElevation(z);
    rot.set(0, 0, 0);
    scl.set(1, 1, 1);
    for (const side of [-1, 1]) {
      const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 1.65));
      pos.set(pt.x, elev + 0.8, pt.z);
      setInst(bPosts, bi, pos, rot, scl, dummy);
      pos.set(pt.x, elev + 1.75, pt.z);
      setInst(bLamps, bi, pos, rot, scl, dummy);
      if (i % 2 === 0) addGlowHalo(target, pt.x, elev + 1.8, pt.z, 0xff9830, 3.6, 0.65, target);
      bi += 1;
    }
  }
  bPosts.instanceMatrix.needsUpdate = true;
  bLamps.instanceMatrix.needsUpdate = true;
  target.add(bPosts, bLamps);

  // --- Natural Translucent Glacial Ice Arches with icy cyan glow spanning the track (z = 510, 240) ---
  for (const az of [510, 240]) {
    const g = new THREE.Group();
    const pt = roadPoint(az);
    g.position.set(pt.x, roadElevation(az), pt.z);
    g.rotation.y = roadHeading(az);
    const span = new THREE.Mesh(new THREE.TorusGeometry(18.5, 2.8, 6, 16, Math.PI), solidIceMat);
    span.position.y = -1.2;
    g.add(span);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 5.2, 18, 6), solidIceMat);
      leg.position.set(side * 19, -1, 0);
      g.add(leg);
    }
    addPulsePointLight(target, g, 0, 12.5, 0, 0x4de8ff, 44, 42, 1.4, 0);
    target.add(g);
  }

  // --- Halley-VI Style Elevated Polar Research Base Pods on Hydraulic Piers ---
  for (const ps of [
    { z: 590, side: -1 as const, dist: 28, yaw: 0.35 },
    { z: 380, side: 1 as const, dist: 26, yaw: -0.45 },
    { z: 165, side: -1 as const, dist: 27, yaw: 0.25 },
  ]) {
    const pt = roadSidePoint(ps.z, ps.side, ps.dist);
    const base = new THREE.Group();
    base.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    base.rotation.y = ps.yaw;

    const pod = new THREE.Mesh(new THREE.BoxGeometry(14, 4.4, 7.2), podMat);
    pod.position.y = 5.4;
    base.add(pod);
    for (const lx of [-5.4, 5.4]) {
      for (const lz of [-2.4, 2.4]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 10.5, 8), steelMat);
        leg.position.set(lx, 0.2, lz);
        base.add(leg);
      }
    }
    const radome = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 12, 8),
      new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.35 }),
    );
    radome.position.set(3.5, 9.6, 0);
    base.add(radome);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.42, 6, 6), beaconMat);
    led.position.set(3.5, 12.5, 0);
    led.userData.noMerge = true;
    base.add(led);
    addGlowHalo(base, 3.5, 12.6, 0, 0xff2b2b, 4.4, 0.8, target);
    addPulsePointLight(target, base, 0, 5.2, 4.5, 0xffa84c, 36, 30, 1.3, 0);
    anim.beacons!.push(beaconMat);
    target.add(base);
  }

  // --- Tracked Polar Snowcat Research Vehicles with glowing headlights ---
  for (const sc of [
    { z: 568, side: -1 as const, dist: 16, yaw: 0.45 },
    { z: 360, side: 1 as const, dist: 17, yaw: -0.55 },
  ]) {
    const pt = roadSidePoint(sc.z, sc.side, sc.dist);
    const cat = new THREE.Group();
    cat.position.set(pt.x, groundedMinY(pt.x, pt.z, 2.5), pt.z);
    cat.rotation.y = sc.yaw;
    addBox(cat, [3.2, 1.8, 5.2], [0, 1.6, 0], 0xe85a2a, { roughness: 0.42, metalness: 0.25 });
    addBox(cat, [2.7, 0.9, 2.2], [0, 2.1, -0.8], 0x162430, { roughness: 0.15, metalness: 0.65 });
    for (const tx of [-1.7, 1.7]) {
      addBox(cat, [0.75, 1.0, 5.6], [tx, 0.5, 0], 0x1a2026, { roughness: 0.9 });
    }
    addBox(cat, [2.2, 0.25, 0.18], [0, 1.5, -2.65], 0xfff0b3, { emissive: 0xffe49c, emissiveIntensity: 2.8 });
    addGlowHalo(cat, 0, 1.5, -2.9, 0xfff0b3, 4.2, 0.72, target);
    target.add(cat);
  }

  // --- Frozen Icebreaker Research Ship Landmark (z = 295, right vista) ---
  {
    const pt = roadSidePoint(295, 1, 52);
    const ship = new THREE.Group();
    ship.position.set(pt.x, groundedMinY(pt.x, pt.z, 14), pt.z);
    ship.rotation.y = -0.7;
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.45, metalness: 0.3 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.4 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(10, 8.5, 32), hullMat);
    hull.position.y = 1.2;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(7.2, 11, 4), hullMat);
    bow.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    bow.position.set(0, 2.0, -21.5);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(8.2, 8.5, 11), whiteMat);
    bridge.position.set(0, 9.2, 4);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 6, 10), hullMat);
    funnel.position.set(0, 15, 7);
    addBox(ship, [7.2, 1.4, 0.3], [0, 11.4, -1.6], 0x5ce1e6, { emissive: 0x3ce0f0, emissiveIntensity: 2.4 });
    addGlowHalo(ship, 0, 11.4, -2.2, 0x5ce1e6, 7.5, 0.65, target);
    ship.add(hull, bow, bridge, funnel);
    target.add(ship);
  }

  // --- Spinning Polar Wind Turbines ---
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.3 });
  for (const wt of [
    { z: 625, side: 1 as const, dist: 34 },
    { z: 430, side: -1 as const, dist: 38 },
    { z: 195, side: 1 as const, dist: 35 },
  ]) {
    const pt = roadSidePoint(wt.z, wt.side, wt.dist);
    const turb = new THREE.Group();
    turb.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 1.05, 29, 8), whiteMat);
    mast.position.y = 9.5;
    turb.add(mast);
    const rotor = new THREE.Group();
    rotor.position.set(0, 24, 1.5);
    rotor.userData.noMerge = true;
    for (let b = 0; b < 3; b += 1) {
      const bw = new THREE.Group();
      bw.rotation.z = (b / 3) * Math.PI * 2;
      bw.userData.noMerge = true;
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 10.5, 0.14), whiteMat);
      bl.position.y = 5.4;
      bl.userData.noMerge = true;
      bw.add(bl);
      rotor.add(bw);
    }
    turb.add(rotor);
    anim.spinZ!.push({ obj: rotor, speed: -2.2 });
    target.add(turb);
  }

  // --- Animated Waddling Penguin Colonies (36 penguins!) ---
  const pBodyMat = new THREE.MeshStandardMaterial({ color: 0x111820, roughness: 0.6 });
  const pBellyMat = new THREE.MeshStandardMaterial({ color: 0xf7f5eb, roughness: 0.7 });
  const pBeakMat = new THREE.MeshStandardMaterial({ color: 0xff9e3d, roughness: 0.5 });
  for (let i = 0; i < 36; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -195 + (i / 36) * 890 + (random() - 0.5) * 18;
    const pt = roadSidePoint(z, side, 8 + random() * 20);
    const penguin = new THREE.Group();
    penguin.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    penguin.rotation.y = random() * Math.PI * 2;
    penguin.userData.noMerge = true;

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 6), pBodyMat);
    body.scale.set(0.7, 1.4, 0.7);
    body.position.y = 1.0;
    body.userData.noMerge = true;
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), pBellyMat);
    belly.position.set(0, 1.0, 0.52);
    belly.scale.set(0.7, 1.2, 0.3);
    belly.userData.noMerge = true;
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 5), pBeakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.85, 0.72);
    beak.userData.noMerge = true;
    penguin.add(body, belly, beak);
    target.add(penguin);
    anim.waddle!.push({ obj: penguin, phase: i * 0.9 });
    if (i % 3 === 0) {
      registerAmbientSound(target, { kind: 'animal', object: penguin, maxDist: 65 });
    }
  }

  // --- Carved Snow-Brick Igloos with warm interior glow ---
  for (const ig of [
    { z: 650, side: 1 as const, dist: 19, yaw: -0.9 },
    { z: 545, side: -1 as const, dist: 21, yaw: 0.8 },
    { z: 425, side: 1 as const, dist: 22, yaw: -1.1 },
    { z: 220, side: -1 as const, dist: 20, yaw: 0.7 },
    { z: 110, side: 1 as const, dist: 21, yaw: -0.6 },
  ]) {
    const pt = roadSidePoint(ig.z, ig.side, ig.dist);
    addIgloo(target, pt.x, pt.z, ig.yaw);
  }

  // --- Polar Bears roaming near the ice ridges ---
  for (const pb of [
    { z: 605, side: 1 as const, dist: 18 },
    { z: 465, side: -1 as const, dist: 19 },
    { z: 335, side: -1 as const, dist: 21 },
    { z: 175, side: 1 as const, dist: 18 },
  ]) {
    const pt = roadSidePoint(pb.z, pb.side, pb.dist);
    addBear(target, pt.x, pt.z, pb.side * -0.7, true);
  }

  // --- Arctic Petrels / Snowy Birds with flapping wings ---
  for (let b = 0; b < 6; b += 1) {
    addFlappingBird(target, (b - 2.5) * 26, 26 + b * 4, 560 - b * 115, 28, 22, 0xf2f8fc, 1.05, 0.52, b * 1.4);
  }

  target.userData.exoticAnim = anim;
}

// ============================================================================
// 6. FORESTA AMAZZONICA (AMAZON 4.0 — VOLUMETRIC CANOPY BEAMS & BIOLUMINESCENCE)
// ============================================================================
export function buildAmazonBiome(target: THREE.Group, random: () => number) {
  const anim: ExoticBiomeAnimated = {
    orbiters: [],
    torches: [],
  };

  const tropBarkPbr = getPbrMaterialSet('bark_oak', 1, 3);
  const palmBarkPbr = getPbrMaterialSet('bark_palm', 1, 3);
  const tropFoliagePbr = getPbrMaterialSet('jungle', 2, 2);
  const vineFoliagePbr = getPbrMaterialSet('pine', 1, 3);
  const mayanTex = getMayanStoneTexture();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tropBarkPbr.map,
    normalMap: tropBarkPbr.normalMap,
    roughnessMap: tropBarkPbr.roughnessMap,
    roughness: 0.94,
  });
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: palmBarkPbr.map,
    normalMap: palmBarkPbr.normalMap,
    roughnessMap: palmBarkPbr.roughnessMap,
    roughness: 0.94,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tropFoliagePbr.map,
    normalMap: tropFoliagePbr.normalMap,
    roughnessMap: tropFoliagePbr.roughnessMap,
    roughness: 0.82,
  });
  const palmFrondMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tropFoliagePbr.map,
    normalMap: tropFoliagePbr.normalMap,
    roughnessMap: tropFoliagePbr.roughnessMap,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const templeRockPbr = getPbrMaterialSet('rock', 3, 3);
  const mayanMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mayanTex,
    normalMap: templeRockPbr.normalMap,
    roughnessMap: templeRockPbr.roughnessMap,
    roughness: 0.9,
  });

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- SPECIES 1: 210 Giant Emergent Kapok / Ceiba Umbrella Rainforest Trees ---
  const kapokCount = 210;
  const kapokTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 1.35, 13.5, 7), trunkMat, kapokCount);
  const kapokCrownsA = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(5.2, 1), canopyMat, kapokCount);
  const kapokCrownsB = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.8, 1), canopyMat, kapokCount);
  const kapokCrownsC = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(3.4, 1), canopyMat, kapokCount);
  const kapokVines = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.06, 0.09, 9.5, 4),
    new THREE.MeshStandardMaterial({
      color: 0xb4dc9c,
      map: vineFoliagePbr.map,
      normalMap: vineFoliagePbr.normalMap,
      roughness: 0.92,
    }),
    kapokCount,
  );
  const lushTints = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xcff7c2),
    new THREE.Color(0xa6e89e),
    new THREE.Color(0xdcf590),
    new THREE.Color(0x90d99e),
  ];

  const jungleZones: LandmarkZone[] = [
    { ...roadSidePoint(455, 1, 14), r: 22 },
    { ...roadSidePoint(455, -1, 14), r: 22 },
    { ...roadSidePoint(35, 1, 22), r: 24 },
  ];
  for (let i = 0; i < kapokCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -235 + random() * 980;
    const pt = pickClearRoadSidePoint(z, side, 13.5, 105, random, jungleZones, 4);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.82 + random() * 1.2;
    const tint = lushTints[Math.floor(random() * lushTints.length)];

    pos.set(pt.x, by + 5.2 * s, pt.z);
    rot.set((random() - 0.5) * 0.08, random() * Math.PI * 2, (random() - 0.5) * 0.08);
    scl.set(s, s, s);
    setInst(kapokTrunks, i, pos, rot, scl, dummy);

    pos.set(pt.x, by + 12.2 * s, pt.z);
    scl.set(s * 1.25, s * 0.52, s * 1.25);
    setInst(kapokCrownsA, i, pos, rot, scl, dummy);
    kapokCrownsA.setColorAt(i, tint);

    pos.set(pt.x + 2.8 * s, by + 11.4 * s, pt.z + 1.8 * s);
    scl.set(s * 1.15, s * 0.48, s * 1.15);
    setInst(kapokCrownsB, i, pos, rot, scl, dummy);
    kapokCrownsB.setColorAt(i, tint);

    pos.set(pt.x - 2.6 * s, by + 11.2 * s, pt.z - 2.0 * s);
    scl.set(s * 1.1, s * 0.46, s * 1.1);
    setInst(kapokCrownsC, i, pos, rot, scl, dummy);
    kapokCrownsC.setColorAt(i, tint);

    pos.set(pt.x + 2.4 * s, by + 6.5 * s, pt.z + 1.4 * s);
    rot.set(0, 0, (random() - 0.5) * 0.12);
    scl.set(1, s, 1);
    setInst(kapokVines, i, pos, rot, scl, dummy);
  }
  [kapokTrunks, kapokCrownsA, kapokCrownsB, kapokCrownsC, kapokVines].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    target.add(m);
  });

  // --- SPECIES 2: 165 Slender Curved Tropical Palms & Açaí Palms ---
  const palmCount = 165;
  const palmTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.42, 11.5, 6), palmTrunkMat, palmCount);
  const palmFronds = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 5.2), palmFrondMat, palmCount * 6);
  for (let i = 0; i < palmCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = pickClearRoadSidePoint(z, side, 11, 90, random, jungleZones, 3);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.72 + random() * 0.88;
    const lean = (random() - 0.5) * 0.28;
    pos.set(pt.x, by + 4.8 * s, pt.z);
    rot.set(lean * 0.5, random() * Math.PI * 2, lean);
    scl.set(s, s, s);
    setInst(palmTrunks, i, pos, rot, scl, dummy);

    const topX = pt.x - Math.sin(lean) * 5.2 * s;
    const topY = by + 10.2 * s;
    for (let f = 0; f < 6; f += 1) {
      const ang = (f / 6) * Math.PI * 2 + i * 0.3;
      pos.set(topX + Math.cos(ang) * 2.1 * s, topY - 0.35 * s, pt.z + Math.sin(ang) * 2.1 * s);
      rot.set(0.68, ang, 0, 'YXZ');
      scl.set(s, s, s);
      setInst(palmFronds, i * 6 + f, pos, rot, scl, dummy);
    }
  }
  palmTrunks.instanceMatrix.needsUpdate = true;
  palmFronds.instanceMatrix.needsUpdate = true;
  target.add(palmTrunks, palmFronds);

  // --- SPECIES 3: 160 Broad-Leaf Mahogany / Jungle Fig Trees ---
  const figCount = 160;
  const figTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.65, 8.2, 6), trunkMat, figCount);
  const figDomes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(3.8, 1), canopyMat, figCount);
  for (let i = 0; i < figCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -235 + random() * 975;
    const pt = roadSidePoint(z, side, 12 + random() * 95);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.7 + random() * 1.1;
    pos.set(pt.x, by + 3.2 * s, pt.z);
    rot.set(0, random() * Math.PI * 2, 0);
    scl.set(s, s, s);
    setInst(figTrunks, i, pos, rot, scl, dummy);

    pos.set(pt.x, by + 7.4 * s, pt.z);
    scl.set(s * 1.15, s * 0.85, s * 1.15);
    setInst(figDomes, i, pos, rot, scl, dummy);
    figDomes.setColorAt(i, lushTints[Math.floor(random() * lushTints.length)]);
  }
  figTrunks.instanceMatrix.needsUpdate = true;
  figDomes.instanceMatrix.needsUpdate = true;
  if (figDomes.instanceColor) figDomes.instanceColor.needsUpdate = true;
  target.add(figTrunks, figDomes);

  // --- SPECIES 4: 180 Giant Understory Ferns & Colorful Tropical Flowers right along the road ---
  const fernCount = 180;
  const fernLeaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 3.6), palmFrondMat, fernCount * 5);
  for (let i = 0; i < fernCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = roadSidePoint(z, side, 8.5 + random() * 38);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.65 + random() * 0.95;
    for (let f = 0; f < 5; f += 1) {
      const ang = (f / 5) * Math.PI * 2 + i;
      pos.set(pt.x + Math.cos(ang) * 1.1 * s, by + 1.1 * s, pt.z + Math.sin(ang) * 1.1 * s);
      rot.set(0.82, ang, 0, 'YXZ');
      scl.set(s, s, s);
      setInst(fernLeaves, i * 5 + f, pos, rot, scl, dummy);
    }
  }
  fernLeaves.instanceMatrix.needsUpdate = true;
  target.add(fernLeaves);

  // Tropical Hibiscus & Heliconia blooms lining the jungle edge
  const flowerCount = 150;
  const flowers = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x3a1018, emissiveIntensity: 0.4, roughness: 0.5 }),
    flowerCount,
  );
  const flowerTints = [
    new THREE.Color(0xff3b5c),
    new THREE.Color(0xff9f24),
    new THREE.Color(0xffdf38),
    new THREE.Color(0xd94dff),
  ];
  for (let i = 0; i < flowerCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -220 + random() * 950;
    const pt = roadSidePoint(z, side, 7.8 + random() * 24);
    const s = 0.7 + random() * 0.9;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.85 * s, pt.z);
    rot.set(random(), random() * Math.PI, random());
    scl.set(s, s, s);
    setInst(flowers, i, pos, rot, scl, dummy);
    flowers.setColorAt(i, flowerTints[i % flowerTints.length]);
  }
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  target.add(flowers);

  // --- 10 Slanted Golden-Emerald Volumetric Jungle Canopy Sunbeams! ---
  for (const sbZ of [695, 615, 535, 470, 395, 315, 245, 175, 105, 35]) {
    const pt = roadPoint(sbZ, (sbZ % 2 === 0 ? -1 : 1) * 4);
    addVolumetricSunbeam(target, pt.x - 8, roadElevation(sbZ) - 1, pt.z, 0xd4ff9e, 2.8, 12.2, 60, 0.18, -0.36, 0.14);
  }

  // --- Overgrown Mayan Step Pyramids with glowing emerald altars! ---
  for (const py of [
    { z: 590, side: 1 as const, dist: 44, scale: 1.15 },
    { z: 335, side: -1 as const, dist: 46, scale: 1.3 },
    { z: 145, side: 1 as const, dist: 48, scale: 1.05 },
  ]) {
    const pt = roadSidePoint(py.z, py.side, py.dist);
    const g = new THREE.Group();
    g.position.set(pt.x, groundedMinY(pt.x, pt.z, 16 * py.scale) - 2, pt.z);
    g.scale.setScalar(py.scale);
    for (let step = 0; step < 4; step += 1) {
      const w = 26 - step * 4.8;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 4.4, w), mayanMat);
      tier.position.y = 2.2 + step * 4.2;
      g.add(tier);
    }
    const shrine = new THREE.Mesh(new THREE.BoxGeometry(6.2, 4.2, 6.2), mayanMat);
    shrine.position.y = 20.2;
    const emerald = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.5, 0),
      new THREE.MeshStandardMaterial({ color: 0x52ffb0, emissive: 0x20e888, emissiveIntensity: 3.2 }),
    );
    emerald.position.y = 23.8;
    g.add(shrine, emerald);
    addGlowHalo(g, 0, 24.0, 0, 0x39ff96, 9.5, 0.8, target);
    target.add(g);
  }

  // --- Ancient Carved Mayan Temple Archway spanning the road with real flickering torches! ---
  const torchFlameMat = new THREE.MeshStandardMaterial({
    color: 0xffb338,
    emissive: 0xff7314,
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });
  for (const az of [455, 225]) {
    const arch = new THREE.Group();
    const pt = roadPoint(az);
    arch.position.set(pt.x, roadElevation(az), pt.z);
    arch.rotation.set(roadSlopePitch(az), roadHeading(az), 0, 'YXZ');

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 14.5, 3.6), mayanMat);
      pillar.position.set(side * (ROAD_HALF_WIDTH + 2.4), 4.0, 0);
      arch.add(pillar);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.82, 2.4, 5), torchFlameMat);
      flame.position.set(side * (ROAD_HALF_WIDTH + 2.4), 12.2, 0);
      flame.userData.noMerge = true;
      arch.add(flame);
      anim.torches!.push(flame);
      addFlickerPointLight(target, arch, side * (ROAD_HALF_WIDTH + 2.4), 12.6, 0.6, 0xff942e, 48, 38, 5.8);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 8.6, 2.8, 3.8), mayanMat);
    lintel.position.set(0, 10.2, 0);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 4.4, 1.8, 2.8), mayanMat);
    crown.position.set(0, 12.3, 0);
    arch.add(lintel, crown);
    if (az === 455) {
      const sign = makeTextSprite('EL DORADO TEMPLE', '#14261a', '#ffd166');
      sign.scale.set(10.5, 2.4, 1);
      sign.position.set(0, 14.5, 0.6);
      arch.add(sign);
    }
    target.add(arch);
  }

  // --- 115 Bioluminescent Giant Jungle Mushrooms lining the damp forest edge! ---
  const mushCount = 115;
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xe6e0c8, roughness: 0.78 });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x52ffca,
    emissive: 0x20e89c,
    emissiveIntensity: 2.1,
    roughness: 0.25,
  });
  const mStems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.4, 2.6, 7), stemMat, mushCount);
  const mCaps = new THREE.InstancedMesh(new THREE.SphereGeometry(1.4, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat, mushCount);
  for (let i = 0; i < mushCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -215 + random() * 930;
    const pt = roadSidePoint(z, side, 9.2 + random() * 26);
    const by = terrainHeight(pt.x, pt.z);
    const s = 0.65 + random() * 1.15;
    rot.set(0, random() * Math.PI, 0);
    scl.set(s, s, s);
    pos.set(pt.x, by + 0.9 * s, pt.z);
    setInst(mStems, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 2.0 * s, pt.z);
    setInst(mCaps, i, pos, rot, scl, dummy);
    if (i % 5 === 0) {
      addGlowHalo(target, pt.x, by + 2.5 * s, pt.z, 0x39ffba, 3.8 * s, 0.55, target);
    }
  }
  mStems.instanceMatrix.needsUpdate = true;
  mCaps.instanceMatrix.needsUpdate = true;
  target.add(mStems, mCaps);

  // --- Jungle Stilt Huts (Palafitte) on deep stilts ---
  const hutBody = new THREE.InstancedMesh(new THREE.BoxGeometry(5.2, 3.2, 5.2), new THREE.MeshStandardMaterial({ color: 0x8a5a35, roughness: 1 }), 32);
  const hutRoofs = new THREE.InstancedMesh(new THREE.ConeGeometry(4.6, 3.2, 4), new THREE.MeshStandardMaterial({ color: 0x3d7d42, roughness: 1 }), 32);
  const hutBases = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.2, 2.6, 5.5, 6), trunkMat, 32);
  for (let i = 0; i < 32; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -210 + random() * 930;
    const pt = roadSidePoint(z, side, 17 + random() * 64);
    const by = terrainHeight(pt.x, pt.z);
    scl.set(1, 1, 1);
    rot.set(0, 0, 0);
    pos.set(pt.x, by - 1.2, pt.z);
    setInst(hutBases, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 2.4, pt.z);
    setInst(hutBody, i, pos, rot, scl, dummy);
    rot.set(0, Math.PI / 4, 0);
    pos.set(pt.x, by + 5.5, pt.z);
    setInst(hutRoofs, i, pos, rot, scl, dummy);
  }
  [hutBases, hutBody, hutRoofs].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    target.add(m);
  });

  // --- Animated Colorful Macaw Parrots with flapping wings + Blue Morpho Butterflies ---
  const macawColors = [0xff3b30, 0xffd166, 0x26b5e8];
  for (let m = 0; m < 9; m += 1) {
    addFlappingBird(
      target,
      (m - 4) * 20,
      20 + (m % 3) * 5,
      610 - m * 85,
      24,
      20,
      macawColors[m % 3],
      1.05,
      0.68 + (m % 4) * 0.07,
      m * 1.1,
    );
  }
  const morphoPalette: [string, string][] = [
    ['#1ec8ff', '#0b1c36'],
    ['#39ff96', '#0e2b1c'],
    ['#ffd166', '#2b1c0e'],
  ];
  for (const bz of [620, 505, 410, 300, 200]) {
    const pt = roadSidePoint(bz, bz % 20 === 0 ? 1 : -1, 12);
    addButterflies(target, pt.x, pt.z, 8, morphoPalette);
  }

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

  target.userData.exoticAnim = anim;
}

// ============================================================================
// 7. PAESAGGIO LUNARE (MOON 4.0 — EARTHRISE, ARTEMIS COLONY & MASS DRIVER)
// ============================================================================
export function buildMoonBiome(target: THREE.Group, random: () => number) {
  const anim: ExoticBiomeAnimated = {
    spinY: [],
    orbiters: [],
    pulseRings: [],
    beacons: [],
  };

  const earthTex = getEarthTexture();
  const lunarRockTex = getLunarRockTexture();
  const sciFiTex = getSciFiMetalTexture();
  const solarTex = getSolarCellTexture();
  const hullTex = getSpaceshipHullTexture();

  const lunarPbr = getPbrMaterialSet('rock', 3, 3);
  const lunarMetalPbr = getPbrMaterialSet('metal', 2, 2);
  const lunarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: lunarRockTex,
    normalMap: lunarPbr.normalMap,
    roughnessMap: lunarPbr.roughnessMap,
    roughness: 0.94,
  });
  const sciFiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sciFiTex,
    normalMap: lunarMetalPbr.normalMap,
    roughnessMap: lunarMetalPbr.roughnessMap,
    metalness: 0.72,
    roughness: 0.32,
  });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: solarTex, metalness: 0.68, roughness: 0.16, clearcoat: 1 });
  const goldFoilMat = new THREE.MeshStandardMaterial({ color: 0xe6b53a, metalness: 0.88, roughness: 0.26 });

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- Giant Glowing EARTHRISE hanging in the pitch-black lunar sky! ---
  {
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(72, 32, 22),
      new THREE.MeshBasicMaterial({ map: earthTex, fog: false }),
    );
    earth.position.set(140, 175, -280);
    earth.userData.noMerge = true;
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(78, 26, 18),
      new THREE.MeshBasicMaterial({
        color: 0x4da6ff,
        transparent: true,
        opacity: 0.24,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.copy(earth.position);
    halo.userData.noMerge = true;
    target.add(earth, halo);
    anim.earth = earth;
  }

  // --- 110 Multi-Ring Tycho Impact Craters & 200 Angular Lunar Boulders ---
  const craterCount = 110;
  const craterRims = new THREE.InstancedMesh(new THREE.TorusGeometry(4.5, 0.72, 6, 16), lunarMat, craterCount);
  const craterFloors = new THREE.InstancedMesh(
    new THREE.CircleGeometry(4.2, 16),
    new THREE.MeshStandardMaterial({
      color: 0x454952,
      map: lunarPbr.map,
      normalMap: lunarPbr.normalMap,
      roughnessMap: lunarPbr.roughnessMap,
      roughness: 0.98,
    }),
    craterCount,
  );
  for (let i = 0; i < craterCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = roadSidePoint(z, side, 11 + random() * 88);
    const s = 0.5 + random() * 1.65;
    const by = groundedMinY(pt.x, pt.z, 4 * s);
    pos.set(pt.x, by + 0.15, pt.z);
    rot.set(Math.PI / 2, 0, random() * Math.PI);
    scl.set(s, s, 0.85);
    setInst(craterRims, i, pos, rot, scl, dummy);
    pos.set(pt.x, by + 0.05, pt.z);
    rot.set(-Math.PI / 2, 0, 0);
    scl.set(s, s, 1);
    setInst(craterFloors, i, pos, rot, scl, dummy);
  }
  craterRims.instanceMatrix.needsUpdate = true;
  craterFloors.instanceMatrix.needsUpdate = true;
  target.add(craterRims, craterFloors);

  const rockCount = 200;
  const moonRocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.45, 0), lunarMat, rockCount);
  for (let i = 0; i < rockCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = roadSidePoint(z, side, 8.5 + random() * 82);
    const s = 0.4 + random() * 1.45;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.35 * s, pt.z);
    rot.set(random() * 3, random() * 3, random() * 3);
    scl.set(s, s * (0.55 + random() * 0.65), s);
    setInst(moonRocks, i, pos, rot, scl, dummy);
  }
  moonRocks.instanceMatrix.needsUpdate = true;
  target.add(moonRocks);

  const ridgeCount = 34;
  const ridges = new THREE.InstancedMesh(new THREE.ConeGeometry(26, 40, 6), lunarMat, ridgeCount);
  for (let i = 0; i < ridgeCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -210 + (i / ridgeCount) * 930;
    const pt = roadSidePoint(z, side, 92 + random() * 82);
    const rs = 0.85 + random() * 1.35;
    pos.set(pt.x, groundedMinY(pt.x, pt.z, 18) + 12 * rs, pt.z);
    rot.set(0, random() * Math.PI, 0);
    scl.set(rs, rs * 0.88, rs);
    setInst(ridges, i, pos, rot, scl, dummy);
  }
  ridges.instanceMatrix.needsUpdate = true;
  target.add(ridges);

  // --- Glowing Cyan LED Lunar Track Guide Pylons along the entire highway! ---
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x7ef6ff,
    emissive: 0x3ce0f0,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const pylonCount = 40;
  const pPosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1.45, 0.2), sciFiMat, pylonCount * 2);
  const pTips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), cyanMat, pylonCount * 2);
  let pi = 0;
  for (let i = 0; i < pylonCount; i += 1) {
    const z = 152 + i * 14.8;
    const elev = roadElevation(z);
    rot.set(0, roadHeading(z), 0);
    scl.set(1, 1, 1);
    for (const side of [-1, 1]) {
      const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 1.45));
      pos.set(pt.x, elev + 0.65, pt.z);
      setInst(pPosts, pi, pos, rot, scl, dummy);
      pos.set(pt.x, elev + 1.42, pt.z);
      setInst(pTips, pi, pos, rot, scl, dummy);
      if (i % 3 === 0) addGlowHalo(target, pt.x, elev + 1.5, pt.z, 0x5ce1e6, 3.4, 0.65, target);
      pi += 1;
    }
  }
  pPosts.instanceMatrix.needsUpdate = true;
  pTips.instanceMatrix.needsUpdate = true;
  target.add(pPosts, pTips);

  // --- Tranquility Base Illuminated Archway Corridor (z = 380..470) ---
  for (let z = 380; z <= 470; z += 18) {
    const arch = new THREE.Group();
    const pt = roadPoint(z);
    arch.position.set(pt.x, roadElevation(z), pt.z);
    arch.rotation.set(roadSlopePitch(z), roadHeading(z), 0, 'YXZ');
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.8, 12.5, 1.0), sciFiMat);
      leg.position.set(side * (ROAD_HALF_WIDTH + 1.3), 3.2, 0);
      arch.add(leg);
      addGlowHalo(arch, side * (ROAD_HALF_WIDTH + 0.7), 6.2, 0, 0x5ce1e6, 4.5, 0.65, target);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.4, 0.8, 1.1), sciFiMat);
    bar.position.set(0, 9.2, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 1.6, 0.2, 0.38), cyanMat);
    strip.position.set(0, 8.72, 0);
    arch.add(bar, strip);
    if (z === 452 || z === 398) {
      addPulsePointLight(target, arch, 0, 8.2, 0, 0x5ce1e6, 56, 44, 2.0, 0);
    }
    if (z === 470) {
      const sign = makeTextSprite('TRANQUILITY BASE · 0.28G', '#0b101c', '#5ce1e6');
      sign.scale.set(12, 2.6, 1);
      sign.position.set(0, 10.9, 0.3);
      arch.add(sign);
    }
    target.add(arch);
  }

  // --- Electromagnetic Mass-Driver Launch Track ascending toward Earth with pulsing cyan rings! ---
  {
    const pt = roadSidePoint(300, 1, 18);
    const md = new THREE.Group();
    md.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    const earthPos = new THREE.Vector3(140, 175, -280);
    md.rotation.y = Math.atan2(-(earthPos.x - md.position.x), -(earthPos.z - md.position.z));
    md.userData.noCollision = true;
    // Wide, flat glowing approach apron so entering from the track is effortless
    const apron = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.25, 26), sciFiMat);
    apron.position.set(0, 0.12, 18);
    apron.receiveShadow = true;
    md.add(apron);
    const apronGlowMat = new THREE.MeshStandardMaterial({
      color: 0x5ce1e6,
      emissive: 0x2ecde0,
      emissiveIntensity: 1.6,
    });
    const apronGlow = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.06, 24), apronGlowMat);
    apronGlow.position.set(0, 0.26, 18);
    md.add(apronGlow);
    for (const bx of [-4.2, 4.2]) {
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 5.5, 8), apronGlowMat);
      pylon.position.set(bx, 2.75, 26);
      md.add(pylon);
    }
    const track = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.4, 72), sciFiMat);
    track.position.set(0, 15.0, -24);
    track.rotation.x = 0.42;
    md.add(track);
    for (let s = 0; s < 5; s += 1) {
      const supp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8 + s * 7.5, 1.4), sciFiMat);
      supp.position.set(0, (s * 7.5) / 2, 4 - s * 14);
      md.add(supp);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x5ce1e6,
        emissive: 0x2ecde0,
        emissiveIntensity: 2.2,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.34, 6, 16), ringMat);
      ring.position.set(0, 6 + s * 6.0, 2 - s * 13);
      ring.rotation.x = 0.42;
      ring.userData.noMerge = true;
      md.add(ring);
      anim.pulseRings!.push(ringMat);
    }
    addPulsePointLight(target, md, 0, 14, -10, 0x5ce1e6, 65, 52, 3.0, 0);
    target.add(md);
    target.userData.massDriver = {
      group: md,
      trackCenterY: 15.0,
      trackCenterZ: -24,
      halfWidth: 4.6,
      pitch: 0.42,
      earthPos: new THREE.Vector3(140, 175, -280),
    };
  }

  // --- Apollo Gold-Foil Lunar Lander on Blast Pad + Floodlight + Planted Flag + Astronaut (z = 565, left) ---
  {
    const pt = roadSidePoint(565, -1, 26);
    const pad = new THREE.Group();
    pad.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 8, 8), sciFiMat);
    slab.position.y = -3.4;
    pad.add(slab);

    const descent = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 3.2, 8), goldFoilMat);
    descent.position.y = 3.2;
    const ascent = new THREE.Mesh(
      new THREE.BoxGeometry(4.0, 3.6, 4.0),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: hullTex, metalness: 0.6, roughness: 0.3 }),
    );
    ascent.position.y = 6.6;
    pad.add(descent, ascent);
    for (let l = 0; l < 4; l += 1) {
      const a = (l / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 4.6, 6), goldFoilMat);
      leg.position.set(Math.cos(a) * 3.8, 2.2, Math.sin(a) * 3.8);
      leg.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      pad.add(leg);
    }
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe6edf2, metalness: 0.8, roughness: 0.25 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.4, 8), poleMat);
    pole.position.set(6.4, 3.2, 2.2);
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 6), poleMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(7.9, 5.8, 2.2);
    const flagMat = new THREE.MeshStandardMaterial({
      map: getUsFlagTexture(),
      roughness: 0.62,
      side: THREE.DoubleSide,
    });
    const flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.7), flagMat);
    flagMesh.position.set(7.9, 4.92, 2.2);
    pad.add(pole, crossbar, flagMesh);
    addApolloAstronaut(pad, 4.6, 0.65, 3.2, -0.5);
    addApolloAstronaut(pad, -5.2, 0.65, 4.8, 0.65);
    addPulsePointLight(target, pad, 5.5, 8.2, 4.2, 0xfff0cc, 58, 42, 0.8, 5.4);
    target.add(pad);
  }

  // --- Artemis Pressurized Domes + Rotating Deep-Space Radio Dishes ---
  const lunarConcretePbr = getPbrMaterialSet('concrete', 2, 2);
  const whiteDomeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf2,
    map: lunarConcretePbr.map,
    normalMap: lunarConcretePbr.normalMap,
    roughnessMap: lunarConcretePbr.roughnessMap,
    roughness: 0.42,
    metalness: 0.25,
  });
  for (const dm of [
    { z: 625, side: 1 as const, dist: 28 },
    { z: 485, side: 1 as const, dist: 32 },
    { z: 205, side: -1 as const, dist: 28 },
  ]) {
    const pt = roadSidePoint(dm.z, dm.side, dm.dist);
    const base = new THREE.Group();
    base.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11.2, 8.0, 14), sciFiMat);
    plinth.position.y = -3.2;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(9.0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), whiteDomeMat);
    dome.position.y = 0.7;
    const airlock = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 4.2), sciFiMat);
    airlock.position.set(-dm.side * 9.2, 1.6, 0);
    const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 1.8), cyanMat);
    doorGlow.position.set(-dm.side * 10.9, 1.6, 0);
    base.add(plinth, dome, airlock, doorGlow);
    addGlowHalo(base, -dm.side * 11.2, 1.8, 0, 0x5ce1e6, 4.6, 0.7, target);

    const dishPivot = new THREE.Group();
    dishPivot.position.set(-dm.side * 11, 8.5, 0);
    dishPivot.userData.noMerge = true;
    const dish = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.0, 14, 1, true), whiteDomeMat);
    dish.rotation.x = Math.PI * 0.62;
    dish.userData.noMerge = true;
    dishPivot.add(dish);
    addBox(base, [1.2, 13, 1.2], [-dm.side * 11, 2.2, 0], 0x3b444e, { metalness: 0.7 });
    base.add(dishPivot);
    anim.spinY!.push({ obj: dishPivot, speed: 0.55 });

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.45, 6, 6), beaconMat);
    led.position.set(0, 10.2, 0);
    led.userData.noMerge = true;
    base.add(led);
    addGlowHalo(base, 0, 10.3, 0, 0xff2b2b, 4.2, 0.8, target);
    anim.beacons!.push(beaconMat);
    target.add(base);
  }

  // --- Lunar Solar Array Wing (InstancedMesh) ---
  const sPanels = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.12, 2.4), solarMat, 24);
  const sPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 4.2, 6), sciFiMat, 24);
  const sOrigin = roadSidePoint(440, -1, 34);
  let si = 0;
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const sx = sOrigin.x + (c - 2.5) * 5.2;
      const sz = sOrigin.z + (r - 1.5) * 4.2;
      const sy = terrainHeight(sx, sz);
      pos.set(sx, sy + 1.7, sz);
      rot.set(0.35, 0, 0);
      scl.set(1, 1, 1);
      setInst(sPanels, si, pos, rot, scl, dummy);
      pos.set(sx, sy - 0.3, sz);
      rot.set(0, 0, 0);
      setInst(sPosts, si, pos, rot, scl, dummy);
      si += 1;
    }
  }
  sPanels.instanceMatrix.needsUpdate = true;
  sPosts.instanceMatrix.needsUpdate = true;
  target.add(sPanels, sPosts);

  // --- Animated Orbiting Lunar Supply Shuttles cruising overhead (fixed forward flight!) ---
  for (let sh = 0; sh < 4; sh += 1) {
    const craft = new THREE.Group();
    craft.userData.noMerge = true;
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 6.2, 10), whiteDomeMat);
    fus.rotation.x = Math.PI / 2;
    fus.userData.noMerge = true;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 10), whiteDomeMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.z = -4.2;
    nose.userData.noMerge = true;
    const eng = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 6), cyanMat);
    eng.position.z = 3.4;
    eng.userData.noMerge = true;
    craft.add(fus, nose, eng);
    addGlowHalo(craft, 0, 0, 4.0, 0x5ce1e6, 5.2, 0.85);
    target.add(craft);
    anim.orbiters!.push({
      obj: craft,
      cx: 0,
      cy: 34 + sh * 8,
      cz: 560 - sh * 165,
      rx: 48,
      rz: 28,
      speed: 0.45 + sh * 0.08,
      phase: sh * 1.8,
    });
  }

  // --- Orbiting Gold-Foil Satellites cruising in the lunar starfield ---
  for (let s = 0; s < 4; s += 1) {
    addOrbitingSatellite(target, (s - 1.5) * 30, 38 + s * 9, 580 - s * 165, 52, 30, 0.34 + s * 0.07, s * 1.7);
  }

  target.userData.exoticAnim = anim;
}

export function updateExoticBiomeAnimations(environment: THREE.Group, worldTime: number, dt: number) {
  const anim = environment.userData.exoticAnim as ExoticBiomeAnimated | undefined;
  if (!anim) return;

  if (anim.earth) {
    anim.earth.rotation.y += dt * 0.04;
  }

  anim.auroras?.forEach((a) => {
    const posAttr = a.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = a.basePos[i];
      const by = a.basePos[i + 1];
      arr[i + 2] = Math.sin(bx * 0.03 + worldTime * 0.9 + a.phase) * 14 + Math.cos(by * 0.08 + worldTime * 1.4) * 5;
    }
    posAttr.needsUpdate = true;
  });

  anim.spinZ?.forEach((s) => {
    s.obj.rotation.z += dt * s.speed;
  });
  anim.spinY?.forEach((s) => {
    s.obj.rotation.y += dt * s.speed;
  });
  anim.waddle?.forEach((w) => {
    w.obj.rotation.z = Math.sin(worldTime * 4.5 + w.phase) * 0.16;
  });
  anim.orbiters?.forEach((o) => {
    const a = worldTime * o.speed + o.phase;
    const vx = -Math.sin(a) * o.rx;
    const vz = Math.cos(a) * o.rz;
    o.obj.position.set(o.cx + Math.cos(a) * o.rx, o.cy + Math.sin(a * 1.5) * 1.8, o.cz + Math.sin(a) * o.rz);
    // Shuttle nose is -Z, thruster glow is +Z => atan2(-vx, -vz) flies NOSE-FIRST!
    o.obj.rotation.y = Math.atan2(-vx, -vz);
  });
  if (anim.pulseRings && anim.pulseRings.length > 0) {
    const activeIdx = Math.floor(worldTime * 4.5) % anim.pulseRings.length;
    anim.pulseRings.forEach((mat, idx) => {
      mat.emissiveIntensity = idx === activeIdx ? 4.0 : 1.2;
      mat.color.setHex(idx === activeIdx ? 0xffffff : 0x3ad8e8);
    });
  }
  if (anim.beacons && anim.beacons.length > 0) {
    const on = Math.sin(worldTime * 4.2) > 0.15;
    anim.beacons.forEach((m) => m.color.setHex(on ? 0xff2b2b : 0x450a0a));
  }
  anim.torches?.forEach((t, idx) => {
    const s = 0.85 + Math.sin(worldTime * 15 + idx * 1.7) * 0.22;
    t.scale.set(s, 0.8 + Math.cos(worldTime * 19 + idx) * 0.3, s);
  });
}
