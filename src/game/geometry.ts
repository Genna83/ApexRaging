import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clamp, type RaceCar } from './types';

const boxMaterialCache = new Map<string, THREE.Material>();

export function addBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  color: number,
  options: {
    metalness?: number;
    roughness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    basic?: boolean;
    opacity?: number;
    map?: THREE.Texture;
    bumpMap?: THREE.Texture;
    bumpScale?: number;
    tintMap?: boolean;
    clearcoat?: number;
    clearcoatRoughness?: number;
  } = {},
) {
  const materialParameters = {
    color: options.map && !options.tintMap ? 0xffffff : color,
    map: options.map ?? null,
    bumpMap: options.bumpMap ?? null,
    bumpScale: options.bumpScale ?? 0,
    metalness: options.metalness ?? 0.15,
    roughness: options.roughness ?? 0.65,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    transparent: options.opacity !== undefined,
    opacity: options.opacity ?? 1,
  };
  const materialKey = [
    color,
    options.basic ? 1 : 0,
    options.metalness ?? 0.15,
    options.roughness ?? 0.65,
    options.emissive ?? 0,
    options.emissiveIntensity ?? 0,
    options.opacity ?? 1,
    options.opacity !== undefined ? 1 : 0,
    options.map?.uuid ?? '',
    options.bumpMap?.uuid ?? '',
    options.bumpScale ?? 0,
    options.tintMap ? 1 : 0,
    options.clearcoat ?? '',
    options.clearcoatRoughness ?? '',
  ].join('|');
  let material = boxMaterialCache.get(materialKey);
  if (!material) {
    material = options.basic
      ? new THREE.MeshBasicMaterial({ color, transparent: options.opacity !== undefined, opacity: options.opacity ?? 1 })
      : options.clearcoat !== undefined
        ? new THREE.MeshPhysicalMaterial({
            ...materialParameters,
            clearcoat: options.clearcoat,
            clearcoatRoughness: options.clearcoatRoughness ?? 0.1,
          })
        : new THREE.MeshStandardMaterial(materialParameters);
    material.userData.sharedMaterial = true;
    boxMaterialCache.set(materialKey, material);
  }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

export function addRoundedBox(
  parent: THREE.Object3D,
  size: [number, number, number],
  position: [number, number, number],
  material: THREE.Material,
  radius = 0.08,
  segments = 6,
) {
  const safeRadius = Math.min(radius, Math.min(...size) * 0.45);
  const detailSegments = parent.userData.lowDetail ? Math.max(1, Math.ceil(segments / 3)) : segments;
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(size[0], size[1], size[2], detailSegments, safeRadius),
    material,
  );
  mesh.position.set(...position);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export type StaticMergeGroup = {
  material: THREE.Material;
  meshes: THREE.Mesh[];
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  frustumCulled: boolean;
};

export function mergeStaticMeshes(
  root: THREE.Object3D,
  excludedRoots: ReadonlySet<THREE.Object3D> = new Set(),
) {
  root.updateWorldMatrix(true, true);
  const rootInverse = root.matrixWorld.clone().invert();
  const groups = new Map<string, StaticMergeGroup>();

  const isExcluded = (object: THREE.Object3D) => {
    let current: THREE.Object3D | null = object;
    while (current && current !== root) {
      if (excludedRoots.has(current)) return true;
      current = current.parent;
    }
    return false;
  };
  const hasHiddenAncestor = (object: THREE.Object3D) => {
    let current = object.parent;
    while (current && current !== root) {
      if (!current.visible) return true;
      current = current.parent;
    }
    return false;
  };

  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (
      !mesh.isMesh ||
      (mesh as THREE.InstancedMesh).isInstancedMesh ||
      (mesh as THREE.SkinnedMesh).isSkinnedMesh ||
      mesh.userData.noMerge ||
      mesh.userData.isLandscapeSky ||
      isExcluded(mesh) ||
      !mesh.visible ||
      hasHiddenAncestor(mesh)
    ) return;

    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (
      !material ||
      Array.isArray(material) ||
      material.transparent ||
      material.opacity < 1 ||
      material.depthWrite === false
    ) return;

    const geometry = mesh.geometry;
    if (!geometry || Object.keys(geometry.morphAttributes).length > 0) return;
    const attributes = Object.keys(geometry.attributes)
      .sort()
      .map((name) => {
        const attribute = geometry.attributes[name];
        return `${name}:${attribute.itemSize}:${attribute.normalized ? 1 : 0}:${attribute.array.constructor.name}`;
      })
      .join(',');
    const key = [
      material.uuid,
      mesh.castShadow ? 1 : 0,
      mesh.receiveShadow ? 1 : 0,
      mesh.renderOrder,
      mesh.frustumCulled ? 1 : 0,
      geometry.index ? 'indexed' : 'non-indexed',
      attributes,
    ].join('|');
    const group = groups.get(key);
    if (group) group.meshes.push(mesh);
    else {
      groups.set(key, {
        material,
        meshes: [mesh],
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder,
        frustumCulled: mesh.frustumCulled,
      });
    }
  });

  groups.forEach((group) => {
    if (group.meshes.length < 2) return;
    const geometries = group.meshes.map((mesh) => {
      const geometry = mesh.geometry.clone();
      const relativeMatrix = new THREE.Matrix4().multiplyMatrices(rootInverse, mesh.matrixWorld);
      geometry.applyMatrix4(relativeMatrix);
      return geometry;
    });
    const mergedGeometry = mergeGeometries(geometries, false);
    geometries.forEach((geometry) => geometry.dispose());
    if (!mergedGeometry) return;
    mergedGeometry.computeBoundingSphere();

    const merged = new THREE.Mesh(mergedGeometry, group.material);
    merged.castShadow = group.castShadow;
    merged.receiveShadow = group.receiveShadow;
    merged.renderOrder = group.renderOrder;
    merged.frustumCulled = group.frustumCulled;
    merged.userData.mergedSourceGeometries = group.meshes.map((mesh) => mesh.geometry);
    group.meshes.forEach((mesh) => mesh.parent?.remove(mesh));
    root.add(merged);
  });
}

