import * as THREE from 'three';
import {
  buildCityBiome,
  buildDesertBiome,
  buildForestBiome,
  buildMountainBiome,
} from './earthBiomes';
import {
  buildAmazonBiome,
  buildAntarcticaBiome,
  buildMoonBiome,
} from './exoticBiomes';
import { addBox } from './geometry';
import { addGlowHalo, addPulsePointLight } from './lighting';
import { buildMarsBiome } from './marsBiome';
import { buildEnvironmentColliders } from './colliders';
import {
  RoadCircuitBridge,
  setActiveRoadCircuit,
  setActiveRoadLevelIndex,
} from './road';
import {
  getLevelTerrainTexture,
  getRoadBumpTexture,
  getRoadRoughnessTexture,
  getRoadTexture,
  getTerrainTexture,
  makeTextSprite,
} from './textures';
import {
  clamp,
  LEVELS,
  LevelTheme,
  ROAD_HALF_WIDTH,
  ROAD_VISUAL_END_Z,
  ROAD_VISUAL_START_Z,
} from './types';
import { applyTerrainVertexTint } from './worldBuilder';

export interface CircuitSample {
  pos: THREE.Vector3;
  heading: number;
  pitch: number;
  curvature: number;
}

export interface CircuitData {
  levelIndex: number;
  name: string;
  halfWidth: number;
  totalLength: number;
  outerSide: 1 | -1;
  samples: CircuitSample[];
}

export interface CircuitProjection {
  s: number;
  distance: number;
  lateralOffset: number;
  groundY: number;
  heading: number;
  pitch: number;
}

const CIRCUIT_WAYPOINTS: [number, number, number][][] = [
  // 0: BOSCO — Flowing forest GP with fast esses and hairpin
  [
    [0, 0, 180],
    [0, 0, 0],
    [-25, 2, -160],
    [-140, 6, -240],
    [-260, 4, -170],
    [-240, 0, -40],
    [-140, 3, 20],
    [-210, 7, 150],
    [-120, 4, 270],
    [15, 0, 260],
  ],
  // 1: DESERTO — High-speed desert GP with sweeping dune arcs & chicane
  [
    [0, 0, 200],
    [0, 0, -20],
    [55, 4, -200],
    [200, 8, -260],
    [310, 3, -140],
    [230, 0, 10],
    [290, 5, 160],
    [180, 3, 290],
    [35, 0, 280],
  ],
  // 2: MONTAGNA — Stelvio Alpine Pass with dramatic climbs and tight hairpins
  [
    [0, 0, 190],
    [0, 2, 0],
    [-30, 10, -170],
    [-150, 20, -230],
    [-240, 26, -130],
    [-120, 22, -60],
    [-250, 16, 60],
    [-180, 9, 220],
    [-60, 4, 280],
  ],
  // 3: CITTÀ — Technical street circuit with crisp 90-degree corners
  [
    [0, 0, 190],
    [0, 0, -60],
    [90, 0, -140],
    [220, 0, -140],
    [240, 0, -20],
    [140, 0, 20],
    [140, 0, 140],
    [240, 0, 180],
    [210, 0, 280],
    [30, 0, 270],
  ],
  // 4: ANTARTIDE — Wide sweeping ice drift circuit
  [
    [0, 0, 200],
    [0, 0, -10],
    [-70, 2, -190],
    [-220, 4, -230],
    [-310, 2, -80],
    [-210, 0, 70],
    [-250, 3, 220],
    [-110, 1, 300],
  ],
  // 5: FORESTA AMAZZONICA — Rhythmic jungle curves & elevation rollers
  [
    [0, 0, 185],
    [0, 1, -10],
    [40, 5, -160],
    [160, 9, -220],
    [250, 5, -110],
    [150, 2, 0],
    [220, 6, 130],
    [130, 3, 260],
    [20, 0, 265],
  ],
  // 6: PAESAGGIO LUNARE — Low-gravity crater rim roller
  [
    [0, 0, 200],
    [0, 0, -30],
    [-60, 7, -210],
    [-210, 12, -260],
    [-320, 5, -120],
    [-240, 0, 40],
    [-280, 8, 190],
    [-140, 4, 300],
  ],
  // 7: PAESAGGIO MARZIANO — High-speed Interplanetary F1 GP
  [
    [0, 0, 220],
    [0, 0, -50],
    [45, 3, -230],
    [190, 8, -310],
    [340, 5, -210],
    [270, 1, -60],
    [160, 0, 20],
    [290, 6, 160],
    [190, 4, 310],
    [35, 0, 300],
  ],
];

