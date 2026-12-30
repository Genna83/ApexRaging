import * as THREE from 'three';

export interface StaticCollider {
  x: number;
  z: number;
  hx: number;
  hz: number;
  cos: number;
  sin: number;
  minY: number;
  maxY: number;
  isCircle: boolean;
}

export interface ColliderGrid {
  cellSize: number;
  cells: Map<number, StaticCollider[]>;
}

const CELL_SIZE = 16;

function cellHash(cx: number, cz: number): number {
  return (cx + 512) * 1024 + (cz + 512);
}

function insertCollider(grid: ColliderGrid, col: StaticCollider) {
  const boundX = col.isCircle ? col.hx : Math.abs(col.hx * col.cos) + Math.abs(col.hz * col.sin);
  const boundZ = col.isCircle ? col.hx : Math.abs(col.hx * col.sin) + Math.abs(col.hz * col.cos);
  const minCx = Math.floor((col.x - boundX) / grid.cellSize);
  const maxCx = Math.floor((col.x + boundX) / grid.cellSize);
  const minCz = Math.floor((col.z - boundZ) / grid.cellSize);
  const maxCz = Math.floor((col.z + boundZ) / grid.cellSize);
  for (let cx = minCx; cx <= maxCx; cx += 1) {
    for (let cz = minCz; cz <= maxCz; cz += 1) {
      const key = cellHash(cx, cz);
      const list = grid.cells.get(key);
      if (list) list.push(col);
      else grid.cells.set(key, [col]);
    }
  }
}

/**
 * Returns true when an object should be skipped by the static ColliderGrid.
 * Animated/moving props set `noMerge = true` to avoid static batching and skip static colliders;
 * static non-merged props that still require collision can opt in with `userData.forceCollision = true`.
 */
function hasNoCollisionFlag(obj: THREE.Object3D, stopAt: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj;
  while (curr && curr !== stopAt) {
    if (curr.userData.noCollision || !curr.visible) return true;
    if (curr.userData.noMerge && !curr.userData.forceCollision) return true;
    curr = curr.parent;
  }
  return false;
}

const _camLocalFrom = new THREE.Vector3();
const _camLocalTo = new THREE.Vector3();

/**
 * Fast spring-arm camera obstruction test against the spatial-hash ColliderGrid.
 * Returns a fraction in [0.26, 1.0] indicating how far along `fromPos -> toPos`
 * the camera can sit without clipping behind or inside a solid wall/column.
 */
export function findCameraClearFraction(
  environments: (THREE.Group | null)[],
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
  pad = 1.0,
): number {
  let bestT = 1.0;
  const steps = 12;

  for (let e = 0; e < environments.length; e += 1) {
    const env = environments[e];
    if (!env) continue;
    const grid = env.userData.colliderGrid as ColliderGrid | undefined;
    if (!grid || grid.cells.size === 0) continue;

    _camLocalFrom.copy(fromPos).sub(env.position);
    _camLocalTo.copy(toPos).sub(env.position);

    let prevClearT = 0.26;
    for (let s = 1; s <= steps; s += 1) {
      const t = s / steps;
      if (t >= bestT) break;
      const px = _camLocalFrom.x + (_camLocalTo.x - _camLocalFrom.x) * t;
      const py = _camLocalFrom.y + (_camLocalTo.y - _camLocalFrom.y) * t;
      const pz = _camLocalFrom.z + (_camLocalTo.z - _camLocalFrom.z) * t;

      const cx = Math.floor(px / grid.cellSize);
      const cz = Math.floor(pz / grid.cellSize);
      const list = grid.cells.get(cellHash(cx, cz));
      let hit = false;
      if (list) {
        for (let i = 0; i < list.length; i += 1) {
          const col = list[i];
          if (py < col.minY - 0.3 || py > col.maxY + 0.5) continue;
          const dx = px - col.x;
          const dz = pz - col.z;
          if (col.isCircle) {
            const r = col.hx + pad;
            if (dx * dx + dz * dz < r * r) {
              hit = true;
              break;
            }
          } else {
            const lx = dx * col.cos + dz * col.sin;
            const lz = -dx * col.sin + dz * col.cos;
            if (Math.abs(lx) < col.hx + pad && Math.abs(lz) < col.hz + pad) {
              hit = true;
              break;
            }
          }
        }
      }
      if (hit) {
        bestT = Math.min(bestT, Math.max(0.26, prevClearT));
        break;
      }
      prevClearT = t;
    }
  }
  return bestT;
}

