import * as THREE from 'three';
import { type RaceCar, yAxis } from './types';

export interface ActiveMissile {
  mesh: THREE.Group;
  heading: number;
  speed: number;
  life: number;
  target: RaceCar | null;
  fromAi?: boolean;
}

export interface ExplosionParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  baseScale: number;
  life: number;
  maxLife: number;
}

const EXPLOSION_COLORS = [0xff4d26, 0xff9e2c, 0xffe066, 0x555555];

// Shared immutable geometries & materials eliminate per-shot GPU buffer allocation churn.
let sharedMissileBodyGeo: THREE.CylinderGeometry | null = null;
let sharedMissileTipGeo: THREE.ConeGeometry | null = null;
let sharedMissileFlameGeo: THREE.ConeGeometry | null = null;
let sharedMissileBodyMat: THREE.MeshStandardMaterial | null = null;
let sharedMissileTipMat: THREE.MeshStandardMaterial | null = null;
let sharedMissileFlameMat: THREE.MeshBasicMaterial | null = null;
let sharedExplosionGeo: THREE.DodecahedronGeometry | null = null;

function ensureMissileAssets() {
  if (!sharedMissileBodyGeo) {
    sharedMissileBodyGeo = new THREE.CylinderGeometry(0.22, 0.22, 1.8, 8);
    sharedMissileTipGeo = new THREE.ConeGeometry(0.24, 0.65, 8);
    sharedMissileFlameGeo = new THREE.ConeGeometry(0.22, 0.9, 6);
    sharedMissileBodyMat = new THREE.MeshStandardMaterial({
      color: 0xff3b24,
      emissive: 0xff2200,
      emissiveIntensity: 1.8,
    });
    sharedMissileBodyMat.userData.sharedMaterial = true;
    sharedMissileTipMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffd166,
      emissiveIntensity: 1.4,
    });
    sharedMissileTipMat.userData.sharedMaterial = true;
    sharedMissileFlameMat = new THREE.MeshBasicMaterial({ color: 0xffb830 });
    sharedMissileFlameMat.userData.sharedMaterial = true;
  }
}

function getSharedExplosionGeo() {
  if (!sharedExplosionGeo) {
    sharedExplosionGeo = new THREE.DodecahedronGeometry(1, 0);
  }
  return sharedExplosionGeo;
}

const _missileFwd = new THREE.Vector3();

export function createMissileEntity(
  scene: THREE.Scene,
  origin: THREE.Vector3,
  heading: number,
  speed: number,
  target: RaceCar | null,
  fromAi = false,
): ActiveMissile {
  ensureMissileAssets();
  const missileGroup = new THREE.Group();
  const body = new THREE.Mesh(sharedMissileBodyGeo!, sharedMissileBodyMat!);
  body.rotation.x = Math.PI / 2;

  const tip = new THREE.Mesh(sharedMissileTipGeo!, sharedMissileTipMat!);
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -1.2;

  const flame = new THREE.Mesh(sharedMissileFlameGeo!, sharedMissileFlameMat!);
  flame.rotation.x = Math.PI / 2;
  flame.position.z = 1.3;

  missileGroup.add(body, tip, flame);

  _missileFwd.set(0, 0, -1).applyAxisAngle(yAxis, heading);
  missileGroup.position.copy(origin).addScaledVector(_missileFwd, 2.8);
  missileGroup.position.y += 0.95;
  missileGroup.rotation.y = heading;
  scene.add(missileGroup);

  return {
    mesh: missileGroup,
    heading,
    speed,
    life: 2.6,
    target,
    fromAi,
  };
}

export function disposeMissileMesh(scene: THREE.Scene, mesh: THREE.Group) {
  // Geometries and materials are shared across missiles; only detach from the scene graph.
  scene.remove(mesh);
}

export function spawnExplosionParticles(
  scene: THREE.Scene,
  origin: THREE.Vector3,
  out: ExplosionParticle[],
) {
  const geo = getSharedExplosionGeo();
  for (let i = 0; i < 16; i += 1) {
    const col = EXPLOSION_COLORS[i % EXPLOSION_COLORS.length];
    const size = i % 4 === 3 ? 0.55 : 0.35 + Math.random() * 0.45;
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95 }),
    );
    mesh.scale.setScalar(size);
    mesh.position.copy(origin);
    mesh.position.y += 0.8 + Math.random() * 0.6;
    scene.add(mesh);
    const angle = Math.random() * Math.PI * 2;
    const speed = 6 + Math.random() * 14;
    out.push({
      mesh,
      vel: new THREE.Vector3(Math.cos(angle) * speed, 8 + Math.random() * 16, Math.sin(angle) * speed),
      baseScale: size,
      life: 0,
      maxLife: 0.65 + Math.random() * 0.45,
    });
  }
}

export function stepExplosionParticles(
  scene: THREE.Scene,
  particles: ExplosionParticle[],
  dt: number,
) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
      particles.splice(i, 1);
      continue;
    }
    p.vel.y -= 26 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const t = p.life / p.maxLife;
    p.mesh.scale.setScalar(p.baseScale * (1 + t * 1.6));
    (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - t);
  }
}

export function clearCombatEntitiesFromScene(
  scene: THREE.Scene,
  missiles: ActiveMissile[],
  particles: ExplosionParticle[],
) {
  for (const m of missiles) {
    disposeMissileMesh(scene, m.mesh);
  }
  missiles.length = 0;
  for (const p of particles) {
    scene.remove(p.mesh);
    (p.mesh.material as THREE.Material).dispose();
  }
  particles.length = 0;
}
