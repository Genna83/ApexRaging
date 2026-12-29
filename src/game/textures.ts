import * as THREE from 'three';
import { AtmosphereKind } from './types';

const atmosphereTextureCache = new Map<AtmosphereKind, THREE.Texture>();
let carPaintTextureCache: THREE.Texture | null = null;
let glassTextureCache: THREE.Texture | null = null;
let tireTextureCache: THREE.Texture | null = null;
let rimTextureCache: THREE.Texture | null = null;
let terrainTextureCache: THREE.Texture | null = null;
let barkTextureCache: THREE.Texture | null = null;
let foliageTextureCache: THREE.Texture | null = null;
let marsStrataTextureCache: THREE.Texture | null = null;
let marsBasaltTextureCache: THREE.Texture | null = null;
let solarCellTextureCache: THREE.Texture | null = null;
let spaceshipHullTextureCache: THREE.Texture | null = null;
let sciFiMetalTextureCache: THREE.Texture | null = null;
let marsHabitatTextureCache: THREE.Texture | null = null;
let marsHabitatEmissiveCache: THREE.Texture | null = null;
let cryoTankTextureCache: THREE.Texture | null = null;
const roadTextureCache = new Map<string, THREE.Texture>();
const roadRoughnessCache = new Map<string, THREE.Texture>();
const roadBumpCache = new Map<string, THREE.Texture>();
const stoneTextureCache = new Map<string, THREE.Texture>();
const levelTerrainTextureCache = new Map<string, THREE.Texture>();
const pbrTextureCache = new Map<string, THREE.Texture>();
const pbrLoader = new THREE.TextureLoader();
let pbrOnLoadCallback: ((tex: THREE.Texture) => void) | null = null;

let maxTextureAnisotropy = 8;
const IS_MOBILE_TEX =
  typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
const HD_TEX_SIZE = IS_MOBILE_TEX ? 512 : 1024;

export function setMaxTextureAnisotropy(maxAniso: number) {
  maxTextureAnisotropy = Math.max(4, Math.min(16, Math.round(maxAniso || 8)));
}

function loadPbrTexture(path: string, repeatX: number, repeatY: number, isColor: boolean): THREE.Texture {
  const key = `${path}|${repeatX}|${repeatY}|${isColor ? 1 : 0}`;
  let cached = pbrTextureCache.get(key);
  if (!cached) {
    cached = markSharedTexture(
      pbrLoader.load(path, (loaded) => {
        pbrOnLoadCallback?.(loaded);
      }),
    );
    cached.wrapS = cached.wrapT = THREE.RepeatWrapping;
    cached.repeat.set(repeatX, repeatY);
    cached.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    cached.anisotropy = maxTextureAnisotropy;
    cached.generateMipmaps = true;
    cached.minFilter = THREE.LinearMipmapLinearFilter;
    cached.magFilter = THREE.LinearFilter;
    pbrTextureCache.set(key, cached);
  }
  return cached;
}

export function getPbrMaterialSet(
  family:
    | 'bark'
    | 'bark_oak'
    | 'bark_palm'
    | 'wood'
    | 'concrete'
    | 'metal'
    | 'metal_clean'
    | 'rock'
    | 'sand'
    | 'snow'
    | 'pine'
    | 'deciduous'
    | 'jungle'
    | 'carbon'
    | 'carpaint',
  repeatX = 2,
  repeatY = 2,
) {
  return {
    map: loadPbrTexture(`./textures/pbr/${family}_diff.webp`, repeatX, repeatY, true),
    normalMap: loadPbrTexture(`./textures/pbr/${family}_norm.webp`, repeatX, repeatY, false),
    roughnessMap: loadPbrTexture(`./textures/pbr/${family}_rough.webp`, repeatX, repeatY, false),
  };
}

/** Pre-fetches and caches all PBR WebP textures in the background to prevent gate-transition hitches. */
export function preloadAllPbrTextures(onTextureLoaded?: (tex: THREE.Texture) => void) {
  if (onTextureLoaded) pbrOnLoadCallback = onTextureLoaded;
  const terrains = ['grass', 'sand', 'snow', 'rock'] as const;
  for (const t of terrains) {
    loadPbrTexture(`./textures/pbr/${t}_diff.webp`, 34, 34, true);
    loadPbrTexture(`./textures/pbr/${t}_norm.webp`, 34, 34, false);
    loadPbrTexture(`./textures/pbr/${t}_rough.webp`, 34, 34, false);
  }
  const roads = ['asphalt', 'sand', 'snow', 'rock'] as const;
  for (const r of roads) {
    loadPbrTexture(`./textures/pbr/${r}_diff.webp`, 2, 64, true);
    loadPbrTexture(`./textures/pbr/${r}_norm.webp`, 2, 64, false);
    loadPbrTexture(`./textures/pbr/${r}_rough.webp`, 2, 64, false);
  }
  const props = [
    'bark',
    'bark_oak',
    'bark_palm',
    'wood',
    'concrete',
    'metal_clean',
    'pine',
    'jungle',
    'carbon',
    'carpaint',
  ] as const;
  for (const p of props) {
    getPbrMaterialSet(p, 2, 2);
  }
}

export function getPbrTerrainSet(detail: string) {
  const family =
    detail === 'forest' || detail === 'amazon'
      ? 'grass'
      : detail === 'desert'
        ? 'sand'
        : detail === 'ice'
          ? 'snow'
          : 'rock';
  return {
    map: loadPbrTexture(`./textures/pbr/${family}_diff.webp`, 34, 34, true),
    normalMap: loadPbrTexture(`./textures/pbr/${family}_norm.webp`, 34, 34, false),
    roughnessMap: loadPbrTexture(`./textures/pbr/${family}_rough.webp`, 34, 34, false),
  };
}

export function getPbrRoadSet(detail: string) {
  const family =
    detail === 'desert'
      ? 'sand'
      : detail === 'ice'
        ? 'snow'
        : detail === 'mars'
          ? 'rock'
          : 'asphalt';
  const tintHex =
    detail === 'desert'
      ? 0xc49c6e
      : detail === 'ice'
        ? 0xb8dae8
        : detail === 'mars'
          ? 0xa45642
          : detail === 'amazon'
            ? 0xd6cfc5
            : 0xffffff;
  return {
    map: loadPbrTexture(`./textures/pbr/${family}_diff.webp`, 2, 64, true),
    normalMap: loadPbrTexture(`./textures/pbr/${family}_norm.webp`, 2, 64, false),
    roughnessMap: loadPbrTexture(`./textures/pbr/${family}_rough.webp`, 2, 64, false),
    tintHex,
  };
}

export function markSharedTexture(texture: THREE.Texture) {
  texture.userData.sharedTexture = true;
  return texture;
}

