import * as THREE from 'three';
import { getPbrMaterialSet } from './textures';
import {
  LEVELS,
  type LevelTheme,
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
      const barkPbr = getPbrMaterialSet('bark', 1, 2);
      const pinePbr = getPbrMaterialSet('pine', 2, 2);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.42, 3.4, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: barkPbr.map,
          normalMap: barkPbr.normalMap,
          roughnessMap: barkPbr.roughnessMap,
          roughness: 0.96,
        }),
      );
      trunk.position.y = 1.7;
      tree.add(trunk);
      const foliageMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pinePbr.map,
        normalMap: pinePbr.normalMap,
        roughnessMap: pinePbr.roughnessMap,
        roughness: 0.88,
      });
      for (let level = 0; level < 3; level += 1) {
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.6 - level * 0.5, 5, 7),
          foliageMat,
        );
        foliage.position.y = 3.6 + level * 1.6;
        tree.add(foliage);
      }
      return tree;
    }
    case 'amazon': {
      const tree = new THREE.Group();
      const barkPbr = getPbrMaterialSet('bark_oak', 1, 2);
      const foliagePbr = getPbrMaterialSet('jungle', 2, 2);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.85, 7.2, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: barkPbr.map,
          normalMap: barkPbr.normalMap,
          roughnessMap: barkPbr.roughnessMap,
          roughness: 0.94,
        }),
      );
      trunk.position.y = 3.4;
      tree.add(trunk);
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: foliagePbr.map,
        normalMap: foliagePbr.normalMap,
        roughnessMap: foliagePbr.roughnessMap,
        roughness: 0.84,
      });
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
      const pinePbr = getPbrMaterialSet('pine', 1, 2);
      const material = new THREE.MeshStandardMaterial({
        color: 0x9cd07a,
        map: pinePbr.map,
        normalMap: pinePbr.normalMap,
        roughness: 0.9,
      });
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
      const barkPbr = getPbrMaterialSet('bark', 1, 2);
      const pinePbr = getPbrMaterialSet('pine', 2, 2);
      const snowPbr = getPbrMaterialSet('snow', 2, 2);
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.4, 3, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: barkPbr.map,
          normalMap: barkPbr.normalMap,
          roughnessMap: barkPbr.roughnessMap,
          roughness: 0.96,
        }),
      );
      trunk.position.y = 1.5;
      pine.add(trunk);
      const foliageMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: pinePbr.map,
        normalMap: pinePbr.normalMap,
        roughnessMap: pinePbr.roughnessMap,
        roughness: 0.88,
      });
      const snowCapMat = new THREE.MeshStandardMaterial({
        color: 0xf4f9ff,
        map: snowPbr.map,
        normalMap: snowPbr.normalMap,
        roughnessMap: snowPbr.roughnessMap,
        roughness: 0.62,
      });
      for (let level = 0; level < 3; level += 1) {
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.5 - level * 0.5, 5, 7),
          level === 2 ? snowCapMat : foliageMat,
        );
        foliage.position.y = 3 + level * 1.5;
        pine.add(foliage);
      }
      return pine;
    }
    case 'city': {
      const building = new THREE.Group();
      const height = 6 + random() * 14;
      const concretePbr = getPbrMaterialSet('concrete', 2, 4);
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(4 + random() * 4, height, 4 + random() * 4),
        new THREE.MeshStandardMaterial({
          color: 0x7a8590,
          map: concretePbr.map,
          normalMap: concretePbr.normalMap,
          roughnessMap: concretePbr.roughnessMap,
          roughness: 0.72,
          metalness: 0.2,
        }),
      );
      box.position.y = height / 2;
      building.add(box);
      return building;
    }
    case 'ice': {
      const snowPbr = getPbrMaterialSet('snow', 2, 2);
      const crystal = new THREE.Mesh(
        new THREE.ConeGeometry(1 + random() * 1.5, 4 + random() * 5, 5),
        new THREE.MeshStandardMaterial({
          color: 0xdcf4ff,
          map: snowPbr.map,
          normalMap: snowPbr.normalMap,
          roughnessMap: snowPbr.roughnessMap,
          roughness: 0.28,
          transparent: true,
          opacity: 0.88,
        }),
      );
      crystal.position.y = 2;
      return crystal;
    }
    default: {
      const rockPbr = getPbrMaterialSet('rock', 2, 2);
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1 + random() * 2, 0),
        new THREE.MeshStandardMaterial({
          color: 0xb2b8ae,
          map: rockPbr.map,
          normalMap: rockPbr.normalMap,
          roughnessMap: rockPbr.roughnessMap,
          roughness: 0.94,
        }),
      );
      rock.position.y = 0.6;
      rock.scale.y = 0.6;
      return rock;
    }
  }
}

