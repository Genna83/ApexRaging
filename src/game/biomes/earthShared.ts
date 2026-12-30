import * as THREE from 'three';
import { roadElevation, roadPoint, terrainHeight } from '../road';
import { ROAD_HALF_WIDTH } from '../types';

export interface EarthBiomeAnimated {
  spinZ?: { obj: THREE.Object3D; speed: number }[];
  spinY?: { obj: THREE.Object3D; speed: number }[];
  rockX?: { obj: THREE.Object3D; amp: number; speed: number; phase: number }[];
  smokePlumes?: { meshes: THREE.Mesh[]; phase: number; height: number }[];
  orbiters?: {
    obj: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }[];
  shuttles?: {
    obj: THREE.Object3D;
    cx: number;
    cy: number;
    cz: number;
    spanX: number;
    speed: number;
    phase: number;
    angleY: number;
  }[];
  balloons?: {
    obj: THREE.Object3D;
    baseY: number;
    phase: number;
  }[];
  beacons?: THREE.MeshBasicMaterial[];
  fires?: THREE.Mesh[];
  tumbleweeds?: {
    obj: THREE.Object3D;
    z: number;
    laneSpan: number;
    speed: number;
    phase: number;
    scale: number;
  }[];
  shimmerWater?: THREE.Mesh;
  desertDust?: {
    points: THREE.Points;
    positions: Float32Array;
    velocities: Float32Array;
  };
  breakables?: {
    obj: THREE.Object3D;
    basePos: THREE.Vector3;
    baseRotY: number;
    hit: boolean;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    rz: number;
    timer: number;
  }[];
}

export function setInst(
  mesh: THREE.InstancedMesh,
  index: number,
  pos: THREE.Vector3,
  rot: THREE.Euler,
  scl: THREE.Vector3,
  dummy: THREE.Object3D,
) {
  dummy.position.copy(pos);
  dummy.rotation.copy(rot);
  dummy.scale.copy(scl);
  dummy.updateMatrix();
  mesh.setMatrixAt(index, dummy.matrix);
}

// ============================================================================
// 1. BOSCO (FOREST 4.0 — DENSE MIXED WOODLAND & GOLDEN GOD RAYS)

const _earthLocalPlayer = new THREE.Vector3();

