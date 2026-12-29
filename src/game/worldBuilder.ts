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
import {
  addGlowHalo,
  addPulsePointLight,
  finalizeGlowHalos,
} from './lighting';
import { buildMarsBiome } from './marsBiome';
import { buildEnvironmentColliders } from './colliders';
import {
  buildBiomeProp,
  carGroundHeight,
  createForkBranchRibbon,
  createForkIslandMesh,
  createRoadRibbon,
  createStraightRoadRibbon,
  createTerrainStrip,
  FORK_ENTRY_Z,
  forkBranchHalfWidth,
  forkBranchHeading,
  forkBranchPoint,
  forkIslandHalfWidth,
  getActiveRoadLevelIndex,
  roadCenterX,
  roadElevation,
  roadHeading,
  roadPoint,
  roadSlopePitch,
  scatterTransitionProps,
  setActiveRoadLevelIndex,
  terrainHeight,
} from './road';
import {
  cloneTextureWithRepeat,
  getLevelTerrainTexture,
  getPbrRoadSet,
  getPbrTerrainSet,
  getRoadRoughnessTexture,
  getRoadTexture,
  getTerrainTexture,
  makeTextSprite,
} from './textures';
import {
  LEVELS,
  LevelTheme,
  ROAD_HALF_WIDTH,
  ROAD_VISUAL_END_Z,
  ROAD_VISUAL_START_Z,
  TRANSITION_ZONE_END,
  TRANSITION_ZONE_START,
} from './types';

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

/** Returns the flat-ground base tint for a biome so main terrain and transition strips match with zero seam. */
function getTerrainBaseTintHex(detail: LevelTheme['detail']): number {
  switch (detail) {
    case 'forest':
      return 0xd6e6cc;
    case 'desert':
      return 0xe6bf8f;
    case 'mountain':
      return 0xc4ced4;
    case 'city':
      return 0x909cad;
    case 'ice':
      return 0xccecfc;
    case 'amazon':
      return 0xa4cca4;
    case 'moon':
      return 0xa9adb5;
    case 'mars':
      return 0xc88469;
  }
}

/**
 * Adds metallic highway guardrails along the main winding/elevated stretch [145, 735]
 * in City and Mountain biomes using InstancedMesh for minimal draw calls.
 */
function addHighwayGuardrails(target: THREE.Group, theme: LevelTheme) {
  if (theme.detail !== 'city' && theme.detail !== 'mountain') return;
  const zStart = 148;
  const zEnd = 736;
  const step = 12;
  const countPerSide = Math.floor((zEnd - zStart) / step) + 1;
  const total = countPerSide * 2;

  const railMat = new THREE.MeshStandardMaterial({
    color: theme.detail === 'city' ? 0xb8c4cc : 0x8f9aa3,
    metalness: 0.72,
    roughness: 0.32,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x3b444c,
    metalness: 0.65,
    roughness: 0.48,
  });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: theme.detail === 'city' ? 0x5ce1e6 : 0xffd166,
    emissive: theme.detail === 'city' ? 0x2fd3e0 : 0xffb326,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const beamMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.34, step + 0.35), railMat, total);
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), postMat, total);
  const reflectorMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.14, 0.44), reflectorMat, total);

  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler(0, 0, 0, 'YXZ');
  const one = new THREE.Vector3(1, 1, 1);

  let idx = 0;
  for (let i = 0; i < countPerSide; i += 1) {
    const z = zStart + i * step;
    const elev = roadElevation(z);
    const heading = roadHeading(z);
    const pitch = roadSlopePitch(z);
    rot.set(pitch, heading, 0, 'YXZ');
    for (const side of [-1, 1] as const) {
      const pt = roadPoint(z, side * (ROAD_HALF_WIDTH + 1.05));
      pos.set(pt.x, elev + 0.72, pt.z);
      setInstanceMatrix(beamMesh, idx, pos, rot, one, dummy);
      pos.set(pt.x, elev + 0.45, pt.z);
      setInstanceMatrix(postMesh, idx, pos, rot, one, dummy);
      pos.set(pt.x, elev + 0.82, pt.z);
      setInstanceMatrix(reflectorMesh, idx, pos, rot, one, dummy);
      idx += 1;
    }
  }
  beamMesh.instanceMatrix.needsUpdate = true;
  postMesh.instanceMatrix.needsUpdate = true;
  reflectorMesh.instanceMatrix.needsUpdate = true;
  beamMesh.userData.noCollision = true;
  postMesh.userData.noCollision = true;
  reflectorMesh.userData.noCollision = true;
  target.add(beamMesh, postMesh, reflectorMesh);
}

