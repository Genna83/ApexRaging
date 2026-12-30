import * as THREE from 'three';
import { type LevelTheme } from './types';

export interface BiomeLightingProfile {
  sunDir: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  rimDir: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  ambientColor: number;
  ambientIntensity: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  exposure: number;
  envIntensity: number;
  bloomStrength: number;
  bloomThreshold: number;
  headlightIntensity: number;
  headlightBeamOpacity: number;
  sky: {
    zenith: number;
    midSky: number;
    horizon: number;
    sunColor: number;
    haloColor: number;
    haloStrength: number;
    cloudTint: number;
    cloudAmount: number;
    starAmount: number;
    nebulaAmount: number;
  };
}

export const BIOME_LIGHTING: Record<LevelTheme['detail'], BiomeLightingProfile> = {
  forest: {
    sunDir: [-68, 56, -95],
    sunColor: 0xffd394,
    sunIntensity: 2.1,
    rimDir: [55, 42, 70],
    rimColor: 0x7ac7ff,
    rimIntensity: 0.52,
    hemiSky: 0x7cc4f5,
    hemiGround: 0x355028,
    hemiIntensity: 0.85,
    ambientColor: 0xffeeda,
    ambientIntensity: 0.18,
    fogColor: 0xa9c5c6,
    fogNear: 215,
    fogFar: 520,
    exposure: 0.96,
    envIntensity: 0.42,
    bloomStrength: 0.18,
    bloomThreshold: 1.26,
    headlightIntensity: 0,
    headlightBeamOpacity: 0,
    sky: {
      zenith: 0x11498a,
      midSky: 0x4589bf,
      horizon: 0xe6a76c,
      sunColor: 0xffe8b5,
      haloColor: 0xe89548,
      haloStrength: 0.28,
      cloudTint: 0xedd3b6,
      cloudAmount: 0.48,
      starAmount: 0.0,
      nebulaAmount: 0.0,
    },
  },
  desert: {
    sunDir: [-92, 38, -108],
    sunColor: 0xffba6b,
    sunIntensity: 2.45,
    rimDir: [68, 34, 82],
    rimColor: 0x5872d6,
    rimIntensity: 0.62,
    hemiSky: 0xeba96a,
    hemiGround: 0x5c3419,
    hemiIntensity: 0.82,
    ambientColor: 0xf2c896,
    ambientIntensity: 0.14,
    fogColor: 0xd99b62,
    fogNear: 105,
    fogFar: 410,
    exposure: 0.96,
    envIntensity: 0.38,
    bloomStrength: 0.24,
    bloomThreshold: 1.24,
    headlightIntensity: 0,
    headlightBeamOpacity: 0,
    sky: {
      zenith: 0x193f7a,
      midSky: 0xc26e3f,
      horizon: 0xe8b56b,
      sunColor: 0xffe8b8,
      haloColor: 0xe07830,
      haloStrength: 0.36,
      cloudTint: 0xe6b882,
      cloudAmount: 0.26,
      starAmount: 0.06,
      nebulaAmount: 0.0,
    },
  },
  mountain: {
    sunDir: [-55, 64, -90],
    sunColor: 0xffdfc2,
    sunIntensity: 1.95,
    rimDir: [70, 48, 65],
    rimColor: 0x6caee8,
    rimIntensity: 0.58,
    hemiSky: 0x8bc0ed,
    hemiGround: 0x485662,
    hemiIntensity: 0.82,
    ambientColor: 0xd0e4f5,
    ambientIntensity: 0.16,
    fogColor: 0xa7bfd4,
    fogNear: 215,
    fogFar: 525,
    exposure: 0.9,
    envIntensity: 0.4,
    bloomStrength: 0.17,
    bloomThreshold: 1.38,
    headlightIntensity: 0,
    headlightBeamOpacity: 0,
    sky: {
      zenith: 0x133563,
      midSky: 0x5587b8,
      horizon: 0xdcc0b8,
      sunColor: 0xfff0d8,
      haloColor: 0xe0aa88,
      haloStrength: 0.24,
      cloudTint: 0xe6d8d4,
      cloudAmount: 0.44,
      starAmount: 0.0,
      nebulaAmount: 0.0,
    },
  },
  city: {
    sunDir: [-75, 28, -120],
    sunColor: 0xf07a58,
    sunIntensity: 1.45,
    rimDir: [60, 42, 65],
    rimColor: 0x38c9f0,
    rimIntensity: 0.85,
    hemiSky: 0x2b3e6e,
    hemiGround: 0x182030,
    hemiIntensity: 0.72,
    ambientColor: 0x3e527a,
    ambientIntensity: 0.22,
    fogColor: 0x241f3b,
    fogNear: 195,
    fogFar: 490,
    exposure: 1.02,
    envIntensity: 0.46,
    bloomStrength: 0.34,
    bloomThreshold: 1.15,
    headlightIntensity: 32,
    headlightBeamOpacity: 0.1,
    sky: {
      zenith: 0x080d20,
      midSky: 0x261a42,
      horizon: 0xc94e5c,
      sunColor: 0xf09c68,
      haloColor: 0xd9446e,
      haloStrength: 0.32,
      cloudTint: 0x76426a,
      cloudAmount: 0.34,
      starAmount: 0.48,
      nebulaAmount: 0.18,
    },
  },
  ice: {
    sunDir: [-80, 32, -110],
    sunColor: 0xb8dff5,
    sunIntensity: 1.65,
    rimDir: [50, 56, 65],
    rimColor: 0x3ee0a0,
    rimIntensity: 0.65,
    hemiSky: 0x58badb,
    hemiGround: 0x3f6e88,
    hemiIntensity: 0.75,
    ambientColor: 0x8ccae6,
    ambientIntensity: 0.16,
    fogColor: 0x78abc2,
    fogNear: 205,
    fogFar: 505,
    exposure: 0.86,
    envIntensity: 0.38,
    bloomStrength: 0.2,
    bloomThreshold: 1.4,
    headlightIntensity: 0,
    headlightBeamOpacity: 0,
    sky: {
      zenith: 0x0a1c38,
      midSky: 0x1a4a6e,
      horizon: 0x7ec4d6,
      sunColor: 0xd8f0fa,
      haloColor: 0x4ad4b4,
      haloStrength: 0.24,
      cloudTint: 0x9ecddb,
      cloudAmount: 0.3,
      starAmount: 0.48,
      nebulaAmount: 0.25,
    },
  },
  amazon: {
    sunDir: [-62, 56, -90],
    sunColor: 0xf5d288,
    sunIntensity: 1.95,
    rimDir: [55, 36, 75],
    rimColor: 0x36cc8c,
    rimIntensity: 0.58,
    hemiSky: 0x6ab580,
    hemiGround: 0x19361f,
    hemiIntensity: 0.82,
    ambientColor: 0x94c28e,
    ambientIntensity: 0.18,
    fogColor: 0x507a5b,
    fogNear: 195,
    fogFar: 480,
    exposure: 0.96,
    envIntensity: 0.38,
    bloomStrength: 0.26,
    bloomThreshold: 1.22,
    headlightIntensity: 0,
    headlightBeamOpacity: 0,
    sky: {
      zenith: 0x0d362a,
      midSky: 0x2a694e,
      horizon: 0xcfa45d,
      sunColor: 0xffe8a8,
      haloColor: 0xdc9a40,
      haloStrength: 0.28,
      cloudTint: 0xc2bf8e,
      cloudAmount: 0.44,
      starAmount: 0.0,
      nebulaAmount: 0.0,
    },
  },
  moon: {
    sunDir: [-88, 46, -92],
    sunColor: 0xf0f5fc,
    sunIntensity: 2.2,
    rimDir: [75, 58, -75],
    rimColor: 0x3b84eb,
    rimIntensity: 0.68,
    hemiSky: 0x284068,
    hemiGround: 0x14161d,
    hemiIntensity: 0.38,
    ambientColor: 0x28344c,
    ambientIntensity: 0.16,
    fogColor: 0x080a12,
    fogNear: 245,
    fogFar: 580,
    exposure: 0.98,
    envIntensity: 0.32,
    bloomStrength: 0.32,
    bloomThreshold: 1.18,
    headlightIntensity: 40,
    headlightBeamOpacity: 0.11,
    sky: {
      zenith: 0x010208,
      midSky: 0x030612,
      horizon: 0x0b1224,
      sunColor: 0xffffff,
      haloColor: 0x6ea8eb,
      haloStrength: 0.18,
      cloudTint: 0x101828,
      cloudAmount: 0.0,
      starAmount: 1.0,
      nebulaAmount: 0.68,
    },
  },
  mars: {
    sunDir: [-78, 36, -112],
    sunColor: 0xf5a66e,
    sunIntensity: 2.05,
    rimDir: [64, 40, 74],
    rimColor: 0x54b8f0,
    rimIntensity: 0.62,
    hemiSky: 0xc4734d,
    hemiGround: 0x451b12,
    hemiIntensity: 0.75,
    ambientColor: 0xb06342,
    ambientIntensity: 0.18,
    fogColor: 0xa65336,
    fogNear: 200,
    fogFar: 495,
    exposure: 0.96,
    envIntensity: 0.38,
    bloomStrength: 0.28,
    bloomThreshold: 1.24,
    headlightIntensity: 26,
    headlightBeamOpacity: 0.085,
    sky: {
      zenith: 0x260c12,
      midSky: 0x7d3422,
      horizon: 0xd47b4e,
      sunColor: 0xb0e0fa,
      haloColor: 0x4c9ad9,
      haloStrength: 0.42,
      cloudTint: 0xc46e48,
      cloudAmount: 0.22,
      starAmount: 0.35,
      nebulaAmount: 0.14,
    },
  },
};

