import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FixedTimestepAccumulator } from '../src/game/fixedStep.ts';
import { QualityMonitor } from '../src/game/qualityMonitor.ts';
import {
  buildEnvironmentColliders,
  type ColliderGrid,
  findCameraClearFraction,
  resolveCircleAgainstGrid,
} from '../src/game/colliders.ts';
import { circuitPointAt, getCircuit, projectOntoCircuit } from '../src/game/circuits.ts';
import { distanceToSegment, wrapAround } from '../src/game/geometry.ts';
import {
  computeRaceGaps,
  computeRacePosition,
  computeRaceStandings,
  computeVehicleGear,
  formatRaceTime,
} from '../src/game/raceTelemetry.ts';
import { getNextBiomeIndex, lerpAngle, LEVELS } from '../src/game/types.ts';
import {
  VR_LASER_POINTS_PER_TARGET,
  VR_LASER_TARGET_COUNT,
  VrLaserTargetSystem,
} from '../src/game/vrLaserTargets.ts';
import { validateRunRecord } from '../src/lib/supabase.ts';

test('FixedTimestepAccumulator runs equivalent physics time at 30Hz, 60Hz, and 120Hz', () => {
  const simulate = (frameDt: number, totalSeconds: number) => {
    const acc = new FixedTimestepAccumulator(60, 4);
    let simulated = 0;
    const frames = Math.round(totalSeconds / frameDt);
    for (let i = 0; i < frames; i += 1) {
      acc.advance(frameDt, (dt) => {
        simulated += dt;
      });
    }
    return simulated;
  };

  const sim60 = simulate(1 / 60, 2);
  const sim120 = simulate(1 / 120, 2);
  const sim30 = simulate(1 / 30, 2);

  assert.ok(Math.abs(sim60 - 2) < 0.02);
  assert.ok(Math.abs(sim120 - 2) < 0.02);
  assert.ok(Math.abs(sim30 - 2) < 0.04);
});

test('FixedTimestepAccumulator clamps huge frame spikes and resets cleanly', () => {
  const acc = new FixedTimestepAccumulator(60, 4);
  let steps = 0;
  acc.advance(5.0, () => {
    steps += 1;
  });
  assert.equal(steps, 4);
  acc.reset();
  assert.equal(acc.alpha, 0);
});

test('QualityMonitor downgrades on sustained <45 FPS and recovers on sustained >=55 FPS', () => {
  const monitor = new QualityMonitor();
  assert.equal(monitor.currentTier, 'high');

  // 3 windows of 0.5s at ~30 FPS -> downgrade to low
  let transition: string | null = null;
  for (let i = 0; i < 60; i += 1) {
    const res = monitor.sample(1 / 30, true);
    if (res) transition = res;
  }
  assert.equal(transition, 'low');
  assert.equal(monitor.currentTier, 'low');

  // 16 windows of 0.5s at 60 FPS -> recover to high
  transition = null;
  for (let i = 0; i < 520; i += 1) {
    const res = monitor.sample(1 / 60, true);
    if (res) transition = res;
  }
  assert.equal(transition, 'high');
  assert.equal(monitor.currentTier, 'high');
});

test('ColliderGrid resolves circle and OBB overlaps and detects camera obstruction', () => {
  const grid: ColliderGrid = { cellSize: 16, cells: new Map() };
  const key = (0 + 512) * 1024 + (0 + 512);
  grid.cells.set(key, [
    {
      x: 5,
      z: 5,
      hx: 2,
      hz: 2,
      cos: 1,
      sin: 0,
      minY: 0,
      maxY: 6,
      isCircle: true,
    },
    {
      x: 12,
      z: 5,
      hx: 1.5,
      hz: 2.5,
      cos: Math.cos(Math.PI / 4),
      sin: Math.sin(Math.PI / 4),
      minY: 0,
      maxY: 5,
      isCircle: false,
    },
  ]);

  const hit = resolveCircleAgainstGrid(grid, 6.5, 5, 0.2, 2.0, 1.5);
  assert.equal(hit.hit, true);
  assert.ok(hit.pushX > 0.5);

  const obbHit = resolveCircleAgainstGrid(grid, 11.2, 5.2, 0.2, 2.0, 1.2);
  assert.equal(obbHit.hit, true);

  // Above maxY should not collide
  const highMiss = resolveCircleAgainstGrid(grid, 6.5, 5, 8.0, 10.0, 1.5);
  assert.equal(highMiss.hit, false);

  // Camera spring-arm ray passing through the collider should shorten fraction < 1
  const env = new THREE.Group();
  env.userData.colliderGrid = grid;
  const frac = findCameraClearFraction(
    [env],
    new THREE.Vector3(0, 2, 5),
    new THREE.Vector3(10, 2, 5),
    0.5,
  );
  assert.ok(frac < 0.9, `Expected camera obstruction fraction < 0.9, got ${frac}`);
});