/**
 * Adds glowing cat's-eye road reflectors along highway edges (InstancedMesh).
 */
function addRoadsideCatEyes(target: THREE.Group, theme: LevelTheme) {
  const zStart = 148;
  const zEnd = 740;
  const step = 16;
  const countPerSide = Math.floor((zEnd - zStart) / step) + 1;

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

  const leftMat = new THREE.MeshStandardMaterial({
    color: leftColor,
    emissive: leftColor,
    emissiveIntensity: theme.detail === 'city' || theme.detail === 'moon' || theme.detail === 'mars' ? 2.1 : 1.35,
    roughness: 0.2,
  });
  const rightMat = new THREE.MeshStandardMaterial({
    color: rightColor,
    emissive: rightColor,
    emissiveIntensity: theme.detail === 'city' || theme.detail === 'moon' || theme.detail === 'mars' ? 2.1 : 1.35,
    roughness: 0.2,
  });

  const studGeo = new THREE.BoxGeometry(0.26, 0.08, 0.42);
  const leftMesh = new THREE.InstancedMesh(studGeo, leftMat, countPerSide);
  const rightMesh = new THREE.InstancedMesh(studGeo, rightMat, countPerSide);
  const dummy = new THREE.Object3D();
  const pos = new THREE.Vector3();
  const rot = new THREE.Euler(0, 0, 0, 'YXZ');
  const one = new THREE.Vector3(1, 1, 1);

  for (let i = 0; i < countPerSide; i += 1) {
    const z = zStart + i * step;
    const elev = roadElevation(z);
    rot.set(roadSlopePitch(z), roadHeading(z), 0, 'YXZ');

    const ptL = roadPoint(z, -8.55);
    pos.set(ptL.x, elev + 0.075, ptL.z);
    setInstanceMatrix(leftMesh, i, pos, rot, one, dummy);

    const ptR = roadPoint(z, 8.55);
    pos.set(ptR.x, elev + 0.075, ptR.z);
    setInstanceMatrix(rightMesh, i, pos, rot, one, dummy);
  }
  leftMesh.instanceMatrix.needsUpdate = true;
  rightMesh.instanceMatrix.needsUpdate = true;
  leftMesh.userData.noCollision = true;
  rightMesh.userData.noCollision = true;
  target.add(leftMesh, rightMesh);
}

/**
 * Adds organic height & noise vertex-color tinting to the terrain mesh, smoothly fading
 * back to the biome's exact base tint near tile seams so transitions are completely invisible!
 */
