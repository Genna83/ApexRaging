import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getAncientFlagstoneTexture, getCanyonRockTexture, getDesertSandstoneTexture, getDinerFacadeTexture, getDinerWindowTexture, getEgyptianMuralTexture, getEgyptianWingedDiskTexture, getGizaMasonryTexture, getHieroglyphTexture, getSodaMachineTexture, getVintagePumpDialTexture } from '../biomeTextures';
import { addBox } from '../geometry';
import { addFlickerPointLight, addGlowHalo, addPulsePointLight, getGlowSpriteTexture } from '../lighting';
import { groundedMinY } from '../marsBiome';
import { getActiveRoadCircuit, roadElevation, roadHeading, roadPoint, roadSidePoint, roadSlopePitch, terrainHeight } from '../road';
import { getAtmosphereTexture, getPbrMaterialSet, makeTextBoard } from '../textures';
import { registerAmbientSound, ROAD_HALF_WIDTH, ROAD_VISUAL_END_Z, ROAD_VISUAL_START_Z } from '../types';
import { addAirplane, addCamel, addFlappingBird, addSphinx, type LandmarkZone, pickClearRoadSidePoint } from '../worldProps';
import { type EarthBiomeAnimated, setInst } from './earthShared';

export function buildDesertBiome(target: THREE.Group, random: () => number) {
  const anim: EarthBiomeAnimated = {
    spinY: [],
    rockX: [],
    balloons: [],
    orbiters: [],
    fires: [],
    tumbleweeds: [],
    breakables: [],
  };

  const sandTex = getDesertSandstoneTexture();
  const canyonRockTex = getCanyonRockTexture();
  const hieroTex = getHieroglyphTexture();
  const desertRockPbr = getPbrMaterialSet('rock', 3, 3);
  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandTex,
    normalMap: desertRockPbr.normalMap,
    roughnessMap: desertRockPbr.roughnessMap,
    roughness: 0.88,
  });
  const naturalRockMat = new THREE.MeshStandardMaterial({
    color: 0xf2ccb0,
    map: canyonRockTex,
    normalMap: desertRockPbr.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: desertRockPbr.roughnessMap,
    roughness: 0.92,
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
  const mesaBase = new THREE.InstancedMesh(new THREE.CylinderGeometry(16, 26, 26, 7), naturalRockMat, mesaCount);
  const mesaTop = new THREE.InstancedMesh(new THREE.CylinderGeometry(13, 15.5, 10, 7), naturalRockMat, mesaCount);
  const desertZones: LandmarkZone[] = [
    { ...roadPoint(645), r: 38 },
    { ...roadSidePoint(465, 1, 34), r: 34 },
    { ...roadSidePoint(415, -1, 30), r: 24 },
    { ...roadSidePoint(310, 1, 14), r: 16 },
    { ...roadSidePoint(615, -1, 18), r: 12 },
    { ...roadSidePoint(615, 1, 18), r: 12 },
    { ...roadSidePoint(35, 1, 22), r: 22 },
  ];
  const isCircuit = !!getActiveRoadCircuit();
  for (let i = 0; i < mesaCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = (isCircuit ? -455 : -220) + (i / mesaCount) * (isCircuit ? 1175 : 940) + (random() - 0.5) * 30;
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
    const z = (isCircuit ? -445 : -195) + (i / pyrCount) * (isCircuit ? 1160 : 910);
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
  const boulderCount = isCircuit ? 160 : 110;
  const boulders = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.7, 0), naturalRockMat, boulderCount);
  for (let i = 0; i < boulderCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = (isCircuit ? -468 : -225) + random() * (isCircuit ? 1205 : 960);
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
  const scrubCount = isCircuit ? 165 : 120;
  const scrubs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.85, 0), scrubMat, scrubCount);
  for (let i = 0; i < scrubCount; i += 1) {
    const side = random() > 0.5 ? 1 : -1;
    const z = (isCircuit ? -468 : -220) + random() * (isCircuit ? 1200 : 950);
    const pt = roadSidePoint(z, side, 8 + random() * 52);
    const s = 0.55 + random() * 0.95;
    pos.set(pt.x, terrainHeight(pt.x, pt.z) + 0.3 * s, pt.z);
    rot.set(0, random() * Math.PI, 0);
    scl.set(s * 1.3, s * 0.65, s * 1.3);
    setInst(scrubs, i, pos, rot, scl, dummy);
  }
  scrubs.instanceMatrix.needsUpdate = true;
  target.add(scrubs);

  // Helper to crag/displace rock geometry vertices so cliffs aren't flat polygons
  const sculptRockGeom = (geom: THREE.BufferGeometry, amp: number) => {
    const p = geom.attributes.position as THREE.BufferAttribute;
    for (let v = 0; v < p.count; v += 1) {
      const vx = p.getX(v);
      const vy = p.getY(v);
      const vz = p.getZ(v);
      const n =
        Math.sin(vx * 0.9 + vy * 1.3) * 0.5 +
        Math.cos(vz * 1.1 - vy * 0.8) * 0.5;
      const scale = 1 + n * amp;
      p.setXYZ(v, vx * scale, vy * (1 + Math.sin(vx * 1.7 + vz * 1.4) * amp * 0.45), vz * scale);
    }
    p.needsUpdate = true;
    geom.computeVertexNormals();
    return geom;
  };

  // --- Sculpted Natural Sandstone Arch (z = 525) & Illuminated Route 66 Neon Archway + Pit-Stop (z = 310) ---
  {
    const archGroup = new THREE.Group();
    const pt = roadPoint(525);
    archGroup.position.set(pt.x, roadElevation(525), pt.z);
    archGroup.rotation.y = roadHeading(525);
    const archBlockGeom = sculptRockGeom(new THREE.DodecahedronGeometry(3.4, 1), 0.2);
    const archMatWarm = new THREE.MeshStandardMaterial({
      color: 0xf0c29e,
      map: canyonRockTex,
      normalMap: desertRockPbr.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: desertRockPbr.roughnessMap,
      roughness: 0.92,
    });
    // Left & right craggy pillars + uneven natural keystone arch
    const segments = 15;
    for (let s = 0; s <= segments; s += 1) {
      const t = s / segments;
      const ang = t * Math.PI;
      const ax = Math.cos(ang) * 20.2;
      const ay = Math.sin(ang) * 14.2 + 1.2;
      const block = new THREE.Mesh(archBlockGeom, archMatWarm);
      const scaleW = 1.25 - Math.sin(ang) * 0.25 + (random() - 0.5) * 0.22;
      block.position.set(ax, ay, (random() - 0.5) * 1.4);
      block.scale.set(scaleW, 1.05 + random() * 0.35, 1.15 + random() * 0.35);
      block.rotation.set(random() * 0.6, random() * 0.8, ang - Math.PI / 2);
      if (s >= 2 && s <= segments - 2) {
        block.userData.noCollision = true;
      }
      archGroup.add(block);
    }
    for (const side of [-1, 1]) {
      for (let tier = 0; tier < 3; tier += 1) {
        const baseRock = new THREE.Mesh(archBlockGeom, archMatWarm);
        baseRock.position.set(side * (20.5 + tier * 1.1), -2.5 + tier * 2.2, (random() - 0.5) * 2);
        baseRock.scale.set(1.8 - tier * 0.2, 1.5, 1.7 - tier * 0.2);
        baseRock.rotation.set(0.2 * tier, random() * 1.2, 0.1 * side);
        archGroup.add(baseRock);
      }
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
    // Colorful desert rally pennants hanging under the Route 66 beam
    const pennantColors = [0xff5a36, 0xffd166, 0x26b8c9, 0xf4f1de, 0xe84a3c];
    for (let p = -8; p <= 8; p += 1.6) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.95, 3),
        new THREE.MeshStandardMaterial({ color: pennantColors[Math.abs(Math.round(p)) % pennantColors.length], roughness: 0.65 }),
      );
      flag.position.set(p, 8.75 - Math.cos((p / 9) * 1.1) * 0.35, 0);
      flag.rotation.x = Math.PI;
      r66.add(flag);
    }
    addPulsePointLight(target, r66, 0, 8.8, 0.8, 0xffb84d, 48, 38, 2.0, 0);
    const sign = makeTextBoard('ROUTE 66 · OASIS', '#1c120d', '#ffd166', 11.5, 2.7, 0.34);
    sign.position.set(0, 11.35, 0);
    r66.add(sign);
    target.add(r66);

    // Route 66 Retro 1950s Desert Gas Station & Diner (z = 290, right, clear of the z=310 archway!)
    const gasPt = roadSidePoint(290, 1, 10.6);
    const gasRoadAim = roadPoint(290);
    const gasY = Math.max(roadElevation(290), groundedMinY(gasPt.x, gasPt.z, 7)) - 0.18;
    const gas = new THREE.Group();
    gas.position.set(gasPt.x, gasY, gasPt.z);
    // Front of gas station (pumps & canopy opening) is local +Z => aim directly at roadPoint(290)
    gas.rotation.y = Math.atan2(gasRoadAim.x - gasPt.x, gasRoadAim.z - gasPt.z);

    const concretePbr = getPbrMaterialSet('concrete', 3, 2);
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xb8aa96,
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.92,
    });
    const metalCleanPbr = getPbrMaterialSet('metal_clean', 2, 2);
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf2,
      roughnessMap: metalCleanPbr.roughnessMap,
      metalness: 0.88,
      roughness: 0.18,
    });
    const dinerFacadeTex = getDinerFacadeTexture();
    const dinerWindowTex = getDinerWindowTexture();
    const pumpDialTex = getVintagePumpDialTexture();
    const sodaTex = getSodaMachineTexture();

    const stuccoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: dinerFacadeTex,
      bumpMap: concretePbr.normalMap,
      bumpScale: 0.15,
      roughness: 0.86,
    });
    const dinerWinMat = new THREE.MeshStandardMaterial({
      map: dinerWindowTex,
      emissiveMap: dinerWindowTex,
      emissive: 0xffd28a,
      emissiveIntensity: 0.95,
      roughness: 0.18,
      metalness: 0.2,
    });
    const pumpDialMat = new THREE.MeshStandardMaterial({
      map: pumpDialTex,
      emissiveMap: pumpDialTex,
      emissive: 0xffe4a8,
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    const sodaMat = new THREE.MeshStandardMaterial({
      map: sodaTex,
      emissiveMap: sodaTex,
      emissive: 0xffe0a8,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.25,
    });
    const tealTrimMat = new THREE.MeshStandardMaterial({
      color: 0x249ea0,
      roughnessMap: metalCleanPbr.roughnessMap,
      roughness: 0.42,
      metalness: 0.28,
    });
    const redEnamelMat = new THREE.MeshStandardMaterial({
      color: 0xd63229,
      normalMap: metalCleanPbr.normalMap,
      roughnessMap: metalCleanPbr.roughnessMap,
      roughness: 0.32,
      metalness: 0.35,
    });
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.88 });
    const globeMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xffd27d,
      emissiveIntensity: 1.6,
      roughness: 0.25,
    });

    // Concrete forecourt apron + yellow/black raised pump island
    const apron = new THREE.Mesh(new THREE.BoxGeometry(16.5, 2.0, 12.0), concreteMat);
    apron.position.set(0, -0.6, 0.5);
    gas.add(apron);
    addBox(gas, [7.6, 0.26, 2.0], [0, 0.5, 3.2], 0xd9a834, { roughness: 0.65 });

    // Retro 1950s Diner Building (cream stucco + turquoise racing stripe + chrome trim + roof AC unit)
    const dinerBody = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.4, 5.4), stuccoMat);
    dinerBody.position.set(-1.2, 2.6, -2.5);
    const dinerStripe = new THREE.Mesh(new THREE.BoxGeometry(9.72, 0.65, 5.52), tealTrimMat);
    dinerStripe.position.set(-1.2, 1.15, -2.5);
    const dinerChrome = new THREE.Mesh(new THREE.BoxGeometry(9.78, 0.14, 5.58), chromeMat);
    dinerChrome.position.set(-1.2, 4.72, -2.5);
    gas.add(dinerBody, dinerStripe, dinerChrome);

    // Panoramic glowing Diner windows with textured interior & chrome frames + entrance door
    const winMesh = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.85, 0.16), dinerWinMat);
    winMesh.position.set(-2.5, 2.85, 0.24);
    gas.add(winMesh);
    for (const mx of [-4.8, -3.25, -1.75, -0.2]) {
      addBox(gas, [0.1, 1.95, 0.22], [mx, 2.85, 0.26], 0xdce4ea, { metalness: 0.8, roughness: 0.2 });
    }
    addBox(gas, [4.8, 0.12, 0.24], [-2.5, 1.9, 0.26], 0xdce4ea, { metalness: 0.8, roughness: 0.2 });
    addBox(gas, [4.8, 0.12, 0.24], [-2.5, 3.8, 0.26], 0xdce4ea, { metalness: 0.8, roughness: 0.2 });
    // Striped red & white retro awning over the diner window
    for (let a = 0; a < 7; a += 1) {
      const aw = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.12, 1.35),
        a % 2 === 0 ? redEnamelMat : stuccoMat,
      );
      aw.position.set(-4.65 + a * 0.72, 3.98, 0.85);
      aw.rotation.x = 0.28;
      gas.add(aw);
    }
    // Diner entrance door + textured retro red soda vending machine
    addBox(gas, [1.45, 2.65, 0.18], [1.65, 1.8, 0.24], 0x2a6f73, { roughness: 0.45 });
    const doorWin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.22), dinerWinMat);
    doorWin.position.set(1.65, 2.25, 0.25);
    const sodaBody = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.9), redEnamelMat);
    sodaBody.position.set(3.3, 1.45, 0.5);
    const sodaFront = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.98), sodaMat);
    sodaFront.position.set(3.3, 1.45, 0.96);
    gas.add(doorWin, sodaBody, sodaFront);
    // Rooftop AC/vent box
    addBox(gas, [1.8, 0.75, 1.5], [-3.2, 5.15, -2.8], 0x8e98a2, { metalness: 0.55, roughness: 0.5 });

    // Cantilevered 1950s Gas Canopy with turquoise & amber neon fascia strips + striped support pillars
    addBox(gas, [13.8, 0.65, 8.6], [0, 5.15, 1.5], 0xf0e2c8, { roughness: 0.65 });
    addBox(gas, [14.0, 0.28, 8.8], [0, 5.52, 1.5], 0xd63229, { roughness: 0.45 });
    // Glowing turquoise & warm-gold neon trim around canopy edge
    addBox(gas, [14.1, 0.12, 0.14], [0, 5.18, 5.84], 0x38f2e8, { emissive: 0x1fd9cf, emissiveIntensity: 2.2 });
    addBox(gas, [14.1, 0.1, 0.14], [0, 4.92, 5.84], 0xffbe4d, { emissive: 0xff9a1a, emissiveIntensity: 2.0 });
    for (const px of [-5.8, 5.8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 4.6, 12), stuccoMat);
      col.position.set(px, 2.7, 4.6);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.9, 12), redEnamelMat);
      band.position.set(px, 1.4, 4.6);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.55, 12), concreteMat);
      base.position.set(px, 0.65, 4.6);
      gas.add(col, band, base);
    }
    // Under-canopy warm ceiling lights
    for (const lx of [-3.2, 0, 3.2]) {
      addBox(gas, [0.9, 0.1, 0.9], [lx, 4.78, 3.2], 0xfff0c2, { emissive: 0xffc45c, emissiveIntensity: 2.2 });
      addGlowHalo(gas, lx, 4.65, 3.2, 0xffbe5c, 4.4, 0.65, target);
    }
    addPulsePointLight(target, gas, 0, 4.4, 3.6, 0xffb84d, 52, 34, 1.2, 0.5);

    // 2 Detailed Vintage 1950s Gas Pumps (rounded enamel body, chrome bezel, illuminated dial, glass globe & curved hose!)
    for (const gx of [-2.1, 2.1]) {
      const pump = new THREE.Group();
      pump.position.set(gx, 0.63, 3.2);
      const pBody = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.95, 0.68), redEnamelMat);
      pBody.position.y = 0.98;
      const pCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.68, 12), redEnamelMat);
      pCrown.rotation.x = Math.PI / 2;
      pCrown.position.y = 1.95;
      const pChrome = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.72), chromeMat);
      pChrome.position.y = 0.22;
      const pDial = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.08), pumpDialMat);
      pDial.position.set(0, 1.48, 0.34);
      const pGlobeNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.22, 8), chromeMat);
      pGlobeNeck.position.y = 2.46;
      const pGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), globeMat);
      pGlobe.scale.set(1, 1, 0.55);
      pGlobe.position.y = 2.8;
      // Curved black rubber fuel hose hanging on the side of each pump
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.46, 1.55, 0),
        new THREE.Vector3(0.76, 1.05, 0.1),
        new THREE.Vector3(0.68, 0.48, 0.05),
        new THREE.Vector3(0.48, 0.95, 0.12),
      ]);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 12, 0.045, 6, false), hoseMat);
      pump.add(pBody, pCrown, pChrome, pDial, pGlobeNeck, pGlobe, hose);
      gas.add(pump);
    }

    // Stacked rubber tires, oil drums & shaded picnic table on the right side of the forecourt
    const gasTireGeom = new THREE.TorusGeometry(0.42, 0.2, 6, 12);
    const gasTireMat = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.9 });
    for (let t = 0; t < 3; t += 1) {
      const tr = new THREE.Mesh(gasTireGeom, gasTireMat);
      tr.rotation.x = Math.PI / 2;
      tr.position.set(5.4, 0.62 + t * 0.38, -2.2);
      gas.add(tr);
    }
    const drumA = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 10), tealTrimMat);
    drumA.position.set(6.5, 1.0, -2.4);
    const drumB = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.18, 10), redEnamelMat);
    drumB.position.set(6.2, 1.0, -1.3);
    gas.add(drumA, drumB);

    // Rooftop steel-framed Neon Sign: GAS · DINER
    for (const sx of [-3.0, 3.0]) {
      addBox(gas, [0.16, 1.4, 0.16], [sx, 6.2, 5.4], 0x3b3530, { metalness: 0.7 });
    }
    const gasSign = makeTextBoard('ROUTE 66 · GAS & DINER', '#2b0e0b', '#ffd166', 8.4, 1.85, 0.3);
    gasSign.position.set(0, 6.85, 5.4);
    gas.add(gasSign);
    addGlowHalo(gas, 0, 6.85, 5.6, 0xff9e3d, 5.2, 0.65, target);
    target.add(gas);

    // Tall roadside Gas Station Totem Sign ahead of the station (z = 320, right)
    const totemPt = roadSidePoint(320, 1, 4.0);
    const totem = new THREE.Group();
    totem.position.set(totemPt.x, roadElevation(320), totemPt.z);
    totem.rotation.y = roadHeading(320);
    addBox(totem, [0.35, 7.2, 0.35], [0, 3.2, 0], 0x453228, { metalness: 0.5 });
    const totemLabel = makeTextBoard('GAS 24H', '#2b0d0a', '#ffd166', 4.4, 1.4, 0.32);
    totemLabel.position.set(0, 6.4, 0);
    totem.add(totemLabel);
    addGlowHalo(totem, 0, 6.4, 0.2, 0xff9e3d, 3.8, 0.7, target);
    target.add(totem);
  }

  // --- RED ROCK CANYON CORRIDOR (z = 165..275): Terraced Sandstone Monoliths with Vertex AO + Suspension Rope Bridge! ---
  {
    const buildTerracedCliffGeometry = () => {
      const g = new THREE.CylinderGeometry(3.8, 6.4, 22, 16, 10);
      const p = g.attributes.position as THREE.BufferAttribute;
      const colors = new Float32Array(p.count * 3);
      const col = new THREE.Color();
      const baseCol = new THREE.Color(0x4d1d0f);
      const midCol = new THREE.Color(0xd16a3d);
      const topCol = new THREE.Color(0xf5aa6e);
      for (let v = 0; v < p.count; v += 1) {
        const vx = p.getX(v);
        const vy = p.getY(v);
        const vz = p.getZ(v);
        const hNorm = THREE.MathUtils.clamp((vy + 11) / 22, 0, 1);
        const ang = Math.atan2(vz, vx);
        const terrace = Math.sin(hNorm * Math.PI * 5.0) * 0.16;
        const crag =
          Math.sin(ang * 3.0 + hNorm * 4.0) * 0.18 +
          Math.cos(ang * 7.0 - hNorm * 6.0) * 0.08;
        const radScale = 1 + terrace + crag;
        p.setXYZ(v, vx * radScale, vy + Math.sin(ang * 2.0) * 0.55, vz * radScale);
        if (hNorm < 0.45) {
          col.copy(baseCol).lerp(midCol, hNorm / 0.45);
        } else {
          col.copy(midCol).lerp(topCol, (hNorm - 0.45) / 0.55);
        }
        colors[v * 3] = col.r;
        colors[v * 3 + 1] = col.g;
        colors[v * 3 + 2] = col.b;
      }
      p.needsUpdate = true;
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.computeVertexNormals();
      return g;
    };

    const canyonMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: canyonRockTex,
      normalMap: desertRockPbr.normalMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      roughnessMap: desertRockPbr.roughnessMap,
      roughness: 0.92,
    });
    const cliffGeom = buildTerracedCliffGeometry();
    const cliffCount = 44; // 22 per side across 110m
    const cliffMesh = new THREE.InstancedMesh(cliffGeom, canyonMat, cliffCount * 2);
    const cliffTint = new THREE.Color();
    const cliffPalette = [0xf5ccb0, 0xe39e74, 0xedb892, 0xd4865e, 0xf7d6bc];
    let cIdx = 0;
    for (let i = 0; i < 22; i += 1) {
      const z = 166 + i * 5.1;
      for (const side of [-1, 1] as const) {
        const pt = roadSidePoint(z, side, 10.6 + (random() - 0.5) * 1.8);
        const by = terrainHeight(pt.x, pt.z) - 2.0;
        pos.set(pt.x, by + 6.5, pt.z);
        rot.set((random() - 0.5) * 0.14, random() * Math.PI * 2, (random() - 0.5) * 0.14);
        scl.set(1.0 + random() * 0.35, 0.85 + random() * 0.35, 1.0 + random() * 0.35);
        cliffTint.setHex(cliffPalette[(i + (side === 1 ? 2 : 0)) % cliffPalette.length]);
        cliffMesh.setColorAt(cIdx, cliffTint);
        setInst(cliffMesh, cIdx++, pos, rot, scl, dummy);

        const ptTop = roadSidePoint(z, side, 14.5 + random() * 3.0);
        pos.set(ptTop.x, by + 16.0 + random() * 3.5, ptTop.z);
        rot.set((random() - 0.5) * 0.18, random() * Math.PI * 2, side * -0.08);
        scl.set(1.25 + random() * 0.45, 1.1 + random() * 0.45, 1.25 + random() * 0.45);
        cliffTint.setHex(cliffPalette[(i + 3) % cliffPalette.length]);
        cliffMesh.setColorAt(cIdx, cliffTint);
        setInst(cliffMesh, cIdx++, pos, rot, scl, dummy);
      }
    }
    cliffMesh.instanceMatrix.needsUpdate = true;
    if (cliffMesh.instanceColor) cliffMesh.instanceColor.needsUpdate = true;
    cliffMesh.userData.noCollision = true;
    target.add(cliffMesh);

    // Overhead Wooden Suspension Rope Bridge spanning the Canyon at z = 220
    const bridge = new THREE.Group();
    const bPt = roadPoint(220);
    bridge.position.set(bPt.x, roadElevation(220), bPt.z);
    bridge.rotation.set(roadSlopePitch(220), roadHeading(220), 0, 'YXZ');
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x7a4e2d,
      map: getPbrMaterialSet('wood', 2, 1).map,
      roughness: 0.9,
    });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb5915b, roughness: 0.95 });
    for (const bx of [-14.5, 14.5]) {
      for (const bz of [-1.8, 1.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 15.5, 7), woodMat);
        post.position.set(bx, 7.2, bz);
        post.rotation.z = bx < 0 ? -0.1 : 0.1;
        post.userData.noCollision = true;
        bridge.add(post);
      }
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 4.6), woodMat);
      crossBeam.position.set(bx * 0.94, 14.2, 0);
      crossBeam.userData.noCollision = true;
      bridge.add(crossBeam);
    }
    for (let px = -14; px <= 14; px += 1.05) {
      const sag = Math.cos((px / 15) * (Math.PI / 2)) * 1.15;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.24, 3.8 + (Math.abs(px) % 3) * 0.15), woodMat);
      plank.position.set(px, 11.4 - sag, 0);
      plank.rotation.y = Math.sin(px * 3.1) * 0.04;
      plank.rotation.z = (px / 15) * 0.08;
      plank.userData.noCollision = true;
      bridge.add(plank);
    }
    for (const rz of [-1.95, 1.95]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-14.2, 14.2, rz),
        new THREE.Vector3(-7.0, 12.1, rz),
        new THREE.Vector3(0, 11.4, rz),
        new THREE.Vector3(7.0, 12.1, rz),
        new THREE.Vector3(14.2, 14.2, rz),
      ]);
      const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.11, 6, false), ropeMat);
      cable.userData.noCollision = true;
      bridge.add(cable);
      for (let hx = -11; hx <= 11; hx += 2.75) {
        const t = (hx + 14.2) / 28.4;
        const topPt = curve.getPoint(THREE.MathUtils.clamp(t, 0, 1));
        const sag = Math.cos((hx / 15) * (Math.PI / 2)) * 1.15;
        const deckY = 11.4 - sag;
        const hLen = Math.max(0.4, topPt.y - deckY);
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, hLen, 5), ropeMat);
        hanger.position.set(hx, deckY + hLen * 0.5, rz);
        hanger.userData.noCollision = true;
        bridge.add(hanger);
      }
    }
    for (const lx of [-6.5, 0, 6.5]) {
      addBox(bridge, [0.42, 0.55, 0.42], [lx, 9.85, 0], 0xffbe4d, { emissive: 0xff8c1a, emissiveIntensity: 2.5 });
      addGlowHalo(bridge, lx, 9.8, 0.2, 0xffaa33, 4.2, 0.7, target);
    }
    addPulsePointLight(target, bridge, 0, 9.4, 0, 0xff9e38, 42, 34, 1.8, 0.7);
    target.add(bridge);
  }

  // --- Monumental Egyptian Temple Colonnade (z = 505..545) with Carved Lathe Capitals ---
  {
    const colProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.55, 0),
      new THREE.Vector2(1.55, 1.1),
      new THREE.Vector2(1.2, 1.4),
      new THREE.Vector2(1.08, 7.6),
      new THREE.Vector2(1.65, 8.6),
      new THREE.Vector2(1.85, 9.4),
      new THREE.Vector2(1.3, 9.8),
      new THREE.Vector2(0, 9.8),
    ];
    const colGeom = new THREE.LatheGeometry(colProfile, 12);
    for (const side of [-1, 1] as const) {
      const colPositions: THREE.Vector3[] = [];
      for (let k = 0; k < 3; k += 1) {
        const cz = 506 + k * 14;
        const pt = roadSidePoint(cz, side, 6.5);
        const by = terrainHeight(pt.x, pt.z) - 0.5;
        const colMesh = new THREE.Mesh(colGeom, hieroMat);
        colMesh.position.set(pt.x, by, pt.z);
        target.add(colMesh);
        colPositions.push(new THREE.Vector3(pt.x, by + 9.8, pt.z));
      }
      for (let k = 0; k < 2; k += 1) {
        const a = colPositions[k];
        const b = colPositions[k + 1];
        const mid = a.clone().add(b).multiplyScalar(0.5);
        const len = a.distanceTo(b) + 1.8;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, len), sandstoneMat);
        lintel.position.set(mid.x, mid.y + 0.65, mid.z);
        lintel.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        target.add(lintel);
      }
    }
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
    pool.userData.noMerge = true;
    anim.shimmerWater = pool;
    oasis.add(pool);

    // Wooden dock jutting into the oasis + shoreline rocks
    const dockMat = new THREE.MeshStandardMaterial({ color: 0x734a2c, roughness: 0.9 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 8.5), dockMat);
    dock.position.set(0, 0.65, 11.5);
    oasis.add(dock);
    for (const px of [-1.3, 1.3]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.9, 6), dockMat);
      post.position.set(px, 1.0, 7.6);
      oasis.add(post);
    }
    addBox(oasis, [0.35, 0.45, 0.35], [1.3, 2.05, 7.6], 0xffcf70, { emissive: 0xff9f2e, emissiveIntensity: 2.2 });
    for (let r = 0; r < 14; r += 1) {
      const ang = (r / 14) * Math.PI * 2;
      const shoreRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + (r % 3) * 0.4, 0), naturalRockMat);
      shoreRock.position.set(Math.cos(ang) * 14.2, 0.15, Math.sin(ang) * 14.2);
      shoreRock.scale.set(1.2, 0.65, 1.1);
      oasis.add(shoreRock);
    }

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

  // --- Animated Striped Teardrop Hot Air Balloons (LatheGeometry + ropes + wicker basket + burner!) ---
  {
    const balloonPalettes: [number, number, number][] = [
      [0xe84a36, 0xf7e3b5, 0x26858f],
      [0x2b9eb3, 0xffd166, 0xd9483b],
      [0xf29e2e, 0xf5efe0, 0x6b3a7d],
      [0x7b4ea3, 0xf4c95d, 0x35a89d],
      [0xd94c7a, 0xf7e9c8, 0xf28c28],
      [0x2fa872, 0xffd460, 0xd94b38],
    ];
    // Teardrop envelope profile (crown -> full upper belly -> graceful tapered throat)
    const balloonProfile = [
      new THREE.Vector2(1.45, -7.2),
      new THREE.Vector2(2.2, -5.8),
      new THREE.Vector2(3.8, -3.5),
      new THREE.Vector2(5.7, -0.8),
      new THREE.Vector2(7.0, 2.2),
      new THREE.Vector2(7.2, 5.2),
      new THREE.Vector2(6.3, 8.0),
      new THREE.Vector2(4.4, 10.2),
      new THREE.Vector2(2.0, 11.4),
      new THREE.Vector2(0.01, 11.8),
    ];
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.9 });
    const wickerMat = new THREE.MeshStandardMaterial({
      color: 0x8c5a32,
      map: getPbrMaterialSet('wood', 2, 2).map,
      roughness: 0.92,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x523118, roughness: 0.85 });
    const sandbagMat = new THREE.MeshStandardMaterial({ color: 0xd4b98c, roughness: 0.95 });
    const ropeGeom = new THREE.CylinderGeometry(0.055, 0.055, 4.1, 5);
    const bagGeom = new THREE.SphereGeometry(0.28, 6, 5);

    const balloonCount = 14;
    for (let b = 0; b < balloonCount; b += 1) {
      const [colA, colB, colBand] = balloonPalettes[b % balloonPalettes.length];
      const envGeom = new THREE.LatheGeometry(balloonProfile, 16);
      const nonIdx = envGeom.toNonIndexed();
      envGeom.dispose();
      const posAttr = nonIdx.attributes.position as THREE.BufferAttribute;
      const vCols = new Float32Array(posAttr.count * 3);
      const cA = new THREE.Color(colA);
      const cB = new THREE.Color(colB);
      const cBand = new THREE.Color(colBand);
      const tmpC = new THREE.Color();
      for (let v = 0; v < posAttr.count; v += 3) {
        // Face center determines gore stripe & equatorial band cleanly with crisp edges!
        const mx = (posAttr.getX(v) + posAttr.getX(v + 1) + posAttr.getX(v + 2)) / 3;
        const my = (posAttr.getY(v) + posAttr.getY(v + 1) + posAttr.getY(v + 2)) / 3;
        const mz = (posAttr.getZ(v) + posAttr.getZ(v + 1) + posAttr.getZ(v + 2)) / 3;
        const ang = Math.atan2(mz, mx) + Math.PI;
        const gore = Math.floor((ang / (Math.PI * 2)) * 16);
        if (my > 2.0 && my < 4.8) {
          tmpC.copy(gore % 2 === 0 ? cBand : cB);
        } else {
          tmpC.copy(gore % 2 === 0 ? cA : cB);
        }
        for (let k = 0; k < 3; k += 1) {
          vCols[(v + k) * 3] = tmpC.r;
          vCols[(v + k) * 3 + 1] = tmpC.g;
          vCols[(v + k) * 3 + 2] = tmpC.b;
        }
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(vCols, 3));
      nonIdx.computeVertexNormals();

      const bz = 710 - b * 68;
      const pt = roadSidePoint(bz, b % 2 === 0 ? 1 : -1, 42 + (b % 4) * 24);
      const balloon = new THREE.Group();
      const baseY = 34 + (b % 4) * 11;
      const bScale = 0.85 + (b % 3) * 0.22;
      balloon.position.set(pt.x, baseY, pt.z);
      balloon.scale.setScalar(bScale);
      balloon.userData.noMerge = true;

      const envMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.52,
        side: THREE.DoubleSide,
      });
      const env = new THREE.Mesh(nonIdx, envMat);
      env.userData.noMerge = true;
      balloon.add(env);

      // Throat ring & glowing animated burner flame
      const throatRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.14, 6, 14), rimMat);
      throatRing.rotation.x = Math.PI / 2;
      throatRing.position.y = -7.2;
      throatRing.userData.noMerge = true;
      const burnerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 6), torchMat);
      burnerFlame.position.y = -7.6;
      burnerFlame.userData.noMerge = true;
      anim.fires!.push(burnerFlame);
      balloon.add(throatRing, burnerFlame);

      // Wicker gondola basket + rim + 4 suspension ropes + hanging sandbags
      const basket = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.0, 2.5), wickerMat);
      basket.position.y = -11.4;
      basket.userData.noMerge = true;
      const basketRim = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.24, 2.75), rimMat);
      basketRim.position.y = -10.35;
      basketRim.userData.noMerge = true;
      balloon.add(basket, basketRim);

      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const rope = new THREE.Mesh(ropeGeom, ropeMat);
          rope.position.set(sx * 1.15, -8.8, sz * 1.15);
          rope.rotation.z = sx * 0.08;
          rope.rotation.x = -sz * 0.08;
          rope.userData.noMerge = true;
          balloon.add(rope);
        }
        const bag = new THREE.Mesh(bagGeom, sandbagMat);
        bag.position.set(sx * 1.42, -11.1, 0);
        bag.scale.set(0.85, 1.25, 0.85);
        bag.userData.noMerge = true;
        balloon.add(bag);
      }

      addGlowHalo(balloon, 0, -7.4, 0, 0xffb347, 5.8, 0.72);
      target.add(balloon);
      anim.balloons!.push({ obj: balloon, baseY, phase: b * 1.5 });
    }
  }

  // --- 200 Organic Curved Saguaro Cacti (single merged TubeGeometry InstancedMesh!) ---
  {
    const buildCurvedSaguaroGeometry = () => {
      const parts: THREE.BufferGeometry[] = [];
      const trunkCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.12, 2.2, 0.04),
        new THREE.Vector3(-0.08, 4.5, -0.05),
        new THREE.Vector3(0.05, 6.8, 0),
      ]);
      parts.push(new THREE.TubeGeometry(trunkCurve, 12, 0.48, 8, false));
      const topCap = new THREE.SphereGeometry(0.48, 8, 6);
      topCap.translate(0.05, 6.8, 0);
      parts.push(topCap);

      const armACurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.05, 2.6, 0),
        new THREE.Vector3(1.15, 2.75, 0.1),
        new THREE.Vector3(1.48, 3.6, 0.12),
        new THREE.Vector3(1.42, 5.2, 0.08),
      ]);
      parts.push(new THREE.TubeGeometry(armACurve, 10, 0.3, 7, false));
      const capA = new THREE.SphereGeometry(0.3, 7, 5);
      capA.translate(1.42, 5.2, 0.08);
      parts.push(capA);

      const armBCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.02, 3.5, 0),
        new THREE.Vector3(-1.05, 3.6, -0.1),
        new THREE.Vector3(-1.35, 4.35, -0.08),
        new THREE.Vector3(-1.28, 5.65, 0),
      ]);
      parts.push(new THREE.TubeGeometry(armBCurve, 10, 0.28, 7, false));
      const capB = new THREE.SphereGeometry(0.28, 7, 5);
      capB.translate(-1.28, 5.65, 0);
      parts.push(capB);

      const nonIndexed = parts.map((g) => (g.index ? g.toNonIndexed() : g));
      const merged = mergeGeometries(nonIndexed, false);
      parts.forEach((g) => g.dispose());
      nonIndexed.forEach((g) => g.dispose());
      return merged;
    };

    const cactusMat = new THREE.MeshStandardMaterial({
      color: 0x4b7a37,
      map: desertRockPbr.roughnessMap,
      roughness: 0.88,
    });
    const cCount = isCircuit ? 280 : 200;
    const saguaroGeom = buildCurvedSaguaroGeometry();
    const cactiMesh = new THREE.InstancedMesh(saguaroGeom, cactusMat, cCount);
    const cactusTint = new THREE.Color();
    for (let i = 0; i < cCount; i += 1) {
      const side = random() > 0.5 ? 1 : -1;
      const z = (isCircuit ? -470 : -230) + random() * (isCircuit ? 1210 : 970);
      const pt = pickClearRoadSidePoint(z, side, 10, 84, random, desertZones, 2);
      const by = terrainHeight(pt.x, pt.z) - 0.3;
      const hs = 0.72 + random() * 0.68;
      pos.set(pt.x, by, pt.z);
      rot.set((random() - 0.5) * 0.08, random() * Math.PI * 2, (random() - 0.5) * 0.08);
      scl.set(hs, hs * (0.9 + random() * 0.25), hs);
      cactusTint.setHSL(0.27 + (random() - 0.5) * 0.04, 0.42, 0.32 + random() * 0.1);
      cactiMesh.setColorAt(i, cactusTint);
      setInst(cactiMesh, i, pos, rot, scl, dummy);
    }
    cactiMesh.instanceMatrix.needsUpdate = true;
    if (cactiMesh.instanceColor) cactiMesh.instanceColor.needsUpdate = true;
    target.add(cactiMesh);
  }

  // --- 28 Sculpted Wind-Rippled 3D Sand Dunes flanking the Desert Floor ---
  {
    const duneGeom = new THREE.PlaneGeometry(40, 26, 16, 10);
    duneGeom.rotateX(-Math.PI / 2);
    const dp = duneGeom.attributes.position as THREE.BufferAttribute;
    const dColors = new Float32Array(dp.count * 3);
    const dCol = new THREE.Color();
    const troughCol = new THREE.Color(0x9e6338);
    const crestCol = new THREE.Color(0xf2be82);
    for (let v = 0; v < dp.count; v += 1) {
      const vx = dp.getX(v);
      const vz = dp.getZ(v);
      const nx = vx / 20;
      const nz = vz / 13;
      const r2 = nx * nx + nz * nz;
      const falloff = Math.max(0, 1 - nx * nx) * Math.max(0, 1 - nz * nz);
      const ridge = Math.pow(Math.max(0, 1 - Math.abs(nz - Math.sin(nx * 2.2) * 0.25) * 1.4), 1.4);
      // Deep perimeter skirt (-4.2m at edges) so dunes never float over sloping terrain
      const skirt = Math.min(1, r2) * -4.2;
      const h = falloff * ridge * 9.5 + skirt;
      dp.setY(v, h);
      dCol.copy(troughCol).lerp(crestCol, THREE.MathUtils.clamp((h + 1.0) / 8.5, 0, 1));
      dColors[v * 3] = dCol.r;
      dColors[v * 3 + 1] = dCol.g;
      dColors[v * 3 + 2] = dCol.b;
    }
    dp.needsUpdate = true;
    duneGeom.setAttribute('color', new THREE.BufferAttribute(dColors, 3));
    duneGeom.computeVertexNormals();
    const duneMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: getPbrMaterialSet('sand', 4, 4).map,
      normalMap: getPbrMaterialSet('sand', 4, 4).normalMap,
      roughness: 0.94,
    });
    const duneMesh = new THREE.InstancedMesh(duneGeom, duneMat, 28);
    for (let i = 0; i < 28; i += 1) {
      const side = i % 2 === 0 ? 1 : -1;
      const z = -200 + (i / 28) * 900;
      const pt = pickClearRoadSidePoint(z, side, 26, 52, random, desertZones, 14);
      pos.set(pt.x, groundedMinY(pt.x, pt.z, 16) + 0.4, pt.z);
      rot.set(0, roadHeading(z) + (random() - 0.5) * 0.6, 0);
      scl.set(0.85 + random() * 0.6, 0.8 + random() * 0.7, 0.9 + random() * 0.5);
      setInst(duneMesh, i, pos, rot, scl, dummy);
    }
    duneMesh.instanceMatrix.needsUpdate = true;
    duneMesh.userData.noCollision = true;
    target.add(duneMesh);
  }

  // Agave / Yucca rosettes clustered along roadside shoulders & rocks
  const agaveMat = new THREE.MeshStandardMaterial({ color: 0x5c8a66, roughness: 0.78 });
  const agaveCount = 110;
  const agaveBlades = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 2.2, 4), agaveMat, agaveCount * 5);
  for (let i = 0; i < agaveCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const z = -210 + random() * 930;
    const pt = roadSidePoint(z, side, 3.2 + random() * 14);
    const by = terrainHeight(pt.x, pt.z);
    const baseScale = 0.7 + random() * 0.65;
    for (let b = 0; b < 5; b += 1) {
      const a = (b / 5) * Math.PI * 2 + random() * 0.3;
      pos.set(pt.x + Math.cos(a) * 0.35, by + 0.55 * baseScale, pt.z + Math.sin(a) * 0.35);
      rot.set(Math.sin(a) * 0.65, a, -Math.cos(a) * 0.65);
      scl.set(baseScale, baseScale, baseScale);
      setInst(agaveBlades, i * 5 + b, pos, rot, scl, dummy);
    }
  }
  agaveBlades.instanceMatrix.needsUpdate = true;
  target.add(agaveBlades);

  // --- Roadside Curve Chevron Signs & Stacked Tire Barriers ---
  const postWoodMat = new THREE.MeshStandardMaterial({ color: 0x5a3e28, roughness: 0.9 });
  const chevronMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0x6b4700, emissiveIntensity: 0.45, roughness: 0.4 });
  const chevronStripeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
  for (const cz of [645, 575, 485, 370, 285, 145]) {
    const side = cz % 2 === 0 ? 1 : -1;
    const pt = roadSidePoint(cz, side, 2.6);
    const signGroup = new THREE.Group();
    signGroup.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
    signGroup.rotation.y = roadHeading(cz) + side * 0.25;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), postWoodMat);
    post.position.y = 1.25;
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.12), chevronMat);
    board.position.y = 2.3;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.8, 0.16), chevronStripeMat);
    stripe.position.y = 2.3;
    stripe.rotation.z = side * 0.45;
    signGroup.add(post, board, stripe);
    target.add(signGroup);
  }

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.88 });
  const tireRedMat = new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.72 });
  const tireGeom = new THREE.TorusGeometry(0.45, 0.22, 6, 12);
  const tireClusters = [620, 540, 450, 350, 155];
  for (const tz of tireClusters) {
    const side = tz % 20 === 0 ? 1 : -1;
    for (let k = 0; k < 4; k += 1) {
      const pt = roadSidePoint(tz - k * 2.2, side, 1.6);
      const y = roadElevation(tz - k * 2.2);
      for (let stack = 0; stack < 2; stack += 1) {
        const tire = new THREE.Mesh(tireGeom, (k + stack) % 2 === 0 ? tireRedMat : tireMat);
        tire.position.set(pt.x, y + 0.24 + stack * 0.42, pt.z);
        tire.rotation.x = Math.PI / 2;
        target.add(tire);
      }
    }
  }

  // --- 7 Animated Wind-Blown Tumbleweeds rolling across the desert road! ---
  const tumbleInnerMat = new THREE.MeshStandardMaterial({ color: 0x694a27, roughness: 0.96, wireframe: true });
  const tumbleOuterMat = new THREE.MeshStandardMaterial({ color: 0xa67e46, roughness: 0.92, wireframe: true });
  const tumbleTwigMat = new THREE.MeshStandardMaterial({ color: 0x8a6534, roughness: 0.94 });
  const tumbleInnerGeom = new THREE.IcosahedronGeometry(0.85, 1);
  const tumbleOuterGeom = new THREE.DodecahedronGeometry(1.18, 1);
  const tumbleRingGeom = new THREE.TorusGeometry(1.02, 0.055, 4, 12);
  const tumbleFleckGeom = new THREE.BoxGeometry(0.14, 0.08, 0.42);
  for (let tw = 0; tw < 7; tw += 1) {
    const group = new THREE.Group();
    group.userData.noMerge = true;
    group.userData.noCollision = true;

    const inner = new THREE.Mesh(tumbleInnerGeom, tumbleInnerMat);
    inner.userData.noMerge = true;
    inner.userData.noCollision = true;
    const outer = new THREE.Mesh(tumbleOuterGeom, tumbleOuterMat);
    outer.rotation.set(0.5, 0.8, 0.3);
    outer.userData.noMerge = true;
    outer.userData.noCollision = true;
    group.add(inner, outer);

    for (let r = 0; r < 3; r += 1) {
      const ring = new THREE.Mesh(tumbleRingGeom, r % 2 === 0 ? tumbleTwigMat : tumbleOuterMat);
      ring.rotation.set(r * 1.05, r * 0.7, r * 0.4);
      ring.userData.noMerge = true;
      ring.userData.noCollision = true;
      group.add(ring);
    }
    for (let f = 0; f < 8; f += 1) {
      const fleck = new THREE.Mesh(tumbleFleckGeom, tumbleTwigMat);
      const phi = (f / 8) * Math.PI * 2;
      const theta = (f % 3 - 1) * 0.7;
      fleck.position.set(
        Math.cos(phi) * Math.cos(theta) * 1.05,
        Math.sin(theta) * 1.05,
        Math.sin(phi) * Math.cos(theta) * 1.05,
      );
      fleck.rotation.set(phi, theta, phi * 0.5);
      fleck.userData.noMerge = true;
      fleck.userData.noCollision = true;
      group.add(fleck);
    }

    const sc = 0.95 + (tw % 3) * 0.18;
    group.scale.setScalar(sc);
    const z = 120 + tw * 82;
    const pt = roadPoint(z, 0);
    group.position.set(pt.x, roadElevation(z) + 1.15 * sc, pt.z);
    target.add(group);
    anim.tumbleweeds!.push({
      obj: group,
      z,
      laneSpan: 24,
      speed: 0.4 + (tw % 3) * 0.14,
      phase: tw * 1.9,
      scale: sc,
    });
  }

  // --- 180 Golden Desert Wind Dust Particles (single Points draw call) ---
  {
    const dustCount = 180;
    const positions = new Float32Array(dustCount * 3);
    const velocities = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      positions[i * 3] = (random() - 0.5) * 90;
      positions[i * 3 + 1] = 0.5 + random() * 14;
      positions[i * 3 + 2] = (random() - 0.5) * 90;
      velocities[i * 3] = 3.5 + random() * 4.5;
      velocities[i * 3 + 1] = (random() - 0.5) * 0.8;
      velocities[i * 3 + 2] = (random() - 0.5) * 2.5;
    }
    const dustGeom = new THREE.BufferGeometry();
    dustGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xffd28a,
      map: getGlowSpriteTexture(),
      size: 0.48,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dustPoints = new THREE.Points(dustGeom, dustMat);
    dustPoints.frustumCulled = false;
    dustPoints.userData.noMerge = true;
    dustPoints.userData.noCollision = true;
    target.add(dustPoints);
    anim.desertDust = { points: dustPoints, positions, velocities };
  }

  // --- Interactive Roadside Breakable Clusters (16 clusters x 3 props = 48 smashable cones, crates & barrels) ---
  {
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.5 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3b, roughness: 0.88 });
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xb83b28, metalness: 0.45, roughness: 0.55 });
    const coneGeom = new THREE.ConeGeometry(0.44, 1.08, 8);
    const crateGeom = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const barrelGeom = new THREE.CylinderGeometry(0.46, 0.46, 1.25, 10);
    for (let c = 0; c < 16; c += 1) {
      const zBase = 105 + c * 36;
      const side = c % 2 === 0 ? 1 : -1;
      for (let k = 0; k < 3; k += 1) {
        const z = zBase + (k - 1) * 1.45;
        const pt = roadSidePoint(z, side, -0.5 + (k % 2) * 0.75);
        const y = roadElevation(z);
        const kind = (c + k) % 3;
        const mesh =
          kind === 0
            ? new THREE.Mesh(coneGeom, coneMat)
            : kind === 1
              ? new THREE.Mesh(crateGeom, crateMat)
              : new THREE.Mesh(barrelGeom, barrelMat);
        const hOff = kind === 0 ? 0.54 : kind === 1 ? 0.48 : 0.62;
        mesh.position.set(pt.x, y + hOff, pt.z);
        mesh.rotation.y = random() * Math.PI;
        mesh.userData.noMerge = true;
        mesh.userData.noCollision = true;
        target.add(mesh);
        anim.breakables!.push({
          obj: mesh,
          basePos: mesh.position.clone(),
          baseRotY: mesh.rotation.y,
          hit: false,
          vx: 0,
          vy: 0,
          vz: 0,
          rx: 0,
          rz: 0,
          timer: 0,
        });
      }
    }
  }

  // --- GIANT PREHISTORIC FOSSIL SKELETON ARCHWAY (z = 365) anchored deep in sandstone mounds! ---
  {
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xdfd0b4,
      roughnessMap: desertRockPbr.roughnessMap,
      roughness: 0.88,
    });
    const ribBaseRockMat = new THREE.MeshStandardMaterial({
      color: 0xd48e5c,
      map: canyonRockTex,
      normalMap: desertRockPbr.normalMap,
      roughnessMap: desertRockPbr.roughnessMap,
      roughness: 0.94,
    });
    const ribGroup = new THREE.Group();
    const rPt = roadPoint(365);
    const rHeading = roadHeading(365);
    const rElev = roadElevation(365);
    ribGroup.position.set(rPt.x, rElev, rPt.z);
    ribGroup.rotation.set(roadSlopePitch(365), rHeading, 0, 'YXZ');

    // Segmented, tapered fossil ribs anchored deep below terrain + rock mounds at bases
    const ribSpanHalf = 14.2;
    const ribPeakY = 12.8;
    const segCount = 10;
    for (let r = -2; r <= 2; r += 1) {
      const zOff = r * 4.4;
      const archScale = 1.0 - Math.abs(r) * 0.05;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= segCount; s += 1) {
        const t = s / segCount;
        const ang = t * Math.PI;
        // Extend ends well below y = -5 so they always bury into sloping terrain
        const rx = Math.cos(ang) * ribSpanHalf * archScale;
        const ry = Math.sin(ang) * (ribPeakY + 4.5) * archScale - 4.5;
        pts.push(new THREE.Vector3(rx, ry, zOff));
      }
      for (let s = 0; s < segCount; s += 1) {
        const p0 = pts[s];
        const p1 = pts[s + 1];
        const mid = p0.clone().add(p1).multiplyScalar(0.5);
        const len = p0.distanceTo(p1) * 1.06;
        // Thicker near spine/base, slightly flattened bone cross-section
        const tMid = (s + 0.5) / segCount;
        const rad = 0.58 + Math.sin(tMid * Math.PI) * 0.24;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.92, rad, len, 7), boneMat);
        seg.position.copy(mid);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
        seg.scale.set(1.25, 1, 0.78);
        seg.userData.noCollision = true;
        ribGroup.add(seg);
      }
      // Rock & sand anchor mounds at both rib bases
      for (const side of [-1, 1] as const) {
        const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), ribBaseRockMat);
        mound.position.set(side * ribSpanHalf * archScale, -1.4, zOff);
        mound.scale.set(1.3, 0.85, 1.4);
        mound.rotation.set(0.2 * r, side * 0.8, 0);
        mound.userData.noCollision = true;
        ribGroup.add(mound);
      }
    }
    // Segmented fossil vertebrae spine + dorsal ridges along the top
    for (let v = -4; v <= 4; v += 1) {
      const vz = v * 2.4;
      const vert = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.85, 8), boneMat);
      vert.rotation.x = Math.PI / 2;
      vert.position.set(0, ribPeakY - 0.1, vz);
      vert.userData.noCollision = true;
      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 5), boneMat);
      dorsal.position.set(0, ribPeakY + 1.25, vz);
      dorsal.rotation.x = -0.22;
      dorsal.userData.noCollision = true;
      ribGroup.add(vert, dorsal);
    }
    target.add(ribGroup);
  }

  // --- 2 Swirling Animated Dust Devils (Sand Whirlwinds) ---
  {
    const devilMat = new THREE.MeshStandardMaterial({
      color: 0xe8b678,
      transparent: true,
      opacity: 0.38,
      roughness: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (const dv of [
      { z: 480, side: -1 as const, dist: 16, speed: 3.4 },
      { z: 195, side: 1 as const, dist: 15, speed: -3.8 },
    ]) {
      const pt = roadSidePoint(dv.z, dv.side, dv.dist);
      const funnel = new THREE.Group();
      funnel.position.set(pt.x, terrainHeight(pt.x, pt.z), pt.z);
      funnel.userData.noMerge = true;
      funnel.userData.noCollision = true;
      for (let tier = 0; tier < 6; tier += 1) {
        const rad = 1.2 + tier * 0.85;
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.15, rad * 0.8, 2.4, 10, 1, true), devilMat);
        ring.position.set(Math.sin(tier * 1.1) * 0.4, 1.2 + tier * 2.2, Math.cos(tier * 1.1) * 0.4);
        ring.userData.noMerge = true;
        ring.userData.noCollision = true;
        funnel.add(ring);
      }
      target.add(funnel);
      anim.spinY!.push({ obj: funnel, speed: dv.speed });
    }
  }

  // --- Sand Drifts creeping onto Road Shoulders (organic road-to-desert blending) ---
  {
    const driftMat = new THREE.MeshStandardMaterial({
      color: 0xdca56a,
      map: getPbrMaterialSet('sand', 2, 2).map,
      roughness: 0.95,
    });
    const driftGeom = new THREE.SphereGeometry(3.2, 10, 6);
    for (const dz of [590, 440, 290, 130]) {
      const side = dz % 20 === 0 ? 1 : -1;
      const pt = roadSidePoint(dz, side, -0.4);
      const drift = new THREE.Mesh(driftGeom, driftMat);
      drift.position.set(pt.x, roadElevation(dz) - 0.15, pt.z);
      drift.scale.set(1.4, 0.16, 2.6);
      drift.rotation.y = roadHeading(dz);
      drift.userData.noCollision = true;
      target.add(drift);
    }
  }

  // --- Rusted Desert Camper / Wreck (z = 295, left) & Canyon Entrance Flaming Braziers ---
  {
    const cPt = roadSidePoint(295, -1, 13.5);
    const camper = new THREE.Group();
    camper.position.set(cPt.x, terrainHeight(cPt.x, cPt.z) - 0.15, cPt.z);
    camper.rotation.set(0.04, roadHeading(295) + 0.45, -0.06);
    // Camper main van body + cream roof + front cab nose & trim
    addBox(camper, [4.6, 1.75, 2.3], [-0.3, 1.25, 0], 0xc97b53, { roughness: 0.78 });
    addBox(camper, [4.75, 0.28, 2.36], [-0.3, 2.24, 0], 0xf0ead6, { roughness: 0.65 });
    addBox(camper, [4.68, 0.34, 2.34], [-0.3, 0.72, 0], 0x3b8a8c, { roughness: 0.68 });
    addBox(camper, [1.35, 1.15, 2.2], [2.45, 0.95, 0], 0xc97b53, { roughness: 0.78 });
    // Windshield, side windows, roof rack & chrome bumpers
    addBox(camper, [0.16, 0.75, 1.95], [1.98, 1.7, 0], 0x2a333d, { roughness: 0.25, metalness: 0.3 });
    addBox(camper, [3.0, 0.68, 2.34], [-0.35, 1.62, 0], 0x2a333d, { roughness: 0.25, metalness: 0.3 });
    addBox(camper, [2.6, 0.18, 1.65], [-0.5, 2.48, 0], 0x5c534a, { metalness: 0.55, roughness: 0.6 });
    addBox(camper, [0.24, 0.26, 2.38], [3.16, 0.52, 0], 0xbec7ce, { metalness: 0.7, roughness: 0.35 });
    addBox(camper, [0.24, 0.26, 2.38], [-2.68, 0.52, 0], 0xbec7ce, { metalness: 0.7, roughness: 0.35 });
    const camperWheelGeom = new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12);
    const camperWheelMat = new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.92 });
    for (const wx of [-1.45, 1.85]) {
      for (const wz of [-1.1, 1.1]) {
        const w = new THREE.Mesh(camperWheelGeom, camperWheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.42, wz);
        camper.add(w);
      }
    }
    target.add(camper);

    const brazierMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, metalness: 0.6, roughness: 0.6 });
    for (const bz of [165, 275, 455, 475]) {
      for (const side of [-1, 1] as const) {
        const bPt = roadSidePoint(bz, side, 3.8);
        const by = terrainHeight(bPt.x, bPt.z);
        const bg = new THREE.Group();
        bg.position.set(bPt.x, by, bPt.z);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 1.6, 8), brazierMat);
        bowl.position.y = 0.8;
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.5, 6), torchMat);
        flame.position.y = 2.1;
        flame.userData.noMerge = true;
        flame.userData.noCollision = true;
        anim.fires!.push(flame);
        bg.add(bowl, flame);
        addGlowHalo(bg, 0, 2.2, 0, 0xff8c24, 4.2, 0.75, target);
        target.add(bg);
      }
    }
  }

  // --- COLOSSAL DRIVE-THROUGH PYRAMID (~190m Corbelled Dark Tomb Hall just meters after the Start!) ---
  {
    const activeCircuit = getActiveRoadCircuit();
    const zSpan = ROAD_VISUAL_START_Z - ROAD_VISUAL_END_Z;
    // In Circuit mode: epic ~430m curved tunnel (s = 48..480m).
    // In Evolution mode: clean 80m straight (z = 710..630) with ZERO overlap against z <= 615 desert landmarks!
    const zStart = activeCircuit
      ? ROAD_VISUAL_START_Z - (48 / activeCircuit.totalLength) * zSpan
      : 710;
    const zEnd = activeCircuit
      ? ROAD_VISUAL_START_Z - (480 / activeCircuit.totalLength) * zSpan
      : 630;
    const tunnelWorldLen = activeCircuit ? 432 : Math.abs(zStart - zEnd);
    // Anchor the colossal exterior Great Pyramid over the straight entrance section
    const pyrAnchorZ = activeCircuit
      ? ROAD_VISUAL_START_Z - (148 / activeCircuit.totalLength) * zSpan
      : (zStart + zEnd) * 0.5;
    const pPt = roadPoint(pyrAnchorZ);

    const pyrShell = new THREE.Group();
    pyrShell.position.set(pPt.x, roadElevation(pyrAnchorZ), pPt.z);
    pyrShell.rotation.set(roadSlopePitch(pyrAnchorZ), roadHeading(pyrAnchorZ), 0, 'YXZ');

    // True ~50-degree sloped Great Pyramid built from 24 fine stepped Giza limestone courses!
    const gizaTex = getGizaMasonryTexture();
    const gizaMat = new THREE.MeshStandardMaterial({
      color: 0xd9bf9a,
      map: gizaTex,
      bumpMap: gizaTex,
      bumpScale: 0.55,
      roughness: 0.94,
    });
    const baseW = activeCircuit ? 210 : 120;
    const baseD = activeCircuit ? 196 : 86;
    const totalCourses = activeCircuit ? 24 : 16;
    const courseH = activeCircuit ? 3.4 : 3.0;
    for (let c = 0; c < totalCourses; c += 1) {
      const frac = c / totalCourses;
      const cw = THREE.MathUtils.lerp(baseW, 12, frac);
      const cd = THREE.MathUtils.lerp(baseD, 12, frac);
      const cy = c * courseH + courseH * 0.5 - 2.5;
      // Only the bottom 6 courses (y < 18m) split around the 28m central tunnel opening
      if (c < 6) {
        const wingW = Math.max(4, (cw - 28) * 0.5);
        for (const side of [-1, 1] as const) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, courseH + 0.1, cd), gizaMat);
          wing.position.set(side * (14 + wingW * 0.5), cy, 0);
          wing.userData.noCollision = true;
          pyrShell.add(wing);
        }
      } else {
        const tier = new THREE.Mesh(new THREE.BoxGeometry(cw, courseH + 0.1, cd), gizaMat);
        tier.position.set(0, cy, 0);
        tier.userData.noCollision = true;
        pyrShell.add(tier);
      }
    }
    const capstone = new THREE.Mesh(new THREE.ConeGeometry(10.5, 10.5, 4), goldCapMat);
    capstone.position.set(0, totalCourses * courseH + 2.4, 0);
    capstone.rotation.y = Math.PI / 4;
    capstone.userData.noCollision = true;
    pyrShell.add(capstone);
    target.add(pyrShell);

    // Rich custom Egyptian temple materials
    const muralTex = getEgyptianMuralTexture();
    const wingedDiskTex = getEgyptianWingedDiskTexture();
    const flagstoneTex = getAncientFlagstoneTexture();

    const muralMat = new THREE.MeshStandardMaterial({
      color: 0xf0dcb9,
      map: muralTex,
      emissiveMap: muralTex,
      emissive: 0x452c16,
      emissiveIntensity: 0.3,
      bumpMap: muralTex,
      bumpScale: 0.35,
      roughness: 0.86,
    });
    // Interior gallery materials: columns use vertex colors (warm candlelit waist -> dark shadowed ceiling!)
    const interiorMuralMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: muralTex,
      emissiveMap: muralTex,
      emissive: 0x3b220d,
      emissiveIntensity: 0.28,
      bumpMap: muralTex,
      bumpScale: 0.42,
      roughness: 0.9,
    });
    const interiorBeamMat = new THREE.MeshStandardMaterial({
      color: 0x382a1e,
      map: muralTex,
      bumpMap: muralTex,
      bumpScale: 0.4,
      roughness: 0.94,
    });
    const wingedDiskMat = new THREE.MeshStandardMaterial({
      color: 0xf7e6c8,
      map: wingedDiskTex,
      emissiveMap: wingedDiskTex,
      emissive: 0x5c3c1e,
      emissiveIntensity: 0.48,
      bumpMap: wingedDiskTex,
      bumpScale: 0.3,
      roughness: 0.8,
    });
    const flagstoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: flagstoneTex,
      bumpMap: flagstoneTex,
      bumpScale: 0.35,
      roughness: 0.82,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const approachFlagstoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: flagstoneTex,
      bumpMap: flagstoneTex,
      bumpScale: 0.35,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const darkTombStoneMat = new THREE.MeshStandardMaterial({
      color: 0x1a1510,
      map: hieroTex,
      bumpMap: hieroTex,
      bumpScale: 0.45,
      roughness: 0.96,
    });
    const darkVoidMat = new THREE.MeshStandardMaterial({ color: 0x090706, roughness: 0.99 });
    const basaltMat = new THREE.MeshStandardMaterial({ color: 0x262422, metalness: 0.28, roughness: 0.52 });
    const statueStoneMat = new THREE.MeshStandardMaterial({ color: 0xb8986e, roughness: 0.85 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x4d3a24, metalness: 0.72, roughness: 0.38 });
    const boneSkelMat = new THREE.MeshStandardMaterial({ color: 0xd9c8ab, roughness: 0.88 });
    const linenMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.92 });
    const waxMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: 0xffa838,
      emissiveIntensity: 0.55,
      roughness: 0.5,
    });
    const scarabMat = new THREE.MeshStandardMaterial({
      color: 0x38f2e8,
      emissive: 0x17d4cc,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    });
    const rubyMat = new THREE.MeshStandardMaterial({
      color: 0xff2e55,
      emissive: 0xb80f30,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x2ef27b,
      emissive: 0x10a84b,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    });

    // Shared reusable sculptural geometries for statues & candelabras
    const candStandProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.75, 0),
      new THREE.Vector2(0.55, 0.28),
      new THREE.Vector2(0.18, 0.65),
      new THREE.Vector2(0.12, 2.35),
      new THREE.Vector2(0.28, 2.65),
      new THREE.Vector2(0.95, 3.05),
      new THREE.Vector2(0.92, 3.22),
      new THREE.Vector2(0.15, 2.95),
      new THREE.Vector2(0, 2.95),
    ];
    const candStandGeom = new THREE.LatheGeometry(candStandProfile, 10);
    const candCandleGeom = new THREE.CylinderGeometry(0.085, 0.095, 0.58, 6);
    const candFlameGeom = new THREE.ConeGeometry(0.085, 0.28, 5);

    const addBronzeCandelabra = (parent: THREE.Group, x: number, y: number, z: number, withHalo = true) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const stand = new THREE.Mesh(candStandGeom, bronzeMat);
      stand.userData.noCollision = true;
      g.add(stand);
      // 7 staggered wax candles (1 tall center + 6 around bronze ring)
      const offsets: [number, number, number][] = [
        [0, 3.45, 0],
        [0.72, 3.28, 0],
        [-0.72, 3.28, 0],
        [0.36, 3.34, 0.62],
        [-0.36, 3.34, 0.62],
        [0.36, 3.34, -0.62],
        [-0.36, 3.34, -0.62],
      ];
      for (let c = 0; c < offsets.length; c += 1) {
        const [cx, cy, cz] = offsets[c];
        const candle = new THREE.Mesh(candCandleGeom, waxMat);
        candle.position.set(cx, cy, cz);
        candle.scale.y = c === 0 ? 1.35 : 0.85 + (c % 2) * 0.22;
        candle.userData.noCollision = true;
        const fl = new THREE.Mesh(candFlameGeom, torchMat);
        fl.position.set(cx, cy + 0.42 * candle.scale.y, cz);
        fl.userData.noCollision = true;
        // Keep flames mergeable (NO noMerge) so all 300+ candle flames batch into 1 single draw call for 90fps VR!
        g.add(candle, fl);
      }
      if (withHalo) {
        addGlowHalo(g, 0, 3.85, 0, 0xff9224, 5.6, 0.9, target);
      }
      parent.add(g);
    };

    const addAnubisStatue = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.2), hieroMat);
      plinth.position.y = 0.7;
      const legs = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.1, 0.85), basaltMat);
      legs.position.y = 2.45;
      const kilt = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 1.15, 8), goldCapMat);
      kilt.position.y = 3.15;
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.56, 1.85, 8), basaltMat);
      torso.position.y = 4.55;
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.88, 0.32, 8), goldCapMat);
      collar.position.y = 5.38;
      for (const sx of [-0.88, 0.88]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 1.9, 6), basaltMat);
        arm.position.set(sx, 4.35, 0.08);
        arm.userData.noCollision = true;
        g.add(arm);
      }
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.8), basaltMat);
      head.position.set(0, 5.95, 0.05);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.85), basaltMat);
      snout.position.set(0, 5.86, 0.62);
      for (const ex of [-0.22, 0.22]) {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.95, 5), basaltMat);
        ear.position.set(ex, 6.72, -0.08);
        ear.userData.noCollision = true;
        g.add(ear);
      }
      [plinth, legs, kilt, torso, collar, head, snout].forEach((m) => {
        m.userData.noCollision = true;
        g.add(m);
      });
      parent.add(g);
    };

    const addSeatedPharaohStatue = (parent: THREE.Group, x: number, y: number, z: number, faceDirX: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = faceDirX < 0 ? -Math.PI / 2 : Math.PI / 2;
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.3, 2.8), hieroMat);
      plinth.position.y = 0.65;
      const throne = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.4, 1.6), statueStoneMat);
      throne.position.set(0, 2.45, -0.35);
      const thighs = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.75, 1.6), statueStoneMat);
      thighs.position.set(0, 2.75, 0.45);
      const shins = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.5, 0.65), statueStoneMat);
      shins.position.set(0, 1.95, 1.05);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.6, 1.85, 8), statueStoneMat);
      torso.position.set(0, 4.05, -0.15);
      const nemes = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.15, 6), goldCapMat);
      nemes.position.set(0, 5.25, -0.15);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), statueStoneMat);
      head.position.set(0, 5.45, -0.05);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 1.25, 8), statueStoneMat);
      crown.position.set(0, 6.25, -0.1);
      [plinth, throne, thighs, shins, torso, nemes, head, crown].forEach((m) => {
        m.userData.noCollision = true;
        g.add(m);
      });
      parent.add(g);
    };

    const addAncientSkeleton = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 7, 6), boneSkelMat);
      skull.position.set(0, 0.72, 0);
      const ribs = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.55, 7), boneSkelMat);
      ribs.position.set(0, 0.35, 0.12);
      ribs.rotation.x = 0.25;
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.95, 5), boneSkelMat);
      legL.position.set(-0.22, 0.1, 0.55);
      legL.rotation.set(Math.PI / 2 - 0.15, 0, 0.25);
      const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.95, 5), boneSkelMat);
      legR.position.set(0.22, 0.1, 0.55);
      legR.rotation.set(Math.PI / 2 - 0.15, 0, -0.2);
      [skull, ribs, legL, legR].forEach((m) => {
        m.userData.noCollision = true;
        g.add(m);
      });
      parent.add(g);
    };

    const sandDriftMat = new THREE.MeshStandardMaterial({
      color: 0xdca56a,
      map: getPbrMaterialSet('sand', 3, 3).map,
      normalMap: getPbrMaterialSet('sand', 3, 3).normalMap,
      roughness: 0.95,
    });

    const addCrouchingSphinx = (parent: THREE.Group, x: number, y: number, z: number, rotY: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 5.2), statueStoneMat);
      body.position.set(0, 1.1, 0);
      const chest = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 2.5, 8), statueStoneMat);
      chest.position.set(0, 1.85, 1.6);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.88, 8, 6), statueStoneMat);
      head.position.set(0, 3.35, 1.75);
      const nemes = new THREE.Mesh(new THREE.ConeGeometry(1.35, 1.8, 4), goldCapMat);
      nemes.position.set(0, 3.2, 1.55);
      nemes.rotation.y = Math.PI / 4;
      for (const px of [-0.95, 0.95]) {
        const paw = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 3.2), statueStoneMat);
        paw.position.set(px, 0.36, 3.4);
        paw.userData.noCollision = true;
        g.add(paw);
      }
      [body, chest, head, nemes].forEach((m) => {
        m.userData.noCollision = true;
        g.add(m);
      });
      parent.add(g);
    };

    // Authentic Round Egyptian Papyrus / Lotus Bell Column geometry for the gallery!
    const papyrusColProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.55, 0),
      new THREE.Vector2(1.55, 0.65),
      new THREE.Vector2(1.25, 1.15),
      new THREE.Vector2(1.18, 2.4),
      new THREE.Vector2(1.06, 7.8),
      new THREE.Vector2(1.14, 8.15), // carved neck bands
      new THREE.Vector2(1.02, 8.45),
      new THREE.Vector2(1.48, 9.35), // flared open papyrus bell capital
      new THREE.Vector2(1.88, 10.15),
      new THREE.Vector2(1.78, 10.45),
      new THREE.Vector2(1.15, 10.55),
      new THREE.Vector2(0, 10.55),
    ];
    const papyrusColGeom = new THREE.LatheGeometry(papyrusColProfile, 16);
    // Bake continuous warm candlelight falloff into column vertex colors (warm golden at y=3.5, dark shadow at ceiling!)
    {
      const cp = papyrusColGeom.attributes.position as THREE.BufferAttribute;
      const cCols = new Float32Array(cp.count * 3);
      const col = new THREE.Color();
      const shadowCol = new THREE.Color(0x2e2217);
      const candleLitCol = new THREE.Color(0xd69658);
      for (let v = 0; v < cp.count; v += 1) {
        const vy = cp.getY(v);
        const warmFactor = Math.exp(-Math.pow((vy - 3.6) / 3.4, 2));
        col.copy(shadowCol).lerp(candleLitCol, warmFactor);
        cCols[v * 3] = col.r;
        cCols[v * 3 + 1] = col.g;
        cCols[v * 3 + 2] = col.b;
      }
      papyrusColGeom.setAttribute('color', new THREE.BufferAttribute(cCols, 3));
    }
    const abacusGeom = new THREE.BoxGeometry(2.4, 0.9, 2.4);

    const segCount = Math.max(8, Math.round(tunnelWorldLen / 10.0));
    const segStep = tunnelWorldLen / segCount;
    const wallOverlap = activeCircuit ? 2.4 : 0.6;
    const tunnelSamples: THREE.Vector3[] = [];

    // Shared vertex-colored flagstone geometry: warm golden candlelight along both sides, dark stone in center (ZERO overdraw!)
    const sharedFloorGeom = new THREE.PlaneGeometry(21.4, segStep + wallOverlap, 8, 2);
    sharedFloorGeom.rotateX(-Math.PI / 2);
    {
      const fp = sharedFloorGeom.attributes.position as THREE.BufferAttribute;
      const fCols = new Float32Array(fp.count * 3);
      const col = new THREE.Color();
      const centerDark = new THREE.Color(0x362a1e);
      const edgeCandle = new THREE.Color(0xc97b36);
      for (let v = 0; v < fp.count; v += 1) {
        const vx = Math.abs(fp.getX(v)) / 10.7; // 0 at road center, 1 at candelabra edges
        const glow = Math.pow(THREE.MathUtils.clamp(vx, 0, 1), 1.85);
        col.copy(centerDark).lerp(edgeCandle, glow);
        fCols[v * 3] = col.r;
        fCols[v * 3 + 1] = col.g;
        fCols[v * 3 + 2] = col.b;
      }
      sharedFloorGeom.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
    }

    for (let i = 0; i <= segCount; i += 1) {
      const frac = i / segCount;
      const z = THREE.MathUtils.lerp(zStart, zEnd, frac);
      const segGroup = new THREE.Group();
      const pt = roadPoint(z);
      const elev = roadElevation(z);
      // Alternating micro-offset eliminates coplanar stereo z-fighting between overlapping adjacent segments!
      const zFightOff = (i % 2) * 0.025;
      segGroup.position.set(pt.x, elev, pt.z);
      segGroup.rotation.set(roadSlopePitch(z), roadHeading(z), 0, 'YXZ');
      tunnelSamples.push(new THREE.Vector3(pt.x, elev, pt.z));

      // Ancient stone flagstone floor overlay with baked warm candlelight edges (zero transparent overdraw!)
      const floor = new THREE.Mesh(sharedFloorGeom, flagstoneMat);
      floor.position.set(0, 0.13 + zFightOff * 0.4, 0);
      floor.receiveShadow = true;
      floor.userData.noCollision = true;
      segGroup.add(floor);

      // Deep recessed side alcove back walls + stepped stone ledges + painted mural pillars
      for (const side of [-1, 1] as const) {
        const backWall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 15.8, segStep + wallOverlap + 0.6), darkTombStoneMat);
        backWall.position.set(side * (14.4 + zFightOff), 7.2, 0);
        // Stepped stone gallery ledges at the base of the alcoves
        const stepLow = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, segStep + wallOverlap), darkTombStoneMat);
        stepLow.position.set(side * 12.0, 0.22 + zFightOff * 0.3, 0);
        stepLow.userData.noCollision = true;
        const stepHigh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, segStep + wallOverlap), darkTombStoneMat);
        stepHigh.position.set(side * 12.5, 0.7 + zFightOff * 0.3, 0);
        stepHigh.userData.noCollision = true;
        // Monumental Round Egyptian Papyrus Column with flared lotus capital & abacus cap!
        const pillar = new THREE.Mesh(papyrusColGeom, interiorMuralMat);
        pillar.position.set(side * 11.6, 0, -segStep * 0.45);
        const abacus = new THREE.Mesh(abacusGeom, gizaMat);
        abacus.position.set(side * 11.6, 10.95, -segStep * 0.45);
        abacus.userData.noCollision = true;
        // Upper carved frieze beam running above the alcoves
        const upperBeam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, segStep + wallOverlap), interiorBeamMat);
        upperBeam.position.set(side * (11.6 + zFightOff), 11.55 + zFightOff * 0.3, 0);
        upperBeam.userData.noCollision = true;
        segGroup.add(backWall, stepLow, stepHigh, pillar, abacus, upperBeam);

        // Stepped Corbelled Stone Ceiling (4 receding stone tiers rising into dark misty vault!)
        for (let c = 0; c < 4; c += 1) {
          const ledge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.25, segStep + wallOverlap + 0.6), darkTombStoneMat);
          ledge.position.set(side * (10.6 - c * 2.0 + zFightOff), 11.6 + c * 1.25 + zFightOff * 0.3, 0);
          ledge.userData.noCollision = true;
          ledge.userData.cameraCeiling = true;
          segGroup.add(ledge);
        }
      }
      // Pitch-black vaulted ceiling cap sealing out all daylight even around tight curves
      const voidCap = new THREE.Mesh(new THREE.BoxGeometry(30.0, 2.2, segStep + wallOverlap + 1.0), darkVoidMat);
      voidCap.position.set(0, 17.0 + zFightOff, 0);
      voidCap.userData.noCollision = true;
      voidCap.userData.cameraCeiling = true;
      segGroup.add(voidCap);

      // Exterior stone casing around the curving Turn 1 section (so the buried tunnel looks solid from outside!)
      if (i > 18 && i < segCount - 1) {
        const casing = new THREE.Mesh(new THREE.BoxGeometry(34.0, 19.5, segStep + wallOverlap + 1.4), gizaMat);
        casing.position.set(0, 18.8, 0);
        casing.userData.noCollision = true;
        segGroup.add(casing);
      }

      // Monumental Half-Buried Egyptian Pylon Temple Facade at Entrance (i === 0) & Exit (i === segCount)
      if (i === 0 || i === segCount) {
        const outDir = i === 0 ? 1 : -1;
        const fZ = outDir * 6.5;

        // Weathered flagstone approach fading smoothly into the desert road with wind-blown sand dust (zero hard seam!)
        const approachLen = 28;
        const approachGeom = new THREE.PlaneGeometry(20.6, approachLen, 16, 22);
        approachGeom.rotateX(-Math.PI / 2);
        {
          const ap = approachGeom.attributes.position as THREE.BufferAttribute;
          const aCols = new Float32Array(ap.count * 4);
          const col = new THREE.Color();
          const centerDark = new THREE.Color(0x362a1e);
          const edgeCandle = new THREE.Color(0xc97b36);
          const sandWarm = new THREE.Color(0xd29c64);
          for (let v = 0; v < ap.count; v += 1) {
            const vx = ap.getX(v);
            const vz = ap.getZ(v);
            const normX = Math.abs(vx) / 10.3;
            const rawT = outDir > 0
              ? (vz + approachLen * 0.5) / approachLen
              : (approachLen * 0.5 - vz) / approachLen;
            const driftNoise =
              Math.sin(vx * 0.52 + outDir * 1.1) * 0.14 +
              Math.cos(vx * 1.15 - vz * 0.24) * 0.09 +
              normX * 0.16;
            const sandT = THREE.MathUtils.clamp(rawT + driftNoise * THREE.MathUtils.smoothstep(rawT, 0.04, 0.45), 0, 1);
            const glow = Math.pow(THREE.MathUtils.clamp(normX, 0, 1), 1.85);
            col.copy(centerDark).lerp(edgeCandle, glow);
            col.lerp(sandWarm, THREE.MathUtils.smoothstep(sandT, 0.04, 0.68));
            const alpha = 1 - THREE.MathUtils.smoothstep(sandT, 0.12, 0.88);
            aCols[v * 4] = col.r;
            aCols[v * 4 + 1] = col.g;
            aCols[v * 4 + 2] = col.b;
            aCols[v * 4 + 3] = alpha;
          }
          approachGeom.setAttribute('color', new THREE.BufferAttribute(aCols, 4));
        }
        const approachFloor = new THREE.Mesh(approachGeom, approachFlagstoneMat);
        approachFloor.position.set(0, 0.145, fZ + outDir * (approachLen * 0.5 - 1.5));
        approachFloor.receiveShadow = true;
        approachFloor.userData.noCollision = true;
        segGroup.add(approachFloor);

        // Soft wind-blown fine sand haze hovering low across the temple threshold
        const hazeCount = 90;
        const hazePos = new Float32Array(hazeCount * 3);
        for (let h = 0; h < hazeCount; h += 1) {
          hazePos[h * 3] = (Math.random() - 0.5) * 20;
          hazePos[h * 3 + 1] = 0.18 + Math.random() * 0.85;
          hazePos[h * 3 + 2] = fZ + outDir * (1.5 + Math.random() * 18);
        }
        const hazeGeo = new THREE.BufferGeometry();
        hazeGeo.setAttribute('position', new THREE.BufferAttribute(hazePos, 3));
        const hazePts = new THREE.Points(
          hazeGeo,
          new THREE.PointsMaterial({
            size: 1.8,
            map: getAtmosphereTexture('sand'),
            color: 0xe3b882,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
            sizeAttenuation: true,
          }),
        );
        hazePts.userData.noCollision = true;
        hazePts.userData.noMerge = true;
        segGroup.add(hazePts);

        // Towering central portal with DOUBLE Winged Sun Disk lintel & flared cavetto cornice!
        const lowerLintel = new THREE.Mesh(new THREE.BoxGeometry(27.5, 3.6, 4.2), wingedDiskMat);
        lowerLintel.position.set(0, 12.6, fZ);
        lowerLintel.userData.noCollision = true;
        lowerLintel.userData.cameraCeiling = true;
        const upperLintel = new THREE.Mesh(new THREE.BoxGeometry(29.0, 2.8, 4.8), wingedDiskMat);
        upperLintel.position.set(0, 15.8, fZ + outDir * 0.25);
        upperLintel.userData.noCollision = true;
        const cornice = new THREE.Mesh(new THREE.BoxGeometry(31.2, 1.5, 5.8), gizaMat);
        cornice.position.set(0, 17.8, fZ + outDir * 0.5);
        cornice.userData.noCollision = true;
        segGroup.add(lowerLintel, upperLintel, cornice);

        // Warm golden firelight bathing the Pylon facade so murals & statues glow even against sunset!
        addPulsePointLight(target, segGroup, 0, 9.5, fZ + outDir * 6.0, 0xffa63d, 72, 46, 1.6, i);

        for (const side of [-1, 1] as const) {
          // Colossal Round Egyptian Papyrus Columns framing the grand central portal (16m tall!)
          const jamb = new THREE.Mesh(papyrusColGeom, muralMat);
          jamb.position.set(side * 12.8, 0, fZ);
          jamb.scale.set(1.48, 1.46, 1.48);
          const jambAbacus = new THREE.Mesh(abacusGeom, gizaMat);
          jambAbacus.position.set(side * 12.8, 15.85, fZ);
          jambAbacus.scale.set(1.5, 1.35, 1.5);
          jambAbacus.userData.noCollision = true;

          // Flanking battered Pylon wings with their own Winged Sun Disk friezes & recessed statue niches!
          const wingBack = new THREE.Mesh(new THREE.BoxGeometry(17.0, 14.2, 4.4), muralMat);
          wingBack.position.set(side * 22.8, 6.8, fZ - outDir * 1.4);
          const wingFrieze = new THREE.Mesh(new THREE.BoxGeometry(17.6, 2.6, 4.8), wingedDiskMat);
          wingFrieze.position.set(side * 22.8, 13.4, fZ - outDir * 1.1);
          wingFrieze.userData.noCollision = true;
          const wingCornice = new THREE.Mesh(new THREE.BoxGeometry(19.0, 1.2, 5.6), gizaMat);
          wingCornice.position.set(side * 22.8, 15.2, fZ - outDir * 0.8);
          wingCornice.userData.noCollision = true;
          // Round Egyptian Papyrus Column dividing the two statue niches on each wing!
          const nichePilaster = new THREE.Mesh(papyrusColGeom, muralMat);
          nichePilaster.position.set(side * 23.0, 0, fZ + outDir * 0.5);
          nichePilaster.scale.set(1.05, 1.14, 1.05);
          const nicheAbacus = new THREE.Mesh(abacusGeom, gizaMat);
          nicheAbacus.position.set(side * 23.0, 12.25, fZ + outDir * 0.5);
          nicheAbacus.scale.set(1.05, 1.0, 1.05);
          nicheAbacus.userData.noCollision = true;
          const outerPilaster = new THREE.Mesh(papyrusColGeom, muralMat);
          outerPilaster.position.set(side * 30.8, 0, fZ - outDir * 0.3);
          outerPilaster.scale.set(1.15, 1.24, 1.15);
          segGroup.add(jamb, jambAbacus, wingBack, wingFrieze, wingCornice, nichePilaster, nicheAbacus, outerPilaster);

          // Sweeping low wind-blown sand drifts piled gently against the outer temple wings (not round spheres!)
          const sandBank = new THREE.Mesh(new THREE.SphereGeometry(14, 14, 8), sandDriftMat);
          sandBank.position.set(side * 33.0, -3.2, fZ + outDir * 6.5);
          sandBank.scale.set(1.85, 0.42, 1.35);
          sandBank.userData.noCollision = true;
          segGroup.add(sandBank);

          // Fallen weathered limestone ruin blocks scattered on the sand drifts
          for (let rb = 0; rb < 4; rb += 1) {
            const rubble = new THREE.Mesh(new THREE.BoxGeometry(2.2 + rb * 0.4, 1.5, 2.0 + rb * 0.3), gizaMat);
            rubble.position.set(side * (16.5 + rb * 4.2), 0.7 + rb * 0.9, fZ + outDir * (9.5 - rb * 1.4));
            rubble.rotation.set(0.18 * rb, side * 0.45 * rb, -0.15 * side);
            rubble.userData.noCollision = true;
            segGroup.add(rubble);
          }

          // Guardian Statues: Anubis at portal, Seated Pharaoh + Standing Anubis in niches, + Crouching Sphinxes!
          addAnubisStatue(segGroup, side * 12.6, 0, fZ + outDir * 3.0, Math.atan2(-side, 0));
          addSeatedPharaohStatue(segGroup, side * 18.8, 0, fZ + outDir * 1.4, outDir > 0 ? 1 : -1);
          addAnubisStatue(segGroup, side * 26.8, 0, fZ + outDir * 1.4, Math.atan2(0, outDir));
          addCrouchingSphinx(segGroup, side * 15.6, 0.2, fZ + outDir * 11.2, outDir > 0 ? -side * 0.25 : Math.PI + side * 0.25);

          // Half-buried tilted carved sarcophagus + reclining skeletons & bronze candelabras!
          const extSarc = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 1.7), hieroMat);
          extSarc.position.set(side * 14.5, 0.65, fZ + outDir * 6.8);
          extSarc.rotation.set(0.12, side * 0.28, -side * 0.14);
          extSarc.userData.noCollision = true;
          segGroup.add(extSarc);

          addBronzeCandelabra(segGroup, side * 11.0, 0, fZ + outDir * 6.2, true);
          addBronzeCandelabra(segGroup, side * 16.0, 0, fZ + outDir * 7.6, true);
          addAncientSkeleton(segGroup, side * 12.8, 0.05, fZ + outDir * 8.4, side * 0.9);
        }
      } else {
        // Interior Corbelled Gallery: Ornate Candelabras, Anubis & Pharaoh Statues, Sarcophagi, Skeletons & Treasures!
        const idx = i;
        if (idx % 2 === 1) {
          for (const side of [-1, 1] as const) {
            addBronzeCandelabra(segGroup, side * 9.8, 0, -1.8, true);
          }
        }
        for (const side of [-1, 1] as const) {
          if (idx % 4 === 1) {
            addAnubisStatue(segGroup, side * 11.9, 0.9, 1.6, Math.atan2(-side, 0));
            const sx = side * 12.2;
            const coffin = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 3.1), goldCapMat);
            coffin.position.set(sx, 1.4, -2.0);
            coffin.userData.noCollision = true;
            const lid = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.3, 3.2), hieroMat);
            lid.position.set(sx + side * 0.25, 2.02, -1.9);
            lid.rotation.z = side * 0.32;
            lid.userData.noCollision = true;
            const mummyBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 2.2, 8), linenMat);
            mummyBody.rotation.x = Math.PI / 2;
            mummyBody.position.set(sx - side * 0.08, 1.88, -2.0);
            mummyBody.userData.noCollision = true;
            const scarab = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), scarabMat);
            scarab.position.set(sx - side * 0.08, 2.18, -2.2);
            scarab.userData.noCollision = true;
            segGroup.add(coffin, lid, mummyBody, scarab);
            addAncientSkeleton(segGroup, side * 10.6, 0.1, 2.4, -side * 1.2);
          } else if (idx % 4 === 3) {
            addSeatedPharaohStatue(segGroup, side * 12.0, 0.9, 1.4, -side);
            const chest = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.2), goldCapMat);
            chest.position.set(side * 11.4, 1.32, -2.0);
            chest.rotation.y = side * 0.35;
            chest.userData.noCollision = true;
            const coinPile = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.48, 9), goldCapMat);
            coinPile.position.set(side * 11.1, 1.18, -3.2);
            coinPile.userData.noCollision = true;
            const gem = new THREE.Mesh(
              new THREE.OctahedronGeometry(0.28, 0),
              (idx + (side > 0 ? 1 : 0)) % 2 === 0 ? rubyMat : emeraldMat,
            );
            gem.position.set(side * 11.4, 1.86, -2.0);
            gem.userData.noCollision = true;
            segGroup.add(chest, coinPile, gem);
          }
        }

        // Gentle flickering fill for car metallic reflections (no harsh wall popping!)
        if (idx % 2 === 1) {
          const lightSide = idx % 4 === 1 ? -1 : 1;
          addFlickerPointLight(target, segGroup, lightSide * 6.5, 4.2, -1.8, 0xff8c1a, 34, 48, 4.2);
        }
      }

      target.add(segGroup);
    }

    target.userData.tunnelSamples = tunnelSamples;

    // --- Circuit Mode Final Approach: Via Sacra of Sphinxes, Obelisks, Ruin Columns, Boulders & Braziers ---
    if (activeCircuit) {
      const brazierBaseMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, metalness: 0.6, roughness: 0.6 });
      const rockClusterGeom = new THREE.DodecahedronGeometry(1.85, 0);
      for (let k = 0; k < 22; k += 1) {
        const cz = -460 + k * 28;
        for (const side of [-1, 1] as const) {
          const pt = roadSidePoint(cz, side, 9.5 + (k % 2) * 3.0);
          const by = terrainHeight(pt.x, pt.z);
          if (k % 3 === 0) {
            // Crouching Sphinx facing the road along the Via Sacra
            const roadAim = roadPoint(cz);
            const sphinxYaw = Math.atan2(roadAim.x - pt.x, roadAim.z - pt.z);
            addCrouchingSphinx(target, pt.x, by - 0.1, pt.z, sphinxYaw);
          } else if (k % 3 === 1) {
            // Ancient Papyrus Ruin Column + weathered stone drum beside it
            const col = new THREE.Mesh(papyrusColGeom, muralMat);
            col.position.set(pt.x, by - 0.5, pt.z);
            col.scale.set(0.9, 0.78 + (k % 3) * 0.12, 0.9);
            target.add(col);
            const drift = new THREE.Mesh(new THREE.SphereGeometry(4.2, 10, 6), sandDriftMat);
            drift.position.set(pt.x + side * 2.5, by - 1.1, pt.z + 2.0);
            drift.scale.set(1.5, 0.36, 1.3);
            drift.userData.noCollision = true;
            target.add(drift);
          } else {
            // Hieroglyphic Obelisk with golden capstone
            const g = new THREE.Group();
            g.position.set(pt.x, by, pt.z);
            const ped = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 2.6), gizaMat);
            ped.position.y = -0.6;
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.18, 10.5, 4), hieroMat);
            shaft.position.y = 4.2;
            shaft.rotation.y = Math.PI / 4;
            const tip = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.8, 4), goldCapMat);
            tip.position.y = 10.3;
            tip.rotation.y = Math.PI / 4;
            g.add(ped, shaft, tip);
            addGlowHalo(g, 0, 10.8, 0, 0xffd166, 3.8, 0.65, target);
            target.add(g);
          }
          // Flaming desert brazier closer to the shoulder
          const bPt = roadSidePoint(cz + 12, side, 3.6);
          const bg = new THREE.Group();
          bg.position.set(bPt.x, terrainHeight(bPt.x, bPt.z), bPt.z);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 1.4, 8), brazierBaseMat);
          bowl.position.y = 0.7;
          const fl = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 6), torchMat);
          fl.position.y = 1.85;
          fl.userData.noMerge = true;
          fl.userData.noCollision = true;
          anim.fires!.push(fl);
          bg.add(bowl, fl);
          addGlowHalo(bg, 0, 1.95, 0, 0xff9224, 3.8, 0.7, target);
          target.add(bg);

          // Roadside sandstone boulder clusters along the final stretch (-460..-236)
          if (cz < -236) {
            for (let rb = 0; rb < 2; rb += 1) {
              const rPt = roadSidePoint(cz + 6 + rb * 13, side, 6.5 + rb * 5.5);
              const rMesh = new THREE.Mesh(rockClusterGeom, naturalRockMat);
              const rs = 0.8 + ((k + rb) % 3) * 0.45;
              rMesh.position.set(rPt.x, terrainHeight(rPt.x, rPt.z) + 0.35 * rs, rPt.z);
              rMesh.scale.set(rs * 1.25, rs * 0.75, rs);
              rMesh.rotation.set(0.3 * rb, (k + rb) * 0.9, 0.2);
              target.add(rMesh);
            }
          }
        }
      }
      // Launch straight braziers & ruin pillars leading from Start/Finish into the Pyramid Pylon
      for (const lz of [736, 722]) {
        for (const side of [-1, 1] as const) {
          const bPt = roadSidePoint(lz, side, 3.6);
          const bg = new THREE.Group();
          bg.position.set(bPt.x, terrainHeight(bPt.x, bPt.z), bPt.z);
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 1.4, 8), brazierBaseMat);
          bowl.position.y = 0.7;
          const fl = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 6), torchMat);
          fl.position.y = 1.85;
          fl.userData.noMerge = true;
          fl.userData.noCollision = true;
          anim.fires!.push(fl);
          bg.add(bowl, fl);
          addGlowHalo(bg, 0, 1.95, 0, 0xff9224, 3.8, 0.7, target);
          target.add(bg);
        }
      }
    }
  }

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