export interface PbrBlendOptions {
  fromMap: THREE.Texture;
  fromNormalMap: THREE.Texture;
  fromRoughnessMap: THREE.Texture;
  fromTint: number;
  toMap: THREE.Texture;
  toNormalMap: THREE.Texture;
  toRoughnessMap: THREE.Texture;
  toTint: number;
  roughness: number;
  metalness: number;
  normalScale: number;
  side?: THREE.Side;
  polygonOffset?: boolean;
  uvScale?: [number, number];
}

/**
 * Single-pass opaque MeshStandardMaterial using onBeforeCompile to crossfade
 * two full PBR texture sets (Albedo + Normal + Roughness + Tint) via vertexColor.a.
 */
export function createPbrBlendMaterial(opts: PbrBlendOptions): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: opts.fromMap,
    normalMap: opts.fromNormalMap,
    normalScale: new THREE.Vector2(opts.normalScale, opts.normalScale),
    roughnessMap: opts.fromRoughnessMap,
    roughness: opts.roughness,
    metalness: opts.metalness,
    vertexColors: true,
    transparent: false,
    depthWrite: true,
    side: opts.side ?? THREE.FrontSide,
    polygonOffset: !!opts.polygonOffset,
    polygonOffsetFactor: opts.polygonOffset ? -1 : 0,
    polygonOffsetUnits: opts.polygonOffset ? -1 : 0,
  });
  material.customProgramCacheKey = () => 'pbr-dual-blend-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uToMap = { value: opts.toMap };
    shader.uniforms.uToNormalMap = { value: opts.toNormalMap };
    shader.uniforms.uToRoughnessMap = { value: opts.toRoughnessMap };
    shader.uniforms.uFromTint = { value: new THREE.Color(opts.fromTint) };
    shader.uniforms.uToTint = { value: new THREE.Color(opts.toTint) };
    const [uvX, uvY] = opts.uvScale ?? [1, 1];
    shader.uniforms.uUvScale = { value: new THREE.Vector2(uvX, uvY) };

    shader.fragmentShader =
      `
uniform sampler2D uToMap;
uniform sampler2D uToNormalMap;
uniform sampler2D uToRoughnessMap;
uniform vec3 uFromTint;
uniform vec3 uToTint;
uniform vec2 uUvScale;
` + shader.fragmentShader;

    // Prevent default vColor multiply from tinting/attenuating diffuseColor; vColor.a drives blendT
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', '');

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        float pbrBlendT = clamp( vColor.a, 0.0, 1.0 );
        vec2 pbrUv = vMapUv * uUvScale;
        vec3 fromTex = texture2D( map, pbrUv ).rgb * uFromTint;
        vec3 toTex = texture2D( uToMap, pbrUv ).rgb * uToTint;
        diffuseColor.rgb = mix( fromTex, toTex, pbrBlendT );
      #endif`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `float roughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
        vec2 pbrRoughUv = vRoughnessMapUv * uUvScale;
        float fromR = texture2D( roughnessMap, pbrRoughUv ).g;
        float toR = texture2D( uToRoughnessMap, pbrRoughUv ).g;
        roughnessFactor *= mix( fromR, toR, clamp( vColor.a, 0.0, 1.0 ) );
      #endif`,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#elif defined( USE_NORMALMAP_TANGENTSPACE )',
      `#elif defined( USE_NORMALMAP_TANGENTSPACE )
        vec2 pbrNormUv = vNormalMapUv * uUvScale;
        vec3 fromN = texture2D( normalMap, pbrNormUv ).xyz * 2.0 - 1.0;
        vec3 toN = texture2D( uToNormalMap, pbrNormUv ).xyz * 2.0 - 1.0;
        vec3 mapN = normalize( mix( fromN, toN, clamp( vColor.a, 0.0, 1.0 ) ) );
        mapN.xy *= normalScale;
        normal = normalize( tbn * mapN );
      #elif defined( USE_NORMALMAP_DISABLED_ORIGINAL )`,
    );
  };
  return material;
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
  normalMap?: THREE.Texture,
  roughnessMap?: THREE.Texture,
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
    normalMap,
    normalScale: normalMap ? new THREE.Vector2(0.85, 0.85) : undefined,
    roughnessMap,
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
