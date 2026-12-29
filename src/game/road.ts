import * as THREE from 'three';
import {
  LEVELS,
  LevelTheme,
  ROAD_END_Z,
  ROAD_HALF_WIDTH,
  ROAD_START_Z,
  ROAD_VISUAL_END_Z,
  ROAD_VISUAL_START_Z,
  TRANSITION_ZONE_END,
  TRANSITION_ZONE_START,
} from './types';

export interface RoadCircuitBridge {
  halfWidth: number;
  totalLength: number;
  outerSide: 1 | -1;
  pointAtZ(z: number, lane?: number): { pos: THREE.Vector3; heading: number; pitch: number };
  sidePointAtZ(z: number, side: number, distance: number): THREE.Vector3;
  terrainHeightAt(x: number, z: number): number;
}

let activeRoadLevelIndex = 0;
let activeRoadCircuit: RoadCircuitBridge | null = null;

export function setActiveRoadCircuit(bridge: RoadCircuitBridge | null) {
  activeRoadCircuit = bridge;
}

export function getActiveRoadCircuit() {
  return activeRoadCircuit;
}

export function getActiveRoadLevelIndex() {
  return activeRoadLevelIndex;
}

export function setActiveRoadLevelIndex(levelIndex: number) {
  activeRoadLevelIndex = ((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length;
}

export const FORK_ENTRY_Z = 140;
export const FORK_SETTLE_Z = -240;
export const FORK_MAX_SPREAD = 72;

/**
 * Wide, non-parallel diverging Y-fork:
 * Starts splitting at z = +140, passes the two portals at z = 0 while still
 * visibly angling apart (~±22 m), and continues separating all the way to
 * ±72 m (144 m apart!) by z = -240 where each branch enters its own landscape.
 */
export function forkFactor(z: number) {
  if (z >= FORK_ENTRY_Z) return 0;
  return 1 - THREE.MathUtils.smoothstep(z, FORK_SETTLE_Z, FORK_ENTRY_Z);
}

export function forkSpread(z: number) {
  return forkFactor(z) * FORK_MAX_SPREAD;
}

/**
 * Branch half-width tapers slightly through the split throat (9 -> 7.4 at z=0)
 * and widens back to full ROAD_HALF_WIDTH (9) by z = -240 so it meets the
 * incoming landscape's entrance road seamlessly.
 */
export function forkBranchHalfWidth(z: number) {
  const throat =
    THREE.MathUtils.smoothstep(z, FORK_SETTLE_Z, 0) *
    (1 - THREE.MathUtils.smoothstep(z, 0, FORK_ENTRY_Z));
  return THREE.MathUtils.lerp(ROAD_HALF_WIDTH, 7.4, throat);
}

export function forkIslandHalfWidth(z: number) {
  return Math.max(0, forkSpread(z) - forkBranchHalfWidth(z));
}

/**
 * 3D road elevation (climbs, crests, and descents) smoothly enveloped inside
 * the main biome stretch [80, 740] so both tile entrances and the Y-fork/transition
 * meet cleanly at y = 0 with zero seams.
 */
export function roadElevation(z: number, levelIndex = activeRoadLevelIndex) {
  if (activeRoadCircuit) return activeRoadCircuit.pointAtZ(z, 0).pos.y;
  const envelope =
    THREE.MathUtils.smoothstep(z, 80, 200) * (1 - THREE.MathUtils.smoothstep(z, 620, 740));
  if (envelope <= 0.0001) return 0;
  const c = LEVELS[((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length].curve;
  const wave =
    Math.sin(z * c.hillFreqA + c.phase * 0.7) * c.hillAmpA +
    Math.cos(z * c.hillFreqB + c.phase) * c.hillAmpB;
  return envelope * (wave + c.hillAmpA * 0.35);
}

/**
 * Local road pitch angle along the driving direction (-Z).
 * Positive pitch = climbing uphill, negative pitch = descending downhill.
 */
export function roadSlopePitch(z: number, levelIndex = activeRoadLevelIndex) {
  if (activeRoadCircuit) return activeRoadCircuit.pointAtZ(z, 0).pitch;
  const yAhead = roadElevation(z - 1, levelIndex);
  const yBehind = roadElevation(z + 1, levelIndex);
  return Math.atan2(yAhead - yBehind, 2);
}

/**
 * Biome horizontal curves happen on the long approach stretch [70, 740]
 * and settle smoothly to x = 0 before the diverging Y-fork.
 */
export function roadCenterX(z: number, levelIndex = activeRoadLevelIndex) {
  const envelope =
    THREE.MathUtils.smoothstep(z, 70, 190) * (1 - THREE.MathUtils.smoothstep(z, 630, 740));
  const c = LEVELS[((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length].curve;
  return envelope * (Math.sin(z * c.freqA + c.phase) * c.ampA + Math.sin(z * c.freqB) * c.ampB);
}

export function roadHeading(z: number, levelIndex = activeRoadLevelIndex) {
  if (activeRoadCircuit) return activeRoadCircuit.pointAtZ(z, 0).heading;
  const dx = roadCenterX(z + 0.5, levelIndex) - roadCenterX(z - 0.5, levelIndex);
  return Math.atan2(dx, 1);
}

export function roadPoint(z: number, lane = 0, levelIndex = activeRoadLevelIndex) {
  if (activeRoadCircuit) {
    const pt = activeRoadCircuit.pointAtZ(z, lane);
    return new THREE.Vector3(pt.pos.x, pt.pos.y + 0.08, pt.pos.z);
  }
  const heading = roadHeading(z, levelIndex);
  const centerX = roadCenterX(z, levelIndex);
  const elev = roadElevation(z, levelIndex);
  return new THREE.Vector3(centerX + Math.cos(heading) * lane, elev + 0.05, z - Math.sin(heading) * lane);
}

export function forkBranchCenterX(z: number, side: -1 | 1, levelIndex = activeRoadLevelIndex) {
  return roadCenterX(z, levelIndex) + side * forkSpread(z);
}

export function forkBranchHeading(z: number, side: -1 | 1, levelIndex = activeRoadLevelIndex) {
  if (activeRoadCircuit) return activeRoadCircuit.pointAtZ(z, 0).heading;
  const dx = forkBranchCenterX(z + 0.5, side, levelIndex) - forkBranchCenterX(z - 0.5, side, levelIndex);
  return Math.atan2(dx, 1);
}

export function forkBranchPoint(z: number, side: -1 | 1, lane = 0, levelIndex = activeRoadLevelIndex) {
  const heading = forkBranchHeading(z, side, levelIndex);
  const centerX = forkBranchCenterX(z, side, levelIndex);
  const elev = roadElevation(z, levelIndex);
  return new THREE.Vector3(centerX + Math.cos(heading) * lane, elev + 0.05, z - Math.sin(heading) * lane);
}

export function roadSidePoint(z: number, side: number, distance: number, levelIndex = activeRoadLevelIndex) {
  if (activeRoadCircuit) return activeRoadCircuit.sidePointAtZ(z, side, distance);
  const extraSpread = forkSpread(z);
  const halfW = forkBranchHalfWidth(z);
  return roadPoint(z, side * (extraSpread + halfW + distance), levelIndex);
}

export function distanceOutsideRoad(x: number, z: number, levelIndex = activeRoadLevelIndex) {
  const spread = forkSpread(z);
  if (spread < 0.25) {
    return Math.max(0, Math.abs(x - roadCenterX(z, levelIndex)) - ROAD_HALF_WIDTH);
  }
  const halfW = forkBranchHalfWidth(z);
  const leftDist = Math.abs(x - (roadCenterX(z, levelIndex) - spread)) - halfW;
  const rightDist = Math.abs(x - (roadCenterX(z, levelIndex) + spread)) - halfW;
  return Math.max(0, Math.min(leftDist, rightDist));
}

export function createRoadRibbon(
  offset: number,
  width: number,
  y: number,
  material: THREE.Material,
  zFrom = ROAD_VISUAL_START_Z,
  zTo = ROAD_VISUAL_END_Z,
  alphaFrom?: number,
  alphaTo?: number,
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const step = 4;
  const segments = Math.ceil((zFrom - zTo) / step);
  for (let i = 0; i <= segments; i += 1) {
    const z = THREE.MathUtils.lerp(zFrom, zTo, i / segments);
    const heading = roadHeading(z);
    const center = roadPoint(z);
    const elev = roadElevation(z);
    const perpendicular = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    const left = center.clone().addScaledVector(perpendicular, offset + width / 2);
    const right = center.clone().addScaledVector(perpendicular, offset - width / 2);
    left.y = elev + y;
    right.y = elev + y;
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    const v = i / segments;
    uvs.push(0, v, 1, v);
    if (alphaFrom !== undefined && alphaTo !== undefined) {
      const alpha = THREE.MathUtils.lerp(alphaFrom, alphaTo, i / segments);
      colors.push(1, 1, 1, alpha, 1, 1, 1, alpha);
    }
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (colors.length > 0) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Straight crossfade road strip centered at local x = 0, used inside the
 * transitionZone (which is placed at x = ±FORK_MAX_SPREAD to match the branch).
 */
export function createStraightRoadRibbon(
  width: number,
  y: number,
  material: THREE.Material,
  zFrom: number,
  zTo: number,
  alphaFrom?: number,
  alphaTo?: number,
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const useAlpha = alphaFrom !== undefined && alphaTo !== undefined;
  const segments = Math.ceil((zFrom - zTo) / 4);
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const z = THREE.MathUtils.lerp(zFrom, zTo, t);
    positions.push(-width / 2, y, z, width / 2, y, z);
    uvs.push(0, t, 1, t);
    if (useAlpha) {
      const smooth = t * t * (3 - 2 * t);
      const alpha = THREE.MathUtils.lerp(alphaFrom!, alphaTo!, smooth);
      colors.push(1, 1, 1, alpha, 1, 1, 1, alpha);
    }
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (useAlpha) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function createForkBranchRibbon(
  side: -1 | 1,
  laneOffsetRatio: number,
  fixedWidth: number | null,
  y: number,
  material: THREE.Material,
  zFrom = FORK_ENTRY_Z,
  zTo = ROAD_VISUAL_END_Z,
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const step = 4;
  const segments = Math.ceil((zFrom - zTo) / step);
  for (let i = 0; i <= segments; i += 1) {
    const z = THREE.MathUtils.lerp(zFrom, zTo, i / segments);
    const heading = forkBranchHeading(z, side);
    const center = forkBranchPoint(z, side);
    const elev = roadElevation(z);
    const halfW = forkBranchHalfWidth(z);
    const offset = laneOffsetRatio * halfW;
    const width = fixedWidth ?? halfW * 2;
    const perpendicular = new THREE.Vector3(Math.cos(heading), 0, -Math.sin(heading));
    const left = center.clone().addScaledVector(perpendicular, offset + width / 2);
    const right = center.clone().addScaledVector(perpendicular, offset - width / 2);
    left.y = elev + y;
    right.y = elev + y;
    positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    const v = i / segments;
    uvs.push(0, v, 1, v);
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Diverging central divider terrain between the left and right branches,
 * starting at the split nose (z = 66) and widening up to 126 m across.
 */
export function createForkIslandMesh(material: THREE.Material) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const zFrom = 66;
  const zTo = ROAD_VISUAL_END_Z;
  const segments = 96;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const z = THREE.MathUtils.lerp(zFrom, zTo, t);
    const islandHalf = Math.max(0.05, forkIslandHalfWidth(z) - 0.15);
    const cx = roadCenterX(z);
    const elev = roadElevation(z);
    const y = elev + (forkIslandHalfWidth(z) > 0.35 ? 0.1 : 0.01);
    positions.push(cx - islandHalf, y, z, cx + islandHalf, y, z);
    uvs.push(0, t * 18, 1, t * 18);
    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildBiomeProp(theme: LevelTheme, random: () => number) {
  switch (theme.detail) {
    case 'forest': {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.42, 3.4, 6),
        new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }),
      );
      trunk.position.y = 1.7;
      tree.add(trunk);
      for (let level = 0; level < 3; level += 1) {
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.6 - level * 0.5, 5, 7),
          new THREE.MeshStandardMaterial({ color: 0x2e6b34, roughness: 1, flatShading: true }),
        );
        foliage.position.y = 3.6 + level * 1.6;
        tree.add(foliage);
      }
      return tree;
    }
    case 'amazon': {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.85, 7.2, 6),
        new THREE.MeshStandardMaterial({ color: 0x5c4634, roughness: 1 }),
      );
      trunk.position.y = 3.4;
      tree.add(trunk);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x2a7a38, roughness: 0.9, flatShading: true });
      const crownMain = new THREE.Mesh(new THREE.IcosahedronGeometry(3.4, 1), crownMat);
      crownMain.scale.set(1.3, 0.55, 1.3);
      crownMain.position.y = 7.4;
      const crownSide = new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 1), crownMat);
      crownSide.scale.set(1.2, 0.5, 1.2);
      crownSide.position.set(1.8, 6.8, 1.1);
      tree.add(crownMain, crownSide);
      return tree;
    }
    case 'desert': {
      const cactus = new THREE.Group();
      const material = new THREE.MeshStandardMaterial({ color: 0x4f7d3a, roughness: 1 });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5, 7), material);
      trunk.position.y = 2.5;
      cactus.add(trunk);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), material);
      arm.position.set(1.1, 3, 0);
      arm.rotation.z = Math.PI / 2;
      cactus.add(arm);
      return cactus;
    }
    case 'mountain': {
      const pine = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.4, 3, 6),
        new THREE.MeshStandardMaterial({ color: 0x654331, roughness: 1 }),
      );
      trunk.position.y = 1.5;
      pine.add(trunk);
      for (let level = 0; level < 3; level += 1) {
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.5 - level * 0.5, 5, 7),
          new THREE.MeshStandardMaterial({
            color: level === 2 ? 0xe8f2f5 : 0x285c38,
            roughness: 1,
            flatShading: true,
          }),
        );
        foliage.position.y = 3 + level * 1.5;
        pine.add(foliage);
      }
      return pine;
    }
    case 'city': {
      const building = new THREE.Group();
      const height = 6 + random() * 14;
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(4 + random() * 4, height, 4 + random() * 4),
        new THREE.MeshStandardMaterial({ color: 0x59636b, roughness: 0.8 }),
      );
      box.position.y = height / 2;
      building.add(box);
      return building;
    }
    case 'ice': {
      const crystal = new THREE.Mesh(
        new THREE.ConeGeometry(1 + random() * 1.5, 4 + random() * 5, 5),
        new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.25, transparent: true, opacity: 0.85 }),
      );
      crystal.position.y = 2;
      return crystal;
    }
    default: {
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1 + random() * 2, 0),
        new THREE.MeshStandardMaterial({ color: 0x7b8178, roughness: 1, flatShading: true }),
      );
      rock.position.y = 0.6;
      rock.scale.y = 0.6;
      return rock;
    }
  }
}

