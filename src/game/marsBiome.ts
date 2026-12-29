import * as THREE from 'three';
import { addBox } from './geometry';
import { addGlowHalo, addPulsePointLight } from './lighting';
import {
  roadElevation,
  roadHeading,
  roadPoint,
  roadSidePoint,
  roadSlopePitch,
  terrainHeight,
} from './road';
import {
  getCryoTankTexture,
  getMarsBasaltTexture,
  getMarsHabitatEmissiveTexture,
  getMarsHabitatTexture,
  getMarsStrataTexture,
  getPbrMaterialSet,
  getSciFiMetalTexture,
  getSolarCellTexture,
  getSpaceshipHullTexture,
  makeTextSprite,
} from './textures';
import { registerAmbientSound, ROAD_HALF_WIDTH } from './types';
import {
  addMartianMonster,
  addOrbitingSatellite,
  type LandmarkZone,
  pickClearRoadSidePoint,
} from './worldProps';

export interface MarsAnimatedParts {
  radarDishes: THREE.Object3D[];
  turbineRotors: THREE.Object3D[];
  beacons: THREE.MeshBasicMaterial[];
  dustDevils: {
    group: THREE.Group;
    baseX: number;
    baseZ: number;
    orbitRadius: number;
    speed: number;
    phase: number;
  }[];
  cargoDrones: {
    group: THREE.Group;
    centerX: number;
    centerZ: number;
    altitude: number;
    spanX: number;
    speed: number;
    phase: number;
  }[];
  geysers: {
    plumes: THREE.Mesh[];
    phase: number;
  }[];
  rocketSteam: THREE.Mesh[];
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

/**
 * Samples the minimum terrain height across a footprint radius so multi-part
 * structures sit solidly anchored into sloped hills with zero floating corners.
 */
export function groundedMinY(x: number, z: number, radius: number) {
  let minY = terrainHeight(x, z);
  if (radius <= 0) return minY;
  const samples = [
    [radius, 0],
    [-radius, 0],
    [0, radius],
    [0, -radius],
    [radius * 0.7, radius * 0.7],
    [-radius * 0.7, radius * 0.7],
    [radius * 0.7, -radius * 0.7],
    [-radius * 0.7, -radius * 0.7],
  ];
  for (const [dx, dz] of samples) {
    minY = Math.min(minY, terrainHeight(x + dx, z + dz));
  }
  return minY;
}

/**
 * Builds Mars 4.0: dense Valles Marineris canyon mesas & spires, illuminated sci-fi arches
 * with real colored light pools, glowing hydroponic domes & habitats, Starship launchpad,
 * forward-walking bioluminescent Martian monsters, radar towers, solar farms & dust devils.
 */
export function buildMarsBiome(target: THREE.Group, random: () => number) {
  const animated: MarsAnimatedParts = {
    radarDishes: [],
    turbineRotors: [],
    beacons: [],
    dustDevils: [],
    cargoDrones: [],
    geysers: [],
    rocketSteam: [],
  };

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler();
  const scl = new THREE.Vector3();

  // --- 1. Phobos & Deimos in the Martian sky ---
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0xc4ada0,
    roughness: 0.92,
    flatShading: true,
    fog: false,
  });
  const phobos = new THREE.Mesh(new THREE.DodecahedronGeometry(19, 1), moonMat);
  phobos.scale.set(1.25, 0.9, 1.05);
  phobos.position.set(-140, 210, -260);
  phobos.userData.noMerge = true;
  target.add(phobos);

  const deimos = new THREE.Mesh(new THREE.DodecahedronGeometry(7.5, 1), moonMat);
  deimos.scale.set(1.15, 0.85, 1.0);
  deimos.position.set(110, 245, -210);
  deimos.userData.noMerge = true;
  target.add(deimos);

  // --- 2. Stratified Valles Marineris Mesas (44 3-tier mesas) & 60 Eroded Canyon Spires ---
  const strataTex = getMarsStrataTexture();
  const basaltTex = getMarsBasaltTexture();
  const marsRockPbr = getPbrMaterialSet('rock', 3, 3);
  const marsMetalPbr = getPbrMaterialSet('metal_clean', 2, 2);
  const marsFoliagePbr = getPbrMaterialSet('jungle', 2, 2);
  const basaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: basaltTex,
    normalMap: marsRockPbr.normalMap,
    roughnessMap: marsRockPbr.roughnessMap,
    roughness: 0.92,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: strataTex,
    normalMap: marsRockPbr.normalMap,
    roughnessMap: marsRockPbr.roughnessMap,
    roughness: 0.88,
  });
  const ochreMat = new THREE.MeshStandardMaterial({
    color: 0xffe0c8,
    map: strataTex,
    normalMap: marsRockPbr.normalMap,
    roughnessMap: marsRockPbr.roughnessMap,
    roughness: 0.84,
  });

  const mesaCount = 44;
  const mesaBase = new THREE.InstancedMesh(new THREE.CylinderGeometry(18, 28, 18, 7), basaltMat, mesaCount);
  const mesaMid = new THREE.InstancedMesh(new THREE.CylinderGeometry(14, 19, 14, 7), terracottaMat, mesaCount);
  const mesaTop = new THREE.InstancedMesh(new THREE.CylinderGeometry(11, 14.5, 9, 7), ochreMat, mesaCount);

  const marsZones: LandmarkZone[] = [
    { ...roadSidePoint(420, 1, 28), r: 22 },
    { ...roadSidePoint(375, 1, 34), r: 18 },
    { ...roadSidePoint(185, -1, 26), r: 20 },
    { ...roadSidePoint(-90, 1, 26), r: 18 },
    { ...roadSidePoint(295, 1, 52), r: 36 },
    { ...roadSidePoint(215, 1, 18), r: 20 },
  ];
  for (let i = 0; i < mesaCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -220 + (i / mesaCount) * 950 + (random() - 0.5) * 32;
    const pt = pickClearRoadSidePoint(z, side, 76, 98, random, marsZones, 20);
    const baseY = groundedMinY(pt.x, pt.z, 20) - 3.5;
    const rx = 0.85 + random() * 1.45;
    const ry = 0.8 + random() * 1.4;
    const rz = 0.85 + random() * 1.45;
    const yaw = random() * Math.PI * 2;
    rot.set(0, yaw, 0);
    scl.set(rx, ry, rz);

    pos.set(pt.x, baseY + 9 * ry, pt.z);
    setInst(mesaBase, i, pos, rot, scl, dummy);
    pos.set(pt.x, baseY + (18 + 7) * ry, pt.z);
    setInst(mesaMid, i, pos, rot, scl, dummy);
    pos.set(pt.x, baseY + (32 + 4.5) * ry, pt.z);
    setInst(mesaTop, i, pos, rot, scl, dummy);
  }
  [mesaBase, mesaMid, mesaTop].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    target.add(m);
  });

  // Eroded Martian sandstone spires / hoodoos
  const spireCount = 60;
  const spires = new THREE.InstancedMesh(new THREE.ConeGeometry(3.2, 16, 6), terracottaMat, spireCount);
  for (let i = 0; i < spireCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = pickClearRoadSidePoint(z, side, 18, 74, random, marsZones, 6);
    const s = 0.6 + random() * 1.35;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 5.5 * s, pt.z);
    rot.set((random() - 0.5) * 0.14, random() * Math.PI, (random() - 0.5) * 0.14);
    scl.set(s, s * (0.8 + random() * 0.8), s);
    setInst(spires, i, pos, rot, scl, dummy);
  }
  spires.instanceMatrix.needsUpdate = true;
  target.add(spires);

  // --- 3. Natural Martian Rock Arches spanning over the road ---
  for (const archZ of [550, 235]) {
    const archGroup = new THREE.Group();
    const center = roadPoint(archZ);
    const elev = roadElevation(archZ);
    archGroup.position.set(center.x, elev, center.z);
    archGroup.rotation.y = roadHeading(archZ);

    const archSpan = new THREE.Mesh(
      new THREE.TorusGeometry(19, 3.2, 6, 16, Math.PI),
      terracottaMat,
    );
    archSpan.scale.set(1.05, 0.92, 1.35);
    archSpan.position.set(0, -1.5, 0);
    archGroup.add(archSpan);

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 6.2, 20, 6), basaltMat);
      pillar.position.set(side * 20, 0, 0);
      archGroup.add(pillar);
    }
    target.add(archGroup);
  }

  // --- 4. 72 Impact Craters & 230 Angular Basalt Boulders ---
  const craterRimMat = new THREE.MeshStandardMaterial({
    color: 0xe6b59c,
    map: basaltTex,
    normalMap: marsRockPbr.normalMap,
    roughnessMap: marsRockPbr.roughnessMap,
    roughness: 0.94,
  });
  const craterFloorMat = new THREE.MeshStandardMaterial({
    color: 0x6e2e24,
    map: marsRockPbr.map,
    normalMap: marsRockPbr.normalMap,
    roughnessMap: marsRockPbr.roughnessMap,
    roughness: 0.98,
  });
  const craterCount = 72;
  const craterRims = new THREE.InstancedMesh(new THREE.TorusGeometry(5, 0.75, 5, 14), craterRimMat, craterCount);
  const craterFloors = new THREE.InstancedMesh(new THREE.CircleGeometry(4.6, 14), craterFloorMat, craterCount);

  for (let i = 0; i < craterCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -225 + random() * 960;
    const pt = roadSidePoint(z, side, 13 + random() * 76);
    const s = 0.55 + random() * 1.45;
    const baseY = groundedMinY(pt.x, pt.z, 4 * s);
    pos.set(pt.x, baseY + 0.15, pt.z);
    rot.set(Math.PI / 2, 0, random() * Math.PI);
    scl.set(s, s, 0.85);
    setInst(craterRims, i, pos, rot, scl, dummy);

    pos.set(pt.x, baseY + 0.05, pt.z);
    rot.set(-Math.PI / 2, 0, 0);
    scl.set(s, s, 1);
    setInst(craterFloors, i, pos, rot, scl, dummy);
  }
  craterRims.instanceMatrix.needsUpdate = true;
  craterFloors.instanceMatrix.needsUpdate = true;
  target.add(craterRims, craterFloors);

  const rockCount = 230;
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.6, 0), basaltMat, rockCount);
  for (let i = 0; i < rockCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = -230 + random() * 970;
    const pt = pickClearRoadSidePoint(z, side, 8.5, 78, random, marsZones, 2);
    const s = 0.4 + random() * 1.6;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.4 * s, pt.z);
    rot.set(random() * 3, random() * 3, random() * 3);
    scl.set(s, s * (0.5 + random() * 0.72), s);
    setInst(rocks, i, pos, rot, scl, dummy);
  }
  rocks.instanceMatrix.needsUpdate = true;
  target.add(rocks);

  // --- 5. Sci-Fi Colonial Highway Arches Corridor (z = 344..464) with real glowing light pools! ---
  const sciFiMetalTex = getSciFiMetalTexture();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sciFiMetalTex,
    bumpMap: sciFiMetalTex,
    bumpScale: 0.18,
    metalness: 0.7,
    roughness: 0.34,
  });
  const amberLedMat = new THREE.MeshStandardMaterial({
    color: 0xffb35c,
    emissive: 0xff8a24,
    emissiveIntensity: 2.5,
    roughness: 0.2,
  });
  const cyanLedMat = new THREE.MeshStandardMaterial({
    color: 0x7ef6ff,
    emissive: 0x3ce0f0,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });

  for (let z = 344; z <= 464; z += 15) {
    const arch = new THREE.Group();
    const pt = roadPoint(z);
    const elev = roadElevation(z);
    arch.position.set(pt.x, elev, pt.z);
    arch.rotation.set(roadSlopePitch(z), roadHeading(z), 0, 'YXZ');

    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 8.6, 0.9), steelMat);
      leg.position.set(side * (ROAD_HALF_WIDTH + 1.25), 4.3, 0);
      arch.add(leg);

      const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.2, 6.4, 0.3), amberLedMat);
      sideStrip.position.set(side * (ROAD_HALF_WIDTH + 0.88), 4.2, 0);
      arch.add(sideStrip);
      addGlowHalo(arch, side * (ROAD_HALF_WIDTH + 0.8), 6.2, 0, 0xff9e3d, 3.8, 0.62, target);
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.2, 0.65, 1.0), steelMat);
    crossBeam.position.set(0, 8.6, 0);
    arch.add(crossBeam);

    const topLed = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 1.5, 0.2, 0.38), cyanLedMat);
    topLed.position.set(0, 8.22, 0);
    arch.add(topLed);

    if (z === 464 || z === 404 || z === 359) {
      addPulsePointLight(target, arch, 0, 7.6, 0, z === 404 ? 0x5ce1e6 : 0xff9e3d, 56, 44, 2.0, 0);
    }

    if (z === 464) {
      const holoSign = makeTextSprite('OLYMPUS SECTOR · 0.5G', '#0d1e2b', '#5ce1e6');
      holoSign.scale.set(11.5, 2.6, 1);
      holoSign.position.set(0, 10.3, 0.2);
      arch.add(holoSign);
    }

    target.add(arch);
  }

  // Modular Mars roadside LED beacons along the main stretch
  const beaconPostCount = 46;
  const beaconPosts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), steelMat, beaconPostCount * 2);
  const beaconTips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.26, 0.3), amberLedMat, beaconPostCount * 2);
  let bIdx = 0;
  for (let i = 0; i < beaconPostCount; i += 1) {
    const z = 155 + i * 12.5;
    const elev = roadElevation(z);
    const yaw = roadHeading(z);
    rot.set(0, yaw, 0);
    scl.set(1, 1, 1);
    for (const side of [-1, 1]) {
      const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 1.3));
      pos.set(pt.x, elev + 0.58, pt.z);
      setInst(beaconPosts, bIdx, pos, rot, scl, dummy);
      pos.set(pt.x, elev + 1.2, pt.z);
      setInst(beaconTips, bIdx, pos, rot, scl, dummy);
      if (i % 3 === 0) addGlowHalo(target, pt.x, elev + 1.3, pt.z, 0xff9e3d, 3.2, 0.58, target);
      bIdx += 1;
    }
  }
  beaconPosts.instanceMatrix.needsUpdate = true;
  beaconTips.instanceMatrix.needsUpdate = true;
  target.add(beaconPosts, beaconTips);

  // --- 6. Overhead Industrial Pipeline Bridge (z = 600) ---
  {
    const pipeGroup = new THREE.Group();
    const pt = roadPoint(600);
    const elev = roadElevation(600);
    pipeGroup.position.set(pt.x, elev, pt.z);
    pipeGroup.rotation.y = roadHeading(600);

    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0xc97b42,
      map: marsMetalPbr.map,
      normalMap: marsMetalPbr.normalMap,
      roughnessMap: marsMetalPbr.roughnessMap,
      metalness: 0.55,
      roughness: 0.42,
    });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 42, 10), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, 10.5, 0);
    pipeGroup.add(pipe);

    const pipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 42, 8), steelMat);
    pipe2.rotation.z = Math.PI / 2;
    pipe2.position.set(0, 9.2, 1.1);
    pipeGroup.add(pipe2);

    for (const side of [-1, 1]) {
      addBox(pipeGroup, [1.4, 11.5, 1.4], [side * 16.5, 5.75, 0], 0x3a434d, { metalness: 0.7 });
      addGlowHalo(pipeGroup, side * 16.5, 11.2, 0, 0xff9e3d, 4.4, 0.72, target);
    }
    target.add(pipeGroup);
  }

  // --- 7. Geodesic Hydroponic Colony Domes (glass + wireframe + warm glowing interior!) ---
  const domeGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffe4c4,
    transparent: true,
    opacity: 0.36,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1,
    depthWrite: false,
  });
  const domeWireMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee3,
    wireframe: true,
    roughness: 0.38,
    metalness: 0.72,
  });
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd97a,
    emissive: 0xffa838,
    emissiveIntensity: 2.2,
  });
  const hydroGreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: marsFoliagePbr.map,
    normalMap: marsFoliagePbr.normalMap,
    roughnessMap: marsFoliagePbr.roughnessMap,
    roughness: 0.84,
  });

  const domeSpecs: { z: number; side: -1 | 1; dist: number; radius: number }[] = [
    { z: 625, side: -1, dist: 24, radius: 9.5 },
    { z: 585, side: -1, dist: 30, radius: 7.0 },
    { z: 420, side: 1, dist: 28, radius: 11.0 },
    { z: 375, side: 1, dist: 34, radius: 7.5 },
    { z: 185, side: -1, dist: 26, radius: 10.0 },
    { z: -90, side: 1, dist: 26, radius: 8.5 },
  ];

  for (let i = 0; i < domeSpecs.length; i += 1) {
    const spec = domeSpecs[i];
    const pt = roadSidePoint(spec.z, spec.side, spec.dist);
    const baseY = terrainHeight(pt.x, pt.z);
    const dome = new THREE.Group();
    dome.position.set(pt.x, baseY, pt.z);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.radius * 1.04, spec.radius * 1.18, 7.4, 16),
      steelMat,
    );
    base.position.y = -2.3;
    dome.add(base);

    addBox(dome, [3.2, 6.2, 5.2], [-spec.side * spec.radius * 0.95, -0.3, 0], 0xb8c2cc, { metalness: 0.55 });
    addBox(dome, [0.4, 1.8, 1.8], [-spec.side * (spec.radius * 0.95 + 1.5), 1.5, 0], 0x5ce1e6, {
      emissive: 0x3ce0f0,
      emissiveIntensity: 2.4,
    });

    const glowRing = new THREE.Mesh(new THREE.CylinderGeometry(spec.radius * 0.55, spec.radius * 0.55, 0.4, 12), warmGlowMat);
    glowRing.position.y = 1.5;
    dome.add(glowRing);

    for (let g = 0; g < 5; g += 1) {
      const angle = (g / 5) * Math.PI * 2;
      const plant = new THREE.Mesh(new THREE.ConeGeometry(spec.radius * 0.16, spec.radius * 0.34, 6), hydroGreenMat);
      plant.position.set(
        Math.cos(angle) * spec.radius * 0.42,
        1.5 + spec.radius * 0.16,
        Math.sin(angle) * spec.radius * 0.42,
      );
      dome.add(plant);
    }

    const hemiGeo = new THREE.SphereGeometry(spec.radius, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const shell = new THREE.Mesh(hemiGeo, domeGlassMat);
    shell.position.y = 1.2;
    const wire = new THREE.Mesh(hemiGeo, domeWireMat);
    wire.position.y = 1.2;
    wire.scale.setScalar(1.008);
    dome.add(shell, wire);
    addGlowHalo(dome, 0, 3.6, 0, 0xffbe5c, spec.radius * 1.4, 0.42, target);
    if (i % 2 === 0) {
      addPulsePointLight(target, dome, 0, 4.0, 0, 0xffba52, 42, 34, 1.1, 0);
    }
    target.add(dome);
  }

  // --- 8. Starship / Mars Lander Launchpad Landmark (z = 295, right vista) ---
  {
    const pt = roadSidePoint(295, 1, 52);
    const baseY = terrainHeight(pt.x, pt.z);
    const pad = new THREE.Group();
    pad.position.set(pt.x, baseY, pt.z);

    const deck = new THREE.Mesh(new THREE.CylinderGeometry(18, 22, 10.2, 8), steelMat);
    deck.position.y = -2.9;
    pad.add(deck);
    for (let lp = 0; lp < 8; lp += 1) {
      const ang = (lp / 8) * Math.PI * 2;
      const padLight = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.35, 0.55), amberLedMat);
      padLight.position.set(Math.cos(ang) * 18.4, 2.35, Math.sin(ang) * 18.4);
      padLight.rotation.y = -ang;
      pad.add(padLight);
    }

    const hullTex = getSpaceshipHullTexture();
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hullTex,
      bumpMap: hullTex,
      bumpScale: 0.08,
      metalness: 0.84,
      roughness: 0.24,
    });
    const heatMat = new THREE.MeshStandardMaterial({ color: 0x181d22, metalness: 0.3, roughness: 0.65 });
    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 28, 18), hullMat);
    fuselage.position.y = 16.5;
    pad.add(fuselage);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(3.2, 10, 18), hullMat);
    nose.position.y = 35.5;
    pad.add(nose);

    const heatStripe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 26, 3.6), heatMat);
    heatStripe.position.set(-2.3, 17, 0);
    pad.add(heatStripe);

    for (const side of [-1, 1]) {
      addBox(pad, [2.8, 7.5, 0.35], [side * 4.1, 7.5, 0], 0x20262d, { metalness: 0.5 });
      addBox(pad, [1.8, 4.2, 0.28], [side * 3.1, 31.5, 0], 0x20262d, { metalness: 0.5 });
    }

    // Launchpad engine pre-ignition glow & floodlight
    addGlowHalo(pad, 0, 3.2, 0, 0xff9238, 12.5, 0.72, target);
    addPulsePointLight(target, pad, 0, 5.5, 0, 0xff8c2b, 85, 65, 2.6, 0);

    addBox(pad, [3.2, 42, 3.2], [9.5, 21, -2], 0x454f59, { metalness: 0.65 });
    addBox(pad, [7.5, 0.9, 1.4], [5.8, 29, -1], 0x454f59, { metalness: 0.65 });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 6), beaconMat);
    beacon.position.set(9.5, 42.8, -2);
    beacon.userData.noMerge = true;
    pad.add(beacon);
    addGlowHalo(pad, 9.5, 43.0, -2, 0xff2b2b, 6.2, 0.85, target);
    animated.beacons.push(beaconMat);

    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    for (let s = 0; s < 4; s += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(2.4 + s * 0.7, 8, 6), steamMat);
      puff.position.set(4.5 + s * 2.2, 4.5 + s * 1.4, 2);
      puff.userData.noMerge = true;
      pad.add(puff);
      animated.rocketSteam.push(puff);
    }

    target.add(pad);
    registerAmbientSound(target, { kind: 'rocket', object: pad, maxDist: 230 });
  }

  // --- 9. Rotating Comms Radar Towers ---
  const towerPositions: { z: number; side: -1 | 1; dist: number }[] = [
    { z: 650, side: 1, dist: 24 },
    { z: 465, side: -1, dist: 28 },
    { z: 165, side: 1, dist: 26 },
  ];
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xf0f4f7, metalness: 0.45, roughness: 0.35, side: THREE.DoubleSide });
  for (const tp of towerPositions) {
    const pt = roadSidePoint(tp.z, tp.side, tp.dist);
    const baseY = terrainHeight(pt.x, pt.z);
    const tower = new THREE.Group();
    tower.position.set(pt.x, baseY, pt.z);

    addBox(tower, [1.4, 21, 1.4], [0, 7.5, 0], 0x4a545e, { metalness: 0.7 });
    addBox(tower, [3.4, 5.2, 3.4], [0, -1.4, 0], 0x303840, { metalness: 0.6 });

    const dishPivot = new THREE.Group();
    dishPivot.position.set(0, 17.5, 0);
    dishPivot.userData.noMerge = true;
    const dish = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.6, 12, 1, true), dishMat);
    dish.rotation.x = Math.PI * 0.65;
    dish.userData.noMerge = true;
    dishPivot.add(dish);
    tower.add(dishPivot);
    animated.radarDishes.push(dishPivot);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const topLight = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), beaconMat);
    topLight.position.set(0, 19.2, 0);
    topLight.userData.noMerge = true;
    tower.add(topLight);
    addGlowHalo(tower, 0, 19.3, 0, 0xff2b2b, 4.2, 0.8, target);
    animated.beacons.push(beaconMat);

    target.add(tower);
  }

  // --- 10. Solar Panel Farms ---
  const solarTex = getSolarCellTexture();
  const solarMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: solarTex,
    bumpMap: solarTex,
    bumpScale: 0.05,
    metalness: 0.68,
    roughness: 0.14,
    clearcoat: 1,
  });
  const solarCount = 48;
  const solarPanels = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.12, 2.4), solarMat, solarCount);
  const solarStands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.24, 3.6, 6), steelMat, solarCount);
  let sIdx = 0;
  const farmCenters = [
    { z: 615, side: -1 as const, dist: 42 },
    { z: 405, side: 1 as const, dist: 46 },
    { z: 200, side: -1 as const, dist: 42 },
  ];
  for (const fc of farmCenters) {
    const origin = roadSidePoint(fc.z, fc.side, fc.dist);
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        if (sIdx >= solarCount) break;
        const sx = origin.x + (c - 1.5) * 5.2;
        const sz = origin.z + (r - 1.5) * 4.4;
        const sy = terrainHeight(sx, sz);
        pos.set(sx, sy + 1.55, sz);
        rot.set(0.38, 0.25, 0);
        scl.set(1, 1, 1);
        setInst(solarPanels, sIdx, pos, rot, scl, dummy);
        pos.set(sx, sy - 0.2, sz);
        rot.set(0, 0, 0);
        setInst(solarStands, sIdx, pos, rot, scl, dummy);
        sIdx += 1;
      }
    }
  }
  solarPanels.instanceMatrix.needsUpdate = true;
  solarStands.instanceMatrix.needsUpdate = true;
  target.add(solarPanels, solarStands);

  // --- 11. Parked Mars Exploration Rovers ---
  for (const rv of [
    { z: 530, side: -1 as const, dist: 15 },
    { z: 335, side: 1 as const, dist: 16 },
    { z: 120, side: -1 as const, dist: 17 },
  ]) {
    const pt = roadSidePoint(rv.z, rv.side, rv.dist);
    const rover = new THREE.Group();
    rover.position.set(pt.x, terrainHeight(pt.x, pt.z) + 0.05, pt.z);
    rover.rotation.y = random() * Math.PI * 2;
    addBox(rover, [1.8, 0.65, 2.6], [0, 0.9, 0], 0xeae6dc, { roughness: 0.45, metalness: 0.3 });
    addBox(rover, [2.2, 0.08, 1.8], [0, 1.28, 0.2], 0x163868, { metalness: 0.7, roughness: 0.2 });
    addBox(rover, [0.16, 1.1, 0.16], [0, 1.75, -0.8], 0x3a434d, { metalness: 0.7 });
    addBox(rover, [0.55, 0.28, 0.3], [0, 2.35, -0.8], 0xf0f4f7, { metalness: 0.4 });
    addBox(rover, [0.16, 0.12, 0.08], [0, 2.35, -0.96], 0x5ce1e6, { emissive: 0x3ce0f0, emissiveIntensity: 2.8 });
    for (const wx of [-1.05, 1.05]) {
      for (const wz of [-0.95, 0, 0.95]) {
        addBox(rover, [0.32, 0.55, 0.55], [wx, 0.35, wz], 0x1b2026, { roughness: 0.9 });
      }
    }
    target.add(rover);
  }

  // --- 12. Animated Dust Devils (Swirling Sand Vortices) ---
  const dustMat = new THREE.MeshBasicMaterial({
    color: 0xd98055,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const devilSpecs = [
    { z: 500, side: 1 as const, dist: 38, orbit: 10, speed: 0.45 },
    { z: 270, side: -1 as const, dist: 40, orbit: 12, speed: 0.38 },
    { z: 80, side: 1 as const, dist: 44, orbit: 9, speed: 0.52 },
  ];
  for (let i = 0; i < devilSpecs.length; i += 1) {
    const ds = devilSpecs[i];
    const origin = roadSidePoint(ds.z, ds.side, ds.dist);
    const devilGroup = new THREE.Group();
    devilGroup.position.set(origin.x, terrainHeight(origin.x, origin.z), origin.z);
    devilGroup.userData.noMerge = true;
    for (let ring = 0; ring < 5; ring += 1) {
      const rBottom = 1.1 + ring * 0.95;
      const rTop = 1.9 + ring * 1.15;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, 4.8, 10, 1, true), dustMat);
      cone.position.set((ring % 2 === 0 ? 1 : -1) * 0.35, 2.4 + ring * 4.4, 0);
      cone.userData.noMerge = true;
      devilGroup.add(cone);
    }
    target.add(devilGroup);
    animated.dustDevils.push({
      group: devilGroup,
      baseX: origin.x,
      baseZ: origin.z,
      orbitRadius: ds.orbit,
      speed: ds.speed,
      phase: i * 2.1,
    });
  }

  // --- 13. Pressurized Modular Habitat Modules with REAL glowing emissive portholes! ---
  const habitatTex = getMarsHabitatTexture();
  const habitatEmissiveTex = getMarsHabitatEmissiveTexture();
  const habitatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: habitatTex,
    bumpMap: habitatTex,
    bumpScale: 0.16,
    emissive: 0xffb347,
    emissiveMap: habitatEmissiveTex,
    emissiveIntensity: 1.85,
    roughness: 0.45,
    metalness: 0.22,
  });
  const habitatSpecs: { z: number; side: -1 | 1; dist: number; yaw: number }[] = [
    { z: 605, side: -1, dist: 27, yaw: 0.35 },
    { z: 400, side: 1, dist: 31, yaw: -0.4 },
    { z: 165, side: -1, dist: 29, yaw: 0.2 },
    { z: -55, side: 1, dist: 28, yaw: -0.25 },
  ];
  for (const hs of habitatSpecs) {
    const pt = roadSidePoint(hs.z, hs.side, hs.dist);
    const hab = new THREE.Group();
    hab.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    hab.rotation.y = hs.yaw;

    const mainCyl = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 13.5, 16), habitatMat);
    mainCyl.rotation.z = Math.PI / 2;
    mainCyl.position.set(0, 3.6, 0);
    hab.add(mainCyl);

    const sideCyl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 9.0, 14), habitatMat);
    sideCyl.rotation.x = Math.PI / 2;
    sideCyl.position.set(2.5, 3.0, 5.2);
    hab.add(sideCyl);

    for (const ex of [-6.8, 6.8]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), steelMat);
      cap.scale.set(0.35, 1, 1);
      cap.position.set(ex, 3.6, 0);
      hab.add(cap);
      addBox(hab, [1.1, 7.6, 5.6], [ex * 0.72, -1.2, 0], 0x36404b, { metalness: 0.65 });
    }
    addBox(hab, [4.6, 6.5, 4.6], [2.5, -1.5, 5.2], 0x36404b, { metalness: 0.65 });
    addBox(hab, [1.8, 2.2, 0.3], [2.5, 2.3, 9.75], 0x5ce1e6, { emissive: 0x3ce0f0, emissiveIntensity: 2.5 });
    addGlowHalo(hab, 2.5, 2.4, 10.1, 0x5ce1e6, 4.2, 0.7, target);
    target.add(hab);
  }

  // --- 14. Cryogenic LOX/CH4 Propellant Silos & Regolith Mining Excavator ---
  const cryoTex = getCryoTankTexture();
  const cryoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: cryoTex,
    bumpMap: cryoTex,
    bumpScale: 0.1,
    roughness: 0.38,
    metalness: 0.35,
  });
  for (const farm of [
    { z: 320, side: 1 as const, dist: 38 },
    { z: 660, side: -1 as const, dist: 32 },
  ]) {
    const pt = roadSidePoint(farm.z, farm.side, farm.dist);
    const baseY = terrainHeight(pt.x, pt.z);
    const tankFarm = new THREE.Group();
    tankFarm.position.set(pt.x, baseY, pt.z);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(19.5, 8.0, 15.5), steelMat);
    slab.position.set(0, -3.5, 3.2);
    tankFarm.add(slab);

    for (let t = 0; t < 3; t += 1) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 12.2, 14), cryoMat);
      silo.position.set((t - 1) * 5.6, 6.5, 0);
      tankFarm.add(silo);
      const domeCap = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cryoMat);
      domeCap.position.set((t - 1) * 5.6, 12.6, 0);
      tankFarm.add(domeCap);
    }
    const sphereTank = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10), cryoMat);
    sphereTank.position.set(0, 4.4, 7.2);
    tankFarm.add(sphereTank);
    for (const lx of [-2.4, 2.4]) {
      for (const lz of [5.8, 8.6]) {
        addBox(tankFarm, [0.55, 4.4, 0.55], [lx, 2.1, lz], 0x36404b, { metalness: 0.7 });
      }
    }
    target.add(tankFarm);
  }

  // Industrial Yellow Regolith Mining Excavator near canyon flank (z = 485, left)
  {
    const pt = roadSidePoint(485, -1, 22);
    const rig = new THREE.Group();
    rig.position.set(pt.x, groundedMinY(pt.x, pt.z, 3.5), pt.z);
    rig.rotation.y = 0.65;

    for (const tx of [-2.2, 2.2]) {
      addBox(rig, [1.2, 2.4, 7.4], [tx, 0.1, 0], 0x1a2026, { roughness: 0.9 });
    }
    addBox(rig, [4.2, 2.4, 5.6], [0, 2.5, 0.4], 0xe5a229, { roughness: 0.42, metalness: 0.35 });
    addBox(rig, [2.2, 1.4, 2.0], [1.1, 4.2, -0.8], 0x1d2b36, { roughness: 0.2, metalness: 0.6 });
    const boom = addBox(rig, [0.9, 0.9, 9.5], [-0.4, 5.4, -5.2], 0xe5a229, { roughness: 0.45 });
    boom.rotation.x = 0.42;
    const arm = addBox(rig, [0.7, 5.2, 0.7], [-0.4, 4.6, -9.2], 0x36404b, { metalness: 0.65 });
    arm.rotation.x = -0.25;
    addBox(rig, [2.2, 1.6, 1.8], [-0.4, 1.6, -9.8], 0x262d34, { metalness: 0.7 });
    addBox(rig, [1.6, 0.3, 0.25], [1.1, 5.05, -1.7], 0xfff0b3, { emissive: 0xffe49c, emissiveIntensity: 2.8 });
    addGlowHalo(rig, 1.1, 5.1, -1.9, 0xfff0b3, 4.5, 0.75, target);
    target.add(rig);
  }

  // --- 15. Animated Martian Wind Turbines on Canyon Ridges ---
  const turbineMat = new THREE.MeshStandardMaterial({
    color: 0xecf1f5,
    map: marsMetalPbr.map,
    normalMap: marsMetalPbr.normalMap,
    roughnessMap: marsMetalPbr.roughnessMap,
    metalness: 0.35,
    roughness: 0.32,
  });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, metalness: 0.2, roughness: 0.3 });
  const turbineSpecs: { z: number; side: -1 | 1; dist: number }[] = [
    { z: 685, side: 1, dist: 36 },
    { z: 560, side: 1, dist: 42 },
    { z: 435, side: -1, dist: 38 },
    { z: 255, side: 1, dist: 40 },
    { z: 115, side: -1, dist: 36 },
  ];
  for (const ts of turbineSpecs) {
    const pt = roadSidePoint(ts.z, ts.side, ts.dist);
    const turb = new THREE.Group();
    turb.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    turb.rotation.y = ts.side * -0.55;

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 1.15, 31, 10), turbineMat);
    mast.position.y = 10.5;
    turb.add(mast);

    const nacelle = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 3.6), turbineMat);
    nacelle.position.set(0, 26.2, 0.4);
    turb.add(nacelle);

    const rotor = new THREE.Group();
    rotor.position.set(0, 26.2, 2.3);
    rotor.userData.noMerge = true;
    const hub = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.5, 8), turbineMat);
    hub.rotation.x = Math.PI / 2;
    hub.userData.noMerge = true;
    rotor.add(hub);
    for (let b = 0; b < 3; b += 1) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.z = (b / 3) * Math.PI * 2;
      bladeWrap.userData.noMerge = true;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.55, 11.5, 0.14), bladeMat);
      blade.position.y = 5.9;
      blade.userData.noMerge = true;
      bladeWrap.add(blade);
      rotor.add(bladeWrap);
    }
    turb.add(rotor);
    animated.turbineRotors.push(rotor);
    target.add(turb);
  }

  // --- 16. Animated Autonomous Cargo Drones flying overhead across the canyon ---
  const droneSpecs = [
    { z: 575, alt: 24, spanX: 55, speed: 0.34, phase: 0.2 },
    { z: 360, alt: 28, spanX: 65, speed: 0.28, phase: 2.1 },
    { z: 140, alt: 22, spanX: 50, speed: 0.4, phase: 4.0 },
  ];
  for (const ds of droneSpecs) {
    const center = roadPoint(ds.z);
    const drone = new THREE.Group();
    drone.userData.noMerge = true;
    drone.position.set(center.x, roadElevation(ds.z) + ds.alt, center.z);

    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.2, 6.2), steelMat);
    body.userData.noMerge = true;
    drone.add(body);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 3.8), habitatMat);
    cargo.position.y = -1.1;
    cargo.userData.noMerge = true;
    drone.add(cargo);
    for (const tx of [-2.8, 2.8]) {
      for (const tz of [-2.2, 2.2]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.7, 8), steelMat);
        pod.position.set(tx, 0.1, tz);
        pod.userData.noMerge = true;
        drone.add(pod);
        const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 0.3, 8), cyanLedMat);
        glow.position.set(tx, -0.35, tz);
        glow.userData.noMerge = true;
        drone.add(glow);
      }
    }
    addGlowHalo(drone, 0, -1.0, 0, 0x5ce1e6, 5.5, 0.6);
    target.add(drone);
    animated.cargoDrones.push({
      group: drone,
      centerX: center.x,
      centerZ: center.z,
      altitude: roadElevation(ds.z) + ds.alt,
      spanX: ds.spanX,
      speed: ds.speed,
      phase: ds.phase,
    });
  }

  // --- 17. Animated Geothermal CO2 / Dust Geysers ---
  const geyserMat = new THREE.MeshBasicMaterial({
    color: 0xe6a888,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  for (let i = 0; i < 5; i += 1) {
    const gz = 640 - i * 155;
    const gSide: -1 | 1 = i % 2 === 0 ? 1 : -1;
    const pt = roadSidePoint(gz, gSide, 18 + (i % 2) * 8);
    const baseY = terrainHeight(pt.x, pt.z);
    const geyserGroup = new THREE.Group();
    geyserGroup.position.set(pt.x, baseY, pt.z);

    const vent = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.4, 7), basaltMat);
    vent.position.y = 0.6;
    geyserGroup.add(vent);

    const plumes: THREE.Mesh[] = [];
    for (let p = 0; p < 4; p += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.1 + p * 0.45, 7, 5), geyserMat);
      puff.position.y = 1.2 + p * 2.2;
      puff.userData.noMerge = true;
      geyserGroup.add(puff);
      plumes.push(puff);
    }
    target.add(geyserGroup);
    animated.geysers.push({ plumes, phase: i * 1.7 });
  }

  // --- 18. Roadside Holographic Sector Chevron Pylons on sharp curves ---
  for (const cz of [675, 515, 290, 195]) {
    const side: -1 | 1 = cz % 2 === 0 ? 1 : -1;
    const pt = roadPoint(cz, side * (ROAD_HALF_WIDTH + 2.4));
    const elev = roadElevation(cz);
    const pylon = new THREE.Group();
    pylon.position.set(pt.x, elev, pt.z);
    pylon.rotation.y = roadHeading(cz);
    addBox(pylon, [0.45, 4.4, 0.45], [0, 2.2, 0], 0x36404b, { metalness: 0.7 });
    addBox(pylon, [0.18, 1.8, 0.9], [-side * 0.35, 3.3, 0], 0xff9e3d, { emissive: 0xff8a24, emissiveIntensity: 2.4 });
    addBox(pylon, [0.18, 0.6, 0.9], [-side * 0.35, 1.8, 0], 0x5ce1e6, { emissive: 0x3ce0f0, emissiveIntensity: 2.4 });
    addGlowHalo(pylon, -side * 0.45, 3.3, 0, 0xff9e3d, 3.6, 0.65, target);
    target.add(pylon);
  }

  // --- 19. Storytelling Landmark: Half-Buried Decommissioned Mars Probe (z = 215, right) ---
  {
    const pt = roadSidePoint(215, 1, 18);
    const probe = new THREE.Group();
    probe.position.set(pt.x, terrainHeight(pt.x, pt.z) + 0.35, pt.z);
    probe.rotation.set(0.32, -0.7, 0.48);

    const goldFoilMat = new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.85, roughness: 0.32 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.1, 0), goldFoilMat);
    probe.add(core);
    const brokenDish = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.1, 10, 1, true), dishMat);
    brokenDish.position.set(0, 2.1, 0.5);
    brokenDish.rotation.x = 0.7;
    probe.add(brokenDish);
    const brokenWing = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.1, 1.6), solarMat);
    brokenWing.position.set(3.2, 0.2, 0);
    brokenWing.rotation.z = -0.35;
    probe.add(brokenWing);
    const distressMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const distress = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), distressMat);
    distress.position.set(0, 2.6, 0.5);
    distress.userData.noMerge = true;
    probe.add(distress);
    addGlowHalo(probe, 0, 2.6, 0.5, 0xff2b2b, 3.2, 0.8, target);
    animated.beacons.push(distressMat);
    target.add(probe);
  }

  // --- 20. 6 Bioluminescent Martian Canyon Monsters prowling HEAD-FIRST across the red desert! ---
  for (const mm of [
    { z: 645, side: -1 as const, dist: 21, radius: 7.5 },
    { z: 510, side: 1 as const, dist: 23, radius: 8.0 },
    { z: 375, side: -1 as const, dist: 23, radius: 8.5 },
    { z: 245, side: 1 as const, dist: 24, radius: 8.0 },
    { z: 120, side: -1 as const, dist: 24, radius: 7.0 },
    { z: -45, side: 1 as const, dist: 22, radius: 7.5 },
  ]) {
    const pt = roadSidePoint(mm.z, mm.side, mm.dist);
    addMartianMonster(target, pt.x, pt.z, mm.radius);
  }

  // --- 21. Mars Reconnaissance Satellites orbiting above the canyon ---
  for (let s = 0; s < 4; s += 1) {
    addOrbitingSatellite(target, (s - 1.5) * 32, 48 + s * 9, 590 - s * 165, 58, 34, 0.32 + s * 0.06, s * 1.7);
  }

  target.userData.marsAnimated = animated;
}