export function makeProceduralTexture(
  size: number,
  repeatX: number,
  repeatY: number,
  draw: (context: CanvasRenderingContext2D, size: number) => void,
  isLinear = false,
) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d')!;
  draw(context, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = isLinear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  texture.anisotropy = maxTextureAnisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

export function getCarPaintTexture() {
  if (!carPaintTextureCache) {
    carPaintTextureCache = markSharedTexture(makeProceduralTexture(512, 2, 2, (context, size) => {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, size, size);
      for (let i = 0; i < 28000; i += 1) {
        const shade = Math.random() > 0.5 ? 255 : 70;
        context.fillStyle = `rgba(${shade},${shade},${shade},${0.02 + Math.random() * 0.055})`;
        const flake = 0.5 + Math.random() * 1.4;
        context.fillRect(Math.random() * size, Math.random() * size, flake, flake);
      }
      for (let i = 0; i < 200; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        context.strokeStyle = 'rgba(70,70,70,0.045)';
        context.lineWidth = 0.5;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + (Math.random() - 0.5) * 28, y + (Math.random() - 0.5) * 5);
        context.stroke();
      }
    }));
  }
  return carPaintTextureCache!;
}

export function getGlassTexture() {
  if (!glassTextureCache) {
    glassTextureCache = markSharedTexture(makeProceduralTexture(512, 1, 1, (context, size) => {
      const gradient = context.createLinearGradient(0, 0, size, size);
      gradient.addColorStop(0, '#0d1f2b');
      gradient.addColorStop(0.45, '#274b60');
      gradient.addColorStop(0.54, '#9be0ff');
      gradient.addColorStop(0.7, '#15202a');
      gradient.addColorStop(1, '#060d14');
      context.fillStyle = gradient;
      context.fillRect(0, 0, size, size);
      for (let i = 0; i < 110; i += 1) {
        context.strokeStyle = `rgba(195,235,255,${0.04 + Math.random() * 0.16})`;
        context.lineWidth = 1 + Math.random() * 6;
        context.beginPath();
        context.moveTo(Math.random() * size, -30);
        context.lineTo(Math.random() * size, size + 30);
        context.stroke();
      }
      for (let i = 0; i < 4000; i += 1) {
        context.fillStyle = 'rgba(210,240,255,0.07)';
        context.fillRect(Math.random() * size, Math.random() * size, 1, 1);
      }
    }));
  }
  return glassTextureCache!;
}

export function getTireTexture() {
  if (!tireTextureCache) {
    tireTextureCache = markSharedTexture(makeProceduralTexture(512, 4, 1, (context, size) => {
      context.fillStyle = '#111418';
      context.fillRect(0, 0, size, size);
      for (let i = 0; i < 16000; i += 1) {
        const shade = Math.floor(15 + Math.random() * 45);
        context.fillStyle = `rgba(${shade},${shade},${shade + 3},0.35)`;
        context.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 2, 1 + Math.random() * 2);
      }
      for (let y = -size; y < size * 2; y += 22) {
        context.strokeStyle = 'rgba(78,78,84,0.45)';
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(size, y + 16);
        context.stroke();
        context.strokeStyle = 'rgba(5,7,9,0.68)';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(0, y + 8);
        context.lineTo(size, y + 24);
        context.stroke();
      }
    }));
  }
  return tireTextureCache!;
}