test('buildEnvironmentColliders skips noMerge unless forceCollision is set', () => {
  const env = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();

  const animatedBox = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 2), mat);
  animatedBox.position.set(20, 1.5, 0);
  animatedBox.userData.noMerge = true;

  const forcedStaticBox = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 2), mat);
  forcedStaticBox.position.set(-20, 1.5, 0);
  forcedStaticBox.userData.noMerge = true;
  forcedStaticBox.userData.forceCollision = true;

  env.add(animatedBox, forcedStaticBox);
  const grid = buildEnvironmentColliders(env, () => 0);

  assert.equal(resolveCircleAgainstGrid(grid, 20, 0, 0.2, 2.0, 1.0).hit, false);
  assert.equal(resolveCircleAgainstGrid(grid, -20, 0, 0.2, 2.0, 1.0).hit, true);
});

test('Geometry helpers distanceToSegment, wrapAround, and lerpAngle work as expected', () => {
  assert.equal(distanceToSegment(5, 3, 0, 0, 10, 0), 3);
  assert.equal(distanceToSegment(-4, 0, 0, 0, 10, 0), 4);
  assert.equal(wrapAround(12, 0, 10), 2);
  assert.equal(wrapAround(-8, 0, 10), 2);

  // Shortest-path wrap across ±π must not spin through 0
  const mid = lerpAngle(Math.PI - 0.05, -Math.PI + 0.05, 0.5);
  assert.ok(Math.abs(Math.abs(mid) - Math.PI) < 0.02, `Expected angle near ±π, got ${mid}`);
});

test('getNextBiomeIndex handles wrapping, Moon->Mars rule, and time_attack', () => {
  assert.equal(getNextBiomeIndex(0, 'left'), 1);
  assert.equal(getNextBiomeIndex(0, 'right'), 2);
  assert.equal(getNextBiomeIndex(LEVELS.length - 1, 'left'), 0);
  // Moon (index 6) right fork must never skip Mars (index 7)
  assert.equal(getNextBiomeIndex(6, 'left'), 7);
  assert.equal(getNextBiomeIndex(6, 'right'), 7);
  assert.equal(getNextBiomeIndex(3, 'right', 'time_attack'), 3);
});

test('Circuits build cleanly, Amazonia has 3D overpass, and projection round-trips', () => {
  for (let i = 0; i < LEVELS.length; i += 1) {
    const c = getCircuit(i);
    assert.ok(c.totalLength > 500, `Circuit ${i} too short: ${c.totalLength}`);
    assert.ok(c.samples.length >= 440);
    if (i === 5) assert.equal(c.hasOverpass, true);
  }
  const spa = getCircuit(0);
  const sampleS = spa.totalLength * 0.42;
  const pt = circuitPointAt(spa, sampleS, 2.5);
  const proj = projectOntoCircuit(spa, pt.pos.x, pt.pos.z, sampleS - 10);
  assert.ok(Math.abs(proj.distance - 2.5) < 0.4, `Unexpected lateral distance: ${proj.distance}`);
  assert.ok(Math.abs(proj.s - sampleS) < 4.0, `Unexpected projected s: ${proj.s} vs ${sampleS}`);
});

