import * as THREE from 'three';
import { addRoundedBox, mergeStaticMeshes } from './geometry';
import { getGlassTexture, getPbrMaterialSet, getRimTexture, getTireTexture, makeLiveryTexture } from './textures';
import { type CockpitDashboard, type RaceCar } from './types';

export function addWheel(
  parent: THREE.Object3D,
  x: number,
  z: number,
  wheels: THREE.Group[],
  wheelScale = 1,
  lowDetail = false,
  frontWheelPivots?: THREE.Group[],
) {
  const wheel = new THREE.Group();
  wheel.userData.lowDetail = lowDetail;
  const isFront = z < 0 && !!frontWheelPivots;
  const pivot = isFront ? new THREE.Group() : null;
  if (pivot) {
    pivot.position.set(x, 0.58 * wheelScale, z);
    pivot.userData.noMerge = true;
    wheel.position.set(0, 0, 0);
  } else {
    wheel.position.set(x, 0.58 * wheelScale, z);
  }
  wheel.scale.setScalar(wheelScale);
  const radialSegments = lowDetail ? 24 : 64;
  const tireSegments = lowDetail ? 6 : 16;
  const treadCount = lowDetail ? 12 : 36;
  const spokeCount = lowDetail ? 6 : 12;
  const cylinderSegments = lowDetail ? 16 : 64;
  const smallCylinderSegments = lowDetail ? 12 : 32;
  const lipRadialSegments = lowDetail ? 4 : 8;
  const lipTubularSegments = lowDetail ? 16 : 64;
  const tireMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: getTireTexture(),
    bumpMap: getTireTexture(),
    bumpScale: 0.06,
    roughness: 0.92,
  });
  const rimMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getRimTexture(),
    bumpMap: getRimTexture(),
    bumpScale: 0.02,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.6,
  });
  const brakeMaterial = new THREE.MeshStandardMaterial({ color: 0x3b424a, metalness: 0.85, roughness: 0.35 });
  const caliperMaterial = new THREE.MeshStandardMaterial({ color: 0xd94b2b, metalness: 0.45, roughness: 0.35 });
  const xAxis = new THREE.Vector3(1, 0, 0);
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3(1, 1, 1);

  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.15, tireSegments, radialSegments), tireMaterial);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  const tread = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.055, 0.12), tireMaterial, treadCount);
  for (let i = 0; i < treadCount; i += 1) {
    const angle = (i / treadCount) * Math.PI * 2;
    position.set(0, Math.cos(angle) * 0.56, Math.sin(angle) * 0.56);
    quaternion.setFromAxisAngle(xAxis, angle);
    matrix.compose(position, quaternion, scale);
    tread.setMatrixAt(i, matrix);
  }
  tread.instanceMatrix.needsUpdate = true;
  wheel.add(tread);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.4, cylinderSegments, 1, true), rimMaterial);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);
  const innerDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.36, cylinderSegments), brakeMaterial);
  innerDrum.rotation.z = Math.PI / 2;
  wheel.add(innerDrum);
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, lipRadialSegments, lipTubularSegments), rimMaterial);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = side * 0.21;
    wheel.add(lip);
  }

  const spokes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.27, 0.045), rimMaterial, spokeCount * 2);
  let spokeIndex = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < spokeCount; i += 1) {
      const angle = (i / spokeCount) * Math.PI * 2;
      position.set(side * 0.225, Math.cos(angle) * 0.15, Math.sin(angle) * 0.15);
      quaternion.setFromAxisAngle(xAxis, angle);
      matrix.compose(position, quaternion, scale);
      spokes.setMatrixAt(spokeIndex, matrix);
      spokeIndex += 1;
    }
  }
  spokes.instanceMatrix.needsUpdate = true;
  wheel.add(spokes);

  const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, cylinderSegments), brakeMaterial);
  brake.rotation.z = Math.PI / 2;
  wheel.add(brake);
  addRoundedBox(wheel, [0.08, 0.16, 0.12], [0.24, 0.18, 0], caliperMaterial, 0.02, 3);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.48, smallCylinderSegments), rimMaterial);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.5, smallCylinderSegments), brakeMaterial);
  cap.rotation.z = Math.PI / 2;
  wheel.add(cap);

  if (pivot && frontWheelPivots) {
    pivot.add(wheel);
    parent.add(pivot);
    frontWheelPivots.push(pivot);
  } else {
    parent.add(wheel);
  }
  wheels.push(wheel);
}