export function updateMarsAnimations(environment: THREE.Group, worldTime: number, dt: number) {
  const anim = environment.userData.marsAnimated as MarsAnimatedParts | undefined;
  if (!anim) return;

  for (let i = 0; i < anim.radarDishes.length; i += 1) {
    anim.radarDishes[i].rotation.y += dt * (0.65 + i * 0.15);
  }

  for (let i = 0; i < anim.turbineRotors.length; i += 1) {
    anim.turbineRotors[i].rotation.z -= dt * (1.8 + (i % 3) * 0.35);
  }

  const blinkOn = Math.sin(worldTime * 4.2) > 0.15;
  for (const beaconMat of anim.beacons) {
    beaconMat.color.setHex(blinkOn ? 0xff2b2b : 0x4a0b0b);
  }

  for (const devil of anim.dustDevils) {
    devil.group.rotation.y += dt * 4.2;
    const angle = worldTime * devil.speed + devil.phase;
    const nx = devil.baseX + Math.cos(angle) * devil.orbitRadius;
    const nz = devil.baseZ + Math.sin(angle * 0.7) * devil.orbitRadius;
    devil.group.position.set(nx, terrainHeight(nx, nz), nz);
  }

  for (const drone of anim.cargoDrones) {
    const t = worldTime * drone.speed + drone.phase;
    const dx = Math.sin(t) * drone.spanX;
    const dz = Math.cos(t * 0.6) * 14;
    const vx = Math.cos(t) * drone.spanX * drone.speed;
    const vz = -Math.sin(t * 0.6) * 14 * 0.6 * drone.speed;
    const bob = Math.sin(worldTime * 2.4 + drone.phase) * 0.8;
    drone.group.position.set(drone.centerX + dx, drone.altitude + bob, drone.centerZ + dz);
    drone.group.rotation.y = Math.atan2(-vx, -vz);
    drone.group.rotation.z = -Math.cos(t) * 0.12;
  }

  for (const geyser of anim.geysers) {
    for (let p = 0; p < geyser.plumes.length; p += 1) {
      const cycle = (worldTime * 0.75 + geyser.phase + p * 0.25) % 1;
      const puff = geyser.plumes[p];
      puff.position.set(Math.sin(worldTime * 2 + p) * 0.45 * cycle, 1.0 + cycle * 11, 0);
      puff.scale.setScalar(0.45 + cycle * 1.65);
    }
  }

  for (let i = 0; i < anim.rocketSteam.length; i += 1) {
    const puff = anim.rocketSteam[i];
    const cycle = (worldTime * 0.55 + i * 0.25) % 1;
    puff.position.set(4 + cycle * 11, 3.5 + cycle * 6, 2 + Math.sin(worldTime + i) * 1.2);
    puff.scale.setScalar(0.65 + cycle * 1.15);
  }
}