export function getRimTexture() {
  if (!rimTextureCache) {
    rimTextureCache = markSharedTexture(makeProceduralTexture(512, 1, 1, (context, size) => {
      context.fillStyle = '#c0cad4';
      context.fillRect(0, 0, size, size);
      for (let i = 0; i < 6500; i += 1) {
        const shade = Math.floor(95 + Math.random() * 135);
        context.strokeStyle = `rgba(${shade},${shade},${shade + 8},0.25)`;
        context.lineWidth = 0.5;
        const y = Math.random() * size;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(size, y + (Math.random() - 0.5) * 3);
        context.stroke();
      }
      context.save();
      context.translate(size / 2, size / 2);
      for (let spoke = 0; spoke < 12; spoke += 1) {
        context.rotate((Math.PI * 2) / 12);
        context.fillStyle = '#535d66';
        context.fillRect(-7, -size * 0.45, 14, size * 0.32);
        context.fillStyle = 'rgba(255,255,255,0.42)';
        context.fillRect(-2, -size * 0.45, 3, size * 0.32);
      }
      context.fillStyle = '#1c2229';
      context.beginPath();
      context.arc(0, 0, size * 0.18, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }));
  }
  return rimTextureCache!;
}

export function makeLiveryTexture(color: number, raceNumber: number) {
  const baseColor = `#${color.toString(16).padStart(6, '0')}`;
  const texture = makeProceduralTexture(512, 1, 1, (context, size) => {
    context.clearRect(0, 0, size, size);
    context.fillStyle = '#f7f3e8';
    context.fillRect(size * 0.43, 0, size * 0.14, size);
    context.fillStyle = baseColor;
    context.fillRect(size * 0.47, 0, size * 0.06, size);
    context.fillStyle = '#f7f3e8';
    context.beginPath();
    context.arc(size * 0.5, size * 0.5, 116, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#111820';
    context.lineWidth = 8;
    context.stroke();
    context.fillStyle = '#111820';
    context.font = 'bold 144px Arial';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(raceNumber).padStart(2, '0'), size * 0.5, size * 0.5);
    context.font = 'bold 42px Arial';
    context.fillText('APEX RACING', size * 0.5, size * 0.82);
    context.font = 'bold 24px Arial';
    context.fillText('PERFORMANCE', size * 0.5, size * 0.9);
  });
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** High-detail woodland meadow & forest floor terrain texture (1024px desktop, 512px mobile). */
export function makeTerrainTexture() {
  return makeProceduralTexture(HD_TEX_SIZE, 34, 34, (context, size) => {
    const scale = size / 512;
    context.fillStyle = '#477234';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 64; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = (16 + Math.random() * 48) * scale;
      const ry = (12 + Math.random() * 34) * scale;
      const g = context.createRadialGradient(x, y, 2 * scale, x, y, rx);
      if (i % 3 === 0) {
        g.addColorStop(0, 'rgba(112, 148, 58, 0.28)');
        g.addColorStop(1, 'rgba(112, 148, 58, 0)');
      } else if (i % 3 === 1) {
        g.addColorStop(0, 'rgba(38, 68, 28, 0.34)');
        g.addColorStop(1, 'rgba(38, 68, 28, 0)');
      } else {
        g.addColorStop(0, 'rgba(98, 76, 44, 0.2)');
        g.addColorStop(1, 'rgba(98, 76, 44, 0)');
      }
      context.fillStyle = g;
      context.beginPath();
      context.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      context.fill();
    }
    const gritCount = Math.round(9500 * scale);
    for (let i = 0; i < gritCount; i += 1) {
      const red = Math.floor(48 + Math.random() * 68);
      const green = Math.floor(88 + Math.random() * 88);
      const blue = Math.floor(32 + Math.random() * 40);
      context.fillStyle = `rgba(${red},${green},${blue},${0.16 + Math.random() * 0.26})`;
      const s = (1.1 + Math.random() * 2.0) * scale;
      context.fillRect(Math.random() * size, Math.random() * size, s, s);
    }
    const bladeCount = Math.round(4200 * scale);
    for (let i = 0; i < bladeCount; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      context.strokeStyle = `rgba(${46 + Math.random() * 64},${108 + Math.random() * 92},${32 + Math.random() * 38},0.58)`;
      context.lineWidth = (0.75 + Math.random() * 0.9) * scale;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (Math.random() - 0.5) * 4.5 * scale, y - (3 + Math.random() * 7.5) * scale);
      context.stroke();
    }
    // Subtle natural micro-clover / dry leaf flecks (no large blurry polka-dots)
    const fleckCount = Math.round(140 * scale);
    for (let i = 0; i < fleckCount; i += 1) {
      context.fillStyle =
        i % 3 === 0
          ? 'rgba(138, 168, 72, 0.45)'
          : i % 3 === 1
            ? 'rgba(116, 92, 54, 0.38)'
            : 'rgba(235, 224, 150, 0.35)';
      const r = (0.7 + Math.random() * 0.9) * scale;
      context.beginPath();
      context.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/** High-detail biome-specific road surface texture (1024px desktop, 512px mobile). */
export function makeRoadTexture(baseColor = '#6b737d') {
  const lc = baseColor.toLowerCase();
  const isMarsRoad = lc === '#6e3528';
  const isIceRoad = lc === '#8fb7c4';
  const isDesertRoad = lc === '#8c6f4a';
  const isMoonRoad = lc === '#7d7d79' || lc === '#636360' || lc === '#4a4a48';
  const isAmazonRoad = lc === '#70685f' || lc === '#544c44' || lc === '#3b3530';
  const isMountainRoad = lc === '#727982' || lc === '#525861' || lc === '#3a3f45';

  return makeProceduralTexture(HD_TEX_SIZE, 2, 64, (context, size) => {
    const scale = size / 512;
    context.fillStyle = isMarsRoad ? '#4a2e28' : baseColor;
    context.fillRect(0, 0, size, size);

    const gritCount = Math.round(14000 * scale);
    for (let i = 0; i < gritCount; i += 1) {
      const shade = Math.floor(32 + Math.random() * 92);
      context.fillStyle = isMarsRoad
        ? `rgba(${Math.min(255, shade + 68)},${shade + 14},${shade},${0.16 + Math.random() * 0.28})`
        : isIceRoad
          ? `rgba(${Math.min(255, shade + 140)},${Math.min(255, shade + 168)},255,${0.14 + Math.random() * 0.26})`
          : isDesertRoad
            ? `rgba(${Math.min(255, shade + 95)},${Math.min(255, shade + 65)},${shade + 24},${0.16 + Math.random() * 0.26})`
            : `rgba(${shade},${shade},${shade + 6},${0.18 + Math.random() * 0.34})`;
      const gSize = (1.1 + Math.random() * 2.1) * scale;
      context.fillRect(Math.random() * size, Math.random() * size, gSize, gSize);
    }

    if (!isIceRoad && !isDesertRoad && !isMarsRoad) {
      // Subtle hairline asphalt cracks for realism
      for (let c = 0; c < 18; c += 1) {
        let cx = Math.random() * size;
        let cy = Math.random() * size;
        context.strokeStyle = 'rgba(20, 24, 30, 0.22)';
        context.lineWidth = 0.9 * scale;
        context.beginPath();
        context.moveTo(cx, cy);
        for (let seg = 0; seg < 6; seg += 1) {
          cx += (Math.random() - 0.5) * 28 * scale;
          cy += (12 + Math.random() * 24) * scale;
          context.lineTo(cx, cy);
        }
        context.stroke();
      }
    }

    if (!isIceRoad) {
      for (const lx of [0.24, 0.38, 0.62, 0.76]) {
        const trackGrad = context.createLinearGradient(size * (lx - 0.055), 0, size * (lx + 0.055), 0);
        trackGrad.addColorStop(0, 'rgba(10, 12, 16, 0)');
        trackGrad.addColorStop(0.5, 'rgba(10, 12, 16, 0.10)');
        trackGrad.addColorStop(1, 'rgba(10, 12, 16, 0)');
        context.fillStyle = trackGrad;
        context.fillRect(size * (lx - 0.055), 0, size * 0.11, size);
      }
    }

    if (isIceRoad) {
      for (let i = 0; i < 42; i += 1) {
        let x = Math.random() * size;
        let y = Math.random() * size;
        context.strokeStyle = i % 2 === 0 ? 'rgba(245, 253, 255, 0.65)' : 'rgba(34, 102, 152, 0.48)';
        context.lineWidth = 1.4 + Math.random() * 2.2;
        context.beginPath();
        context.moveTo(x, y);
        for (let s = 0; s < 5; s += 1) {
          x += (Math.random() - 0.5) * 44;
          y += 12 + Math.random() * 26;
          context.lineTo(x, y);
        }
        context.stroke();
      }
      const snowL = context.createLinearGradient(0, 0, size * 0.24, 0);
      snowL.addColorStop(0, 'rgba(242, 251, 255, 0.82)');
      snowL.addColorStop(1, 'rgba(242, 251, 255, 0)');
      context.fillStyle = snowL;
      context.fillRect(0, 0, size * 0.24, size);
      const snowR = context.createLinearGradient(size, 0, size * 0.76, 0);
      snowR.addColorStop(0, 'rgba(242, 251, 255, 0.82)');
      snowR.addColorStop(1, 'rgba(242, 251, 255, 0)');
      context.fillStyle = snowR;
      context.fillRect(size * 0.76, 0, size * 0.24, size);
      return;
    }

    if (isMoonRoad) {
      for (let y = 0; y < size; y += 64) {
        context.strokeStyle = 'rgba(14, 16, 20, 0.72)';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(size, y);
        context.stroke();
        context.strokeStyle = 'rgba(210, 220, 232, 0.22)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(0, y + 3);
        context.lineTo(size, y + 3);
        context.stroke();
      }
      context.fillStyle = 'rgba(92, 225, 230, 0.52)';
      for (let y = 14; y < size; y += 64) {
        context.fillRect(14, y, 8, 18);
        context.fillRect(size - 22, y, 8, 18);
      }
      return;
    }

    if (isMarsRoad) {
      for (let y = 0; y < size; y += 64) {
        context.strokeStyle = 'rgba(18, 8, 6, 0.68)';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(size, y);
        context.stroke();
        context.strokeStyle = 'rgba(235, 152, 108, 0.2)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(0, y + 3);
        context.lineTo(size, y + 3);
        context.stroke();
      }
      context.strokeStyle = 'rgba(22, 10, 8, 0.38)';
      context.lineWidth = 2;
      for (let row = 0; row < size; row += 64) {
        const offset = (row / 64) % 2 === 0 ? 0 : 64;
        for (let x = offset; x < size; x += 128) {
          context.beginPath();
          context.moveTo(x, row);
          context.lineTo(x, row + 64);
          context.stroke();
        }
      }
      context.fillStyle = 'rgba(255, 168, 76, 0.55)';
      for (let y = 12; y < size; y += 64) {
        context.fillRect(14, y, 9, 20);
        context.fillRect(size - 23, y, 9, 20);
      }
      const leftDust = context.createLinearGradient(0, 0, size * 0.25, 0);
      leftDust.addColorStop(0, 'rgba(198, 98, 56, 0.65)');
      leftDust.addColorStop(0.6, 'rgba(176, 86, 50, 0.24)');
      leftDust.addColorStop(1, 'rgba(176, 86, 50, 0)');
      context.fillStyle = leftDust;
      context.fillRect(0, 0, size * 0.25, size);
      const rightDust = context.createLinearGradient(size, 0, size * 0.75, 0);
      rightDust.addColorStop(0, 'rgba(198, 98, 56, 0.65)');
      rightDust.addColorStop(0.6, 'rgba(176, 86, 50, 0.24)');
      rightDust.addColorStop(1, 'rgba(176, 86, 50, 0)');
      context.fillStyle = rightDust;
      context.fillRect(size * 0.75, 0, size * 0.25, size);
      return;
    }

    if (isDesertRoad) {
      const sandL = context.createLinearGradient(0, 0, size * 0.26, 0);
      sandL.addColorStop(0, 'rgba(224, 182, 114, 0.72)');
      sandL.addColorStop(1, 'rgba(224, 182, 114, 0)');
      context.fillStyle = sandL;
      context.fillRect(0, 0, size * 0.26, size);
      const sandR = context.createLinearGradient(size, 0, size * 0.74, 0);
      sandR.addColorStop(0, 'rgba(224, 182, 114, 0.72)');
      sandR.addColorStop(1, 'rgba(224, 182, 114, 0)');
      context.fillStyle = sandR;
      context.fillRect(size * 0.74, 0, size * 0.26, size);
    }

    if (isAmazonRoad) {
      const mossL = context.createLinearGradient(0, 0, size * 0.24, 0);
      mossL.addColorStop(0, 'rgba(44, 114, 52, 0.68)');
      mossL.addColorStop(1, 'rgba(44, 114, 52, 0)');
      context.fillStyle = mossL;
      context.fillRect(0, 0, size * 0.24, size);
      const mossR = context.createLinearGradient(size, 0, size * 0.76, 0);
      mossR.addColorStop(0, 'rgba(44, 114, 52, 0.68)');
      mossR.addColorStop(1, 'rgba(44, 114, 52, 0)');
      context.fillStyle = mossR;
      context.fillRect(size * 0.76, 0, size * 0.24, size);
    }

    if (isMountainRoad) {
      const frostL = context.createLinearGradient(0, 0, size * 0.16, 0);
      frostL.addColorStop(0, 'rgba(225, 238, 248, 0.45)');
      frostL.addColorStop(1, 'rgba(225, 238, 248, 0)');
      context.fillStyle = frostL;
      context.fillRect(0, 0, size * 0.16, size);
      const frostR = context.createLinearGradient(size, 0, size * 0.84, 0);
      frostR.addColorStop(0, 'rgba(225, 238, 248, 0.45)');
      frostR.addColorStop(1, 'rgba(225, 238, 248, 0)');
      context.fillStyle = frostR;
      context.fillRect(size * 0.84, 0, size * 0.16, size);
    }

    for (let i = 0; i < 24; i += 1) {
      let x = Math.random() * size;
      let y = Math.random() * size;
      context.strokeStyle = 'rgba(6, 8, 12, 0.58)';
      context.lineWidth = 0.9 + Math.random() * 1.6;
      context.beginPath();
      context.moveTo(x, y);
      for (let segment = 0; segment < 6; segment += 1) {
        x += (Math.random() - 0.5) * 32;
        y += 10 + Math.random() * 24;
        context.lineTo(x, y);
      }
      context.stroke();
    }
    for (let i = 0; i < 10; i += 1) {
      const x = Math.random() * size;
      context.strokeStyle = 'rgba(4, 6, 10, 0.16)';
      context.lineWidth = 10 + Math.random() * 18;
      context.beginPath();
      context.moveTo(x, -20);
      context.bezierCurveTo(x + 35, size * 0.3, x - 35, size * 0.7, x + 10, size + 20);
      context.stroke();
    }
  });
}

/** Procedural roughness map for roads: glossy damp puddles/ice/polished tire tracks vs rough stone. */
export function getRoadRoughnessTexture(kind: string) {
  let cached = roadRoughnessCache.get(kind);
  if (!cached) {
    cached = markSharedTexture(
      makeProceduralTexture(
        512,
        2,
        64,
        (ctx, size) => {
          const isWet = kind === 'city' || kind === 'amazon';
          const isIce = kind === 'ice';
          ctx.fillStyle = isIce ? '#3a3a3a' : isWet ? '#787878' : '#d2d2d2';
          ctx.fillRect(0, 0, size, size);
          // Polished tire wear bands (darker = glossier)
          for (const lx of [0.24, 0.38, 0.62, 0.76]) {
            const g = ctx.createLinearGradient(size * (lx - 0.06), 0, size * (lx + 0.06), 0);
            g.addColorStop(0, 'rgba(0,0,0,0)');
            g.addColorStop(0.5, isWet ? 'rgba(20,20,20,0.58)' : 'rgba(60,60,60,0.3)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.fillRect(size * (lx - 0.06), 0, size * 0.12, size);
          }
          // Damp rain sheen patches in City/Amazon or specular ice patches in Antarctica
          const patchCount = isWet ? 48 : isIce ? 60 : 18;
          for (let i = 0; i < patchCount; i += 1) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const rx = 20 + Math.random() * 75;
            const ry = 30 + Math.random() * 110;
            const g = ctx.createRadialGradient(x, y, 4, x, y, Math.max(rx, ry));
            g.addColorStop(0, isWet || isIce ? 'rgba(25,25,25,0.75)' : 'rgba(145,145,145,0.28)');
            g.addColorStop(1, 'rgba(180,180,180,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          // Micro grain
          for (let i = 0; i < 8000; i += 1) {
            const v = Math.floor(140 + Math.random() * 115);
            ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
            ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
          }
        },
        true,
      ),
    );
    roadRoughnessCache.set(kind, cached);
  }
  return cached;
}

/** Procedural linear bump map for asphalt grain and surface micro-relief. */
export function getRoadBumpTexture(kind: string) {
  let cached = roadBumpCache.get(kind);
  if (!cached) {
    cached = markSharedTexture(
      makeProceduralTexture(
        HD_TEX_SIZE,
        2,
        64,
        (ctx, size) => {
          const scale = size / 512;
          ctx.fillStyle = '#808080';
          ctx.fillRect(0, 0, size, size);
          const count = Math.round(16000 * scale);
          for (let i = 0; i < count; i += 1) {
            const v = Math.floor(75 + Math.random() * 110);
            ctx.fillStyle = `rgb(${v},${v},${v})`;
            const s = (1.0 + Math.random() * 1.9) * scale;
            ctx.fillRect(Math.random() * size, Math.random() * size, s, s);
          }
        },
        true,
      ),
    );
    roadBumpCache.set(kind, cached);
  }
  return cached;
}

export function makeBarkTexture() {
  return makeProceduralTexture(512, 2, 5, (context, size) => {
    context.fillStyle = '#5e3d2b';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 4200; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      context.strokeStyle = `rgba(${32 + Math.random() * 58},${22 + Math.random() * 38},${14 + Math.random() * 24},0.55)`;
      context.lineWidth = 1.2 + Math.random() * 3.8;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (Math.random() - 0.5) * 12, y + 18 + Math.random() * 68);
      context.stroke();
    }
    // Deep bark ridges & mossy pockets
    for (let i = 0; i < 65; i += 1) {
      context.strokeStyle = i % 4 === 0 ? 'rgba(65, 112, 48, 0.42)' : 'rgba(20, 14, 10, 0.72)';
      context.lineWidth = 2.5 + Math.random() * 2;
      context.beginPath();
      context.ellipse(Math.random() * size, Math.random() * size, 5 + Math.random() * 14, 14 + Math.random() * 32, 0, 0, Math.PI * 2);
      context.stroke();
    }
  });
}

export function makeFoliageTexture() {
  return makeProceduralTexture(512, 2, 2, (context, size) => {
    context.fillStyle = '#245830';
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 11000; i += 1) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      context.save();
      context.translate(x, y);
      context.rotate(Math.random() * Math.PI);
      context.fillStyle = `rgba(${22 + Math.random() * 52},${78 + Math.random() * 115},${30 + Math.random() * 58},0.72)`;
      context.beginPath();
      context.ellipse(0, 0, 2 + Math.random() * 6, 1 + Math.random() * 2.5, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  });
}

export function makeStoneTexture(baseColor: string, repeatX: number, repeatY: number) {
  return makeProceduralTexture(512, repeatX, repeatY, (context, size) => {
    context.fillStyle = baseColor;
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 24000; i += 1) {
      const shade = Math.floor(48 + Math.random() * 118);
      context.fillStyle = `rgba(${shade},${shade + 5},${shade},${0.14 + Math.random() * 0.32})`;
      context.fillRect(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 4.5, 1.5 + Math.random() * 4.5);
    }
    for (let i = 0; i < 95; i += 1) {
      let x = Math.random() * size;
      let y = Math.random() * size;
      context.strokeStyle = i % 3 === 0 ? 'rgba(215, 222, 226, 0.25)' : 'rgba(20, 24, 22, 0.58)';
      context.lineWidth = 1.2 + Math.random() * 3;
      context.beginPath();
      context.moveTo(x, y);
      for (let segment = 0; segment < 6; segment += 1) {
        x += (Math.random() - 0.5) * 48;
        y += (Math.random() - 0.5) * 48;
        context.lineTo(x, y);
      }
      context.stroke();
    }
    for (let i = 0; i < 150; i += 1) {
      context.fillStyle = 'rgba(65, 108, 52, 0.22)';
      context.beginPath();
      context.ellipse(Math.random() * size, Math.random() * size, 6 + Math.random() * 22, 4 + Math.random() * 14, Math.random() * Math.PI, 0, Math.PI * 2);
      context.fill();
    }
  });
}

/** Crisp 512x512 terrain textures tailored per biome (fast procedural build). */
export function makeLevelTerrainTexture(baseColor: string, kind: string) {
  return makeProceduralTexture(512, 34, 34, (context, size) => {
    context.fillStyle = baseColor;
    context.fillRect(0, 0, size, size);
    for (let i = 0; i < 8500; i += 1) {
      const light = Math.random() > 0.5;
      context.fillStyle = light ? `rgba(255,255,255,${Math.random() * 0.14})` : `rgba(0,0,0,${Math.random() * 0.18})`;
      context.fillRect(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 3.5, 1.5 + Math.random() * 3.5);
    }

    if (kind === 'city') {
      context.fillStyle = '#38414a';
      context.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 64) {
        for (let x = 0; x < size; x += 64) {
          const shade = 52 + ((x * 7 + y * 13) % 24);
          context.fillStyle = `rgb(${shade}, ${shade + 7}, ${shade + 14})`;
          context.fillRect(x + 2, y + 2, 60, 60);
        }
      }
      context.strokeStyle = 'rgba(14, 18, 24, 0.55)';
      context.lineWidth = 3;
      for (let line = 0; line < size; line += 64) {
        context.beginPath();
        context.moveTo(line, 0);
        context.lineTo(line, size);
        context.stroke();
        context.beginPath();
        context.moveTo(0, line);
        context.lineTo(size, line);
        context.stroke();
      }
      for (let i = 0; i < 4500; i += 1) {
        context.fillStyle = Math.random() > 0.5 ? 'rgba(200,220,240,0.08)' : 'rgba(10,14,20,0.14)';
        context.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    }

    if (kind === 'ice') {
      for (let y = 0; y < size; y += 16) {
        const wave = Math.sin(y * 0.07) * 12;
        context.strokeStyle = 'rgba(255, 255, 255, 0.42)';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(-10, y);
        context.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size + 10, y);
        context.stroke();
        context.strokeStyle = 'rgba(120, 185, 215, 0.28)';
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(-10, y + 4);
        context.bezierCurveTo(size * 0.33, y + 4 + wave, size * 0.66, y + 4 - wave, size + 10, y + 4);
        context.stroke();
      }
      for (let i = 0; i < 80; i += 1) {
        let x = Math.random() * size;
        let y = Math.random() * size;
        context.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.62)' : 'rgba(58, 138, 188, 0.44)';
        context.lineWidth = 1.2 + Math.random() * 2.2;
        context.beginPath();
        context.moveTo(x, y);
        for (let segment = 0; segment < 5; segment += 1) {
          x += (Math.random() - 0.5) * 48;
          y += (Math.random() - 0.5) * 48;
          context.lineTo(x, y);
        }
        context.stroke();
      }
    }

    if (kind === 'mars') {
      for (let i = 0; i < 42; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const rx = 24 + Math.random() * 68;
        const ry = 14 + Math.random() * 40;
        const g = context.createRadialGradient(x, y, 2, x, y, rx);
        if (i % 3 === 0) {
          g.addColorStop(0, 'rgba(54, 18, 12, 0.36)');
          g.addColorStop(1, 'rgba(54, 18, 12, 0)');
        } else if (i % 3 === 1) {
          g.addColorStop(0, 'rgba(232, 122, 68, 0.3)');
          g.addColorStop(1, 'rgba(232, 122, 68, 0)');
        } else {
          g.addColorStop(0, 'rgba(138, 52, 32, 0.28)');
          g.addColorStop(1, 'rgba(138, 52, 32, 0)');
        }
        context.fillStyle = g;
        context.beginPath();
        context.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
        context.fill();
      }
      for (let y = 0; y < size; y += 12) {
        const wave = Math.sin(y * 0.08) * 14 + Math.cos(y * 0.04) * 7;
        context.strokeStyle = 'rgba(250, 162, 106, 0.34)';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(-10, y);
        context.bezierCurveTo(size * 0.33, y + wave, size * 0.66, y - wave, size + 10, y);
        context.stroke();
        context.strokeStyle = 'rgba(42, 14, 9, 0.38)';
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(-10, y + 4);
        context.bezierCurveTo(size * 0.33, y + 4 + wave, size * 0.66, y + 4 - wave, size + 10, y + 4);
        context.stroke();
      }
      for (let i = 0; i < 1200; i += 1) {
        const dark = Math.random() > 0.42;
        context.fillStyle = dark ? 'rgba(34, 13, 9, 0.56)' : 'rgba(244, 166, 114, 0.44)';
        const s = 1.2 + Math.random() * 2.8;
        context.fillRect(Math.random() * size, Math.random() * size, s, s);
      }
    } else if (kind === 'moon') {
      for (let i = 0; i < 85; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const radius = 4 + Math.random() * 22;
        const cg = context.createRadialGradient(x - radius * 0.25, y - radius * 0.2, 1, x, y, radius);
        cg.addColorStop(0, 'rgba(18, 20, 24, 0.36)');
        cg.addColorStop(0.75, 'rgba(42, 44, 48, 0.22)');
        cg.addColorStop(1, 'rgba(225, 228, 232, 0.24)');
        context.fillStyle = cg;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(235, 238, 242, 0.22)';
        context.lineWidth = 1.5;
        context.stroke();
      }
    }

    if (kind === 'desert') {
      for (let i = 0; i < 32; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 24 + Math.random() * 64;
        const g = context.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? 'rgba(248, 208, 138, 0.28)' : 'rgba(148, 96, 46, 0.24)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = g;
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fill();
      }
      for (let y = 0; y < size; y += 12) {
        const wave = Math.sin(y * 0.07) * 16;
        context.strokeStyle = 'rgba(255, 228, 168, 0.34)';
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(-20, y);
        context.bezierCurveTo(size * 0.3, y - wave, size * 0.7, y + wave, size + 20, y);
        context.stroke();
        context.strokeStyle = 'rgba(118, 76, 36, 0.28)';
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(-20, y + 4);
        context.bezierCurveTo(size * 0.3, y + 4 - wave, size * 0.7, y + 4 + wave, size + 20, y + 4);
        context.stroke();
      }
    }

    if (kind === 'mountain') {
      for (let i = 0; i < 42; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 14 + Math.random() * 40;
        const g = context.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, i % 3 === 0 ? 'rgba(238, 248, 255, 0.45)' : 'rgba(56, 64, 70, 0.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = g;
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fill();
      }
      for (let i = 0; i < 110; i += 1) {
        const y = Math.random() * size;
        context.strokeStyle = i % 3 === 0 ? 'rgba(235, 246, 255, 0.34)' : 'rgba(30, 36, 42, 0.32)';
        context.lineWidth = 1.2 + Math.random() * 3;
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(size, y + (Math.random() - 0.5) * 35);
        context.stroke();
      }
    }

    if (kind === 'amazon') {
      for (let i = 0; i < 38; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 18 + Math.random() * 48;
        const g = context.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, i % 2 === 0 ? 'rgba(24, 96, 44, 0.42)' : 'rgba(54, 42, 26, 0.34)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        context.fillStyle = g;
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context.fill();
      }
      for (let i = 0; i < 2800; i += 1) {
        context.save();
        context.translate(Math.random() * size, Math.random() * size);
        context.rotate(Math.random() * Math.PI);
        context.fillStyle = `rgba(${18 + Math.random() * 44},${86 + Math.random() * 124},${28 + Math.random() * 52},0.56)`;
        context.beginPath();
        context.ellipse(0, 0, 2 + Math.random() * 5, 1 + Math.random() * 2.5, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
      }
    }
  });
}

export function getTerrainTexture() {
  if (!terrainTextureCache) {
    terrainTextureCache = markSharedTexture(makeTerrainTexture());
  }
  return terrainTextureCache;
}

export function getRoadTexture(baseColor = '#6b737d') {
  let cached = roadTextureCache.get(baseColor);
  if (!cached) {
    cached = markSharedTexture(makeRoadTexture(baseColor));
    roadTextureCache.set(baseColor, cached);
  }
  return cached;
}

export function getBarkTexture() {
  if (!barkTextureCache) {
    barkTextureCache = markSharedTexture(makeBarkTexture());
  }
  return barkTextureCache;
}

export function getFoliageTexture() {
  if (!foliageTextureCache) {
    foliageTextureCache = markSharedTexture(makeFoliageTexture());
  }
  return foliageTextureCache;
}

export function getStoneTexture(baseColor: string, repeatX: number, repeatY: number) {
  const key = `${baseColor}|${repeatX}|${repeatY}`;
  let cached = stoneTextureCache.get(key);
  if (!cached) {
    cached = markSharedTexture(makeStoneTexture(baseColor, repeatX, repeatY));
    stoneTextureCache.set(key, cached);
  }
  return cached;
}

export function getLevelTerrainTexture(baseColor: string, kind: string) {
  const key = `${baseColor}|${kind}`;
  let cached = levelTerrainTextureCache.get(key);
  if (!cached) {
    cached = markSharedTexture(makeLevelTerrainTexture(baseColor, kind));
    levelTerrainTextureCache.set(key, cached);
  }
  return cached;
}

/** High-resolution 1024x1024 Sedimentary Martian canyon strata texture (Valles Marineris cliffs & arches). */
export function getMarsStrataTexture() {
  if (!marsStrataTextureCache) {
    marsStrataTextureCache = markSharedTexture(
      makeProceduralTexture(512, 2, 2, (context, size) => {
        const bands = [
          '#4a1b14',
          '#8f3b24',
          '#c45e38',
          '#692b1c',
          '#e28855',
          '#5a2319',
          '#ab4b2d',
          '#d87444',
          '#3d1610',
          '#9e462a',
          '#cc6f40',
          '#522017',
        ];
        const bandH = size / bands.length;
        for (let i = 0; i < bands.length; i += 1) {
          const g = context.createLinearGradient(0, i * bandH, 0, (i + 1) * bandH);
          g.addColorStop(0, bands[i]);
          g.addColorStop(1, bands[(i + 1) % bands.length]);
          context.fillStyle = g;
          context.fillRect(0, i * bandH, size, bandH + 2);
        }
        for (let y = 0; y < size; y += 8) {
          const isRim = y % 16 === 0;
          context.strokeStyle = isRim ? 'rgba(255, 190, 134, 0.38)' : 'rgba(22, 7, 4, 0.52)';
          context.lineWidth = isRim ? 2 : 2.8;
          context.beginPath();
          for (let x = 0; x <= size; x += 24) {
            const dy = Math.sin(x * 0.025 + y * 0.05) * 6 + Math.cos(x * 0.06 - y * 0.03) * 2.5;
            if (x === 0) context.moveTo(x, y + dy);
            else context.lineTo(x, y + dy);
          }
          context.stroke();
        }
        for (let i = 0; i < 60; i += 1) {
          let x = Math.random() * size;
          let y = Math.random() * size;
          context.strokeStyle = i % 4 === 0 ? 'rgba(20, 7, 5, 0.58)' : 'rgba(38, 14, 10, 0.38)';
          context.lineWidth = 1.4 + Math.random() * 2.6;
          context.beginPath();
          context.moveTo(x, y);
          for (let s = 0; s < 6; s += 1) {
            x += (Math.random() - 0.5) * 14;
            y += 12 + Math.random() * 24;
            context.lineTo(x, y);
          }
          context.stroke();
        }
        for (let i = 0; i < 7500; i += 1) {
          context.fillStyle =
            Math.random() > 0.5 ? 'rgba(255, 204, 155, 0.15)' : 'rgba(20, 7, 4, 0.2)';
          context.fillRect(Math.random() * size, Math.random() * size, 2, 2);
        }
      }),
    );
  }
  return marsStrataTextureCache;
}

/** Pitted volcanic Martian basalt rock texture for boulders & crater rims. */
export function getMarsBasaltTexture() {
  if (!marsBasaltTextureCache) {
    marsBasaltTextureCache = markSharedTexture(
      makeProceduralTexture(512, 2, 2, (context, size) => {
        context.fillStyle = '#5e291f';
        context.fillRect(0, 0, size, size);
        for (let i = 0; i < 18000; i += 1) {
          const light = Math.random() > 0.55;
          context.fillStyle = light ? 'rgba(198, 98, 58, 0.24)' : 'rgba(22, 9, 7, 0.3)';
          context.fillRect(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 3.5, 1.5 + Math.random() * 3.5);
        }
        for (let i = 0; i < 120; i += 1) {
          context.fillStyle = 'rgba(20, 8, 6, 0.48)';
          context.beginPath();
          context.arc(Math.random() * size, Math.random() * size, 2 + Math.random() * 6, 0, Math.PI * 2);
          context.fill();
        }
        for (let i = 0; i < 55; i += 1) {
          let x = Math.random() * size;
          let y = Math.random() * size;
          context.strokeStyle = 'rgba(218, 114, 68, 0.36)';
          context.lineWidth = 1.6;
          context.beginPath();
          context.moveTo(x, y);
          for (let s = 0; s < 5; s += 1) {
            x += (Math.random() - 0.5) * 38;
            y += (Math.random() - 0.5) * 38;
            context.lineTo(x, y);
          }
          context.stroke();
        }
      }),
    );
  }
  return marsBasaltTextureCache;
}

/** Photovoltaic silicon solar cell grid texture with silver busbars. */
export function getSolarCellTexture() {
  if (!solarCellTextureCache) {
    solarCellTextureCache = markSharedTexture(
      makeProceduralTexture(512, 2, 1, (context, size) => {
        const grad = context.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, '#0d2652');
        grad.addColorStop(0.5, '#1e4d91');
        grad.addColorStop(1, '#091b3d');
        context.fillStyle = grad;
        context.fillRect(0, 0, size, size);
        context.strokeStyle = 'rgba(175, 220, 255, 0.24)';
        context.lineWidth = 1.2;
        for (let y = 0; y < size; y += 12) {
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(size, y);
          context.stroke();
        }
        for (let x = 0; x < size; x += 64) {
          context.strokeStyle = '#a8d0f2';
          context.lineWidth = 3.5;
          context.beginPath();
          context.moveTo(x, 0);
          context.lineTo(x, size);
          context.stroke();
          context.strokeStyle = 'rgba(220, 240, 255, 0.58)';
          context.lineWidth = 1.5;
          context.beginPath();
          context.moveTo(x + 32, 0);
          context.lineTo(x + 32, size);
          context.stroke();
        }
        for (let y = 0; y < size; y += 128) {
          context.strokeStyle = '#a8d0f2';
          context.lineWidth = 4;
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(size, y);
          context.stroke();
        }
      }),
    );
  }
  return solarCellTextureCache;
}

/** Brushed stainless-steel Starship hull texture with weld rings, rivets & MARS-01 livery. */
export function getSpaceshipHullTexture() {
  if (!spaceshipHullTextureCache) {
    spaceshipHullTextureCache = markSharedTexture(
      makeProceduralTexture(512, 1, 1, (context, size) => {
        const grad = context.createLinearGradient(0, 0, size, 0);
        grad.addColorStop(0, '#c8d2dc');
        grad.addColorStop(0.35, '#f2f6fa');
        grad.addColorStop(0.65, '#b6c2ce');
        grad.addColorStop(1, '#cfd8e0');
        context.fillStyle = grad;
        context.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 48) {
          context.strokeStyle = 'rgba(40, 50, 62, 0.45)';
          context.lineWidth = 2.5;
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(size, y);
          context.stroke();
          context.fillStyle = 'rgba(60, 72, 85, 0.42)';
          for (let x = 8; x < size; x += 24) {
            context.fillRect(x, y + 5, 3, 3);
          }
        }
        for (let i = 0; i < 1600; i += 1) {
          context.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(45,55,68,0.09)';
          context.fillRect(Math.random() * size, Math.random() * size, 1, 12 + Math.random() * 28);
        }
        context.fillStyle = '#e84a3c';
        context.fillRect(0, size * 0.28, size, 18);
        context.fillStyle = '#182028';
        context.fillRect(0, size * 0.32, size, 8);
        context.fillStyle = '#182028';
        context.font = 'bold 44px Arial';
        context.textAlign = 'center';
        context.fillText('MARS-01', size * 0.5, size * 0.24);
        const dust = context.createLinearGradient(0, size * 0.72, 0, size);
        dust.addColorStop(0, 'rgba(176, 80, 44, 0)');
        dust.addColorStop(1, 'rgba(176, 80, 44, 0.55)');
        context.fillStyle = dust;
        context.fillRect(0, size * 0.72, size, size * 0.28);
      }),
    );
  }
  return spaceshipHullTextureCache;
}