function isNonSolidMaterial(mat: THREE.Material | THREE.Material[] | undefined): boolean {
  if (!mat) return true;
  const list = Array.isArray(mat) ? mat : [mat];
  return list.every((m) => m.depthWrite === false || (m.transparent && m.opacity < 0.7));
}

/**
 * Fast ceiling / overhead-arch camera clearance test against `ceilingGrid`.
 * Returns the maximum safe world Y for the camera (or Infinity if no overhead ceiling blocks the arm).
 */
export function findCameraClearCeilingY(
  environments: (THREE.Group | null)[],
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
  pad = 1.05,
): number {
  let minSafeY = Infinity;
  const steps = 10;

  for (let e = 0; e < environments.length; e += 1) {
    const env = environments[e];
    if (!env) continue;
    const grid = env.userData.ceilingGrid as ColliderGrid | undefined;
    if (!grid || grid.cells.size === 0) continue;

    _camLocalFrom.copy(fromPos).sub(env.position);
    _camLocalTo.copy(toPos).sub(env.position);
    const minValidRoofY = _camLocalFrom.y + 1.4;

    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const px = _camLocalFrom.x + (_camLocalTo.x - _camLocalFrom.x) * t;
      const pz = _camLocalFrom.z + (_camLocalTo.z - _camLocalFrom.z) * t;

      const cx = Math.floor(px / grid.cellSize);
      const cz = Math.floor(pz / grid.cellSize);
      const list = grid.cells.get(cellHash(cx, cz));
      if (!list) continue;
      for (let i = 0; i < list.length; i += 1) {
        const col = list[i];
        if (col.minY < minValidRoofY) continue;
        const dx = px - col.x;
        const dz = pz - col.z;
        const lx = dx * col.cos + dz * col.sin;
        const lz = -dx * col.sin + dz * col.cos;
        if (Math.abs(lx) < col.hx + 0.85 && Math.abs(lz) < col.hz + 0.85) {
          const worldSafeY = env.position.y + col.minY - pad;
          if (worldSafeY < minSafeY) minSafeY = worldSafeY;
        }
      }
    }
  }
  return minSafeY;
}

const _corner = new THREE.Vector3();
const _localCenter = new THREE.Vector3();
const _instMat = new THREE.Matrix4();
const _combinedMat = new THREE.Matrix4();

export interface SpawnExclusion {
  x: number;
  z: number;
  radius: number;
}

