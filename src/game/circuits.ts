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
import { addBox, mergeStaticMeshes } from './geometry';
import { addGlowHalo, addPulsePointLight, finalizeGlowHalos } from './lighting';
import { buildMarsBiome } from './marsBiome';
import { buildEnvironmentColliders } from './colliders';
import {
  type RoadCircuitBridge,
  setActiveRoadCircuit,
  setActiveRoadLevelIndex,
} from './road';
import {
  getPbrMaterialSet,
  getPbrRoadSet,
  getPbrTerrainSet,
  makeTextBoard,
} from './textures';
import {
  clamp,
  LEVELS,
  type LevelTheme,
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
  isBridge?: boolean;
}

export interface CircuitData {
  levelIndex: number;
  name: string;
  halfWidth: number;
  totalLength: number;
  sampleCount: number;
  hasOverpass: boolean;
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
  // 0: BOSCO — Spa-inspired GP (La Source hairpin, Eau Rouge uphill S, Kemmel straight, Les Combes, Pouhon, Blanchimont, Bus Stop)
  [
    [0, 0, 200],
    [0, 0, 40],
    [-15, 0, -40],
    [-65, 1, -60],
    [-85, 0, 0],
    [-90, -1, 100],
    [-130, 5, 185],
    [-195, 12, 225],
    [-310, 12, 225],
    [-390, 10, 150],
    [-400, 9, 45],
    [-345, 7, -15],
    [-390, 6, -85],
    [-370, 4, -200],
    [-250, 2, -260],
    [-145, 1, -210],
    [-110, 1, -130],
    [-35, 0, -210],
    [55, 0, -180],
    [75, 0, -70],
    [40, 0, 50],
    [60, 0, 175],
    [25, 0, 250],
  ],
  // 1: DESERTO — Bahrain / Yas Marina GP (long overtaking straights, heavy hairpins, double-apex inner S)
  [
    [0, 0, 220],
    [0, 0, -40],
    [15, 0, -120],
    [75, 2, -135],
    [90, 1, -60],
    [135, 3, -15],
    [230, 5, -90],
    [320, 4, -190],
    [385, 2, -170],
    [375, 1, -90],
    [285, 2, -20],
    [295, 3, 75],
    [215, 1, 105],
    [245, 2, 215],
    [335, 4, 290],
    [265, 3, 355],
    [145, 1, 310],
    [40, 0, 285],
  ],
  // 2: MONTAGNA — Monza "Temple of Speed" in the Alps (Prima Variante, Curva Grande, Roggia, Lesmo 1 & 2, Ascari, Parabolica)
  [
    [0, 0, 240],
    [0, 0, -80],
    [10, 0, -155],
    [48, 1, -170],
    [42, 2, -215],
    [85, 3, -245],
    [190, 8, -260],
    [295, 14, -200],
    [320, 18, -95],
    [285, 20, -25],
    [245, 21, -45],
    [235, 22, 10],
    [295, 24, 70],
    [335, 23, 140],
    [265, 20, 195],
    [175, 14, 155],
    [130, 10, 195],
    [165, 7, 265],
    [210, 4, 330],
    [135, 2, 375],
    [45, 0, 340],
    [8, 0, 290],
  ],
  // 3: CITTÀ — Monaco / Baku Street Circuit (long harbor straight, Sainte-Dévote, uphill Casino, Loews hairpin, Rascasse)
  [
    [0, 0, 230],
    [0, 0, -110],
    [25, 1, -175],
    [115, 4, -185],
    [185, 6, -135],
    [190, 5, -55],
    [120, 3, -40],
    [115, 2, 15],
    [195, 1, 30],
    [245, 0, 95],
    [210, 0, 165],
    [140, 0, 155],
    [135, 0, 225],
    [195, 0, 275],
    [125, 0, 315],
    [35, 0, 295],
  ],
  // 4: ANTARTIDE — Silverstone Ice GP (Copse, rapid Maggotts-Becketts-Chapel S-sequence, Hangar straight, Stowe, Club)
  [
    [0, 0, 210],
    [0, 0, 10],
    [-25, 1, -85],
    [-105, 2, -120],
    [-170, 3, -75],
    [-225, 4, -130],
    [-295, 3, -75],
    [-315, 2, 20],
    [-300, 1, 160],
    [-245, 0, 250],
    [-155, 1, 225],
    [-145, 2, 295],
    [-55, 1, 300],
  ],
  // 5: FORESTA AMAZZONICA — Suzuka-inspired GP with 3D Overpass Bridge at (-110, 10)
  [
    [80, 0, 220],
    [80, 0, -20],
    [55, 1, -115],
    [-15, 2, -155],
    [-65, 3, -105],
    [-135, 3, -155],
    [-205, 2, -105],
    [-220, 4, -20],
    [-185, 10, 10],
    [-110, 13.5, 10],
    [-35, 10, 10],
    [15, 4, 10],
    [20, 2, -55],
    [-45, 2, -70],
    [-110, 0, -65],
    [-110, 0, 10],
    [-110, 0, 110],
    [-105, 1, 215],
    [-45, 1, 275],
    [25, 0, 250],
    [65, 0, 265],
  ],
  // 6: PAESAGGIO LUNARE — Portimão / COTA rollercoaster (blind crests, crater compressions, multi-apex stadium)
  [
    [0, 0, 220],
    [0, 0, -40],
    [25, 9, -135],
    [95, 16, -150],
    [145, 4, -75],
    [230, 2, -130],
    [315, 8, -95],
    [325, 14, 15],
    [235, 8, 55],
    [225, 4, 145],
    [295, 7, 215],
    [215, 11, 295],
    [105, 5, 285],
    [30, 0, 275],
  ],
  // 7: PAESAGGIO MARZIANO — Jeddah / Spa high-speed canyon GP (flat-out esses, heavy canyon hairpin, fast chicane)
  [
    [0, 0, 240],
    [0, 0, -60],
    [25, 2, -145],
    [-15, 4, -205],
    [30, 5, -270],
    [120, 7, -310],
    [195, 5, -250],
    [275, 4, -305],
    [360, 6, -245],
    [395, 4, -125],
    [335, 2, -90],
    [320, 3, 25],
    [365, 5, 155],
    [295, 4, 275],
    [195, 2, 245],
    [135, 1, 305],
    [40, 0, 295],
  ],
];