/** Industrial sci-fi tech-plating with brushed grain, bolts, LEDs, dust & hazard stripes. */
export function getSciFiMetalTexture() {
  if (!sciFiMetalTextureCache) {
    sciFiMetalTextureCache = markSharedTexture(
      makeProceduralTexture(512, 2, 2, (context, size) => {
        context.fillStyle = '#36404b';
        context.fillRect(0, 0, size, size);
        for (let i = 0; i < 6000; i += 1) {
          context.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.14)';
          context.fillRect(Math.random() * size, Math.random() * size, 12 + Math.random() * 28, 1.5);
        }
        for (let y = 0; y < size; y += 128) {
          context.strokeStyle = 'rgba(10, 14, 20, 0.85)';
          context.lineWidth = 5;
          context.strokeRect(4, y + 4, size - 8, 120);
          context.strokeStyle = 'rgba(185, 92, 54, 0.26)';
          context.lineWidth = 2.5;
          context.strokeRect(10, y + 10, size - 20, 108);
          context.fillStyle = 'rgba(205, 220, 235, 0.48)';
          for (let x = 22; x < size; x += 64) {
            context.fillRect(x, y + 16, 7, 7);
            context.fillRect(x, y + 104, 7, 7);
          }
          context.fillStyle = '#5ce1e6';
          context.fillRect(size - 44, y + 22, 16, 6);
        }
        context.save();
        context.beginPath();
        context.rect(0, size - 36, size, 36);
        context.clip();
        context.fillStyle = '#e5a93c';
        context.fillRect(0, size - 36, size, 36);
        context.fillStyle = '#141920';
        for (let x = -48; x < size + 48; x += 48) {
          context.beginPath();
          context.moveTo(x, size - 36);
          context.lineTo(x + 24, size - 36);
          context.lineTo(x, size);
          context.lineTo(x - 24, size);
          context.closePath();
          context.fill();
        }
        context.restore();
      }),
    );
  }
  return sciFiMetalTextureCache;
}