const SAMPLE_COUNT = 360;
const circuitCache = new Map<number, CircuitData>();

export function getCircuit(levelIndex: number): CircuitData {
  const normalized = ((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length;
  const cached = circuitCache.get(normalized);
  if (cached) return cached;

  const rawPts = CIRCUIT_WAYPOINTS[normalized].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(rawPts, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const spaced = curve.getSpacedPoints(SAMPLE_COUNT);

  const samples: CircuitSample[] = [];
  let sumCurvature = 0;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const prev = spaced[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const curr = spaced[i];
    const next = spaced[(i + 1) % SAMPLE_COUNT];
    const tangent = next.clone().sub(prev).normalize();
    const heading = Math.atan2(-tangent.x, -tangent.z);
    const pitch = Math.asin(clamp(tangent.y, -0.5, 0.5));

    const tPrev = curr.clone().sub(prev).normalize();
    const tNext = next.clone().sub(curr).normalize();
    const crossY = tPrev.x * tNext.z - tPrev.z * tNext.x;
    sumCurvature += crossY;
    samples.push({ pos: curr, heading, pitch, curvature: crossY });
  }

  const data: CircuitData = {
    levelIndex: normalized,
    name: LEVELS[normalized].name,
    halfWidth: ROAD_HALF_WIDTH,
    totalLength,
    outerSide: sumCurvature < 0 ? 1 : -1,
    samples,
  };
  circuitCache.set(normalized, data);
  return data;
}

export function circuitPointAt(
  circuit: CircuitData,
  s: number,
  lane = 0,
): { pos: THREE.Vector3; heading: number; pitch: number } {
  const len = circuit.totalLength;
  const wrapped = ((s % len) + len) % len;
  const fIdx = (wrapped / len) * SAMPLE_COUNT;
  const i0 = Math.floor(fIdx) % SAMPLE_COUNT;
  const i1 = (i0 + 1) % SAMPLE_COUNT;
  const alpha = fIdx - Math.floor(fIdx);

  const a = circuit.samples[i0];
  const b = circuit.samples[i1];
  const pos = a.pos.clone().lerp(b.pos, alpha);
  let dh = b.heading - a.heading;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const heading = a.heading + dh * alpha;
  const pitch = THREE.MathUtils.lerp(a.pitch, b.pitch, alpha);

  if (lane !== 0) {
    pos.x += Math.cos(heading) * lane;
    pos.z -= Math.sin(heading) * lane;
  }
  return { pos, heading, pitch };
}

export function projectOntoCircuit(circuit: CircuitData, x: number, z: number): CircuitProjection {
  const samples = circuit.samples;
  let bestIdx = 0;
  let bestDistSq = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const p = samples[i].pos;
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }

  const prevIdx = (bestIdx - 1 + SAMPLE_COUNT) % SAMPLE_COUNT;
  const nextIdx = (bestIdx + 1) % SAMPLE_COUNT;
  const a = samples[prevIdx];
  const b = samples[nextIdx];
  const segX = b.pos.x - a.pos.x;
  const segZ = b.pos.z - a.pos.z;
  const segLenSq = Math.max(0.0001, segX * segX + segZ * segZ);
  const t = clamp(((x - a.pos.x) * segX + (z - a.pos.z) * segZ) / segLenSq, 0, 1);

  const cx = THREE.MathUtils.lerp(a.pos.x, b.pos.x, t);
  const cy = THREE.MathUtils.lerp(a.pos.y, b.pos.y, t);
  const cz = THREE.MathUtils.lerp(a.pos.z, b.pos.z, t);
  let dh = b.heading - a.heading;
  dh = Math.atan2(Math.sin(dh), Math.cos(dh));
  const heading = a.heading + dh * t;
  const pitch = THREE.MathUtils.lerp(a.pitch, b.pitch, t);

  const dx = x - cx;
  const dz = z - cz;
  const distance = Math.hypot(dx, dz);
  const lateralOffset = dx * Math.cos(heading) - dz * Math.sin(heading);

  const stepLen = circuit.totalLength / SAMPLE_COUNT;
  const s = ((prevIdx + t * 2) * stepLen + circuit.totalLength) % circuit.totalLength;

  return {
    s,
    distance,
    lateralOffset,
    groundY: cy,
    heading,
    pitch,
  };
}

export function circuitTerrainHeight(circuit: CircuitData, x: number, z: number): number {
  const proj = projectOntoCircuit(circuit, x, z);
  const clearMargin = circuit.halfWidth + 13;
  if (proj.distance <= clearMargin) return proj.groundY - 0.45;
  const shoulder = THREE.MathUtils.smoothstep(proj.distance, clearMargin, clearMargin + 44);
  const waves =
    Math.sin(x * 0.045) * Math.cos(z * 0.038) * 3.2 +
    Math.sin(x * 0.11 + z * 0.08) * 1.6 +
    Math.cos(x * 0.025 - z * 0.04) * 2.1;
  return proj.groundY - 0.45 + Math.max(0, waves + 2.0) * 1.45 * shoulder;
}

export function createCircuitRoadBridge(circuit: CircuitData): RoadCircuitBridge {
  const zSpan = ROAD_VISUAL_START_Z - ROAD_VISUAL_END_Z; // 980m
  const zToS = (z: number) => {
    const raw = (ROAD_VISUAL_START_Z - z) / zSpan;
    const wrapped = ((raw % 1) + 1) % 1;
    return wrapped * circuit.totalLength;
  };

  // Precompute circuit centroid for guaranteed-safe outward radial fallback
  let sumX = 0;
  let sumZ = 0;
  for (const sample of circuit.samples) {
    sumX += sample.pos.x;
    sumZ += sample.pos.z;
  }
  const centroidX = sumX / circuit.samples.length;
  const centroidZ = sumZ / circuit.samples.length;

  return {
    halfWidth: circuit.halfWidth,
    totalLength: circuit.totalLength,
    outerSide: circuit.outerSide,
    pointAtZ(z: number, lane = 0) {
      return circuitPointAt(circuit, zToS(z), lane);
    },
    sidePointAtZ(z: number, side: number, distance: number) {
      const s = zToS(z);
      const rawDist = circuit.halfWidth + distance;
      // Scale required clearance with requested distance so large landmarks
      // (mountains, pyramids, mesas, icebergs) never intrude onto nearby turns.
      const safeClearance = circuit.halfWidth + Math.min(Math.max(distance * 0.72, 7.5), 62);

      const cand1 = circuitPointAt(circuit, s, side * rawDist).pos;
      if (projectOntoCircuit(circuit, cand1.x, cand1.z).distance >= safeClearance) return cand1;

      const cand2 = circuitPointAt(circuit, s, -side * rawDist).pos;
      if (projectOntoCircuit(circuit, cand2.x, cand2.z).distance >= safeClearance) return cand2;

      const cand3 = circuitPointAt(circuit, s, circuit.outerSide * (rawDist + 36)).pos;
      if (projectOntoCircuit(circuit, cand3.x, cand3.z).distance >= safeClearance) return cand3;

      // Guaranteed-safe fallback: push radially outward away from circuit centroid
      // until the point clears ALL segments of the closed track.
      const anchor = circuitPointAt(circuit, s, 0).pos;
      let dirX = anchor.x - centroidX;
      let dirZ = anchor.z - centroidZ;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;

      let stepDist = Math.max(rawDist, safeClearance + 16);
      const out = anchor.clone();
      for (let attempt = 0; attempt < 8; attempt += 1) {
        out.set(anchor.x + dirX * stepDist, anchor.y, anchor.z + dirZ * stepDist);
        if (projectOntoCircuit(circuit, out.x, out.z).distance >= safeClearance) {
          return out;
        }
        stepDist += 42;
      }
      return out;
    },
    terrainHeightAt(x: number, z: number) {
      return circuitTerrainHeight(circuit, x, z);
    },
  };
}

function createClosedRibbon(
  circuit: CircuitData,
  lateralOffset: number,
  width: number,
  yOffset: number,
  material: THREE.Material,
  uvRepeatsPerLap: number,
) {
  const half = width * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= SAMPLE_COUNT; i += 1) {
    const sample = circuit.samples[i % SAMPLE_COUNT];
    const rx = Math.cos(sample.heading);
    const rz = -Math.sin(sample.heading);
    const cx = sample.pos.x + rx * lateralOffset;
    const cz = sample.pos.z + rz * lateralOffset;
    const y = sample.pos.y + yOffset;
    positions.push(cx - rx * half, y, cz - rz * half);
    positions.push(cx + rx * half, y, cz + rz * half);
    const v = (i / SAMPLE_COUNT) * uvRepeatsPerLap;
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < SAMPLE_COUNT; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  const mesh = new THREE.Mesh(geom, material);
  mesh.receiveShadow = true;
  return mesh;
}

function setInstanceMatrix(
  mesh: THREE.InstancedMesh,
  index: number,
  position: THREE.Vector3,
  rotation: THREE.Euler,
  scale: THREE.Vector3,
  dummy: THREE.Object3D,
) {
  dummy.position.copy(position);
  dummy.rotation.copy(rotation);
  dummy.scale.copy(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

function buildCircuitRoadDetails(circuit: CircuitData, theme: LevelTheme, target: THREE.Group) {
  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler(0, 0, 0, 'YXZ');
  const one = new THREE.Vector3(1, 1, 1);

  // 1. 3-lane dashed lane markings (lane -3 and +3) matching Sfida Evoluzione
  const dashStep = 12;
  const dashCount = Math.floor(circuit.totalLength / dashStep);
  const dashGeo = new THREE.BoxGeometry(0.18, 0.035, 5.0);
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf4f1de });
  const dashMesh = new THREE.InstancedMesh(dashGeo, dashMat, dashCount * 2);
  let dIdx = 0;
  for (let i = 0; i < dashCount; i += 1) {
    const s = i * dashStep + 6;
    for (const lane of [-3, 3]) {
      const pt = circuitPointAt(circuit, s, lane);
      pos.set(pt.pos.x, pt.pos.y + 0.11, pt.pos.z);
      rot.set(pt.pitch, pt.heading, 0, 'YXZ');
      setInstanceMatrix(dashMesh, dIdx++, pos, rot, one, dummy);
    }
  }
  dashMesh.instanceMatrix.needsUpdate = true;
  dashMesh.userData.noCollision = true;
  target.add(dashMesh);

  // 2. Continuous alternating Red & White curbs on BOTH sides of the circuit
  const curbStep = 6;
  const curbCount = Math.floor(circuit.totalLength / curbStep);
  const curbGeo = new THREE.BoxGeometry(1.1, 0.16, 5.7);
  const curbRedMat = new THREE.MeshStandardMaterial({ color: 0xe84a3c, roughness: 0.78 });
  const curbWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f1de, roughness: 0.78 });
  const redTotal = Math.ceil(curbCount / 2) * 2;
  const whiteTotal = Math.floor(curbCount / 2) * 2;
  const redMesh = new THREE.InstancedMesh(curbGeo, curbRedMat, redTotal);
  const whiteMesh = new THREE.InstancedMesh(curbGeo, curbWhiteMat, whiteTotal);
  let rIdx = 0;
  let wIdx = 0;
  for (let i = 0; i < curbCount; i += 1) {
    const s = i * curbStep + 3;
    const isRed = i % 2 === 0;
    for (const side of [-1, 1] as const) {
      const pt = circuitPointAt(circuit, s, side * (circuit.halfWidth + 0.25));
      pos.set(pt.pos.x, pt.pos.y + 0.12, pt.pos.z);
      rot.set(pt.pitch, pt.heading, 0, 'YXZ');
      if (isRed) setInstanceMatrix(redMesh, rIdx++, pos, rot, one, dummy);
      else setInstanceMatrix(whiteMesh, wIdx++, pos, rot, one, dummy);
    }
  }
  redMesh.instanceMatrix.needsUpdate = true;
  whiteMesh.instanceMatrix.needsUpdate = true;
  redMesh.receiveShadow = true;
  whiteMesh.receiveShadow = true;
  redMesh.userData.noCollision = true;
  whiteMesh.userData.noCollision = true;
  target.add(redMesh, whiteMesh);

  // 3. Glowing roadside Cat's-Eye reflectors (identical colors/emissive to worldBuilder.ts)
  const catStep = 16;
  const catCount = Math.floor(circuit.totalLength / catStep);
  const leftColor =
    theme.detail === 'city'
      ? 0x5ce1e6
      : theme.detail === 'mars'
        ? 0xff9e3d
        : theme.detail === 'moon'
          ? 0x62e6ff
          : theme.detail === 'ice'
            ? 0x7df2ff
            : theme.detail === 'amazon'
              ? 0x4bff9c
              : 0xffe48a;
  const rightColor =
    theme.detail === 'city'
      ? 0xff5a9e
      : theme.detail === 'mars'
        ? 0x5ce1e6
        : theme.detail === 'desert'
          ? 0xffb347
          : 0xffe48a;
  const emissiveBoost = theme.detail === 'city' || theme.detail === 'moon' || theme.detail === 'mars' ? 2.1 : 1.35;
  const catGeo = new THREE.BoxGeometry(0.26, 0.08, 0.42);
  const leftCatMesh = new THREE.InstancedMesh(
    catGeo,
    new THREE.MeshStandardMaterial({ color: leftColor, emissive: leftColor, emissiveIntensity: emissiveBoost, roughness: 0.2 }),
    catCount,
  );
  const rightCatMesh = new THREE.InstancedMesh(
    catGeo,
    new THREE.MeshStandardMaterial({ color: rightColor, emissive: rightColor, emissiveIntensity: emissiveBoost, roughness: 0.2 }),
    catCount,
  );
  for (let i = 0; i < catCount; i += 1) {
    const s = i * catStep + 4;
    const ptL = circuitPointAt(circuit, s, -(circuit.halfWidth - 0.45));
    pos.set(ptL.pos.x, ptL.pos.y + 0.13, ptL.pos.z);
    rot.set(ptL.pitch, ptL.heading, 0, 'YXZ');
    setInstanceMatrix(leftCatMesh, i, pos, rot, one, dummy);

    const ptR = circuitPointAt(circuit, s, circuit.halfWidth - 0.45);
    pos.set(ptR.pos.x, ptR.pos.y + 0.13, ptR.pos.z);
    setInstanceMatrix(rightCatMesh, i, pos, rot, one, dummy);
  }
  leftCatMesh.instanceMatrix.needsUpdate = true;
  rightCatMesh.instanceMatrix.needsUpdate = true;
  leftCatMesh.userData.noCollision = true;
  rightCatMesh.userData.noCollision = true;
  target.add(leftCatMesh, rightCatMesh);

  // 4. Metallic Highway Guardrails with reflectors on City & Mountain circuits
  if (theme.detail === 'city' || theme.detail === 'mountain') {
    const railStep = 12;
    const railCount = Math.floor(circuit.totalLength / railStep);
    const total = railCount * 2;
    const railMat = new THREE.MeshStandardMaterial({
      color: theme.detail === 'city' ? 0xb8c4cc : 0x8f9aa3,
      metalness: 0.72,
      roughness: 0.32,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x3b444c, metalness: 0.65, roughness: 0.48 });
    const reflMat = new THREE.MeshStandardMaterial({
      color: theme.detail === 'city' ? 0x5ce1e6 : 0xffd166,
      emissive: theme.detail === 'city' ? 0x2fd3e0 : 0xffb326,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const beamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.34, railStep + 0.4), railMat, total);
    const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), postMat, total);
    const reflMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.14, 0.44), reflMat, total);
    let idx = 0;
    for (let i = 0; i < railCount; i += 1) {
      const s = i * railStep + 6;
      for (const side of [-1, 1] as const) {
        const pt = circuitPointAt(circuit, s, side * (circuit.halfWidth + 1.05));
        rot.set(pt.pitch, pt.heading, 0, 'YXZ');
        pos.set(pt.pos.x, pt.pos.y + 0.72, pt.pos.z);
        setInstanceMatrix(beamMesh, idx, pos, rot, one, dummy);
        pos.set(pt.pos.x, pt.pos.y + 0.45, pt.pos.z);
        setInstanceMatrix(postMesh, idx, pos, rot, one, dummy);
        pos.set(pt.pos.x, pt.pos.y + 0.82, pt.pos.z);
        setInstanceMatrix(reflMesh, idx, pos, rot, one, dummy);
        idx += 1;
      }
    }
    beamMesh.instanceMatrix.needsUpdate = true;
    postMesh.instanceMatrix.needsUpdate = true;
    reflMesh.instanceMatrix.needsUpdate = true;
    beamMesh.userData.noCollision = true;
    postMesh.userData.noCollision = true;
    reflMesh.userData.noCollision = true;
    target.add(beamMesh, postMesh, reflMesh);
  }
}