const circuitCache = new Map<number, CircuitData>();

export function getCircuit(levelIndex: number): CircuitData {
  const normalized = ((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length;
  const cached = circuitCache.get(normalized);
  if (cached) return cached;

  const rawPts = CIRCUIT_WAYPOINTS[normalized].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(rawPts, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const sampleCount = Math.max(440, Math.round(totalLength / 3.5));
  let spaced = curve.getSpacedPoints(sampleCount);

  // Relax tight inner corners so minimum curve radius stays >= 15m (prevents inner curbs/guardrails from folding)
  const stepApprox = totalLength / sampleCount;
  const maxAllowedCross = stepApprox / 15.5;
  for (let pass = 0; pass < 18; pass += 1) {
    let anyTight = false;
    const nextSpaced = spaced.map((p) => p.clone());
    for (let i = 0; i < sampleCount; i += 1) {
      const prev = spaced[(i - 1 + sampleCount) % sampleCount];
      const curr = spaced[i];
      const next = spaced[(i + 1) % sampleCount];
      const ax = curr.x - prev.x;
      const az = curr.z - prev.z;
      const bx = next.x - curr.x;
      const bz = next.z - curr.z;
      const la = Math.hypot(ax, az) || 1;
      const lb = Math.hypot(bx, bz) || 1;
      const crossY = (ax * bz - az * bx) / (la * lb);
      if (Math.abs(crossY) > maxAllowedCross) {
        anyTight = true;
        nextSpaced[i].x = curr.x * 0.5 + (prev.x + next.x) * 0.25;
        nextSpaced[i].z = curr.z * 0.5 + (prev.z + next.z) * 0.25;
        nextSpaced[i].y = curr.y * 0.5 + (prev.y + next.y) * 0.25;
      }
    }
    spaced = nextSpaced;
    if (!anyTight) break;
  }

  const samples: CircuitSample[] = [];
  let sumCurvature = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const prev = spaced[(i - 1 + sampleCount) % sampleCount];
    const curr = spaced[i];
    const next = spaced[(i + 1) % sampleCount];
    const tangent = next.clone().sub(prev).normalize();
    const heading = Math.atan2(-tangent.x, -tangent.z);
    const pitch = Math.asin(clamp(tangent.y, -0.5, 0.5));

    const tPrev = curr.clone().sub(prev).normalize();
    const tNext = next.clone().sub(curr).normalize();
    const crossY = tPrev.x * tNext.z - tPrev.z * tNext.x;
    sumCurvature += crossY;
    samples.push({ pos: curr, heading, pitch, curvature: crossY });
  }

  let hasOverpass = false;
  for (let i = 0; i < sampleCount; i += 1) {
    const a = samples[i];
    if (a.pos.y < 4.5) continue;
    for (let j = 0; j < sampleCount; j += 1) {
      if (Math.abs(i - j) < 18 || sampleCount - Math.abs(i - j) < 18) continue;
      const b = samples[j];
      const dx = a.pos.x - b.pos.x;
      const dz = a.pos.z - b.pos.z;
      if (dx * dx + dz * dz < 36 * 36 && a.pos.y - b.pos.y > 5.5) {
        a.isBridge = true;
        hasOverpass = true;
        break;
      }
    }
  }

  const data: CircuitData = {
    levelIndex: normalized,
    name: LEVELS[normalized].name,
    halfWidth: ROAD_HALF_WIDTH,
    totalLength,
    sampleCount,
    hasOverpass,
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
  const count = circuit.sampleCount;
  const wrapped = ((s % len) + len) % len;
  const fIdx = (wrapped / len) * count;
  const i0 = Math.floor(fIdx) % count;
  const i1 = (i0 + 1) % count;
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

export function projectOntoCircuit(
  circuit: CircuitData,
  x: number,
  z: number,
  hintS?: number,
): CircuitProjection {
  const samples = circuit.samples;
  const count = circuit.sampleCount;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintS !== undefined) {
    const wrappedHint = ((hintS % circuit.totalLength) + circuit.totalLength) % circuit.totalLength;
    const centerIdx = Math.floor((wrappedHint / circuit.totalLength) * count);
    const windowRadius = Math.max(24, Math.round(count * 0.08));
    for (let offset = -windowRadius; offset <= windowRadius; offset += 1) {
      const idx = (centerIdx + offset + count) % count;
      const p = samples[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    if (bestDistSq > 55 * 55) {
      bestDistSq = Infinity;
    }
  }

  if (bestDistSq === Infinity) {
    for (let i = 0; i < count; i += 1) {
      const p = samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const prevIdx = (bestIdx - 1 + count) % count;
  const nextIdx = (bestIdx + 1) % count;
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

  const stepLen = circuit.totalLength / count;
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
  let groundY = 0;
  let distance = Infinity;
  if (circuit.hasOverpass) {
    // Keep terrain anchored to the lower non-bridge deck so underpasses stay clear
    const samples = circuit.samples;
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < samples.length; i += 1) {
      if (samples[i].isBridge) continue;
      const p = samples[i].pos;
      const d2 = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    distance = Math.sqrt(bestDistSq);
    groundY = samples[bestIdx].pos.y;
  } else {
    const proj = projectOntoCircuit(circuit, x, z);
    distance = proj.distance;
    groundY = proj.groundY;
  }
  const clearMargin = circuit.halfWidth + 13;
  if (distance <= clearMargin) return groundY - 0.45;
  const shoulder = THREE.MathUtils.smoothstep(distance, clearMargin, clearMargin + 44);
  const waves =
    Math.sin(x * 0.045) * Math.cos(z * 0.038) * 3.2 +
    Math.sin(x * 0.11 + z * 0.08) * 1.6 +
    Math.cos(x * 0.025 - z * 0.04) * 2.1;
  return groundY - 0.45 + Math.max(0, waves + 2.0) * 1.45 * shoulder;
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

  const count = circuit.sampleCount;
  for (let i = 0; i <= count; i += 1) {
    const sample = circuit.samples[i % count];
    const rx = Math.cos(sample.heading);
    const rz = -Math.sin(sample.heading);
    const cx = sample.pos.x + rx * lateralOffset;
    const cz = sample.pos.z + rz * lateralOffset;
    const y = sample.pos.y + yOffset;
    positions.push(cx - rx * half, y, cz - rz * half);
    positions.push(cx + rx * half, y, cz + rz * half);
    const v = (i / count) * uvRepeatsPerLap;
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < count; i += 1) {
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

function createClosedCurbRibbon(
  circuit: CircuitData,
  side: -1 | 1,
  width: number,
  yOffset: number,
  detail?: LevelTheme['detail'],
) {
  const count = circuit.sampleCount;
  const half = width * 0.5;
  const lat = side * (circuit.halfWidth + 0.25);
  const positions: number[] = [];
  const colors: number[] = [];

  for (let i = 0; i < count; i += 1) {
    const s0 = circuit.samples[i];
    const s1 = circuit.samples[(i + 1) % count];
    const rx0 = Math.cos(s0.heading);
    const rz0 = -Math.sin(s0.heading);
    const rx1 = Math.cos(s1.heading);
    const rz1 = -Math.sin(s1.heading);

    const cx0 = s0.pos.x + rx0 * lat;
    const cz0 = s0.pos.z + rz0 * lat;
    const y0 = s0.pos.y + yOffset;

    const cx1 = s1.pos.x + rx1 * lat;
    const cz1 = s1.pos.z + rz1 * lat;
    const y1 = s1.pos.y + yOffset;

    const ax = cx0 - rx0 * half;
    const az = cz0 - rz0 * half;
    const bx = cx0 + rx0 * half;
    const bz = cz0 + rz0 * half;
    const cx = cx1 - rx1 * half;
    const cz = cz1 - rz1 * half;
    const dx = cx1 + rx1 * half;
    const dz = cz1 + rz1 * half;

    positions.push(ax, y0, az, bx, y0, bz, cx, y1, cz, bx, y0, bz, dx, y1, dz, cx, y1, cz);

    const isRed = Math.floor(i / 2) % 2 === 0;
    const isDesert = detail === 'desert';
    const r = isDesert ? (isRed ? 0.83 : 0.56) : isRed ? 0.91 : 0.96;
    const g = isDesert ? (isRed ? 0.55 : 0.27) : isRed ? 0.29 : 0.95;
    const b = isDesert ? (isRed ? 0.30 : 0.14) : isRed ? 0.23 : 0.87;
    for (let v = 0; v < 6; v += 1) {
      colors.push(r, g, b);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.userData.noCollision = true;
  return mesh;
}

function createClosedGuardrailRibbon(
  circuit: CircuitData,
  side: -1 | 1,
  material: THREE.Material,
) {
  const count = circuit.sampleCount;
  const lat = side * (circuit.halfWidth + 1.05);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= count; i += 1) {
    const sample = circuit.samples[i % count];
    const rx = Math.cos(sample.heading);
    const rz = -Math.sin(sample.heading);
    const gx = sample.pos.x + rx * lat;
    const gz = sample.pos.z + rz * lat;
    positions.push(gx, sample.pos.y + 0.54, gz);
    positions.push(gx, sample.pos.y + 0.88, gz);
    const u = (i / count) * 40;
    uvs.push(u, 0, u, 1);
  }

  for (let i = 0; i < count; i += 1) {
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
  mesh.userData.noCollision = true;
  return mesh;
}

function buildCircuitRoadDetails(circuit: CircuitData, theme: LevelTheme, target: THREE.Group) {
  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler(0, 0, 0, 'YXZ');
  const one = new THREE.Vector3(1, 1, 1);

  // 1. Continuous alternating curbs on BOTH sides of the circuit (sandstone/terracotta in desert, red/white elsewhere)
  target.add(createClosedCurbRibbon(circuit, -1, 1.05, 0.175, theme.detail));
  target.add(createClosedCurbRibbon(circuit, 1, 1.05, 0.175, theme.detail));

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
    pos.set(ptL.pos.x, ptL.pos.y + 0.18, ptL.pos.z);
    rot.set(ptL.pitch, ptL.heading, 0, 'YXZ');
    setInstanceMatrix(leftCatMesh, i, pos, rot, one, dummy);

    const ptR = circuitPointAt(circuit, s, circuit.halfWidth - 0.45);
    pos.set(ptR.pos.x, ptR.pos.y + 0.18, ptR.pos.z);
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
    const metalPbr = getPbrMaterialSet('metal_clean', 4, 1);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x8d97a1,
      map: metalPbr.map,
      normalMap: metalPbr.normalMap,
      roughnessMap: metalPbr.roughnessMap,
      metalness: 0.6,
      roughness: 0.44,
    });
    const reflMat = new THREE.MeshStandardMaterial({
      color: theme.detail === 'city' ? 0x5ce1e6 : 0xffd166,
      emissive: theme.detail === 'city' ? 0x2fd3e0 : 0xffb326,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const beamMat = new THREE.MeshStandardMaterial({
      color: theme.detail === 'city' ? 0xe8f0f5 : 0xd6dfe6,
      map: metalPbr.map,
      normalMap: metalPbr.normalMap,
      roughnessMap: metalPbr.roughnessMap,
      metalness: 0.68,
      roughness: 0.36,
      side: THREE.DoubleSide,
    });
    target.add(createClosedGuardrailRibbon(circuit, -1, beamMat));
    target.add(createClosedGuardrailRibbon(circuit, 1, beamMat));

    const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), postMat, total);
    const reflMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.14, 0.44), reflMat, total);
    let idx = 0;
    for (let i = 0; i < railCount; i += 1) {
      const s = i * railStep + 6;
      for (const side of [-1, 1] as const) {
        const pt = circuitPointAt(circuit, s, side * (circuit.halfWidth + 1.05));
        rot.set(pt.pitch, pt.heading, 0, 'YXZ');
        pos.set(pt.pos.x, pt.pos.y + 0.45, pt.pos.z);
        setInstanceMatrix(postMesh, idx, pos, rot, one, dummy);
        pos.set(pt.pos.x, pt.pos.y + 0.82, pt.pos.z);
        setInstanceMatrix(reflMesh, idx, pos, rot, one, dummy);
        idx += 1;
      }
    }
    postMesh.instanceMatrix.needsUpdate = true;
    reflMesh.instanceMatrix.needsUpdate = true;
    postMesh.userData.noCollision = true;
    reflMesh.userData.noCollision = true;
    target.add(postMesh, reflMesh);
  }

  // 5. 3D Overpass Bridge Deck, Side Parapets & Support Piers (Suzuka-style Amazzonia)
  if (circuit.hasOverpass) {
    const concretePbr = getPbrMaterialSet('concrete', 3, 2);
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0x5c636a,
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.85,
      metalness: 0.1,
    });
    const parapetMat = new THREE.MeshStandardMaterial({
      color: 0xe6e9ec,
      roughness: 0.65,
      metalness: 0.15,
    });
    const stepLen = circuit.totalLength / circuit.sampleCount;
    const bridgeIndices: number[] = [];
    for (let i = 0; i < circuit.sampleCount; i += 1) {
      if (circuit.samples[i].isBridge || circuit.samples[i].pos.y > 4.2) {
        bridgeIndices.push(i);
      }
    }
    if (bridgeIndices.length > 0) {
      const deckGeo = new THREE.BoxGeometry(circuit.halfWidth * 2 + 2.6, 0.9, stepLen + 0.6);
      const wallGeo = new THREE.BoxGeometry(0.45, 1.15, stepLen + 0.5);
      const deckMesh = new THREE.InstancedMesh(deckGeo, deckMat, bridgeIndices.length);
      const leftWall = new THREE.InstancedMesh(wallGeo, parapetMat, bridgeIndices.length);
      const rightWall = new THREE.InstancedMesh(wallGeo, parapetMat, bridgeIndices.length);
      for (let k = 0; k < bridgeIndices.length; k += 1) {
        const idx = bridgeIndices[k];
        const s = idx * stepLen;
        const pt = circuitPointAt(circuit, s, 0);
        rot.set(pt.pitch, pt.heading, 0, 'YXZ');
        pos.set(pt.pos.x, pt.pos.y - 0.42, pt.pos.z);
        setInstanceMatrix(deckMesh, k, pos, rot, one, dummy);

        const ptL = circuitPointAt(circuit, s, -(circuit.halfWidth + 0.85));
        pos.set(ptL.pos.x, ptL.pos.y + 0.55, ptL.pos.z);
        setInstanceMatrix(leftWall, k, pos, rot, one, dummy);

        const ptR = circuitPointAt(circuit, s, circuit.halfWidth + 0.85);
        pos.set(ptR.pos.x, ptR.pos.y + 0.55, ptR.pos.z);
        setInstanceMatrix(rightWall, k, pos, rot, one, dummy);
      }
      deckMesh.instanceMatrix.needsUpdate = true;
      leftWall.instanceMatrix.needsUpdate = true;
      rightWall.instanceMatrix.needsUpdate = true;
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      deckMesh.userData.noCollision = true;
      leftWall.userData.noCollision = true;
      rightWall.userData.noCollision = true;
      target.add(deckMesh, leftWall, rightWall);

      // Add concrete support piers flanking the lower road
      for (let k = 0; k < bridgeIndices.length; k += 6) {
        const idx = bridgeIndices[k];
        const s = idx * stepLen;
        const pt = circuitPointAt(circuit, s, 0);
        if (pt.pos.y < 5.0) continue;
        for (const side of [-1, 1] as const) {
          const pierPt = circuitPointAt(circuit, s, side * (circuit.halfWidth + 0.4));
          // Skip piers that would land on the lower road
          let nearLower = false;
          for (let j = 0; j < circuit.sampleCount; j += 1) {
            const lower = circuit.samples[j];
            if (lower.isBridge || lower.pos.y > 4.0) continue;
            const d2 = (pierPt.pos.x - lower.pos.x) ** 2 + (pierPt.pos.z - lower.pos.z) ** 2;
            if (d2 < (circuit.halfWidth + 2.5) ** 2) {
              nearLower = true;
              break;
            }
          }
          if (nearLower) continue;
          const h = pierPt.pos.y + 1.2;
          const pier = addBox(target, [1.5, h, 1.5], [pierPt.pos.x, h * 0.5 - 1.2, pierPt.pos.z], 0x4c5259, {
            roughness: 0.9,
          });
          pier.castShadow = true;
          pier.receiveShadow = true;
        }
      }
    }
  }
}

function buildStartFinishGantry(circuit: CircuitData, theme: LevelTheme, target: THREE.Group) {
  const start = circuit.samples[0];
  const gate = new THREE.Group();
  gate.position.set(start.pos.x, start.pos.y, start.pos.z);
  gate.rotation.set(start.pitch, start.heading, 0, 'YXZ');
  target.add(gate);

  // Checkered finish grid (raised cleanly above road polygonOffset so it never clips/z-fights!)
  for (let x = -8; x <= 8; x += 1) {
    for (let z = -1; z <= 1; z += 1) {
      const color = (Math.round(x) + Math.round(z)) % 2 === 0 ? 0xf4f1de : 0x151a20;
      const tile = addBox(gate, [0.95, 0.05, 0.95], [x, 0.155, z], color, { basic: true });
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
      box.position.set(pt.pos.x, pt.pos.y + 0.15, pt.pos.z);
      box.rotation.set(pt.pitch, pt.heading, 0, 'YXZ');
      const frontBar = addBox(box, [2.6, 0.04, 0.24], [0, 0, -2.5], 0xf7f7f2, { basic: true });
      const leftBar = addBox(box, [0.22, 0.04, 2.2], [-1.2, 0, -1.5], 0xf7f7f2, { basic: true });
      const rightBar = addBox(box, [0.22, 0.04, 2.2], [1.2, 0, -1.5], 0xf7f7f2, { basic: true });
      frontBar.userData.noCollision = true;
      leftBar.userData.noCollision = true;
      rightBar.userData.noCollision = true;
      target.add(box);
    }
  }

  const isDesert = theme.detail === 'desert';
  const accent = isDesert ? 0xffb347 : 0x5ce1e6;
  const spanHalf = circuit.halfWidth + 0.8;
  for (const x of [-spanHalf, spanHalf]) {
    addBox(gate, [0.6, 8.6, 0.6], [x, 4.3, 0], isDesert ? 0x453020 : 0x2a333d, { metalness: 0.65, roughness: 0.35 });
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
  addBox(gate, [spanHalf * 2 + 1.2, 0.7, 0.7], [0, 8.6, 0], isDesert ? 0x453020 : 0x2a333d, { metalness: 0.65, roughness: 0.35 });
  addBox(gate, [spanHalf * 2 - 0.8, 0.24, 0.26], [0, 8.15, 0.3], accent, {
    emissive: accent,
    emissiveIntensity: 2.2,
  });
  addPulsePointLight(target, gate, 0, 7.7, 1.2, accent, 36, 36, 2.2, 0);
  const banner = makeTextBoard(
    `CIRCUITO · ${theme.name}`,
    isDesert ? '#24150a' : '#0f202b',
    isDesert ? '#ffd166' : '#5ce1e6',
    13.2,
    3.1,
    0.34,
  );
  banner.position.set(0, 10.5, 0);
  gate.add(banner);
}

export function buildCircuitWorld(levelIndex: number, targetEnvironment: THREE.Group): CircuitData {
  const circuit = getCircuit(levelIndex);
  const theme = LEVELS[circuit.levelIndex];

  // Activate the circuit coordinate bridge BEFORE building terrain & biome props
  setActiveRoadLevelIndex(circuit.levelIndex);
  setActiveRoadCircuit(createCircuitRoadBridge(circuit));

  const pbrTerrain = getPbrTerrainSet(theme.detail);
  const pbrRoad = getPbrRoadSet(theme.detail);

  // Wide high-detail terrain mesh matching worldBuilder.ts vertex tints & roughness
  const groundSize = 1500;
  const groundGeom = new THREE.PlaneGeometry(groundSize, groundSize, 124, 124);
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
      map: pbrTerrain.map,
      normalMap: pbrTerrain.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbrTerrain.roughnessMap,
      roughness: isIceTerrain ? 0.58 : isCityTerrain ? 0.78 : 0.94,
      metalness: isIceTerrain ? 0.06 : isCityTerrain ? 0.08 : 0.02,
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
    color: pbrRoad.tintHex,
    map: pbrRoad.map,
    normalMap: pbrRoad.normalMap,
    normalScale: new THREE.Vector2(isIceRoad ? 0.45 : 0.75, isIceRoad ? 0.45 : 0.75),
    roughnessMap: pbrRoad.roughnessMap,
    roughness: isIceRoad ? 0.52 : isWetRoad ? 0.62 : 0.88,
    metalness: isIceRoad ? 0.08 : isWetRoad ? 0.14 : 0.04,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lineMat = new THREE.MeshStandardMaterial({
    color: theme.detail === 'desert' ? 0xc28a52 : 0xf6f3e4,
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
  finalizeGlowHalos(targetEnvironment);
  buildEnvironmentColliders(
    targetEnvironment,
    (x, z) => {
      const proj = projectOntoCircuit(circuit, x, z);
      if (proj.distance <= circuit.halfWidth + 1.5) return proj.groundY + 0.12;
      return circuitTerrainHeight(circuit, x, z);
    },
    [{ x: startPos.x, z: startPos.z, radius: 7 }],
    (x, z, pad) => projectOntoCircuit(circuit, x, z).distance < circuit.halfWidth - 0.15 + pad,
  );
  mergeStaticMeshes(targetEnvironment);
  return circuit;
}
