import * as THREE from 'three';
import { PowerUpType, RoadHazardType } from './types';

export function makeRoadHazard(type: RoadHazardType) {
  const group = new THREE.Group();
  if (type === 'ramp') {
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0x2a3440,
      metalness: 0.45,
      roughness: 0.5,
    });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x5ce1e6,
      emissive: 0x26b4bd,
      emissiveIntensity: 2.0,
      roughness: 0.25,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 5.4), rampMat);
    deck.position.set(0, 0.45, 0);
    deck.rotation.x = 0.16;
    deck.receiveShadow = true;
    deck.castShadow = true;
    group.add(deck);
    for (const x of [-1.65, 1.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 5.2), stripeMat);
      rail.position.set(x, 0.58, 0);
      rail.rotation.x = 0.16;
      group.add(rail);
    }
    for (const z of [-1.5, 0, 1.5]) {
      const chevron = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 0.24), stripeMat);
      chevron.position.set(0, 0.57 - z * 0.16, z);
      chevron.rotation.x = 0.16;
      group.add(chevron);
    }
    return group;
  }

  let geometry: THREE.BufferGeometry;
  if (type === 'oil' || type === 'ice') {
    const shape = new THREE.Shape();
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      const radius = 1 + Math.sin(i * (type === 'ice' ? 1.7 : 2.3)) * 0.16;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    geometry = new THREE.ShapeGeometry(shape);
  } else {
    geometry = new THREE.CircleGeometry(1, 40);
  }
  geometry.rotateX(-Math.PI / 2);
  const material = type === 'puddle'
    ? new THREE.MeshPhysicalMaterial({
        color: 0x5b9fc4,
        transparent: true,
        opacity: 0.58,
        roughness: 0.12,
        metalness: 0.15,
        clearcoat: 1,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      })
    : type === 'ice'
      ? new THREE.MeshPhysicalMaterial({
          color: 0xb6f0ff,
          transparent: true,
          opacity: 0.72,
          roughness: 0.06,
          metalness: 0.2,
          clearcoat: 1,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x0a0d12,
          emissive: 0x2a1808,
          emissiveIntensity: 0.45,
          transparent: true,
          opacity: 0.96,
          roughness: 0.08,
          metalness: 0.65,
          clearcoat: 1,
          clearcoatRoughness: 0.06,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.055;
  mesh.scale.set(
    type === 'puddle' ? 2.05 : type === 'ice' ? 2.35 : 1.85,
    1,
    type === 'puddle' ? 1.25 : type === 'ice' ? 1.85 : 1.25,
  );
  group.add(mesh);
  if (type === 'oil') {
    const rimGeo = new THREE.RingGeometry(0.92, 1.08, 24);
    rimGeo.rotateX(-Math.PI / 2);
    const rim = new THREE.Mesh(
      rimGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffa726,
        transparent: true,
        opacity: 0.68,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    rim.position.y = 0.06;
    rim.scale.set(1.85, 1, 1.25);
    group.add(rim);

    const sheenGeo = new THREE.CircleGeometry(0.58, 20);
    sheenGeo.rotateX(-Math.PI / 2);
    const sheen = new THREE.Mesh(
      sheenGeo,
      new THREE.MeshBasicMaterial({
        color: 0xb366ff,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    sheen.position.set(-0.35, 0.063, 0.15);
    sheen.scale.set(1.35, 1, 0.72);
    group.add(sheen);
  }
  if (type === 'puddle' || type === 'ice') {
    const highlightGeometry = new THREE.CircleGeometry(0.55, 24);
    highlightGeometry.rotateX(-Math.PI / 2);
    const highlight = new THREE.Mesh(
      highlightGeometry,
      new THREE.MeshBasicMaterial({
        color: type === 'ice' ? 0xffffff : 0xe0f7ff,
        transparent: true,
        opacity: type === 'ice' ? 0.52 : 0.36,
        depthWrite: false,
      }),
    );
    highlight.position.set(-0.45, 0.062, 0.2);
    highlight.scale.set(1.4, 1, 0.6);
    group.add(highlight);
  }
  return group;
}

export function makeRoadPowerUp(type: PowerUpType) {
  const group = new THREE.Group();
  const palette =
    type === 'turbo'
      ? { primary: 0x00e5ff, secondary: 0xffd166 }
      : type === 'ghost'
        ? { primary: 0xc06cff, secondary: 0x7af8ff }
        : { primary: 0xff4d26, secondary: 0xffb830 };

  const padMat = new THREE.MeshBasicMaterial({
    color: palette.primary,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 24), padMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.08;
  group.add(pad);

  const coreGeo =
    type === 'turbo'
      ? new THREE.OctahedronGeometry(0.72, 0)
      : type === 'ghost'
        ? new THREE.IcosahedronGeometry(0.68, 0)
        : new THREE.ConeGeometry(0.55, 1.45, 8);
  const coreMat = new THREE.MeshStandardMaterial({
    color: palette.primary,
    emissive: palette.primary,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.45,
    transparent: type === 'ghost',
    opacity: type === 'ghost' ? 0.82 : 1,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = 1.25;
  if (type === 'missile') core.rotation.x = -Math.PI / 4;
  group.add(core);

  const ringMat = new THREE.MeshStandardMaterial({
    color: palette.secondary,
    emissive: palette.secondary,
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.075, 8, 24), ringMat);
  ring.position.y = 1.25;
  group.add(ring);

  return { group, core, ring };
}
