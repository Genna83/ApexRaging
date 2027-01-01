import * as THREE from 'three';
import { type CircuitData, circuitPointAt } from './circuits';

export const VR_LASER_TARGET_COUNT = 30;
export const VR_LASER_POINTS_PER_TARGET = 10;
export const VR_LASER_MAX_RANGE = 140;
const TARGET_HIT_RADIUS = 1.9;
const START_LINE_OFFSET_METERS = 35;

export interface VrLaserPistolRig {
  group: THREE.Group;
  body: THREE.Group;
  aimLine: THREE.Line;
  aimDot: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  muzzleLocalOffset: THREE.Vector3;
  dispose: () => void;
}

export interface VrLaserShotResult {
  hit: boolean;
  pointsAwarded: number;
  hitCount: number;
  totalCount: number;
  score: number;
  hitPoint: THREE.Vector3;
}

interface TargetEntry {
  id: number;
  group: THREE.Group;
  outerRing: THREE.Mesh;
  core: THREE.Mesh;
  baseY: number;
  phase: number;
  hit: boolean;
  worldCenter: THREE.Vector3;
}

interface LaserBolt {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface HitSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

/**
 * Builds a sleek 3D sci-fi laser pistol mesh for the VR controller,
 * complete with glowing energy core, holographic sight, aiming laser, and muzzle flash.
 */
export function createLaserPistolRig(): VrLaserPistolRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x161d24,
    roughness: 0.65,
    metalness: 0.35,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x263442,
    roughness: 0.35,
    metalness: 0.75,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x5ce1e6,
    emissive: 0x19a8b8,
    emissiveIntensity: 1.4,
    roughness: 0.25,
    metalness: 0.4,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0x00f5d4,
  });
  const muzzleMat = new THREE.MeshBasicMaterial({
    color: 0xff5a36,
  });

  // Ergonomic angled grip
  const gripGeo = new THREE.BoxGeometry(0.032, 0.105, 0.044);
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.set(0, -0.048, 0.022);
  grip.rotation.x = 0.28;
  body.add(grip);

  // Trigger guard
  const guardGeo = new THREE.BoxGeometry(0.016, 0.028, 0.042);
  const guard = new THREE.Mesh(guardGeo, frameMat);
  guard.position.set(0, -0.018, -0.016);
  body.add(guard);

  // Main upper receiver
  const receiverGeo = new THREE.BoxGeometry(0.038, 0.044, 0.185);
  const receiver = new THREE.Mesh(receiverGeo, frameMat);
  receiver.position.set(0, 0.016, -0.042);
  body.add(receiver);

  // Glowing side energy core strips
  const stripGeo = new THREE.BoxGeometry(0.042, 0.012, 0.11);
  const strip = new THREE.Mesh(stripGeo, coreMat);
  strip.position.set(0, 0.018, -0.042);
  body.add(strip);

  // Forward barrel shroud
  const barrelGeo = new THREE.CylinderGeometry(0.013, 0.017, 0.125, 12);
  barrelGeo.rotateX(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, frameMat);
  barrel.position.set(0, 0.02, -0.17);
  body.add(barrel);

  // Muzzle emitter ring
  const muzzleRingGeo = new THREE.TorusGeometry(0.016, 0.004, 8, 16);
  const muzzleRing = new THREE.Mesh(muzzleRingGeo, muzzleMat);
  muzzleRing.position.set(0, 0.02, -0.232);
  body.add(muzzleRing);

  // Top holographic sight frame & glowing reticle ring
  const sightBaseGeo = new THREE.BoxGeometry(0.026, 0.014, 0.038);
  const sightBase = new THREE.Mesh(sightBaseGeo, gripMat);
  sightBase.position.set(0, 0.043, -0.02);
  body.add(sightBase);

  const sightRingGeo = new THREE.TorusGeometry(0.014, 0.0025, 8, 18);
  const sightRing = new THREE.Mesh(sightRingGeo, accentMat);
  sightRing.position.set(0, 0.058, -0.02);
  body.add(sightRing);

  const muzzleLocalOffset = new THREE.Vector3(0, 0.02, -0.235);

  // Muzzle flash sphere (shown briefly on shot)
  const flashGeo = new THREE.SphereGeometry(0.036, 10, 10);
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0x5ce1e6,
    transparent: true,
    opacity: 0.9,
  });
  const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlash.position.copy(muzzleLocalOffset);
  muzzleFlash.visible = false;
  body.add(muzzleFlash);

  // Subtle aiming laser sight extending from the muzzle
  const aimGeo = new THREE.BufferGeometry().setFromPoints([
    muzzleLocalOffset.clone(),
    new THREE.Vector3(muzzleLocalOffset.x, muzzleLocalOffset.y, muzzleLocalOffset.z - 65),
  ]);
  const aimMat = new THREE.LineBasicMaterial({
    color: 0x00f5d4,
    transparent: true,
    opacity: 0.45,
    depthTest: true,
  });
  const aimLine = new THREE.Line(aimGeo, aimMat);
  aimLine.renderOrder = 15;
  body.add(aimLine);

  // Aiming dot when locked onto a target
  const dotGeo = new THREE.SphereGeometry(0.08, 10, 10);
  const dotMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    depthTest: false,
  });
  const aimDot = new THREE.Mesh(dotGeo, dotMat);
  aimDot.renderOrder = 16;
  aimDot.visible = false;
  body.add(aimDot);

  const dispose = () => {
    const meshes = [grip, guard, receiver, strip, barrel, muzzleRing, sightBase, sightRing, muzzleFlash, aimDot];
    for (const m of meshes) m.geometry.dispose();
    aimGeo.dispose();
    gripMat.dispose();
    frameMat.dispose();
    accentMat.dispose();
    coreMat.dispose();
    muzzleMat.dispose();
    flashMat.dispose();
    aimMat.dispose();
    dotMat.dispose();
  };

  return {
    group,
    body,
    aimLine,
    aimDot,
    muzzleFlash,
    muzzleLocalOffset,
    dispose,
  };
}