export function applyTerrainVertexTint(
  geometry: THREE.PlaneGeometry,
  detail: LevelTheme['detail'],
  isClosedCircuit = false,
) {
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const baseTint = new THREE.Color(getTerrainBaseTintHex(detail));
  const highTint = new THREE.Color(0xffffff);
  const patchTint = new THREE.Color();

  switch (detail) {
    case 'forest':
      patchTint.setHex(0xe8d9a8);
      break;
    case 'desert':
      patchTint.setHex(0xd4965c);
      break;
    case 'mountain':
      patchTint.setHex(0xd6e6f2);
      break;
    case 'city':
      patchTint.setHex(0x7c8ea8);
      break;
    case 'ice':
      patchTint.setHex(0xa2d6f5);
      break;
    case 'amazon':
      patchTint.setHex(0xb8d48c);
      break;
    case 'moon':
      patchTint.setHex(0xb8bcc4);
      break;
    case 'mars':
      patchTint.setHex(0xa85d46);
      break;
  }

  const tmp = new THREE.Color();
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const y = positions.getY(i);
    const z = positions.getZ(i);
    // Fade variation to 0 near tile seams (z < -220 or z > 720) so it matches transition strips seamlessly!
    const seamBlend = isClosedCircuit
      ? 1
      : THREE.MathUtils.smoothstep(z, -240, -140) *
        (1 - THREE.MathUtils.smoothstep(z, 680, 780));
    const hT = THREE.MathUtils.clamp((y + 0.55) / 11.0, 0, 1) * seamBlend;
    const noise = (0.5 + 0.5 * Math.sin(x * 0.045 + z * 0.032) * Math.cos(x * 0.021 - z * 0.051)) * seamBlend;
    tmp.copy(baseTint).lerp(highTint, hT);
    tmp.lerp(patchTint, noise * 0.24);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

export function buildBiomeWorld(levelIndex: number, targetEnvironment: THREE.Group) {
  const previousRoadLevel = getActiveRoadLevelIndex();
  setActiveRoadLevelIndex(levelIndex);
  try {
    const theme = LEVELS[getActiveRoadLevelIndex()];

    const pbrTerrain = getPbrTerrainSet(theme.detail);
    const pbrRoad = getPbrRoadSet(theme.detail);

    const groundWidth = 760;
    const groundLength = ROAD_VISUAL_START_Z - ROAD_VISUAL_END_Z;
    // Fast, smooth terrain grid (72x120 = ~17k tris instead of 41k)
    const groundGeometry = new THREE.PlaneGeometry(groundWidth, groundLength, 72, 120);
    groundGeometry.rotateX(-Math.PI / 2);
    groundGeometry.translate(0, 0, (ROAD_VISUAL_START_Z + ROAD_VISUAL_END_Z) / 2);
    const positions = groundGeometry.attributes.position;
    for (let i = 0; i < positions.count; i += 1) {
      const x = positions.getX(i);
      const z = positions.getZ(i);
      positions.setY(i, terrainHeight(x, z));
    }
    groundGeometry.computeVertexNormals();
    applyTerrainVertexTint(groundGeometry, theme.detail);

    const isIceTerrain = theme.detail === 'ice';
    const isCityTerrain = theme.detail === 'city';
    const ground = new THREE.Mesh(
      groundGeometry,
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
    const roadMaterial = new THREE.MeshStandardMaterial({
      color: pbrRoad.tintHex,
      map: pbrRoad.map,
      normalMap: pbrRoad.normalMap,
      normalScale: new THREE.Vector2(isIceRoad ? 0.45 : 0.75, isIceRoad ? 0.45 : 0.75),
      roughnessMap: pbrRoad.roughnessMap,
      roughness: isIceRoad ? 0.52 : isWetRoad ? 0.62 : 0.88,
      metalness: isIceRoad ? 0.08 : isWetRoad ? 0.14 : 0.04,
      side: THREE.DoubleSide,
    });
    const forkRoadTexture = cloneTextureWithRepeat(pbrRoad.map, 2, 46);
    const forkNormalTex = cloneTextureWithRepeat(pbrRoad.normalMap, 2, 46);
    const forkRoughnessTex = cloneTextureWithRepeat(pbrRoad.roughnessMap, 2, 46);
    const forkRoadMaterial = new THREE.MeshStandardMaterial({
      color: pbrRoad.tintHex,
      map: forkRoadTexture,
      normalMap: forkNormalTex,
      normalScale: new THREE.Vector2(isIceRoad ? 0.45 : 0.75, isIceRoad ? 0.45 : 0.75),
      roughnessMap: forkRoughnessTex,
      roughness: isIceRoad ? 0.52 : isWetRoad ? 0.62 : 0.88,
      metalness: isIceRoad ? 0.08 : isWetRoad ? 0.14 : 0.04,
      side: THREE.DoubleSide,
    });
    const lineMaterial = new THREE.MeshStandardMaterial({
      color: 0xf6f3e4,
      emissive: theme.detail === 'city' || theme.detail === 'moon' ? 0x3b4858 : 0x000000,
      emissiveIntensity: theme.detail === 'city' || theme.detail === 'moon' ? 0.6 : 0,
      roughness: 0.7,
      side: THREE.DoubleSide,
    });

    const edgeLineRatio = 8.5 / ROAD_HALF_WIDTH;
    const mainRoad = createRoadRibbon(0, ROAD_HALF_WIDTH * 2, 0.01, roadMaterial, ROAD_VISUAL_START_Z, FORK_ENTRY_Z);
    mainRoad.userData.noCollision = true;
    targetEnvironment.add(mainRoad);
    for (const side of [-1, 1] as const) {
      const edgeLine = createRoadRibbon(side * 8.5, 0.2, 0.035, lineMaterial, ROAD_VISUAL_START_Z, FORK_ENTRY_Z);
      const branchRoad = createForkBranchRibbon(side, 0, null, 0.012, forkRoadMaterial);
      const branchLineL = createForkBranchRibbon(side, -edgeLineRatio, 0.2, 0.036, lineMaterial);
      const branchLineR = createForkBranchRibbon(side, edgeLineRatio, 0.2, 0.036, lineMaterial);
      edgeLine.userData.noCollision = true;
      branchRoad.userData.noCollision = true;
      branchLineL.userData.noCollision = true;
      branchLineR.userData.noCollision = true;
      targetEnvironment.add(edgeLine, branchRoad, branchLineL, branchLineR);
    }

    const islandMaterial = new THREE.MeshStandardMaterial({
      color: getTerrainBaseTintHex(theme.detail),
      map: pbrTerrain.map,
      normalMap: pbrTerrain.normalMap,
      roughnessMap: pbrTerrain.roughnessMap,
      roughness: 0.92,
    });
    const islandMesh = createForkIslandMesh(islandMaterial);
    islandMesh.userData.noCollision = true;
    targetEnvironment.add(islandMesh);

    // Split nose crash cushion & glowing chevron sign at z = 60.
    const splitNosePos = roadPoint(60);
    const splitNose = new THREE.Group();
    splitNose.position.set(splitNosePos.x, roadElevation(60), splitNosePos.z);
    splitNose.rotation.y = roadHeading(60);
    addBox(splitNose, [2.4, 0.9, 3.2], [0, 0.45, 0], 0xffd166, { roughness: 0.45 });
    addBox(splitNose, [2.5, 0.25, 0.45], [0, 0.6, 1.5], 0x111820, { roughness: 0.6 });
    addBox(splitNose, [0.24, 5.0, 0.24], [0, 2.5, -0.4], 0x303840, { metalness: 0.75 });
    addBox(splitNose, [0.45, 0.35, 0.45], [0, 5.15, -0.4], 0xffb326, { emissive: 0xff9f1a, emissiveIntensity: 2.2 });
    addGlowHalo(splitNose, 0, 5.15, -0.4, 0xffb326, 4.2, 0.75, targetEnvironment);
    const chevronSign = makeTextSprite('◄  BIVIO  ►', '#111820', '#ffd166');
    chevronSign.scale.set(6.8, 1.7, 1);
    chevronSign.position.set(0, 3.85, 0.35);
    splitNose.add(chevronSign);
    targetEnvironment.add(splitNose);

    // Continuous road dashes & curbs right across tile seams.
    for (let z = ROAD_VISUAL_END_Z + 6; z <= ROAD_VISUAL_START_Z - 6; z += 12) {
      const elev = roadElevation(z);
      const slopePitch = roadSlopePitch(z);
      if (z < FORK_ENTRY_Z) {
        for (const side of [-1, 1] as const) {
          const halfW = forkBranchHalfWidth(z);
          const heading = forkBranchHeading(z, side);
          const dashPoint = forkBranchPoint(z, side, 0);
          const dash = addBox(targetEnvironment, [0.18, 0.035, 5], [dashPoint.x, elev + 0.038, dashPoint.z], 0xf4f1de, { basic: true });
          dash.rotation.set(slopePitch, heading, 0, 'YXZ');
          dash.userData.noCollision = true;

          const curbColor = Math.floor((z + 240) / 12) % 2 === 0 ? 0xe84a3c : 0xf4f1de;
          const outerCurbPt = forkBranchPoint(z, side, side * (halfW + 0.35));
          const outerCurb = addBox(targetEnvironment, [0.95, 0.16, 5.4], [outerCurbPt.x, elev + 0.08, outerCurbPt.z], curbColor, { roughness: 0.78 });
          outerCurb.rotation.set(slopePitch, heading, 0, 'YXZ');
          outerCurb.userData.noCollision = true;

          if (forkIslandHalfWidth(z) > 0.6) {
            const innerCurbPt = forkBranchPoint(z, side, -side * (halfW + 0.35));
            const innerCurb = addBox(
              targetEnvironment,
              [0.7, 0.24, 5.4],
              [innerCurbPt.x, elev + 0.12, innerCurbPt.z],
              side === -1 ? 0x5ce1e6 : 0xffd166,
              { roughness: 0.4, emissive: side === -1 ? 0x1eaab5 : 0xc48b1e, emissiveIntensity: 1.2 },
            );
            innerCurb.rotation.set(slopePitch, heading, 0, 'YXZ');
            innerCurb.userData.noCollision = true;
          }
        }
        continue;
      }
      for (const lane of [-3, 3]) {
        const point = roadPoint(z, lane);
        const dash = addBox(targetEnvironment, [0.18, 0.035, 5], [point.x, elev + 0.038, point.z], 0xf4f1de, { basic: true });
        dash.rotation.set(slopePitch, roadHeading(z), 0, 'YXZ');
        dash.userData.noCollision = true;
      }
      for (const side of [-1, 1]) {
        const curbColor = Math.floor((z + 240) / 12) % 2 === 0 ? 0xe84a3c : 0xf4f1de;
        const point = roadPoint(z, side * 9.25);
        const curb = addBox(targetEnvironment, [1.1, 0.16, 5.7], [point.x, elev + 0.08, point.z], curbColor, { roughness: 0.78 });
        curb.rotation.set(slopePitch, roadHeading(z), 0, 'YXZ');
        curb.userData.noCollision = true;
      }
    }

    addHighwayGuardrails(targetEnvironment, theme);
    addRoadsideCatEyes(targetEnvironment, theme);

    // Two physically separate illuminated 3D gate portals on the diverging branches (z = 0).
    const leftBiome = LEVELS[(getActiveRoadLevelIndex() + 1) % LEVELS.length].name;
    const rightBiome = LEVELS[(getActiveRoadLevelIndex() + 2) % LEVELS.length].name;
    const portals: { side: -1 | 1; label: string; bg: string; fg: string; accent: number }[] = [
      { side: -1, label: `← ${leftBiome}`, bg: '#0f202b', fg: '#5ce1e6', accent: 0x5ce1e6 },
      { side: 1, label: `${rightBiome} →`, bg: '#261b0e', fg: '#ffd166', accent: 0xffd166 },
    ];
    for (const portal of portals) {
      const gate = new THREE.Group();
      const gatePoint = forkBranchPoint(0, portal.side);
      gate.position.set(gatePoint.x, 0, gatePoint.z);
      gate.rotation.y = forkBranchHeading(0, portal.side);
      targetEnvironment.add(gate);
      for (let x = -6; x <= 6; x += 1) {
        for (let z = -1; z <= 1; z += 1) {
          const color = (Math.round(x) + Math.round(z)) % 2 === 0 ? 0xf4f1de : 0x151a20;
          const tile = addBox(gate, [0.92, 0.04, 0.92], [x, 0.06, z], color, { basic: true });
          tile.userData.noCollision = true;
        }
      }
      for (const x of [-7.8, 7.8]) {
        addBox(gate, [0.58, 8.4, 0.58], [x, 4.2, 0], 0x2a333d, { metalness: 0.75, roughness: 0.3 });
        addBox(gate, [0.22, 6.8, 0.22], [x * 0.93, 4.0, 0.26], portal.accent, {
          emissive: portal.accent,
          emissiveIntensity: 2.0,
        });
        addBox(gate, [0.7, 1.3, 0.7], [x, 7.6, 0], portal.accent, {
          emissive: portal.accent,
          emissiveIntensity: 2.2,
        });
        addGlowHalo(gate, x, 7.8, 0.3, portal.accent, 5.5, 0.72, targetEnvironment);
      }
      addBox(gate, [16.6, 0.65, 0.65], [0, 8.4, 0], 0x2a333d, { metalness: 0.75, roughness: 0.3 });
      addBox(gate, [14.8, 0.22, 0.24], [0, 8.0, 0.28], portal.accent, {
        emissive: portal.accent,
        emissiveIntensity: 2.2,
      });
      addPulsePointLight(targetEnvironment, gate, 0, 7.6, 1.2, portal.accent, 36, 36, 2.2, 0);
      const banner = makeTextSprite(portal.label, portal.bg, portal.fg);
      banner.scale.set(12.8, 3.2, 1);
      banner.position.set(0, 10.45, 0.65);
      gate.add(banner);
    }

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

    // Scatter themed props inside the wide diverging central island.
    for (let i = 0; i < 64; i += 1) {
      const z = THREE.MathUtils.lerp(-10, -235, random());
      const safeHalf = forkIslandHalfWidth(z) - 5.5;
      if (safeHalf <= 1.5) continue;
      const x = roadCenterX(z) + (random() - 0.5) * 2 * safeHalf;
      const prop = buildBiomeProp(theme, random);
      prop.position.set(x, roadElevation(z) + 0.08, z);
      prop.scale.setScalar(0.75 + random() * 0.95);
      prop.rotation.y = random() * Math.PI;
      targetEnvironment.add(prop);
    }

    // Collapse all static light halos into 1 single THREE.Points draw call before static mesh merge!
    finalizeGlowHalos(targetEnvironment);
    buildEnvironmentColliders(
      targetEnvironment,
      (x, z) => carGroundHeight(x, z),
      [{ x: 0, z: 720, radius: 7 }],
    );
    mergeStaticMeshes(targetEnvironment);
  } finally {
    setActiveRoadLevelIndex(previousRoadLevel);
  }
}

/**
 * Builds a 100% SEAMLESS opaque-base + smoothstep-overlay crossfade bridge between two landscapes.
 * The opaque bottom layer completely hides the underlying tile seam at z = -480, while the top
 * layer smoothly blends from 0% to 100% with exact biome base tints!
 */
export function buildTransitionZone(fromTheme: LevelTheme, toTheme: LevelTheme) {
  const zone = new THREE.Group();
  const zoneLength = TRANSITION_ZONE_START - TRANSITION_ZONE_END;
  const fromTerrain =
    fromTheme.detail === 'forest'
      ? getTerrainTexture()
      : getLevelTerrainTexture(fromTheme.ground, fromTheme.detail);
  const toTerrain =
    toTheme.detail === 'forest'
      ? getTerrainTexture()
      : getLevelTerrainTexture(toTheme.ground, toTheme.detail);

  // Opaque base terrain strip matching outgoing biome tint (completely hides z=-480 tile seam!)
  const baseStrip = createTerrainStrip(
    TRANSITION_ZONE_START,
    TRANSITION_ZONE_END,
    0.025,
    cloneTextureWithRepeat(fromTerrain, 34, zoneLength / 21.67),
    1,
    1,
    getTerrainBaseTintHex(fromTheme.detail),
    true,
  );
  baseStrip.userData.noCollision = true;
  zone.add(baseStrip);
  // Smoothstep-blended incoming terrain strip on top (0% at -240 -> 100% at -625)
  const blendStrip = createTerrainStrip(
    TRANSITION_ZONE_START,
    TRANSITION_ZONE_END,
    0.048,
    cloneTextureWithRepeat(toTerrain, 34, zoneLength / 21.67),
    0,
    1,
    getTerrainBaseTintHex(toTheme.detail),
    false,
  );
  blendStrip.userData.noCollision = true;
  zone.add(blendStrip);

  const fromWet = fromTheme.detail === 'city' || fromTheme.detail === 'amazon';
  const fromIce = fromTheme.detail === 'ice';
  const fromRoadTex = cloneTextureWithRepeat(getRoadTexture(fromTheme.road), 2, zoneLength / 15.5);
  const fromRoughTex = cloneTextureWithRepeat(getRoadRoughnessTexture(fromTheme.detail), 2, zoneLength / 15.5);
  const fromRoadOpaque = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: fromRoadTex,
    bumpMap: fromRoadTex,
    bumpScale: fromIce ? 0.08 : 0.12,
    roughnessMap: fromRoughTex,
    roughness: fromIce ? 0.56 : fromWet ? 0.62 : 0.9,
    metalness: fromIce ? 0.08 : fromWet ? 0.16 : 0.04,
    side: THREE.DoubleSide,
  });

  const toWet = toTheme.detail === 'city' || toTheme.detail === 'amazon';
  const toIce = toTheme.detail === 'ice';
  const toRoadTex = cloneTextureWithRepeat(getRoadTexture(toTheme.road), 2, zoneLength / 15.5);
  const toRoughTex = cloneTextureWithRepeat(getRoadRoughnessTexture(toTheme.detail), 2, zoneLength / 15.5);
  const toRoadBlend = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: toRoadTex,
    bumpMap: toRoadTex,
    bumpScale: toIce ? 0.08 : 0.12,
    roughnessMap: toRoughTex,
    transparent: true,
    vertexColors: true,
    roughness: toIce ? 0.56 : toWet ? 0.62 : 0.9,
    metalness: toIce ? 0.08 : toWet ? 0.16 : 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // Opaque outgoing road base + smoothstep incoming road overlay (zero road seam!)
  const fromRoadMesh = createStraightRoadRibbon(
    ROAD_HALF_WIDTH * 2,
    0.01,
    fromRoadOpaque,
    TRANSITION_ZONE_START,
    TRANSITION_ZONE_END,
  );
  fromRoadMesh.userData.noCollision = true;
  zone.add(fromRoadMesh);
  const toRoadMesh = createStraightRoadRibbon(
    ROAD_HALF_WIDTH * 2,
    0.014,
    toRoadBlend,
    TRANSITION_ZONE_START,
    TRANSITION_ZONE_END,
    0,
    1,
  );
  toRoadMesh.renderOrder = -1;
  toRoadMesh.userData.noCollision = true;
  zone.add(toRoadMesh);

  let zoneSeed = 7;
  const zoneRandom = () => {
    zoneSeed = (zoneSeed * 16807) % 2147483647;
    return (zoneSeed - 1) / 2147483646;
  };
  scatterTransitionProps(zone, fromTheme, toTheme, zoneRandom);
  buildEnvironmentColliders(zone, () => -0.55);
  mergeStaticMeshes(zone);
  return zone;
}