function buildStartFinishGantry(circuit: CircuitData, theme: LevelTheme, target: THREE.Group) {
  const start = circuit.samples[0];
  const gate = new THREE.Group();
  gate.position.set(start.pos.x, start.pos.y, start.pos.z);
  gate.rotation.set(start.pitch, start.heading, 0, 'YXZ');
  target.add(gate);

  // Checkered finish grid (matches Sfida Evoluzione portal aesthetics)
  for (let x = -8; x <= 8; x += 1) {
    for (let z = -1; z <= 1; z += 1) {
      const color = (Math.round(x) + Math.round(z)) % 2 === 0 ? 0xf4f1de : 0x151a20;
      const tile = addBox(gate, [0.95, 0.04, 0.95], [x, 0.12, z], color, { basic: true });
      tile.userData.noCollision = true;
    }
  }

  // 8 white F1-style starting grid boxes behind the start/finish line (2x4 staggered)
  const gridSlots = [10, 22, 34, 46];
  for (let row = 0; row < gridSlots.length; row += 1) {
    const sPos = (circuit.totalLength - gridSlots[row]) % circuit.totalLength;
    for (const lane of [-3.1, 3.1]) {
      const pt = circuitPointAt(circuit, sPos, lane);
      const box = new THREE.Group();
      box.position.set(pt.pos.x, pt.pos.y + 0.12, pt.pos.z);
      box.rotation.set(pt.pitch, pt.heading, 0, 'YXZ');
      const frontBar = addBox(box, [2.6, 0.035, 0.24], [0, 0, -2.5], 0xf7f7f2, { basic: true });
      const leftBar = addBox(box, [0.22, 0.035, 2.2], [-1.2, 0, -1.5], 0xf7f7f2, { basic: true });
      const rightBar = addBox(box, [0.22, 0.035, 2.2], [1.2, 0, -1.5], 0xf7f7f2, { basic: true });
      frontBar.userData.noCollision = true;
      leftBar.userData.noCollision = true;
      rightBar.userData.noCollision = true;
      target.add(box);
    }
  }

  const accent = 0x5ce1e6;
  const spanHalf = circuit.halfWidth + 0.8;
  for (const x of [-spanHalf, spanHalf]) {
    addBox(gate, [0.6, 8.6, 0.6], [x, 4.3, 0], 0x2a333d, { metalness: 0.75, roughness: 0.3 });
    addBox(gate, [0.22, 6.8, 0.22], [x * 0.94, 4.0, 0.28], accent, {
      emissive: accent,
      emissiveIntensity: 2.0,
    });
    addBox(gate, [0.72, 1.3, 0.72], [x, 7.8, 0], accent, {
      emissive: accent,
      emissiveIntensity: 2.2,
    });
    addGlowHalo(gate, x, 7.9, 0.3, accent, 5.5, 0.72, target);
  }
  addBox(gate, [spanHalf * 2 + 1.2, 0.7, 0.7], [0, 8.6, 0], 0x2a333d, { metalness: 0.75, roughness: 0.3 });
  addBox(gate, [spanHalf * 2 - 0.8, 0.24, 0.26], [0, 8.15, 0.3], accent, {
    emissive: accent,
    emissiveIntensity: 2.2,
  });
  addPulsePointLight(target, gate, 0, 7.7, 1.2, accent, 36, 36, 2.2, 0);
  const banner = makeTextSprite(`CIRCUITO · ${theme.name}`, '#0f202b', '#5ce1e6');
  banner.scale.set(13.2, 3.1, 1);
  banner.position.set(0, 10.6, 0.65);
  gate.add(banner);
}