export function updateEarthBiomeAnimations(
  environment: THREE.Group,
  worldTime: number,
  dt: number,
  playerPos?: THREE.Vector3,
) {
  const anim = environment.userData.earthAnim as EarthBiomeAnimated | undefined;
  if (!anim) return;

  const localPlayer = playerPos
    ? _earthLocalPlayer.copy(playerPos).sub(environment.position)
    : null;

  anim.spinZ?.forEach((s) => {
    s.obj.rotation.z += dt * s.speed;
  });
  anim.spinY?.forEach((s) => {
    s.obj.rotation.y += dt * s.speed;
  });
  anim.rockX?.forEach((r) => {
    r.obj.rotation.x = Math.sin(worldTime * r.speed + r.phase) * r.amp;
  });
  anim.smokePlumes?.forEach((sp) => {
    for (let i = 0; i < sp.meshes.length; i += 1) {
      const c = (worldTime * 0.45 + sp.phase + i * 0.25) % 1;
      const m = sp.meshes[i];
      m.position.set(2.6 + c * 2.5, 9.8 + c * sp.height, -1.6 + Math.sin(worldTime + i) * 0.6);
      m.scale.setScalar(0.55 + c * 1.35);
    }
  });
  anim.orbiters?.forEach((o) => {
    const a = worldTime * o.speed + o.phase;
    const vx = -Math.sin(a) * o.rx;
    const vz = Math.cos(a) * o.rz;
    o.obj.position.set(o.cx + Math.cos(a) * o.rx, o.cy + Math.sin(a * 2) * 1.2, o.cz + Math.sin(a) * o.rz);
    // Forward is -Z => atan2(-vx, -vz) flies nose-first!
    o.obj.rotation.y = Math.atan2(-vx, -vz);
  });
  anim.shuttles?.forEach((sh) => {
    const t = Math.sin(worldTime * sh.speed + sh.phase) * sh.spanX;
    const cos = Math.cos(sh.angleY);
    const sin = Math.sin(sh.angleY);
    sh.obj.position.set(sh.cx + cos * t, sh.cy, sh.cz - sin * t);
    sh.obj.rotation.y = sh.angleY;
  });
  anim.balloons?.forEach((b) => {
    b.obj.position.y = b.baseY + Math.sin(worldTime * 0.7 + b.phase) * 3.2;
    b.obj.rotation.y += dt * 0.15;
  });
  if (anim.beacons && anim.beacons.length > 0) {
    const on = Math.sin(worldTime * 4.2) > 0.15;
    anim.beacons.forEach((m) => m.color.setHex(on ? 0xff2b2b : 0x450a0a));
  }
  anim.fires?.forEach((f, idx) => {
    const s = 0.85 + Math.sin(worldTime * 14 + idx * 2) * 0.22;
    f.scale.set(s, 0.8 + Math.cos(worldTime * 18 + idx) * 0.3, s);
  });
  if (anim.shimmerWater) {
    anim.shimmerWater.position.y = -1.2 + Math.sin(worldTime * 2.1) * 0.08;
    const ws = 1 + Math.sin(worldTime * 1.6) * 0.012;
    anim.shimmerWater.scale.set(ws, 1, ws);
  }
  anim.tumbleweeds?.forEach((tw) => {
    const cycle = ((worldTime * tw.speed + tw.phase) % 2) - 1;
    const lane = cycle * tw.laneSpan;
    const pt = roadPoint(tw.z, lane, 1);
    const groundY = Math.abs(lane) <= ROAD_HALF_WIDTH + 0.8 ? roadElevation(tw.z, 1) : terrainHeight(pt.x, pt.z);
    const bounce = Math.abs(Math.sin(worldTime * 6.5 + tw.phase)) * 0.55 * tw.scale;
    tw.obj.position.set(pt.x, groundY + 1.08 * tw.scale + bounce, pt.z);
    tw.obj.rotation.z -= dt * 4.2;
    tw.obj.rotation.x += dt * 1.9;
  });
  if (anim.desertDust && localPlayer) {
    const { points, positions, velocities } = anim.desertDust;
    const tSamples = environment.userData.tunnelSamples as THREE.Vector3[] | undefined;
    let inTunnel = false;
    if (tSamples) {
      for (let t = 0; t < tSamples.length; t += 1) {
        const ts = tSamples[t];
        const dx = localPlayer.x - ts.x;
        const dz = localPlayer.z - ts.z;
        if (dx * dx + dz * dz < 18 * 18 && Math.abs(localPlayer.y - ts.y) < 12) {
          inTunnel = true;
          break;
        }
      }
    }
    const dustMat = points.material as THREE.PointsMaterial;
    const targetOp = inTunnel ? 0 : 0.46;
    dustMat.opacity = THREE.MathUtils.lerp(dustMat.opacity, targetOp, Math.min(1, dt * 6));
    points.visible = dustMat.opacity > 0.01;
    if (!points.visible) {
      // Skip updating particle buffer while hidden inside the pyramid
    } else {
      const posAttr = points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const count = positions.length / 3;
      const cx = localPlayer.x;
      const cy = localPlayer.y;
      const cz = localPlayer.z;
      for (let i = 0; i < count; i += 1) {
        const ix = i * 3;
        let px = positions[ix] + velocities[ix] * dt;
        let py = positions[ix + 1] + velocities[ix + 1] * dt;
        let pz = positions[ix + 2] + velocities[ix + 2] * dt;
        if (px - cx > 45) px -= 90;
        if (px - cx < -45) px += 90;
        if (pz - cz > 45) pz -= 90;
        if (pz - cz < -45) pz += 90;
        if (py - cy > 15) py = cy + 0.5;
        if (py - cy < 0.2) py = cy + 14;
        positions[ix] = px;
        positions[ix + 1] = py;
        positions[ix + 2] = pz;
      }
      posAttr.needsUpdate = true;
    }
  }
  if (anim.breakables) {
    for (let i = 0; i < anim.breakables.length; i += 1) {
      const br = anim.breakables[i];
      if (!br.hit) {
        if (localPlayer) {
          const dx = localPlayer.x - br.obj.position.x;
          const dz = localPlayer.z - br.obj.position.z;
          const dy = Math.abs(localPlayer.y - br.obj.position.y);
          if (dx * dx + dz * dz < 4.8 && dy < 3.0) {
            br.hit = true;
            br.timer = 0;
            const len = Math.max(0.2, Math.hypot(dx, dz));
            br.vx = (-dx / len) * 14 + (Math.random() - 0.5) * 6;
            br.vy = 9.5 + Math.random() * 4.5;
            br.vz = (-dz / len) * 14 + (Math.random() - 0.5) * 6;
            br.rx = (Math.random() - 0.5) * 14;
            br.rz = (Math.random() - 0.5) * 14;
          }
        }
      } else {
        br.timer += dt;
        br.vy -= 24 * dt;
        br.obj.position.x += br.vx * dt;
        br.obj.position.y += br.vy * dt;
        br.obj.position.z += br.vz * dt;
        br.obj.rotation.x += br.rx * dt;
        br.obj.rotation.z += br.rz * dt;
        if (br.obj.position.y < br.basePos.y - 2) {
          br.obj.visible = false;
        }
        if (br.timer > 6.0) {
          br.hit = false;
          br.obj.visible = true;
          br.obj.position.copy(br.basePos);
          br.obj.rotation.set(0, br.baseRotY, 0);
        }
      }
    }
  }
}