/** Pressurized ribbed Martian habitat shell with warm illuminated porthole windows & mission stripes. */
export function getMarsHabitatTexture() {
  if (!marsHabitatTextureCache) {
    marsHabitatTextureCache = markSharedTexture(
      makeProceduralTexture(512, 2, 1, (context, size) => {
        context.fillStyle = '#e7e2d8';
        context.fillRect(0, 0, size, size);
        for (let x = 0; x < size; x += 64) {
          context.fillStyle = 'rgba(120, 115, 108, 0.22)';
          context.fillRect(x, 0, 6, size);
          context.strokeStyle = 'rgba(55, 58, 64, 0.45)';
          context.lineWidth = 2;
          context.beginPath();
          context.moveTo(x + 3, 0);
          context.lineTo(x + 3, size);
          context.stroke();
        }
        context.fillStyle = '#d9532f';
        context.fillRect(0, size * 0.62, size, 26);
        context.fillStyle = '#252c34';
        context.fillRect(0, size * 0.68, size, 8);
        for (let x = 32; x < size; x += 64) {
          context.fillStyle = '#252d36';
          context.beginPath();
          context.roundRect(x - 16, size * 0.34, 32, 42, 8);
          context.fill();
          const wg = context.createLinearGradient(x, size * 0.34, x, size * 0.34 + 42);
          wg.addColorStop(0, '#fff0b3');
          wg.addColorStop(1, '#ff9f43');
          context.fillStyle = wg;
          context.beginPath();
          context.roundRect(x - 12, size * 0.34 + 4, 24, 34, 6);
          context.fill();
        }
        const dust = context.createLinearGradient(0, size * 0.74, 0, size);
        dust.addColorStop(0, 'rgba(176, 82, 46, 0)');
        dust.addColorStop(1, 'rgba(176, 82, 46, 0.62)');
        context.fillStyle = dust;
        context.fillRect(0, size * 0.74, size, size * 0.26);
      }),
    );
  }
  return marsHabitatTextureCache;
}