export function addDetailedLivery(
  parent: THREE.Object3D,
  color: number,
  raceNumber: number,
  width: number,
  roofY: number,
  hoodY: number,
  sideX: number,
  cabinLength: number,
) {
  const material = new THREE.MeshStandardMaterial({
    map: makeLiveryTexture(color, raceNumber),
    transparent: true,
    alphaTest: 0.05,
    roughness: 0.3,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const roofGeometry = new THREE.PlaneGeometry(width * 0.62, cabinLength * 0.62);
  roofGeometry.rotateX(-Math.PI / 2);
  const roof = new THREE.Mesh(roofGeometry, material);
  roof.position.set(0, roofY + 0.065, 0.25);
  parent.add(roof);

  const hoodGeometry = new THREE.PlaneGeometry(width * 0.52, 0.85);
  hoodGeometry.rotateX(-Math.PI / 2);
  const hood = new THREE.Mesh(hoodGeometry, material);
  hood.position.set(0, hoodY + 0.07, -1.35);
  parent.add(hood);

  for (const side of [-1, 1]) {
    const geometry = new THREE.PlaneGeometry(1.1, 0.42);
    geometry.rotateY(side * Math.PI / 2);
    const decal = new THREE.Mesh(geometry, material);
    decal.position.set(side * (sideX + 0.012), 0.78, 0.25);
    parent.add(decal);
  }
}

export function createCockpitInterior(
  parent: THREE.Group,
  options: {
    width: number;
    bodyY: number;
    cabinWidth: number;
    cabinHeight: number;
    cabinLength: number;
    roofY: number;
    modelIndex: number;
    isF1: boolean;
    isCabrio: boolean;
    dark: THREE.Material;
    carbon: THREE.Material;
    paint: THREE.Material;
    screen: THREE.Material;
  },
) {
  const {
    width,
    bodyY,
    cabinWidth,
    cabinLength,
    roofY,
    modelIndex,
    isF1,
    isCabrio,
    dark,
    carbon,
    paint,
    screen,
  } = options;
  // Ergonomic per-vehicle eye height & natural downward road gaze (Forza / GT / Assetto Corsa style):
  // SUV sits high & commanding; Sportiva sits taut & low; Utilitaria/Berlina sit upright & comfortable.
  const driverX = isF1 ? 0 : -0.34;
  const eyeHeights = [
    roofY + 0.36, // 0: Utilitaria (~1.90m)
    roofY + 0.34, // 1: Berlina (~1.93m)
    roofY + 0.44, // 2: SUV (~2.45m commanding high view)
    roofY + 0.34, // 3: Cabrio (~1.93m open-top)
    roofY + 0.34, // 4: Sportiva (~1.67m taut GT)
    1.82,         // 5: Monoposto GP (elevated F1 helmet/T-cam comfort)
  ];
  const defaultPitches = [
    -0.075, // 0: Utilitaria (-4.3°)
    -0.072, // 1: Berlina (-4.1°)
    -0.098, // 2: SUV (-5.6° looking comfortably down over the hood)
    -0.068, // 3: Cabrio (-3.9°)
    -0.056, // 4: Sportiva (-3.2° sleek forward sightline)
    -0.058, // 5: Monoposto GP (-3.3°)
  ];
  const idx = Math.max(0, Math.min(eyeHeights.length - 1, modelIndex));
  const eye = new THREE.Vector3(
    driverX,
    eyeHeights[idx],
    isF1 ? 0.04 : 0.14,
  );
  const defaultPitch = defaultPitches[idx];
  const dashboardY = eye.y - (isF1 ? 0.42 : 0.52);
  const wheelY = eye.y - (isF1 ? 0.46 : 0.55);
  const wheelZ = isF1 ? -0.52 : -0.62;
  const wheelRadius = isF1 ? 0.22 : 0.26;

  addRoundedBox(
    parent,
    [width * (isF1 ? 0.72 : 0.92), 0.16, 0.5],
    [0, dashboardY, -1.0],
    dark,
    0.05,
    5,
  );
  // Solid floor pan, lower firewall & cowl so the scrolling road never shows inside the cabin
  const floorY = bodyY - 0.12;
  const firewallHeight = Math.max(0.28, dashboardY - floorY + 0.08);
  addRoundedBox(
    parent,
    [width * (isF1 ? 0.76 : 0.94), 0.08, isF1 ? 2.7 : 2.5],
    [0, floorY, isF1 ? -0.35 : -0.15],
    carbon,
    0.03,
    4,
  );
  addRoundedBox(
    parent,
    [width * (isF1 ? 0.74 : 0.92), firewallHeight, 0.12],
    [0, floorY + firewallHeight * 0.5, -1.24],
    dark,
    0.03,
    4,
  );
  addRoundedBox(
    parent,
    [width * (isF1 ? 0.74 : 0.92), 0.12, 0.48],
    [0, dashboardY + 0.04, -1.26],
    dark,
    0.03,
    4,
  );
  // Left & right cockpit side sills / door panels
  for (const side of [-1, 1]) {
    addRoundedBox(
      parent,
      [0.08, isF1 ? 0.44 : 0.52, isF1 ? 2.4 : cabinLength + 0.55],
      [side * (width * (isF1 ? 0.37 : 0.46)), floorY + (isF1 ? 0.24 : 0.28), isF1 ? -0.25 : 0.05],
      dark,
      0.03,
      4,
    );
  }
  addRoundedBox(
    parent,
    [width * (isF1 ? 0.62 : 0.82), 0.07, isF1 ? 1.4 : 1.0],
    [0, bodyY + 0.16, isF1 ? -1.75 : -1.55],
    paint,
    0.04,
    5,
  );
  addRoundedBox(
    parent,
    [isF1 ? 0.42 : 0.5, 0.18, 0.04],
    [driverX, dashboardY + 0.16, -1.27],
    dark,
    0.02,
    4,
  );
  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 512;
  dashCanvas.height = 256;
  const dashContext = dashCanvas.getContext('2d')!;
  const dashTexture = new THREE.CanvasTexture(dashCanvas);
  dashTexture.colorSpace = THREE.SRGBColorSpace;
  dashTexture.anisotropy = 4;
  const dashMaterial = new THREE.MeshBasicMaterial({ map: dashTexture });
  const dashPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(isF1 ? 0.39 : 0.46, 0.16),
    dashMaterial,
  );
  dashPlane.position.set(driverX, dashboardY + 0.16, -1.248);
  dashPlane.userData.noMerge = true;
  parent.add(dashPlane);
  const dashboard: CockpitDashboard = {
    canvas: dashCanvas,
    context: dashContext,
    texture: dashTexture,
  };
  void screen;
  addRoundedBox(parent, [0.055, 0.055, 0.42], [driverX, wheelY, -0.86], dark, 0.02, 4);

  const steeringWheel = new THREE.Group();
  steeringWheel.userData.noMerge = true;
  steeringWheel.position.set(driverX, wheelY, wheelZ);
  steeringWheel.rotation.x = -0.14;

  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.82, metalness: 0.08 });
  const metalTrimMat = new THREE.MeshStandardMaterial({ color: 0xcfd8df, metalness: 0.82, roughness: 0.24 });
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xff3b2f,
    emissive: 0x7a120c,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });

  if (isF1) {
    // --- MONOPOSTO GP: Authentic F1 Butterfly / Rectangular Carbon Wheel ---
    addRoundedBox(steeringWheel, [0.3, 0.145, 0.032], [0, 0, 0], carbon, 0.014, 3);
    addRoundedBox(steeringWheel, [0.22, 0.042, 0.028], [0, 0.095, 0.002], carbon, 0.01, 3);
    addRoundedBox(steeringWheel, [0.22, 0.036, 0.028], [0, -0.095, 0.002], carbon, 0.01, 3);
    // Ergonomic sculpted side handles
    for (const side of [-1, 1] as const) {
      const gripCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.125, 0.095, 0),
        new THREE.Vector3(side * 0.195, 0.055, 0.006),
        new THREE.Vector3(side * 0.195, -0.055, 0.006),
        new THREE.Vector3(side * 0.125, -0.095, 0),
      ]);
      steeringWheel.add(new THREE.Mesh(new THREE.TubeGeometry(gripCurve, 12, 0.024, 8, false), gripMat));
      // Rear carbon paddle shifters
      addRoundedBox(steeringWheel, [0.055, 0.075, 0.012], [side * 0.145, 0.015, -0.035], metalTrimMat, 0.004, 2);
    }
    // 6 F1 shift-light LEDs across the top bridge
    const ledColors = [0x2ef27b, 0x2ef27b, 0xffc43d, 0xffc43d, 0xff3b2f, 0x38f2e8];
    for (let i = 0; i < 6; i += 1) {
      const ledMat = new THREE.MeshStandardMaterial({
        color: ledColors[i],
        emissive: ledColors[i],
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 5), ledMat);
      led.position.set(-0.075 + i * 0.03, 0.105, 0.018);
      steeringWheel.add(led);
    }
    // Colorful F1 rotary mode dials
    const dialCols = [0xff3b2f, 0xffd166, 0x38f2e8];
    for (let d = 0; d < 3; d += 1) {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.018, 0.018, 8),
        new THREE.MeshStandardMaterial({ color: dialCols[d], roughness: 0.35 }),
      );
      knob.rotation.x = Math.PI / 2;
      knob.position.set(-0.065 + d * 0.065, -0.038, 0.02);
      steeringWheel.add(knob);
    }
  } else if (modelIndex === 4) {
    // --- AUTO SPORTIVA: Flat-Bottom Carbon GT Racing Wheel with 12 o'clock Marker & Paddle Shifters ---
    const r = wheelRadius;
    const dPts: THREE.Vector3[] = [];
    const arcSamples = 20;
    for (let i = 0; i <= arcSamples; i += 1) {
      // Top 250-degree circular arc from -35 deg to +215 deg
      const ang = THREE.MathUtils.lerp(-Math.PI * 0.2, Math.PI * 1.2, i / arcSamples);
      dPts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, 0));
    }
    // Flat bottom horizontal bar
    dPts.push(new THREE.Vector3(-r * 0.52, -r * 0.78, 0));
    dPts.push(new THREE.Vector3(0, -r * 0.8, 0));
    dPts.push(new THREE.Vector3(r * 0.52, -r * 0.78, 0));
    const rimCurve = new THREE.CatmullRomCurve3(dPts, true);
    steeringWheel.add(new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 36, 0.028, 10, true), gripMat));

    // Bright red 12 o'clock racing center marker
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.032, 10), markerMat);
    marker.rotation.z = Math.PI / 2;
    marker.position.set(0, r, 0);
    steeringWheel.add(marker);

    // 3-spoke low-Y carbon layout (upper half 100% open to view dashboard!)
    for (const side of [-1, 1] as const) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(r * 0.72, 0.042, 0.024), carbon);
      spoke.position.set(side * r * 0.5, -0.028, -0.004);
      spoke.rotation.z = -side * 0.14;
      steeringWheel.add(spoke);
      // Brushed metal rear paddle shifters
      addRoundedBox(steeringWheel, [0.055, 0.09, 0.012], [side * r * 0.54, 0.045, -0.042], metalTrimMat, 0.004, 2);
      // Ergonomic 9-and-3 thumb grips
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 6), gripMat);
      thumb.scale.set(0.95, 1.45, 0.95);
      thumb.position.set(side * r * 0.97, 0.015, 0.004);
      steeringWheel.add(thumb);
    }
    // Lower split-V bottom spoke with metallic accent
    addRoundedBox(steeringWheel, [0.068, r * 0.58, 0.024], [0, -r * 0.48, -0.004], carbon, 0.008, 3);
    addRoundedBox(steeringWheel, [0.034, r * 0.4, 0.028], [0, -r * 0.5, -0.002], metalTrimMat, 0.006, 2);

    // Sculpted circular center hub with metallic bezel & painted emblem
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.078, 0.044, 16), carbon);
    hub.rotation.x = Math.PI / 2;
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.007, 8, 20), metalTrimMat);
    hubRing.position.z = 0.022;
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 12), paint);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.z = 0.022;
    steeringWheel.add(hub, hubRing, emblem);
  } else {
    // --- UTILITARIA / BERLINA / SUV / CABRIO: Modern Ergonomic 3-Spoke Wheel (open top half!) ---
    const r = wheelRadius;
    steeringWheel.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.028, 12, 36), gripMat));

    // Subtle 12 o'clock center marker on top of rim
    const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.026, 10), paint);
    marker.rotation.z = Math.PI / 2;
    marker.position.set(0, r, 0);
    steeringWheel.add(marker);

    // 2 slightly angled side spokes + 1 lower 6 o'clock spoke (NO upward bar!)
    for (const side of [-1, 1] as const) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(r * 0.72, 0.044, 0.026), dark);
      spoke.position.set(side * r * 0.5, -0.025, -0.004);
      spoke.rotation.z = -side * 0.14;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(r * 0.48, 0.014, 0.03), metalTrimMat);
      trim.position.set(side * r * 0.46, -0.022, -0.001);
      trim.rotation.z = -side * 0.14;
      // Ergonomic 9-and-3 thumb grips
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), gripMat);
      thumb.scale.set(0.95, 1.35, 0.95);
      thumb.position.set(side * r * 0.98, 0.02, 0.003);
      steeringWheel.add(spoke, trim, thumb);
    }
    // Lower 6 o'clock spoke with brushed aluminum insert
    addRoundedBox(steeringWheel, [0.064, r * 0.68, 0.026], [0, -r * 0.56, -0.004], dark, 0.008, 3);
    addRoundedBox(steeringWheel, [0.032, r * 0.48, 0.03], [0, -r * 0.56, -0.001], metalTrimMat, 0.005, 2);

    // Sculpted center airbag/horn hub with chrome ring & body-color badge
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.085, 0.048, 16), dark);
    hub.rotation.x = Math.PI / 2;
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.007, 8, 20), metalTrimMat);
    hubRing.position.z = 0.024;
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 12), paint);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.z = 0.024;
    steeringWheel.add(hub, hubRing, emblem);
  }
  parent.add(steeringWheel);

  if (isF1) {
    addRoundedBox(parent, [0.5, 0.65, 0.16], [0, eye.y - 0.35, 0.72], carbon, 0.06, 5);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 8, 32, Math.PI), dark);
    halo.position.set(driverX, eye.y - 0.08, -0.48);
    parent.add(halo);
    for (const side of [-1, 1]) {
      addRoundedBox(
        parent,
        [0.045, eye.y - dashboardY, 0.045],
        [driverX + side * 0.48, (eye.y + dashboardY) / 2, -0.48],
        dark,
        0.01,
        3,
      );
    }
  } else {
    for (const x of [driverX, 0.45]) {
      addRoundedBox(parent, [0.46, 0.72, 0.16], [x, eye.y - 0.35, 0.82], carbon, 0.06, 5);
      addRoundedBox(parent, [0.46, 0.14, 0.55], [x, eye.y - 0.68, 0.42], carbon, 0.05, 5);
    }
    addRoundedBox(parent, [0.22, 0.18, 0.75], [0, eye.y - 0.72, 0.35], dark, 0.04, 5);

    const cockpitRoofY = Math.max(roofY + 0.42, eye.y + 0.58);
    const frameTop = isCabrio ? eye.y + 0.56 : cockpitRoofY - 0.05;
    const frameBottom = dashboardY + 0.1;
    const frameZ = -0.82;
    for (const side of [-1, 1]) {
      addRoundedBox(
        parent,
        [0.065, frameTop - frameBottom, 0.08],
        [side * (cabinWidth * 0.54), (frameTop + frameBottom) / 2, frameZ],
        dark,
        0.02,
        4,
      );
    }
    addRoundedBox(parent, [cabinWidth * 1.08, 0.065, 0.08], [0, frameTop, frameZ], dark, 0.02, 4);
    if (!isCabrio) {
      addRoundedBox(parent, [cabinWidth * 1.08, 0.06, cabinLength], [0, cockpitRoofY, 0.25], paint, 0.03, 5);
    }
  }

  return { eye, defaultPitch, steeringWheel, dashboard, dashPlane };
}