export function buildCircuitWorld(levelIndex: number, targetEnvironment: THREE.Group): CircuitData {
  const circuit = getCircuit(levelIndex);
  const theme = LEVELS[circuit.levelIndex];

  // Activate the circuit coordinate bridge BEFORE building terrain & biome props
  setActiveRoadLevelIndex(circuit.levelIndex);
  setActiveRoadCircuit(createCircuitRoadBridge(circuit));

  const terrainTexture =
    theme.detail === 'forest'
      ? getTerrainTexture()
      : getLevelTerrainTexture(theme.ground, theme.detail);
  const roadTexture = getRoadTexture(theme.road);
  const roadRoughnessTex = getRoadRoughnessTexture(theme.detail);

  // Wide high-detail terrain mesh matching worldBuilder.ts vertex tints & roughness
  const groundSize = 1100;
  const groundGeom = new THREE.PlaneGeometry(groundSize, groundSize, 104, 104);
  groundGeom.rotateX(-Math.PI / 2);
  const posAttr = groundGeom.attributes.position;
  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, circuitTerrainHeight(circuit, x, z));
  }
  groundGeom.computeVertexNormals();
  applyTerrainVertexTint(groundGeom, theme.detail, true);

  const isIceTerrain = theme.detail === 'ice';
  const isCityTerrain = theme.detail === 'city';
  const ground = new THREE.Mesh(
    groundGeom,
    new THREE.MeshStandardMaterial({
      map: terrainTexture,
      bumpMap: terrainTexture,
      bumpScale: isIceTerrain ? 0.38 : theme.detail === 'mars' || theme.detail === 'desert' ? 0.52 : 0.4,
      roughness: isIceTerrain ? 0.66 : isCityTerrain ? 0.74 : 0.96,
      metalness: isIceTerrain ? 0.05 : isCityTerrain ? 0.1 : 0.02,
      vertexColors: true,
      flatShading: false,
    }),
  );
  ground.receiveShadow = true;
  ground.userData.noCollision = true;
  targetEnvironment.add(ground);

  const isWetRoad = theme.detail === 'city' || theme.detail === 'amazon';
  const isIceRoad = theme.detail === 'ice';
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: roadTexture,
    bumpMap: isIceRoad ? roadTexture : getRoadBumpTexture(theme.detail),
    bumpScale: isIceRoad ? 0.08 : 0.14,
    roughnessMap: roadRoughnessTex,
    roughness: isIceRoad ? 0.56 : isWetRoad ? 0.62 : 0.9,
    metalness: isIceRoad ? 0.08 : isWetRoad ? 0.16 : 0.04,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lineMat = new THREE.MeshStandardMaterial({
    color: 0xf6f3e4,
    emissive: theme.detail === 'city' || theme.detail === 'moon' ? 0x3b4858 : 0x000000,
    emissiveIntensity: theme.detail === 'city' || theme.detail === 'moon' ? 0.6 : 0,
    roughness: 0.7,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // getRoadTexture already has texture.repeat.y = ~60 baked in, so UVs span ~2 repeats per lap
  const uvRepeats = Math.max(1, Math.round(circuit.totalLength / 900));
  const circuitRoad = createClosedRibbon(circuit, 0, circuit.halfWidth * 2, 0.08, roadMat, uvRepeats);
  circuitRoad.userData.noCollision = true;
  targetEnvironment.add(circuitRoad);
  for (const side of [-1, 1] as const) {
    const edgeRibbon = createClosedRibbon(circuit, side * (circuit.halfWidth - 0.5), 0.22, 0.11, lineMat, uvRepeats);
    edgeRibbon.userData.noCollision = true;
    targetEnvironment.add(edgeRibbon);
  }

  buildCircuitRoadDetails(circuit, theme, targetEnvironment);
  buildStartFinishGantry(circuit, theme, targetEnvironment);

  // Build the EXACT SAME rich, textured, animated biome as Sfida Evoluzione!
  let seed = 42;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  switch (theme.detail) {
    case 'forest':
      buildForestBiome(targetEnvironment, random);
      break;
    case 'desert':
      buildDesertBiome(targetEnvironment, random);
      break;
    case 'mountain':
      buildMountainBiome(targetEnvironment, random);
      break;
    case 'city':
      buildCityBiome(targetEnvironment, random);
      break;
    case 'ice':
      buildAntarcticaBiome(targetEnvironment, random);
      break;
    case 'amazon':
      buildAmazonBiome(targetEnvironment, random);
      break;
    case 'moon':
      buildMoonBiome(targetEnvironment, random);
      break;
    case 'mars':
      buildMarsBiome(targetEnvironment, random);
      break;
  }

  const startPos = circuit.samples[0].pos;
  addCircuitRoadsideTufts(circuit, theme, targetEnvironment, random);
  buildEnvironmentColliders(
    targetEnvironment,
    (x, z) => {
      const proj = projectOntoCircuit(circuit, x, z);
      if (proj.distance <= circuit.halfWidth + 1.5) return proj.groundY + 0.12;
      return circuitTerrainHeight(circuit, x, z);
    },
    [{ x: startPos.x, z: startPos.z, radius: 7 }],
  );
  return circuit;
}

/** Single-draw-call InstancedMesh of 3D grass/scrub tufts along circuit verges for depth & speed cues. */
function addCircuitRoadsideTufts(
  circuit: CircuitData,
  theme: LevelTheme,
  target: THREE.Group,
  random: () => number,
) {
  if (theme.detail === 'city' || theme.detail === 'ice' || theme.detail === 'moon') return;
  const tuftColor =
    theme.detail === 'forest'
      ? 0x4b7d35
      : theme.detail === 'amazon'
        ? 0x2d6838
        : theme.detail === 'mountain'
          ? 0x5c7344
          : theme.detail === 'desert'
            ? 0xa4884c
            : 0x8d452c;
  const tuftCount = 850;
  const tuftGeo = new THREE.ConeGeometry(0.32, 0.72, 4);
  tuftGeo.translate(0, 0.34, 0);
  const tuftMat = new THREE.MeshStandardMaterial({
    color: tuftColor,
    roughness: 0.92,
    metalness: 0.02,
  });
  const mesh = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  mesh.receiveShadow = true;
  mesh.userData.noCollision = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < tuftCount; i += 1) {
    const s = random() * circuit.totalLength;
    const side = i % 2 === 0 ? 1 : -1;
    const lat = side * (circuit.halfWidth + 2.2 + random() * 19);
    const pt = circuitPointAt(circuit, s, lat);
    const groundY = circuitTerrainHeight(circuit, pt.pos.x, pt.pos.z);
    const scaleXZ = 0.65 + random() * 0.95;
    const scaleY = 0.6 + random() * 1.05;
    dummy.position.set(pt.pos.x, groundY - 0.05, pt.pos.z);
    dummy.rotation.set((random() - 0.5) * 0.25, random() * Math.PI * 2, (random() - 0.5) * 0.25);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  target.add(mesh);
}
