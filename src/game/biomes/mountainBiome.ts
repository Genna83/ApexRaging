import * as THREE from 'three';
import { getCabinEmissiveTexture, getCabinFacadeTexture } from '../biomeTextures';
import { addGlowHalo, addPulsePointLight } from '../lighting';
import { getActiveRoadCircuit, roadElevation, roadHeading, roadPoint, roadSidePoint, roadSlopePitch, terrainHeight } from '../road';
import { getPbrMaterialSet, makeTextBoard } from '../textures';
import { ROAD_HALF_WIDTH } from '../types';
import { addAirplane, addBear, addDeerOrFawn, addExpressTrain, addFlappingBird, addParkBench, addWolf, type LandmarkZone, pickClearRoadSidePoint } from '../worldProps';
import { type EarthBiomeAnimated, setInst } from './earthShared';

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
      const sign = makeTextBoard('PASSO STELVIO · 2758m', '#1b2b38', '#ffd166', 11, 2.5, 0.3);
      sign.position.set(0, 11.4, 2.2);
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