/** Matching emissive map for Martian habitat warm glowing porthole windows! */
export function getMarsHabitatEmissiveTexture() {
  if (!marsHabitatEmissiveCache) {
    marsHabitatEmissiveCache = markSharedTexture(
      makeProceduralTexture(512, 2, 1, (context, size) => {
        context.fillStyle = '#000000';
        context.fillRect(0, 0, size, size);
        for (let x = 32; x < size; x += 64) {
          const wg = context.createLinearGradient(x, size * 0.34, x, size * 0.34 + 42);
          wg.addColorStop(0, '#ffe89a');
          wg.addColorStop(1, '#ff8f28');
          context.fillStyle = wg;
          context.beginPath();
          context.roundRect(x - 12, size * 0.34 + 4, 24, 34, 6);
          context.fill();
        }
      }),
    );
  }
  return marsHabitatEmissiveCache;
}

/** Pressurized cryogenic propellant tank texture (LOX / CH4 silos & spheres). */
export function getCryoTankTexture() {
  if (!cryoTankTextureCache) {
    cryoTankTextureCache = markSharedTexture(
      makeProceduralTexture(512, 1, 1, (context, size) => {
        context.fillStyle = '#dce4ea';
        context.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y += 64) {
          context.strokeStyle = 'rgba(42, 54, 66, 0.38)';
          context.lineWidth = 3;
          context.beginPath();
          context.moveTo(0, y);
          context.lineTo(size, y);
          context.stroke();
        }
        context.fillStyle = '#1f9bb0';
        context.fillRect(0, size * 0.28, size, 44);
        context.fillStyle = '#e58835';
        context.fillRect(0, size * 0.38, size, 24);
        context.fillStyle = '#151c24';
        context.font = 'bold 54px Arial';
        context.textAlign = 'center';
        context.fillText('LOX · CH4', size * 0.5, size * 0.6);
        const dust = context.createLinearGradient(0, size * 0.75, 0, size);
        dust.addColorStop(0, 'rgba(168, 78, 44, 0)');
        dust.addColorStop(1, 'rgba(168, 78, 44, 0.52)');
        context.fillStyle = dust;
        context.fillRect(0, size * 0.75, size, size * 0.25);
      }),
    );
  }
  return cryoTankTextureCache;
}