export interface LightAnchor {
  parent: THREE.Object3D;
  localPos: THREE.Vector3;
  color: THREE.Color;
  intensity: number;
  distance: number;
  mode: 'flicker' | 'pulse';
  speed: number;
  phase: number;
}

export interface StaticHaloEntry {
  parent: THREE.Object3D;
  localPos: THREE.Vector3;
  color: THREE.Color;
}

export interface LightingAnimState {
  searchlights: { pivot: THREE.Object3D; baseYaw: number; speed: number; phase: number; amp: number }[];
  sunbeams: { mat: THREE.ShaderMaterial; baseOpacity: number; phase: number }[];
  lightAnchors: LightAnchor[];
  staticHalos: StaticHaloEntry[];
}

export interface GlobalLightingRig {
  hemisphere: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  sunOffset: THREE.Vector3;
  rim: THREE.DirectionalLight;
  ambient: THREE.AmbientLight;
  accentLights: THREE.PointLight[];
  skyMesh: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
}

function getLightingAnim(target: THREE.Group): LightingAnimState {
  let state = target.userData.lightingAnim as LightingAnimState | undefined;
  if (!state) {
    state = {
      searchlights: [],
      sunbeams: [],
      lightAnchors: [],
      staticHalos: [],
    };
    target.userData.lightingAnim = state;
  }
  return state;
}

