import * as THREE from 'three';
import { RoadHazardType } from './types';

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
      emissiveIntensity: 1.5,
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
      : new THREE.MeshStandardMaterial({
          color: 0x11151b,
          transparent: true,
          opacity: 0.9,
          roughness: 0.22,
          metalness: 0.55,
          depthWrite: false,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = 0.055;
  mesh.scale.set(
    type === 'puddle' ? 2.05 : type === 'ice' ? 2.35 : 1.65,
    1,
    type === 'puddle' ? 1.25 : type === 'ice' ? 1.85 : 1.1,
  );
  group.add(mesh);
  if (type === 'puddle' || type === 'ice') {
    const highlightGeometry = new THREE.CircleGeometry(0.55, 24);
    highlightGeometry.rotateX(-Math.PI / 2);
    const highlight = new THREE.Mesh(
      highlightGeometry,
      new THREE.MeshBasicMaterial({
        color: type === 'ice' ? 0xffffff : 0xd5f3ff,
        transparent: true,
        opacity: type === 'ice' ? 0.38 : 0.24,
        depthWrite: false,
      }),
    );
    highlight.position.set(-0.45, 0.062, 0.2);
    highlight.scale.set(1.4, 1, 0.6);
    group.add(highlight);
  }
  return group;
}