export function buildEnvironmentColliders(
  environment: THREE.Group,
  surfaceYAt: (x: number, z: number) => number,
  exclusions: SpawnExclusion[] = [],
  isOnRoad?: (x: number, z: number, pad: number) => boolean,
): ColliderGrid {
  const grid: ColliderGrid = { cellSize: CELL_SIZE, cells: new Map() };
  const ceilingGrid: ColliderGrid = { cellSize: CELL_SIZE, cells: new Map() };
  environment.updateWorldMatrix(true, true);
  const envInverse = environment.matrixWorld.clone().invert();

  const tryAdd = (localMat: THREE.Matrix4, geom: THREE.BufferGeometry, ceilingOnly = false) => {
    if (!geom.boundingBox) geom.computeBoundingBox();
    const bb = geom.boundingBox;
    if (!bb) return;

    bb.getCenter(_localCenter);
    const lx = (bb.max.x - bb.min.x) * 0.5;
    const ly = (bb.max.y - bb.min.y) * 0.5;
    const lz = (bb.max.z - bb.min.z) * 0.5;
    if (lx <= 0.001 && ly <= 0.001 && lz <= 0.001) return;

    // Transform all 8 local bbox corners to get accurate world-relative Y bounds and center
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (let sx = 0; sx < 2; sx += 1) {
      const px = sx === 0 ? bb.min.x : bb.max.x;
      for (let sy = 0; sy < 2; sy += 1) {
        const py = sy === 0 ? bb.min.y : bb.max.y;
        for (let sz = 0; sz < 2; sz += 1) {
          const pz = sz === 0 ? bb.min.z : bb.max.z;
          _corner.set(px, py, pz).applyMatrix4(localMat);
          if (_corner.x < minX) minX = _corner.x;
          if (_corner.x > maxX) maxX = _corner.x;
          if (_corner.y < minY) minY = _corner.y;
          if (_corner.y > maxY) maxY = _corner.y;
          if (_corner.z < minZ) minZ = _corner.z;
          if (_corner.z > maxZ) maxZ = _corner.z;
        }
      }
    }

    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const aabbHx = (maxX - minX) * 0.5;
    const aabbHz = (maxZ - minZ) * 0.5;

    const height = maxY - minY;
    // Skip huge terrain/sky meshes; skip tiny flat specks (flowers/pebbles) while keeping tall thin poles (streetlights, posts, signs)
    if (aabbHx > 45 && aabbHz > 45) return;
    if (aabbHx < 0.04 && aabbHz < 0.04) return;
    if (aabbHx < 0.22 && aabbHz < 0.22 && height < 0.65) return;

    // Never place a collider inside a player spawn / start-box exclusion zone
    for (let i = 0; i < exclusions.length; i += 1) {
      const ex = exclusions[i];
      const dx = cx - ex.x;
      const dz = cz - ex.z;
      if (dx * dx + dz * dz < ex.radius * ex.radius) return;
    }

    const localSurfaceY = surfaceYAt(cx, cz);
    // Flat ground markings / curbs / pads / finish tiles -> drivable
    if (maxY <= localSurfaceY + 0.35) return;
    // Overhead arch beams, bridge roofs, tunnel ceilings -> drivable underneath, index for camera ceiling clearance BEFORE isOnRoad!
    if (minY >= localSurfaceY + 2.35) {
      if (minY < localSurfaceY + 20.0) {
        const e = localMat.elements;
        const scaleX = Math.hypot(e[0], e[2]);
        const scaleZ = Math.hypot(e[8], e[10]);
        const cos = scaleX > 0.001 ? e[0] / scaleX : 1;
        const sin = scaleX > 0.001 ? e[2] / scaleX : 0;
        const hx = scaleX > 0.001 ? Math.max(lx * scaleX, 0.3) : aabbHx;
        const hz = scaleZ > 0.001 ? Math.max(lz * scaleZ, 0.3) : aabbHz;
        insertCollider(ceilingGrid, {
          x: cx,
          z: cz,
          hx,
          hz,
          cos,
          sin,
          minY,
          maxY,
          isCircle: false,
        });
      }
      return;
    }
    if (ceilingOnly) return;

    // Never allow any stray/tilted ground collider to intrude onto the drivable road surface!
    if (isOnRoad) {
      if (
        isOnRoad(cx, cz, 0.25) ||
        isOnRoad(cx - aabbHx * 0.85, cz, 0.15) ||
        isOnRoad(cx + aabbHx * 0.85, cz, 0.15) ||
        isOnRoad(cx, cz - aabbHz * 0.85, 0.15) ||
        isOnRoad(cx, cz + aabbHz * 0.85, 0.15)
      ) {
        return;
      }
    }

    const e = localMat.elements;
    const tilted = Math.abs(e[1]) > 0.45 || Math.abs(e[9]) > 0.45;
    const scaleX = Math.hypot(e[0], e[2]);
    const scaleZ = Math.hypot(e[8], e[10]);

    const gType = geom.type;
    const isRoundType =
      gType === 'CylinderGeometry' ||
      gType === 'ConeGeometry' ||
      gType === 'SphereGeometry' ||
      gType === 'DodecahedronGeometry' ||
      gType === 'IcosahedronGeometry';

    if (!tilted && scaleX > 0.001 && scaleZ > 0.001) {
      const hx = lx * scaleX;
      const hz = lz * scaleZ;
      if (isRoundType && Math.abs(hx - hz) < 0.28 * Math.max(hx, hz)) {
        const radius = Math.max(0.22, Math.max(hx, hz) * 0.84);
        insertCollider(grid, {
          x: cx,
          z: cz,
          hx: radius,
          hz: 0,
          cos: 1,
          sin: 0,
          minY,
          maxY,
          isCircle: true,
        });
        return;
      }
      const cos = e[0] / scaleX;
      const sin = e[2] / scaleX;
      insertCollider(grid, {
        x: cx,
        z: cz,
        hx: Math.max(hx, 0.22),
        hz: Math.max(hz, 0.22),
        cos,
        sin,
        minY,
        maxY,
        isCircle: false,
      });
      return;
    }

    insertCollider(grid, {
      x: cx,
      z: cz,
      hx: aabbHx,
      hz: aabbHz,
      cos: 1,
      sin: 0,
      minY,
      maxY,
      isCircle: false,
    });
  };

  environment.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    const isCameraCeiling = Boolean(mesh.userData.cameraCeiling);
    if (!isCameraCeiling && hasNoCollisionFlag(mesh, environment)) return;
    if (isNonSolidMaterial(mesh.material as THREE.Material | THREE.Material[])) return;

    const geom = mesh.geometry;
    if (!geom) return;
    // Overhead half-torus arch spans (their supporting pillars are separate CylinderGeometry meshes)
    if (geom.type === 'TorusGeometry') {
      const params = (geom as THREE.TorusGeometry).parameters as { arc?: number } | undefined;
      if (params && params.arc !== undefined && params.arc < Math.PI * 1.9) return;
    }

    if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
      const inst = mesh as THREE.InstancedMesh;
      const relBase = _instMat.multiplyMatrices(envInverse, inst.matrixWorld);
      const baseClone = relBase.clone();
      for (let i = 0; i < inst.count; i += 1) {
        inst.getMatrixAt(i, _instMat);
        _combinedMat.multiplyMatrices(baseClone, _instMat);
        tryAdd(_combinedMat, geom, isCameraCeiling);
      }
    } else {
      _combinedMat.multiplyMatrices(envInverse, mesh.matrixWorld);
      tryAdd(_combinedMat, geom, isCameraCeiling);
    }
  });

  environment.userData.colliderGrid = grid;
  environment.userData.ceilingGrid = ceilingGrid;
  return grid;
}