let glowSpriteTextureCache: THREE.Texture | null = null;

/** Smooth radial glow sprite texture for streetlamps, beacons, torches & neon halos. */
export function getGlowSpriteTexture(): THREE.Texture {
  if (!glowSpriteTextureCache) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.58)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.03)');
    g.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.sharedTexture = true;
    glowSpriteTextureCache = tex;
  }
  return glowSpriteTextureCache;
}

/**
 * Adds a soft glowing halo. For static biome scenery, registers into the single batched
 * Points cloud (1 draw call for all halos in the biome!); for dynamic moving props,
 * attaches a lightweight Sprite.
 */
export function addGlowHalo(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  color: number,
  scale = 3.8,
  opacity = 0.55,
  batchTarget?: THREE.Group,
) {
  if (batchTarget) {
    getLightingAnim(batchTarget).staticHalos.push({
      parent,
      localPos: new THREE.Vector3(x, y, z),
      color: new THREE.Color(color).multiplyScalar(Math.min(1, opacity * 0.72)),
    });
    return null;
  }
  const mat = new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(),
    color,
    transparent: true,
    opacity: opacity * 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.position.set(x, y, z);
  sprite.scale.set(scale * 0.85, scale * 0.85, 1);
  sprite.userData.noMerge = true;
  parent.add(sprite);
  return sprite;
}

/**
 * Converts all queued static light halos in a biome into ONE single THREE.Points draw call!
 */