export function disposeObjectResources(
  object: THREE.Object3D,
  disposedGeometries: Set<THREE.BufferGeometry>,
  disposedMaterials: Set<THREE.Material>,
) {
  const mesh = object as THREE.Mesh;
  if (mesh.geometry && !disposedGeometries.has(mesh.geometry)) {
    mesh.geometry.dispose();
    disposedGeometries.add(mesh.geometry);
  }
  const sourceGeometries = mesh.userData.mergedSourceGeometries as THREE.BufferGeometry[] | undefined;
  sourceGeometries?.forEach((geometry) => {
    if (disposedGeometries.has(geometry)) return;
    geometry.dispose();
    disposedGeometries.add(geometry);
  });

  const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
  const materials = Array.isArray(material) ? material : material ? [material] : [];
  materials.forEach((item) => {
    if (disposedMaterials.has(item) || item.userData.sharedMaterial) return;
    Object.values(item).forEach((value) => {
      if (value instanceof THREE.Texture && !value.userData.sharedTexture) {
        value.dispose();
      }
    });
    item.dispose();
    disposedMaterials.add(item);
  });
}

export function disposeCar(car: RaceCar) {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  car.group.traverse((object) => disposeObjectResources(object, disposedGeometries, disposedMaterials));
}

export function distanceToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax;
  const dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t = lengthSq > 0 ? clamp(((px - ax) * dx + (pz - az) * dz) / lengthSq, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

export function wrapAround(value: number, center: number, range: number) {
  const half = range / 2;
  if (value < center - half) return value + range;
  if (value > center + half) return value - range;
  return value;
}

export function createGhostCar(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0x5ce1e6,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xbef8ff,
    wireframe: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const bodyGeo = new THREE.BoxGeometry(2.0, 0.6, 4.5);
  const body = new THREE.Mesh(bodyGeo, mat);
  body.position.set(0, 0.65, 0);
  const bodyWire = new THREE.Mesh(bodyGeo, wireMat);
  bodyWire.position.copy(body.position);
  const cabinGeo = new THREE.BoxGeometry(1.5, 0.55, 1.8);
  const cabin = new THREE.Mesh(cabinGeo, mat);
  cabin.position.set(0, 1.2, 0.25);
  group.add(body, bodyWire, cabin);
  group.visible = false;
  return group;
}
