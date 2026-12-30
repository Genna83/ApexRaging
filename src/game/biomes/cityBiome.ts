import * as THREE from 'three';
import { getCityTowerEmissiveTexture, getCityTowerTexture, getCyberBillboardTexture } from '../biomeTextures';
import { addBox } from '../geometry';
import { addGlowHalo, addPulsePointLight, addSkySearchlight } from '../lighting';
import { groundedMinY } from '../marsBiome';
import { getActiveRoadCircuit, roadElevation, roadHeading, roadPoint, roadSidePoint, roadSlopePitch, terrainHeight } from '../road';
import { getPbrMaterialSet, makeTextBoard } from '../textures';
import { registerAmbientSound, ROAD_HALF_WIDTH } from '../types';
import { addAirplane, addFerrisWheel, addFlappingBird, addParkBench, addPet, addPlayground } from '../worldProps';
import { type EarthBiomeAnimated, setInst } from './earthShared';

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
    const sign = makeTextBoard(bb.text, bb.bg, bb.fg, 12.2, 2.9, 0.32);
    sign.position.set(0, 11.2, 0.15);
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