test('Race telemetry computes gear, time format, position, gaps, and standings accurately', () => {
  assert.equal(formatRaceTime(65.432), '01:05.432');
  assert.equal(computeVehicleGear(-2, 180, 3), 'R');
  assert.equal(computeVehicleGear(0.1, 180, 3), 'N');
  assert.equal(computeVehicleGear(58, 220, 5), '8');

  const pos = computeRacePosition({
    playerLap: 2,
    playerS: 400,
    totalLength: 1000,
    aiCount: 3,
    aiLaps: [2, 1, 1],
    aiS: [100, 600, 200],
    aiFinishTimeMs: [null, null, 85000],
  });
  // AI 0 is ahead (lap 2, s=100 => prog 2100 vs player 1400), AI 1 is ahead (1600), AI 2 already finished
  assert.equal(pos, 4);

  const gaps = computeRaceGaps({
    playerLap: 2,
    playerS: 400,
    playerSpeedMps: 40,
    totalLength: 1000,
    aiCount: 2,
    aiLaps: [1, 1],
    aiS: [520, 280],
  });
  assert.equal(gaps.gapAhead, '+3.0s');
  assert.equal(gaps.gapBehind, '-3.0s');

  const standings = computeRaceStandings({
    totalLength: 1000,
    raceTotalLaps: 3,
    elapsedRunMs: 92000,
    carModelIndex: 5,
    playerFinished: true,
    playerLap: 3,
    playerS: 0,
    playerBestLapMs: 29500,
    aiCount: 2,
    aiLaps: [3, 2],
    aiS: [0, 800],
    aiBestLapMs: [29000, 31000],
    aiFinishTimeMs: [90000, null],
  });
  assert.equal(standings[0].isPlayer, false);
  assert.equal(standings[0].points, 25);
  assert.equal(standings[1].isPlayer, true);
  assert.equal(standings[1].position, 2);
  assert.equal(standings[1].gapMs, 2000);
  assert.equal(standings[1].points, 18);
  assert.equal(standings[2].position, 3);
  assert.ok(standings[2].gapMs > 2000);
});

test('validateRunRecord rejects implausible or cheated times and accepts valid records', () => {
  assert.equal(
    validateRunRecord({ runKey: 'r1', bestTimeMs: 1200, totalTimeMs: 1200, lapsCompleted: 1, maxLevel: 1 }).valid,
    false,
  );
  // Reject totalTimeMs = 0 race leaderboard cheat
  assert.equal(
    validateRunRecord({ runKey: 'r-zero', bestTimeMs: 25000, totalTimeMs: 0, lapsCompleted: 3, maxLevel: 1 }).valid,
    false,
  );
  // Reject totalTimeMs < bestTimeMs
  assert.equal(
    validateRunRecord({ runKey: 'r-less', bestTimeMs: 30000, totalTimeMs: 20000, lapsCompleted: 3, maxLevel: 1 }).valid,
    false,
  );
  assert.equal(
    validateRunRecord({ runKey: '', bestTimeMs: 42000, totalTimeMs: 42000, lapsCompleted: 1, maxLevel: 1 }).valid,
    false,
  );
  assert.equal(
    validateRunRecord({ runKey: 'r2', bestTimeMs: 42000, totalTimeMs: 126000, lapsCompleted: 3, maxLevel: 9 }).valid,
    false,
  );
  assert.equal(
    validateRunRecord({ runKey: 'r3', bestTimeMs: 42000, totalTimeMs: 126000, lapsCompleted: 3, maxLevel: 4 }).valid,
    true,
  );
});

test('VrLaserTargetSystem spawns 30 targets along circuit and awards 10 points per hit', () => {
  const scene = new THREE.Scene();
  const sys = new VrLaserTargetSystem(scene);
  const circuit = getCircuit(0);
  sys.spawnForCircuit(circuit);

  assert.equal(sys.getTotalCount(), VR_LASER_TARGET_COUNT);
  assert.equal(VR_LASER_TARGET_COUNT, 30);
  assert.equal(VR_LASER_POINTS_PER_TARGET, 10);
  assert.equal(sys.getScore(), 0);
  assert.equal(sys.getHitCount(), 0);

  // Locate the first target by sampling along the expected first target s
  const startOffset = 35;
  const usableLen = Math.max(200, circuit.totalLength - 80);
  const firstS = (startOffset + 45 + (0.5 / 30) * usableLen) % circuit.totalLength;
  const pt = circuitPointAt(circuit, firstS, -10.5);
  const origin = new THREE.Vector3(pt.pos.x, pt.pos.y + 2.6, pt.pos.z + 12);
  const dir = new THREE.Vector3(0, 0, -1).normalize();

  const shot1 = sys.fireShot(origin, dir);
  assert.equal(shot1.hit, true);
  assert.equal(shot1.pointsAwarded, 10);
  assert.equal(shot1.score, 10);
  assert.equal(shot1.hitCount, 1);

  // Shooting the same spot again should miss since the target is already destroyed
  const shot2 = sys.fireShot(origin, dir);
  assert.equal(shot2.hit, false);
  assert.equal(shot2.score, 10);

  sys.resetTargets();
  assert.equal(sys.getScore(), 0);
  assert.equal(sys.getHitCount(), 0);
  const shotAfterReset = sys.fireShot(origin, dir);
  assert.equal(shotAfterReset.hit, true);
  assert.equal(shotAfterReset.score, 10);

  sys.dispose();
});