export function cloneTextureWithRepeat(texture: THREE.Texture, repeatX: number, repeatY: number) {
  const clone = texture.clone();
  clone.userData = { ...texture.userData, sharedTexture: false };
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = true;
  return clone;
}

export function makeTextSprite(text: string, background = '#ff5a36', foreground = '#ffffff') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const context = canvas.getContext('2d')!;
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = foreground;
  context.lineWidth = 12;
  context.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
  context.shadowColor = foreground;
  context.shadowBlur = 18;
  context.fillStyle = foreground;
  context.font = 'bold 96px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 88);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(14, 3.5, 1);
  return sprite;
}

export function getAtmosphereTexture(kind: AtmosphereKind) {
  const cached = atmosphereTextureCache.get(kind);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (kind === 'fireflies') {
    gradient.addColorStop(0, 'rgba(255,255,220,1)');
    gradient.addColorStop(0.2, 'rgba(220,255,140,0.95)');
    gradient.addColorStop(0.55, 'rgba(150,255,100,0.32)');
    gradient.addColorStop(1, 'rgba(120,255,80,0)');
  } else if (kind === 'sand') {
    gradient.addColorStop(0, 'rgba(255,235,180,0.92)');
    gradient.addColorStop(0.45, 'rgba(230,190,120,0.48)');
    gradient.addColorStop(1, 'rgba(210,160,90,0)');
  } else {
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.35, 'rgba(235,248,255,0.92)');
    gradient.addColorStop(1, 'rgba(220,240,255,0)');
  }
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.userData.sharedTexture = true;
  atmosphereTextureCache.set(kind, texture);
  return texture;
}