/**
 * Manages the 30 VR-only Time Attack laser targets along the active circuit,
 * plus laser bolts and hit particle bursts.
 */
export class VrLaserTargetSystem {
  private readonly root = new THREE.Group();
  private targets: TargetEntry[] = [];
  private bolts: LaserBolt[] = [];
  private sparks: HitSpark[] = [];

  private score = 0;
  private hitCount = 0;
  private elapsed = 0;

  // Shared geometries & materials for targets, bolts, and sparks
  private readonly outerRingGeo = new THREE.TorusGeometry(1.18, 0.14, 10, 24);
  private readonly midRingGeo = new THREE.TorusGeometry(0.72, 0.09, 8, 20);
  private readonly coreGeo = new THREE.SphereGeometry(0.36, 12, 12);
  private readonly pylonGeo = new THREE.CylinderGeometry(0.07, 0.1, 1.0, 8);
  private readonly boltGeo = new THREE.CylinderGeometry(0.045, 0.045, 1, 8);
  private readonly sparkGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);

  private readonly outerRingMat = new THREE.MeshBasicMaterial({ color: 0xff4733 });
  private readonly midRingMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
  private readonly pylonMat = new THREE.MeshStandardMaterial({
    color: 0x2a3946,
    roughness: 0.5,
    metalness: 0.7,
  });

  private readonly tempVec = new THREE.Vector3();
  private readonly tempToTarget = new THREE.Vector3();
  private readonly tempClosest = new THREE.Vector3();
  private readonly tempUp = new THREE.Vector3(0, 1, 0);

  constructor(scene: THREE.Scene) {
    this.boltGeo.rotateX(Math.PI / 2);
    scene.add(this.root);
  }

  public getScore(): number {
    return this.score;
  }

  public getHitCount(): number {
    return this.hitCount;
  }

  public getTotalCount(): number {
    return this.targets.length;
  }

  public hasTargets(): boolean {
    return this.targets.length > 0;
  }

  /**
   * Spawns 30 targets evenly distributed along the entire circuit.
   */
  public spawnForCircuit(circuit: CircuitData) {
    this.clearTargetsOnly();
    this.score = 0;
    this.hitCount = 0;

    // Alternating lateral/overhead pattern so targets frame the road without blocking driving lanes
    const lanePattern = [-10.5, 10.5, -8.5, 0, 8.5, -11.5, 11.5, 0, -9.5, 9.5];
    const heightPattern = [2.6, 3.2, 4.0, 5.6, 2.8, 3.6, 2.4, 6.0, 3.4, 4.2];
    const usableLen = Math.max(200, circuit.totalLength - 80);

    for (let i = 0; i < VR_LASER_TARGET_COUNT; i += 1) {
      const frac = (i + 0.5) / VR_LASER_TARGET_COUNT;
      const s = (START_LINE_OFFSET_METERS + 45 + frac * usableLen) % circuit.totalLength;
      const lane = lanePattern[i % lanePattern.length];
      const height = heightPattern[i % heightPattern.length];
      const pt = circuitPointAt(circuit, s, lane);

      const group = new THREE.Group();
      const baseY = pt.pos.y + height;
      group.position.set(pt.pos.x, baseY, pt.pos.z);
      group.rotation.y = pt.heading;

      const outerRing = new THREE.Mesh(this.outerRingGeo, this.outerRingMat);
      group.add(outerRing);

      const midRing = new THREE.Mesh(this.midRingGeo, this.midRingMat);
      group.add(midRing);

      const core = new THREE.Mesh(this.coreGeo, this.coreMat);
      group.add(core);

      // Add subtle support pylon for side targets (overhead targets float as drones)
      if (Math.abs(lane) > 1) {
        const pylon = new THREE.Mesh(this.pylonGeo, this.pylonMat);
        pylon.scale.y = Math.max(1, height - 0.9);
        pylon.position.y = -height * 0.5 - 0.45;
        group.add(pylon);
      }

      this.root.add(group);
      this.targets.push({
        id: i,
        group,
        outerRing,
        core,
        baseY,
        phase: i * 0.65,
        hit: false,
        worldCenter: new THREE.Vector3(pt.pos.x, baseY, pt.pos.z),
      });
    }
  }

  public resetTargets() {
    this.score = 0;
    this.hitCount = 0;
    for (const t of this.targets) {
      t.hit = false;
      t.group.visible = true;
    }
  }

  public clear() {
    this.clearTargetsOnly();
    this.clearEffects();
    this.score = 0;
    this.hitCount = 0;
  }

  private clearTargetsOnly() {
    for (const t of this.targets) {
      this.root.remove(t.group);
    }
    this.targets = [];
  }

  private clearEffects() {
    for (const b of this.bolts) {
      this.root.remove(b.mesh);
      (b.mesh.material as THREE.Material).dispose();
    }
    this.bolts = [];
    for (const s of this.sparks) {
      this.root.remove(s.mesh);
      (s.mesh.material as THREE.Material).dispose();
    }
    this.sparks = [];
  }

  public update(dt: number) {
    this.elapsed += dt;

    for (let i = 0; i < this.targets.length; i += 1) {
      const t = this.targets[i];
      if (t.hit) continue;
      const bob = Math.sin(this.elapsed * 2.6 + t.phase) * 0.28;
      t.group.position.y = t.baseY + bob;
      t.worldCenter.y = t.baseY + bob;
      t.outerRing.rotation.z = this.elapsed * 1.4 + t.phase;
      const pulse = 1 + Math.sin(this.elapsed * 5 + t.phase) * 0.12;
      t.core.scale.setScalar(pulse);
    }

    for (let i = this.bolts.length - 1; i >= 0; i -= 1) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.root.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bolts.splice(i, 1);
      } else {
        const mat = b.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, b.life / b.maxLife);
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
      const s = this.sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.root.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      } else {
        s.mesh.position.addScaledVector(s.vel, dt);
        s.vel.y -= 14 * dt;
        s.mesh.rotation.x += dt * 8;
        s.mesh.rotation.y += dt * 6;
        const alpha = Math.max(0, s.life / s.maxLife);
        s.mesh.scale.setScalar(0.4 + alpha * 0.8);
        (s.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
      }
    }
  }

  /**
   * Checks if the aiming ray currently intersects any unhit target.
   */
  public findAimTarget(origin: THREE.Vector3, dir: THREE.Vector3): { target: TargetEntry; distance: number; point: THREE.Vector3 } | null {
    let bestTarget: TargetEntry | null = null;
    let bestDist = VR_LASER_MAX_RANGE;
    const hitRadiusSq = TARGET_HIT_RADIUS * TARGET_HIT_RADIUS;

    for (let i = 0; i < this.targets.length; i += 1) {
      const t = this.targets[i];
      if (t.hit) continue;
      this.tempToTarget.subVectors(t.worldCenter, origin);
      const proj = this.tempToTarget.dot(dir);
      if (proj < 0.5 || proj > bestDist) continue;
      this.tempClosest.copy(origin).addScaledVector(dir, proj);
      const perpSq = this.tempClosest.distanceToSquared(t.worldCenter);
      if (perpSq <= hitRadiusSq) {
        bestDist = proj;
        bestTarget = t;
      }
    }

    if (!bestTarget) return null;
    return {
      target: bestTarget,
      distance: bestDist,
      point: origin.clone().addScaledVector(dir, bestDist),
    };
  }

  public fireShot(origin: THREE.Vector3, dir: THREE.Vector3): VrLaserShotResult {
    const aim = this.findAimTarget(origin, dir);
    const hitPoint = aim ? aim.point : origin.clone().addScaledVector(dir, VR_LASER_MAX_RANGE);
    this.spawnBolt(origin, hitPoint, aim ? 0xffd166 : 0x00f5d4);

    if (aim) {
      aim.target.hit = true;
      aim.target.group.visible = false;
      this.hitCount += 1;
      this.score += VR_LASER_POINTS_PER_TARGET;
      this.spawnHitBurst(aim.target.worldCenter);
      return {
        hit: true,
        pointsAwarded: VR_LASER_POINTS_PER_TARGET,
        hitCount: this.hitCount,
        totalCount: this.targets.length,
        score: this.score,
        hitPoint,
      };
    }

    return {
      hit: false,
      pointsAwarded: 0,
      hitCount: this.hitCount,
      totalCount: this.targets.length,
      score: this.score,
      hitPoint,
    };
  }

  private spawnBolt(from: THREE.Vector3, to: THREE.Vector3, colorHex: number) {
    const dist = Math.max(0.5, from.distanceTo(to));
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.boltGeo, mat);
    mesh.scale.set(1, 1, dist);
    this.tempVec.addVectors(from, to).multiplyScalar(0.5);
    mesh.position.copy(this.tempVec);
    mesh.lookAt(to);
    this.root.add(mesh);
    this.bolts.push({ mesh, life: 0.16, maxLife: 0.16 });
  }

  private spawnHitBurst(center: THREE.Vector3) {
    const colors = [0xffd166, 0x00f5d4, 0xff4733, 0xffffff];
    for (let i = 0; i < 14; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      mesh.position.copy(center);
      const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 5 + Math.random() * 9;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        2 + Math.random() * 7,
        Math.sin(angle) * speed,
      ).addScaledVector(this.tempUp, 1.5);
      this.root.add(mesh);
      this.sparks.push({ mesh, vel, life: 0.55, maxLife: 0.55 });
    }
  }

  public dispose() {
    this.clear();
    this.outerRingGeo.dispose();
    this.midRingGeo.dispose();
    this.coreGeo.dispose();
    this.pylonGeo.dispose();
    this.boltGeo.dispose();
    this.sparkGeo.dispose();
    this.outerRingMat.dispose();
    this.midRingMat.dispose();
    this.coreMat.dispose();
    this.pylonMat.dispose();
  }
}