const aiCarMaterialCache = new Map<string, THREE.Material>();

function getAiCarMaterial(key: string, create: () => THREE.Material) {
  let material = aiCarMaterialCache.get(key);
  if (!material) {
    material = create();
    material.userData.sharedMaterial = true;
    aiCarMaterialCache.set(key, material);
  }
  return material;
}

export function createLowDetailCar(color: number, modelIndex: number): RaceCar {
  const group = new THREE.Group();
  const exterior = new THREE.Group();
  const cockpit = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  group.add(exterior, cockpit);
  cockpit.visible = false;
  exterior.userData.lowDetail = true;

  const isF1 = modelIndex === 5;
  const isSUV = modelIndex === 2;
  const isSport = modelIndex === 4;
  const width = isF1 ? 1.05 : isSUV ? 2.05 : isSport ? 2.15 : modelIndex === 0 ? 1.75 : 1.95;
  const length = isF1 ? 5.2 : isSUV ? 4.7 : modelIndex === 0 ? 3.8 : isSport ? 4.6 : 4.45;
  const bodyY = isSUV ? 0.68 : isSport || isF1 ? 0.48 : 0.56;
  const cabinWidth = width * 0.8;
  const cabinHeight = isSUV ? 1.0 : isSport ? 0.52 : modelIndex === 0 ? 0.65 : 0.7;
  const cabinLength = isSUV ? 2.35 : isSport ? 1.55 : modelIndex === 0 ? 1.65 : 2.0;
  const roofY = bodyY + 0.25 + cabinHeight + 0.08;
  const wheelX = isF1 ? 1.35 : width / 2 + 0.08;
  const wheelZ = isF1 ? 1.65 : length * 0.32;
  const wheelScale = isF1 ? 1.15 : isSUV ? 1.05 : modelIndex === 0 ? 0.82 : isSport ? 1.02 : 0.92;

  const aiPaintPbr = getPbrMaterialSet('carpaint', 2, 2);
  const aiCarbonPbr = getPbrMaterialSet('carbon', 3, 3);
  const paint = getAiCarMaterial(`paint:${color}`, () => new THREE.MeshPhysicalMaterial({
    color,
    map: aiPaintPbr.map,
    normalMap: aiPaintPbr.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: aiPaintPbr.roughnessMap,
    metalness: 0.45,
    roughness: 0.24,
    clearcoat: 0.92,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.2,
  }));
  const dark = getAiCarMaterial('ai:dark', () => new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: aiCarbonPbr.map,
    normalMap: aiCarbonPbr.normalMap,
    roughnessMap: aiCarbonPbr.roughnessMap,
    metalness: 0.35,
    roughness: 0.38,
    clearcoat: 0.65,
  }));
  const headlight = getAiCarMaterial('ai:headlight', () => new THREE.MeshStandardMaterial({
    color: 0xfff2b2,
    emissive: 0xffe6a0,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  }));
  const taillight = getAiCarMaterial('ai:taillight', () => new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff1808,
    emissiveIntensity: 2.0,
    roughness: 0.22,
  }));
  const tire = getAiCarMaterial('ai:tire', () => new THREE.MeshStandardMaterial({
    color: 0x111418,
    roughness: 0.92,
  }));

  addRoundedBox(exterior, [width, 0.42, length], [0, bodyY, 0], paint, 0.1, 2);
  addRoundedBox(exterior, [width * 0.86, 0.12, length * 0.28], [0, bodyY + 0.25, -length * 0.32], paint, 0.05, 2);
  addRoundedBox(exterior, [width * 0.86, 0.12, length * 0.2], [0, bodyY + 0.25, length * 0.36], paint, 0.05, 2);
  addRoundedBox(exterior, [cabinWidth, cabinHeight, cabinLength], [0, bodyY + 0.25 + cabinHeight / 2, 0.25], dark, 0.08, 2);
  addRoundedBox(exterior, [cabinWidth + 0.08, 0.08, cabinLength * 0.92], [0, roofY, 0.25], paint, 0.03, 2);
  addRoundedBox(exterior, [width + 0.08, 0.12, 0.42], [0, bodyY - 0.18, -length / 2 + 0.12], dark, 0.03, 2);
  addRoundedBox(exterior, [width + 0.08, 0.12, 0.42], [0, bodyY - 0.18, length / 2 - 0.12], dark, 0.03, 2);
  for (const x of [-width * 0.32, width * 0.32]) {
    addRoundedBox(exterior, [width * 0.25, 0.16, 0.08], [x, bodyY + 0.12, -length / 2 - 0.04], headlight, 0.03, 2);
    addRoundedBox(exterior, [width * 0.25, 0.16, 0.08], [x, bodyY + 0.12, length / 2 + 0.04], taillight, 0.03, 2);
  }

  const wheelGeometry = new THREE.TorusGeometry(0.43, 0.15, 4, 16);
  for (const x of [-wheelX, wheelX]) {
    for (const z of [-wheelZ, wheelZ]) {
      const wheel = new THREE.Group();
      wheel.scale.setScalar(wheelScale);
      const tireMesh = new THREE.Mesh(wheelGeometry, tire);
      tireMesh.rotation.y = Math.PI / 2;
      wheel.add(tireMesh);
      if (z < 0) {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.58 * wheelScale, z);
        pivot.userData.noMerge = true;
        pivot.add(wheel);
        exterior.add(pivot);
        frontWheelPivots.push(pivot);
      } else {
        wheel.position.set(x, 0.58 * wheelScale, z);
        exterior.add(wheel);
      }
      wheels.push(wheel);
    }
  }
  mergeStaticMeshes(exterior, new Set<THREE.Object3D>([...wheels, ...frontWheelPivots]));

  return {
    group,
    exterior,
    cockpit,
    cockpitEye: new THREE.Vector3(0, 1.35, 0.35),
    wheels,
    frontWheelPivots,
    steeringWheel: null,
    dashboard: null,
    brakeLightMaterial: null,
    rearWheelTrackX: wheelX,
    rearWheelZ: wheelZ,
    speed: 0,
    previousSpeed: 0,
    heading: 0,
    steerAngle: 0,
    driftAngle: 0,
    driftIntensity: 0,
    pitchAngle: 0,
    rollAngle: 0,
    airHeight: 0,
    verticalSpeed: 0,
    nearMissCooldown: 0,
    ai: true,
    modelIndex,
    lane: 0,
    aiTime: 0,
    collisionCooldown: 0,
    hazardCooldown: 0,
    spinTimer: 0,
    spinDirection: 1,
  };
}