export function createTerrainStrip(
  zFrom: number,
  zTo: number,
  lift: number,
  texture: THREE.Texture,
  alphaFrom: number,
  alphaTo: number,
  tintHex = 0xffffff,
  opaque = false,
) {
  const width = 760;
  const geometry = new THREE.PlaneGeometry(width, zFrom - zTo, 48, 48);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, (zFrom + zTo) / 2);
  const tint = new THREE.Color(tintHex);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    positions.setY(i, terrainHeight(x, z) + lift);
  }
  if (!opaque) {
    const colors = new Float32Array(positions.count * 4);
    for (let i = 0; i < positions.count; i += 1) {
      const z = positions.getZ(i);
      const rawT = THREE.MathUtils.clamp((zFrom - z) / (zFrom - zTo), 0, 1);
      const smooth = rawT * rawT * (3 - 2 * rawT);
      colors[i * 4] = tint.r;
      colors[i * 4 + 1] = tint.g;
      colors[i * 4 + 2] = tint.b;
      colors[i * 4 + 3] = THREE.MathUtils.lerp(alphaFrom, alphaTo, smooth);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color: opaque ? tintHex : 0xffffff,
    map: texture,
    bumpMap: texture,
    bumpScale: 0.38,
    transparent: !opaque,
    vertexColors: !opaque,
    roughness: 0.94,
    metalness: 0.03,
    depthWrite: opaque,
    polygonOffset: !opaque,
    polygonOffsetFactor: !opaque ? -1 : 0,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  if (!opaque) mesh.renderOrder = -1;
  return mesh;
}

export function scatterTransitionProps(
  parent: THREE.Object3D,
  fromTheme: LevelTheme,
  toTheme: LevelTheme,
  random: () => number,
) {
  const zEndSafe = TRANSITION_ZONE_END + 35;
  for (let i = 0; i < 120; i += 1) {
    const z = THREE.MathUtils.lerp(TRANSITION_ZONE_START, zEndSafe, random());
    const t = (z - TRANSITION_ZONE_START) / (zEndSafe - TRANSITION_ZONE_START);
    const theme = random() < t ? toTheme : fromTheme;
    const side = random() > 0.5 ? 1 : -1;
    const x = side * (ROAD_HALF_WIDTH + 12 + random() * 70);
    const prop = buildBiomeProp(theme, random);
    prop.position.set(x, -0.55, z);
    prop.scale.setScalar(0.7 + random() * 0.9);
    prop.rotation.y = random() * Math.PI;
    parent.add(prop);
  }
}

export function terrainHeight(x: number, z: number) {
  if (activeRoadCircuit) return activeRoadCircuit.terrainHeightAt(x, z);
  const outerEdge = forkSpread(z) + forkBranchHalfWidth(z);
  const roadDistance = Math.abs(x - roadCenterX(z));
  const baseElevation = roadElevation(z);
  const waves =
    Math.sin(x * 0.09) * Math.cos(z * 0.055) * 2.4 +
    Math.sin(x * 0.21 + z * 0.13) * 1.4 +
    Math.cos(x * 0.04 - z * 0.08) * 1.8;
  const detailEnvelope =
    THREE.MathUtils.smoothstep(z, ROAD_END_Z - 80, ROAD_END_Z - 40) *
    (1 - THREE.MathUtils.smoothstep(z, ROAD_START_Z + 40, ROAD_START_Z + 80)) *
    (1 - THREE.MathUtils.smoothstep(Math.abs(x), 300, 360));
  const shoulder = THREE.MathUtils.smoothstep(roadDistance, outerEdge + 10, outerEdge + 60);
  if (roadDistance < outerEdge + 10) return baseElevation - 0.55;
  return baseElevation - 0.55 + Math.max(0, waves + 2.2) * 1.7 * shoulder * detailEnvelope;
}

export function carGroundHeight(x: number, z: number) {
  const outerEdge = forkSpread(z) + forkBranchHalfWidth(z);
  const roadDistance = Math.abs(x - roadCenterX(z));
  const terrainBlend = THREE.MathUtils.smoothstep(
    roadDistance,
    outerEdge,
    outerEdge + 10,
  );
  return THREE.MathUtils.lerp(roadElevation(z) + 0.05, terrainHeight(x, z) + 0.05, terrainBlend);
}