const _seen = new Set<StaticCollider>();

export function resolveCircleAgainstGrid(
  grid: ColliderGrid,
  px: number,
  pz: number,
  carBottomY: number,
  carTopY: number,
  radius: number,
): { pushX: number; pushZ: number; hit: boolean } {
  const minCx = Math.floor((px - radius - 2) / grid.cellSize);
  const maxCx = Math.floor((px + radius + 2) / grid.cellSize);
  const minCz = Math.floor((pz - radius - 2) / grid.cellSize);
  const maxCz = Math.floor((pz + radius + 2) / grid.cellSize);

  let totalPushX = 0;
  let totalPushZ = 0;
  let hit = false;
  _seen.clear();

  for (let cx = minCx; cx <= maxCx; cx += 1) {
    for (let cz = minCz; cz <= maxCz; cz += 1) {
      const list = grid.cells.get(cellHash(cx, cz));
      if (!list) continue;
      for (let i = 0; i < list.length; i += 1) {
        const col = list[i];
        if (_seen.has(col)) continue;
        _seen.add(col);
        if (carTopY <= col.minY || carBottomY >= col.maxY) continue;

        const curX = px + totalPushX;
        const curZ = pz + totalPushZ;
        const dx = curX - col.x;
        const dz = curZ - col.z;

        if (col.isCircle) {
          const minDist = col.hx + radius;
          const distSq = dx * dx + dz * dz;
          if (distSq >= minDist * minDist) continue;
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = minDist - dist;
            totalPushX += (dx / dist) * overlap;
            totalPushZ += (dz / dist) * overlap;
          } else {
            totalPushX += minDist;
          }
          hit = true;
        } else {
          // Project circle center into OBB local space
          const lx = dx * col.cos + dz * col.sin;
          const lz = -dx * col.sin + dz * col.cos;
          const clampedX = Math.max(-col.hx, Math.min(col.hx, lx));
          const clampedZ = Math.max(-col.hz, Math.min(col.hz, lz));
          const diffX = lx - clampedX;
          const diffZ = lz - clampedZ;
          const distSq = diffX * diffX + diffZ * diffZ;
          if (distSq >= radius * radius) continue;

          let pushLx = 0;
          let pushLz = 0;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            pushLx = (diffX / dist) * overlap;
            pushLz = (diffZ / dist) * overlap;
          } else {
            // Center is inside the OBB: push out along nearest edge
            const penX = col.hx - Math.abs(lx) + radius;
            const penZ = col.hz - Math.abs(lz) + radius;
            if (penX < penZ) pushLx = lx >= 0 ? penX : -penX;
            else pushLz = lz >= 0 ? penZ : -penZ;
          }
          totalPushX += pushLx * col.cos - pushLz * col.sin;
          totalPushZ += pushLx * col.sin + pushLz * col.cos;
          hit = true;
        }
      }
    }
  }

  return { pushX: totalPushX, pushZ: totalPushZ, hit };
}