export function createDetailedCar(color: number, ai = false, raceNumber = 7, modelIndex = 0): RaceCar {
  if (ai) return createLowDetailCar(color, modelIndex);
  const group = new THREE.Group();
  const exterior = new THREE.Group();
  const cockpit = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  group.add(exterior, cockpit);
  cockpit.visible = false;
  exterior.userData.lowDetail = ai;

  const isF1 = modelIndex === 5;
  const isCabrio = modelIndex === 3;
  const isSUV = modelIndex === 2;
  const isSport = modelIndex === 4;
  const width = isF1 ? 1.05 : isSUV ? 2.05 : isSport ? 2.15 : modelIndex === 0 ? 1.75 : 1.95;
  const length = isF1 ? 5.2 : isSUV ? 4.7 : modelIndex === 0 ? 3.8 : isSport ? 4.6 : 4.45;
  const bodyY = isSUV ? 0.68 : isSport || isF1 ? 0.48 : 0.56;
  const cabinWidth = width * 0.8;
  const cabinHeight = isSUV ? 1.0 : isSport ? 0.52 : modelIndex === 0 ? 0.65 : 0.7;
  const cabinLength = isSUV ? 2.35 : isSport ? 1.55 : modelIndex === 0 ? 1.65 : 2.0;
  const roofY = bodyY + 0.25 + cabinHeight + 0.08;
  const wheelX = isF1 ? 1.35 : width / 2 + 0.08;
  const wheelZ = isF1 ? 1.65 : length * 0.32;
  const wheelScale = isF1 ? 1.15 : isSUV ? 1.05 : modelIndex === 0 ? 0.82 : isSport ? 1.02 : 0.92;

  const carPaintPbr = getPbrMaterialSet('carpaint', 2, 2);
  const carCarbonPbr = getPbrMaterialSet('carbon', 3, 3);
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    map: carPaintPbr.map,
    normalMap: carPaintPbr.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: carPaintPbr.roughnessMap,
    metalness: isF1 ? 0.45 : 0.68,
    roughness: isSport || isF1 ? 0.16 : 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: getGlassTexture(),
    bumpMap: getGlassTexture(),
    bumpScale: 0.012,
    metalness: 0.35,
    roughness: 0.08,
    transparent: true,
    opacity: 0.78,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const carMetalPbr = getPbrMaterialSet('metal_clean', 1, 1);
  const dark = new THREE.MeshStandardMaterial({
    color: 0x1a222b,
    normalMap: carMetalPbr.normalMap,
    roughnessMap: carMetalPbr.roughnessMap,
    metalness: 0.65,
    roughness: 0.34,
  });
  const carbon = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: carCarbonPbr.map,
    normalMap: carCarbonPbr.normalMap,
    roughnessMap: carCarbonPbr.roughnessMap,
    metalness: 0.32,
    roughness: 0.38,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
  });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd7e0e8, metalness: 0.95, roughness: 0.16 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf7f3e8, metalness: 0.25, roughness: 0.35 });
  const headlight = new THREE.MeshStandardMaterial({ color: 0xfff2b2, emissive: 0xffe6a0, emissiveIntensity: 2.2, roughness: 0.18 });
  const taillight = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff1808, emissiveIntensity: 1.8, roughness: 0.2 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x5ce1e6, emissive: 0x1b8f99, emissiveIntensity: 1.2, roughness: 0.25 });

  if (isF1) {
    addRoundedBox(exterior, [0.9, 0.34, 4.7], [0, 0.48, 0.1], paint, 0.12, 8);
    addRoundedBox(exterior, [0.68, 0.24, 2.15], [0, 0.48, -2.0], paint, 0.1, 8);
    addRoundedBox(exterior, [2.85, 0.09, 0.48], [0, 0.28, -2.85], carbon, 0.03, 5);
    addRoundedBox(exterior, [2.45, 0.1, 0.52], [0, 1.28, 2.35], carbon, 0.03, 5);
    for (const x of [-0.85, 0.85]) {
      addRoundedBox(exterior, [0.09, 0.85, 0.12], [x, 0.82, 2.35], dark, 0.02, 4);
      addRoundedBox(exterior, [0.58, 0.38, 1.85], [x * 0.82, 0.55, 0.35], paint, 0.12, 7);
      addRoundedBox(exterior, [0.08, 0.08, 1.7], [x * 1.25, 0.42, 0.1], carbon, 0.02, 4);
    }
    addRoundedBox(exterior, [0.68, 0.48, 1.8], [0, 0.78, 1.0], paint, 0.14, 8);
    addRoundedBox(exterior, [0.72, 0.12, 1.05], [0, 0.72, -0.35], dark, 0.05, 5);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.045, 8, 32, Math.PI), dark);
    halo.position.set(0, 1.12, -0.25);
    halo.rotation.x = Math.PI / 2;
    exterior.add(halo);
    addRoundedBox(exterior, [0.08, 0.55, 0.08], [0, 0.9, -0.75], dark, 0.02, 4);
    for (const x of [-0.72, 0.72]) {
      addRoundedBox(exterior, [0.42, 0.12, 0.08], [x, 0.48, -2.88], headlight, 0.03, 4);
      addRoundedBox(exterior, [0.38, 0.12, 0.08], [x, 0.62, 2.62], taillight, 0.03, 4);
    }
    for (const x of [-0.28, 0.28]) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.3, 20), chrome);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(x, 0.55, 2.55);
      exterior.add(exhaust);
    }
  } else {
    addRoundedBox(exterior, [width, 0.42, length], [0, bodyY, 0], paint, 0.12, 8);
    addRoundedBox(exterior, [width * 0.86, 0.12, length * 0.28], [0, bodyY + 0.25, -length * 0.32], paint, 0.06, 7);
    addRoundedBox(exterior, [width * 0.86, 0.12, length * 0.2], [0, bodyY + 0.25, length * 0.36], paint, 0.06, 7);
    addRoundedBox(exterior, [width + 0.08, 0.12, 0.42], [0, bodyY - 0.18, -length / 2 + 0.12], carbon, 0.04, 5);
    addRoundedBox(exterior, [width + 0.08, 0.12, 0.42], [0, bodyY - 0.18, length / 2 - 0.12], carbon, 0.04, 5);

    if (isCabrio) {
      const windshield = addRoundedBox(exterior, [cabinWidth, 0.58, 0.08], [0, bodyY + 0.62, -0.62], glass, 0.04, 6);
      windshield.rotation.x = -0.22;
      addRoundedBox(exterior, [width * 0.82, 0.12, 1.0], [0, bodyY + 0.3, 1.25], paint, 0.05, 6);
      for (const x of [-0.43, 0.43]) {
        addRoundedBox(exterior, [0.5, 0.18, 0.58], [x, bodyY + 0.42, 0.35], carbon, 0.07, 5);
        addRoundedBox(exterior, [0.5, 0.58, 0.14], [x, bodyY + 0.7, 0.68], carbon, 0.07, 5);
      }
    } else {
      addRoundedBox(exterior, [cabinWidth, cabinHeight, cabinLength], [0, bodyY + 0.25 + cabinHeight / 2, 0.25], glass, 0.14, 8);
      addRoundedBox(exterior, [cabinWidth + 0.08, 0.1, cabinLength * 0.92], [0, roofY, 0.25], paint, 0.05, 6);
      for (const side of [-1, 1]) {
        for (const z of [-0.62, 1.12]) {
          addRoundedBox(exterior, [0.08, cabinHeight, 0.1], [side * cabinWidth / 2, bodyY + 0.25 + cabinHeight / 2, z], dark, 0.02, 4);
        }
        addRoundedBox(exterior, [0.08, 0.08, cabinLength * 0.9], [side * cabinWidth / 2, roofY - 0.04, 0.25], paint, 0.02, 4);
        addRoundedBox(exterior, [0.28, 0.16, 0.2], [side * (width / 2 + 0.12), bodyY + 0.42, -0.55], paint, 0.05, 5);
        addRoundedBox(exterior, [0.22, 0.06, 0.04], [side * (width / 2 + 0.01), bodyY + 0.12, 0.45], chrome, 0.01, 3);
      }
      addRoundedBox(exterior, [cabinWidth * 0.92, 0.07, 0.08], [0, roofY - 0.08, -0.62], dark, 0.02, 4);
      addRoundedBox(exterior, [cabinWidth * 0.92, 0.07, 0.08], [0, roofY - 0.08, 1.12], dark, 0.02, 4);
    }

    addRoundedBox(exterior, [width * 0.48, 0.18, 0.06], [0, bodyY - 0.02, -length / 2 - 0.03], dark, 0.03, 4);
    for (let i = 0; i < 5; i += 1) {
      addRoundedBox(exterior, [width * 0.4, 0.018, 0.025], [0, bodyY - 0.08 + i * 0.035, -length / 2 - 0.07], chrome, 0.005, 2);
    }
    for (const x of [-width * 0.32, width * 0.32]) {
      addRoundedBox(exterior, [width * 0.25, 0.16, 0.08], [x, bodyY + 0.12, -length / 2 - 0.04], headlight, 0.04, 5);
      addRoundedBox(exterior, [width * 0.2, 0.035, 0.025], [x, bodyY + 0.12, -length / 2 - 0.09], white, 0.01, 3);
      addRoundedBox(exterior, [width * 0.25, 0.16, 0.08], [x, bodyY + 0.12, length / 2 + 0.04], taillight, 0.04, 5);
    }
    addRoundedBox(exterior, [width * 0.72, 0.06, 0.04], [0, bodyY + 0.12, length / 2 + 0.07], taillight, 0.02, 4);
    for (const side of [-1, 1]) {
      addRoundedBox(exterior, [0.12, 0.16, length * 0.68], [side * (width / 2 + 0.02), bodyY - 0.2, 0], carbon, 0.04, 5);
    }
    for (const x of [-0.58, 0.58]) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.28, 24), chrome);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(x, bodyY - 0.2, length / 2 + 0.08);
      exterior.add(exhaust);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.29, 24), dark);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(x, bodyY - 0.2, length / 2 + 0.09);
      exterior.add(inner);
    }
    if (!ai && !isCabrio) addDetailedLivery(exterior, color, raceNumber, width, roofY, bodyY + 0.25, width / 2, cabinLength);
  }

  for (const x of [-wheelX, wheelX]) {
    for (const z of [-wheelZ, wheelZ]) {
      addWheel(exterior, x, z, wheels, wheelScale, ai, frontWheelPivots);
    }
  }

  const cockpitBuild = ai
    ? { eye: new THREE.Vector3(0, 1.35, 0.35), defaultPitch: -0.072, steeringWheel: null, dashboard: null, dashPlane: null }
    : createCockpitInterior(cockpit, {
        width,
        bodyY,
        cabinWidth,
        cabinHeight,
        cabinLength,
        roofY,
        modelIndex,
        isF1,
        isCabrio,
        dark,
        carbon,
        paint,
        screen,
      });
  mergeStaticMeshes(exterior, new Set<THREE.Object3D>([...wheels, ...frontWheelPivots]));
  wheels.forEach((wheel) => mergeStaticMeshes(wheel));
  const cockpitExclusions = new Set<THREE.Object3D>();
  if (cockpitBuild.steeringWheel) cockpitExclusions.add(cockpitBuild.steeringWheel);
  if (cockpitBuild.dashPlane) cockpitExclusions.add(cockpitBuild.dashPlane);
  mergeStaticMeshes(cockpit, cockpitExclusions);

  // Player-only dynamic lighting rig: dual-cone headlights + SpotLight, rear brake glow & boost exhaust glow!
  let headLight: THREE.SpotLight | null = null;
  let headlightBeamMat: THREE.MeshBasicMaterial | null = null;
  let brakeGlowLight: THREE.PointLight | null = null;
  let boostGlowLight: THREE.PointLight | null = null;

  if (!ai) {
    const frontZ = isF1 ? -2.9 : -length / 2 - 0.08;
    const rearZ = isF1 ? 2.65 : length / 2 + 0.2;

    headLight = new THREE.SpotLight(0xfff4d6, 26, 68, Math.PI * 0.24, 0.58, 1.35);
    headLight.position.set(0, bodyY + 0.35, frontZ);
    headLight.target.position.set(0, 0.15, frontZ - 26);
    group.add(headLight);
    group.add(headLight.target);

    // Subtle additive volumetric headlight beam cones (elevated above road so they never clip seams)
    headlightBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff2cc,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(1.35, 12.5, 14, 1, true);
    beamGeo.translate(0, -6.25, 0);
    beamGeo.rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const bx = side * (isF1 ? 0.62 : width * 0.32);
      const beam = new THREE.Mesh(beamGeo, headlightBeamMat);
      beam.position.set(bx, bodyY + 0.24, frontZ - 0.15);
      beam.rotation.x = 0.01;
      beam.rotation.y = side * -0.04;
      beam.renderOrder = 2;
      beam.userData.noMerge = true;
      exterior.add(beam);
    }

    brakeGlowLight = new THREE.PointLight(0xff2818, 2.2, 10, 1.8);
    brakeGlowLight.position.set(0, bodyY + 0.2, rearZ + 0.25);
    group.add(brakeGlowLight);

    boostGlowLight = new THREE.PointLight(0x4de8ff, 0, 16, 1.5);
    boostGlowLight.position.set(0, bodyY + 0.1, rearZ + 0.5);
    group.add(boostGlowLight);

    // Soft ambient-occlusion contact shadow grounding the car onto the asphalt
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(64, 64, 14, 64, 64, 62);
    sGrad.addColorStop(0, 'rgba(6, 10, 14, 0.62)');
    sGrad.addColorStop(0.55, 'rgba(6, 10, 14, 0.34)');
    sGrad.addColorStop(1, 'rgba(6, 10, 14, 0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 128, 128);
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(width + 1.1, length + 1.3),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.04;
    contactPlane.userData.noMerge = true;
    exterior.add(contactPlane);
  }

  group.userData.isPlayer = !ai;
  return {
    group,
    exterior,
    cockpit,
    cockpitEye: cockpitBuild.eye,
    cockpitDefaultPitch: cockpitBuild.defaultPitch,
    wheels,
    frontWheelPivots,
    steeringWheel: cockpitBuild.steeringWheel,
    dashboard: cockpitBuild.dashboard,
    brakeLightMaterial: taillight,
    headLight,
    headlightBeamMat,
    brakeGlowLight,
    boostGlowLight,
    rearWheelTrackX: wheelX,
    rearWheelZ: wheelZ,
    speed: 0,
    previousSpeed: 0,
    heading: 0,
    steerAngle: 0,
    driftAngle: 0,
    driftIntensity: 0,
    pitchAngle: 0,
    rollAngle: 0,
    airHeight: 0,
    verticalSpeed: 0,
    nearMissCooldown: 0,
    ai,
    modelIndex,
    lane: 0,
    aiTime: 0,
    collisionCooldown: 0,
    hazardCooldown: 0,
    spinTimer: 0,
    spinDirection: 1,
  };
}