export function finalizeGlowHalos(target: THREE.Group) {
  const anim = target.userData.lightingAnim as LightingAnimState | undefined;
  if (!anim || anim.staticHalos.length === 0) return;

  target.updateWorldMatrix(true, true);
  const invRoot = target.matrixWorld.clone().invert();
  const count = anim.staticHalos.length;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const worldPt = new THREE.Vector3();

  for (let i = 0; i < count; i += 1) {
    const entry = anim.staticHalos[i];
    worldPt.copy(entry.localPos).applyMatrix4(entry.parent.matrixWorld).applyMatrix4(invRoot);
    positions[i * 3] = worldPt.x;
    positions[i * 3 + 1] = worldPt.y;
    positions[i * 3 + 2] = worldPt.z;
    colors[i * 3] = entry.color.r;
    colors[i * 3 + 1] = entry.color.g;
    colors[i * 3 + 2] = entry.color.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.PointsMaterial({
    size: 4.8,
    map: getGlowSpriteTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.userData.noMerge = true;
  target.add(points);
  anim.staticHalos.length = 0;
}

/** Registers a flickering warm fire/torch light anchor (served by the pooled proximity lights -> ZERO shader recompiles!). */
export function addFlickerPointLight(
  target: THREE.Group,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  color = 0xff8c2b,
  intensity = 24,
  distance = 32,
  haloScale = 4.2,
) {
  getLightingAnim(target).lightAnchors.push({
    parent,
    localPos: new THREE.Vector3(x, y, z),
    color: new THREE.Color(color),
    intensity: intensity * 0.62,
    distance,
    mode: 'flicker',
    speed: 13.5,
    phase: x * 0.21 + z * 0.13,
  });
  if (haloScale > 0) addGlowHalo(parent, x, y, z, color, haloScale, 0.68, target);
}

/** Registers a gently pulsing colored light anchor (served by the pooled proximity lights -> ZERO shader recompiles!). */
export function addPulsePointLight(
  target: THREE.Group,
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  color: number,
  intensity = 30,
  distance = 36,
  speed = 2.4,
  haloScale = 4.5,
) {
  getLightingAnim(target).lightAnchors.push({
    parent,
    localPos: new THREE.Vector3(x, y, z),
    color: new THREE.Color(color),
    intensity: intensity * 0.58,
    distance,
    mode: 'pulse',
    speed,
    phase: x * 0.09 + z * 0.07,
  });
  if (haloScale > 0) addGlowHalo(parent, x, y, z, color, haloScale, 0.62, target);
}

/**
 * Adds a delicate slanted volumetric god-ray light shaft (Forest golden hour & Amazon canopy).
 */
export function addVolumetricSunbeam(
  target: THREE.Group,
  x: number,
  y: number,
  z: number,
  color = 0xffe09e,
  radiusTop = 2.6,
  radiusBottom = 10.0,
  height = 56,
  tiltX = 0.24,
  tiltZ = 0.38,
  opacity = 0.12,
) {
  const subtleOpacity = opacity * 0.48;
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 12, 1, true);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: subtleOpacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.9);
        float vertical = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        float streak = 0.8 + 0.2 * sin(vUv.x * 18.8495 + uTime * 0.55);
        float alpha = edge * vertical * streak * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.position.set(x, y + height * 0.42, z);
  beam.rotation.set(tiltX, 0, tiltZ);
  beam.userData.noMerge = true;
  target.add(beam);
  getLightingAnim(target).sunbeams.push({ mat, baseOpacity: subtleOpacity, phase: x * 0.05 + z * 0.03 });
  return beam;
}

/**
 * Adds a sweeping skyward neon searchlight beam (for City cyber-twilight skyline).
 */
export function addSkySearchlight(
  target: THREE.Group,
  x: number,
  y: number,
  z: number,
  color: number,
  height = 145,
  speed = 0.45,
  phase = 0,
) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.userData.noMerge = true;

  const geo = new THREE.CylinderGeometry(8.8, 1.0, height, 10, 1, true);
  geo.translate(0, height * 0.5, 0);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0.13 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.65);
        float fade = smoothstep(0.0, 0.08, vUv.y) * pow(1.0 - vUv.y, 1.55);
        gl_FragColor = vec4(uColor, edge * fade * uOpacity);
      }
    `,
  });
  const cone = new THREE.Mesh(geo, mat);
  cone.userData.noMerge = true;
  pivot.add(cone);
  addGlowHalo(pivot, 0, 1.2, 0, color, 6.4, 0.65, target);
  target.add(pivot);
  getLightingAnim(target).searchlights.push({
    pivot,
    baseYaw: phase,
    speed,
    phase,
    amp: 0.28,
  });
  return pivot;
}

/**
 * Creates the SINGLE permanent global lighting rig & sky dome attached directly to `scene`.
 * Because light counts NEVER change across biome transitions, WebGL NEVER stalls to recompile shaders!
 */
export function createGlobalLightingRig(scene: THREE.Scene, initialTheme: LevelTheme): GlobalLightingRig {
  const profile = BIOME_LIGHTING[initialTheme.detail];

  const hemisphere = new THREE.HemisphereLight(profile.hemiSky, profile.hemiGround, profile.hemiIntensity);
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(profile.sunColor, profile.sunIntensity);
  sun.position.set(...profile.sunDir);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -58;
  sun.shadow.camera.right = 58;
  sun.shadow.camera.top = 58;
  sun.shadow.camera.bottom = -58;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 270;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  const rim = new THREE.DirectionalLight(profile.rimColor, profile.rimIntensity);
  rim.position.set(...profile.rimDir);
  scene.add(rim);

  const ambient = new THREE.AmbientLight(profile.ambientColor, profile.ambientIntensity);
  scene.add(ambient);

  // 2 permanent pooled proximity PointLights that dynamically glide to the 2 nearest landmarks!
  const accentLights: THREE.PointLight[] = [];
  for (let i = 0; i < 2; i += 1) {
    const pl = new THREE.PointLight(0xffffff, 0, 42, 1.5);
    pl.position.set(0, -100, 0);
    scene.add(pl);
    accentLights.push(pl);
  }

  const sunDirNorm = new THREE.Vector3(...profile.sunDir).normalize();
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      zenithColor: { value: new THREE.Color(profile.sky.zenith) },
      midColor: { value: new THREE.Color(profile.sky.midSky) },
      horizonColor: { value: new THREE.Color(profile.sky.horizon) },
      sunColor: { value: new THREE.Color(profile.sky.sunColor) },
      haloColor: { value: new THREE.Color(profile.sky.haloColor) },
      haloStrength: { value: profile.sky.haloStrength },
      sunDirection: { value: sunDirNorm },
      cloudTint: { value: new THREE.Color(profile.sky.cloudTint) },
      cloudAmount: { value: profile.sky.cloudAmount },
      starAmount: { value: profile.sky.starAmount },
      nebulaAmount: { value: profile.sky.nebulaAmount },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 zenithColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunColor;
      uniform vec3 haloColor;
      uniform float haloStrength;
      uniform vec3 sunDirection;
      uniform vec3 cloudTint;
      uniform float cloudAmount;
      uniform float starAmount;
      uniform float nebulaAmount;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2D(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * noise2D(p);
          p = p * 2.04 + vec2(13.7, 7.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float up = clamp(dir.y, 0.0, 1.0);

        vec3 lowBlend = mix(horizonColor, midColor, smoothstep(0.0, 0.28, up));
        vec3 col = mix(lowBlend, zenithColor, smoothstep(0.18, 0.85, up));

        float horizonGlow = exp(-abs(dir.y) * 10.5);
        col += horizonColor * horizonGlow * 0.09;

        vec3 sDir = normalize(sunDirection);
        float sunDot = max(dot(dir, sDir), 0.0);
        if (cloudAmount > 0.01 && dir.y > 0.02) {
          vec2 cloudUv = dir.xz / (dir.y + 0.24) * 1.45 + vec2(uTime * 0.008, -uTime * 0.004);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.48, 0.8, c) * smoothstep(0.02, 0.24, dir.y) * cloudAmount;
          vec3 litCloud = mix(cloudTint, sunColor, pow(sunDot, 4.0) * 0.45);
          col = mix(col, litCloud, cloudMask * 0.62);
        }

        if (nebulaAmount > 0.01 && dir.y > -0.05) {
          float bandCoord = dir.x * 0.65 + dir.y * 0.55 - dir.z * 0.52;
          float band = exp(-bandCoord * bandCoord * 12.0);
          float n = fbm(dir.xz * 4.5 + dir.y * 3.0);
          vec3 nebCol = mix(vec3(0.2, 0.38, 0.78), vec3(0.65, 0.28, 0.72), n);
          col += nebCol * band * n * nebulaAmount * smoothstep(0.0, 0.25, up) * 0.46;
        }

        float sunInner = pow(sunDot, 36.0);
        float sunHalo = pow(sunDot, 6.0);
        col += sunColor * sunInner * 0.26 + haloColor * sunHalo * haloStrength;
        col = min(col, vec3(0.95));

        float sunDisc = pow(sunDot, 420.0);
        col += sunColor * sunDisc * 1.35;

        if (starAmount > 0.01 && dir.y > 0.02) {
          vec2 starGrid = floor((dir.xz / (dir.y + 0.55)) * 170.0);
          float h = hash21(starGrid);
          if (h > 0.992) {
            float twinkle = 0.65 + 0.35 * sin(uTime * (2.5 + h * 6.0) + h * 90.0);
            float brightness = smoothstep(0.992, 0.9995, h) * twinkle * smoothstep(0.02, 0.25, up);
            vec3 starTint = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.92, 0.78), fract(h * 73.1));
            col += starTint * brightness * starAmount * 1.25;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(860, 32, 16), skyMaterial);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -1000;
  scene.add(skyMesh);

  return {
    hemisphere,
    sun,
    sunOffset: new THREE.Vector3(...profile.sunDir),
    rim,
    ambient,
    accentLights,
    skyMesh,
    skyMaterial,
  };
}

const _tmpColor = new THREE.Color();
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();

/**
 * Smoothly applies or crossfades ALL global lighting & sky parameters between `fromTheme` and `toTheme`!
 * Zero objects added/removed, zero shader recompiles, completely seamless!
 */
export function applyGlobalLightingBlend(
  rig: GlobalLightingRig,
  fromTheme: LevelTheme,
  toTheme: LevelTheme,
  t: number,
) {
  const a = BIOME_LIGHTING[fromTheme.detail];
  const b = BIOME_LIGHTING[toTheme.detail];

  rig.hemisphere.color.setHex(a.hemiSky).lerp(_tmpColor.setHex(b.hemiSky), t);
  rig.hemisphere.groundColor.setHex(a.hemiGround).lerp(_tmpColor.setHex(b.hemiGround), t);
  rig.hemisphere.intensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);

  rig.sun.color.setHex(a.sunColor).lerp(_tmpColor.setHex(b.sunColor), t);
  rig.sun.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  rig.sunOffset.set(
    THREE.MathUtils.lerp(a.sunDir[0], b.sunDir[0], t),
    THREE.MathUtils.lerp(a.sunDir[1], b.sunDir[1], t),
    THREE.MathUtils.lerp(a.sunDir[2], b.sunDir[2], t),
  );

  rig.rim.color.setHex(a.rimColor).lerp(_tmpColor.setHex(b.rimColor), t);
  rig.rim.intensity = THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, t);
  rig.rim.position.set(
    THREE.MathUtils.lerp(a.rimDir[0], b.rimDir[0], t),
    THREE.MathUtils.lerp(a.rimDir[1], b.rimDir[1], t),
    THREE.MathUtils.lerp(a.rimDir[2], b.rimDir[2], t),
  );

  rig.ambient.color.setHex(a.ambientColor).lerp(_tmpColor.setHex(b.ambientColor), t);
  rig.ambient.intensity = THREE.MathUtils.lerp(a.ambientIntensity, b.ambientIntensity, t);

  const u = rig.skyMaterial.uniforms;
  u.zenithColor.value.setHex(a.sky.zenith).lerp(_tmpColor.setHex(b.sky.zenith), t);
  u.midColor.value.setHex(a.sky.midSky).lerp(_tmpColor.setHex(b.sky.midSky), t);
  u.horizonColor.value.setHex(a.sky.horizon).lerp(_tmpColor.setHex(b.sky.horizon), t);
  u.sunColor.value.setHex(a.sky.sunColor).lerp(_tmpColor.setHex(b.sky.sunColor), t);
  u.haloColor.value.setHex(a.sky.haloColor).lerp(_tmpColor.setHex(b.sky.haloColor), t);
  u.haloStrength.value = THREE.MathUtils.lerp(a.sky.haloStrength, b.sky.haloStrength, t);
  _tmpVecA.set(...a.sunDir).normalize();
  _tmpVecB.set(...b.sunDir).normalize();
  u.sunDirection.value.copy(_tmpVecA).lerp(_tmpVecB, t).normalize();
  u.cloudTint.value.setHex(a.sky.cloudTint).lerp(_tmpColor.setHex(b.sky.cloudTint), t);
  u.cloudAmount.value = THREE.MathUtils.lerp(a.sky.cloudAmount, b.sky.cloudAmount, t);
  u.starAmount.value = THREE.MathUtils.lerp(a.sky.starAmount, b.sky.starAmount, t);
  u.nebulaAmount.value = THREE.MathUtils.lerp(a.sky.nebulaAmount, b.sky.nebulaAmount, t);
}

const _anchorWorld = new THREE.Vector3();

/**
 * Updates the 2 pooled proximity PointLights to smoothly track the nearest 2 landmark light anchors
 * across active environments — zero extra PointLights, zero shader recompiles, real dynamic glow!
 */
export function updatePooledAccentLights(
  rig: GlobalLightingRig,
  environments: (THREE.Group | null)[],
  playerPos: THREE.Vector3,
  worldTime: number,
  maxLights = 2,
) {
  let best0DistSq = Infinity;
  let best1DistSq = Infinity;
  let best0: { anchor: LightAnchor; pos: THREE.Vector3 } | null = null;
  let best1: { anchor: LightAnchor; pos: THREE.Vector3 } | null = null;

  for (const env of environments) {
    if (!env) continue;
    const anim = env.userData.lightingAnim as LightingAnimState | undefined;
    if (!anim || anim.lightAnchors.length === 0) continue;
    for (const anchor of anim.lightAnchors) {
      _anchorWorld.copy(anchor.localPos).applyMatrix4(anchor.parent.matrixWorld);
      const dSq = _anchorWorld.distanceToSquared(playerPos);
      if (dSq > 6400) continue; // Only consider lights within 80m of player
      if (dSq < best0DistSq) {
        best1DistSq = best0DistSq;
        best1 = best0;
        best0DistSq = dSq;
        best0 = { anchor, pos: _anchorWorld.clone() };
      } else if (dSq < best1DistSq) {
        best1DistSq = dSq;
        best1 = { anchor, pos: _anchorWorld.clone() };
      }
    }
  }

  const chosen = [best0, best1];
  for (let i = 0; i < rig.accentLights.length; i += 1) {
    const light = rig.accentLights[i];
    const item = i < maxLights ? chosen[i] : null;
    if (!item) {
      light.intensity = 0;
      continue;
    }
    const { anchor, pos } = item;
    light.position.copy(pos);
    light.color.copy(anchor.color);
    light.distance = anchor.distance;
    const dist = Math.sqrt(i === 0 ? best0DistSq : best1DistSq);
    const rangeFade = THREE.MathUtils.clamp(1 - (dist - 48) / 32, 0, 1);
    const mod =
      anchor.mode === 'flicker'
        ? 0.84 + Math.sin(worldTime * 13.5 + anchor.phase) * 0.1 + Math.cos(worldTime * 23.1 + anchor.phase * 1.7) * 0.07
        : 0.78 + Math.sin(worldTime * anchor.speed + anchor.phase) * 0.22;
    light.intensity = anchor.intensity * mod * rangeFade;
  }
}

/** Updates searchlights and volumetric sunbeams inside an environment group. */
export function updateLightingAnimations(environment: THREE.Group, worldTime: number) {
  const anim = environment.userData.lightingAnim as LightingAnimState | undefined;
  if (!anim) return;

  for (const sl of anim.searchlights) {
    const t = worldTime * sl.speed + sl.phase;
    sl.pivot.rotation.z = Math.sin(t) * sl.amp;
    sl.pivot.rotation.x = Math.cos(t * 0.73) * sl.amp * 0.75;
  }

  for (const sb of anim.sunbeams) {
    if (sb.mat.uniforms.uTime) sb.mat.uniforms.uTime.value = worldTime;
    if (sb.mat.uniforms.uOpacity) {
      sb.mat.uniforms.uOpacity.value = sb.baseOpacity * (0.85 + Math.sin(worldTime * 0.7 + sb.phase) * 0.15);
    }
  }
}
