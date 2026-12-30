import * as THREE from 'three';
import { getDesertDirtRoadTexture } from './biomeTextures';
import type { AtmosphereKind } from './types';

const atmosphereTextureCache = new Map<AtmosphereKind, THREE.Texture>();
let glassTextureCache: THREE.Texture | null = null;
let tireTextureCache: THREE.Texture | null = null;
let rimTextureCache: THREE.Texture | null = null;
let marsStrataTextureCache: THREE.Texture | null = null;
let marsBasaltTextureCache: THREE.Texture | null = null;
let solarCellTextureCache: THREE.Texture | null = null;
let spaceshipHullTextureCache: THREE.Texture | null = null;
let sciFiMetalTextureCache: THREE.Texture | null = null;
let marsHabitatTextureCache: THREE.Texture | null = null;
let marsHabitatEmissiveCache: THREE.Texture | null = null;
let cryoTankTextureCache: THREE.Texture | null = null;
const pbrBaseTextureCache = new Map<string, THREE.Texture>();
const pbrBaseVariants = new Map<string, THREE.Texture[]>();
const pbrTextureToBaseKey = new WeakMap<THREE.Texture, string>();
const pbrTextureCache = new Map<string, THREE.Texture>();
const pbrLoader = new THREE.TextureLoader();
let pbrOnLoadCallback: ((tex: THREE.Texture) => void) | null = null;

export function clearPbrOnLoadCallback() {
  pbrOnLoadCallback = null;
}

let maxTextureAnisotropy = 8;

export function setMaxTextureAnisotropy(maxAniso: number) {
  maxTextureAnisotropy = Math.max(4, Math.min(16, Math.round(maxAniso || 8)));
}

function getOrLoadBasePbrTexture(path: string, isColor: boolean): THREE.Texture {
  const baseKey = `${path}|${isColor ? 1 : 0}`;
  let base = pbrBaseTextureCache.get(baseKey);
  if (!base) {
    base = markSharedTexture(
      pbrLoader.load(path, (loaded) => {
        const variants = pbrBaseVariants.get(baseKey);
        if (variants) {
          for (let i = 0; i < variants.length; i += 1) {
            variants[i].needsUpdate = true;
          }
        }
        pbrOnLoadCallback?.(loaded);
      }),
    );
    base.wrapS = base.wrapT = THREE.RepeatWrapping;
    base.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    base.anisotropy = maxTextureAnisotropy;
    base.generateMipmaps = true;
    base.minFilter = THREE.LinearMipmapLinearFilter;
    base.magFilter = THREE.LinearFilter;
    pbrBaseTextureCache.set(baseKey, base);
    pbrTextureToBaseKey.set(base, baseKey);
  }
  return base;
}

function loadPbrTexture(path: string, repeatX: number, repeatY: number, isColor: boolean): THREE.Texture {
  const key = `${path}|${repeatX}|${repeatY}|${isColor ? 1 : 0}`;
  let cached = pbrTextureCache.get(key);
  if (!cached) {
    const baseKey = `${path}|${isColor ? 1 : 0}`;
    const base = getOrLoadBasePbrTexture(path, isColor);
    if (repeatX === 1 && repeatY === 1) {
      cached = base;
    } else {
      cached = markSharedTexture(base.clone());
      cached.source = base.source;
      cached.repeat.set(repeatX, repeatY);
      cached.anisotropy = maxTextureAnisotropy;
      cached.needsUpdate = Boolean(base.image);
      pbrTextureToBaseKey.set(cached, baseKey);
      const list = pbrBaseVariants.get(baseKey);
      if (list) list.push(cached);
      else pbrBaseVariants.set(baseKey, [cached]);
    }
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

export function getPbrRoadSet(detail: string, repeatX = 2, repeatY = 64) {
  if (detail === 'desert') {
    const desertMap =
      repeatX === 2 && repeatY === 64
        ? getDesertDirtRoadTexture()
        : cloneTextureWithRepeat(getDesertDirtRoadTexture(), repeatX, repeatY);
    return {
      map: desertMap,
      normalMap: loadPbrTexture('./textures/pbr/sand_norm.webp', repeatX, repeatY, false),
      roughnessMap: loadPbrTexture('./textures/pbr/sand_rough.webp', repeatX, repeatY, false),
      tintHex: 0xf2d8ba,
    };
  }
  const family =
    detail === 'ice'
      ? 'snow'
      : detail === 'mars'
        ? 'rock'
        : 'asphalt';
  const tintHex =
    detail === 'ice'
      ? 0xb8dae8
      : detail === 'mars'
        ? 0xa45642
        : detail === 'amazon'
          ? 0xd6cfc5
          : 0xffffff;
  return {
    map: loadPbrTexture(`./textures/pbr/${family}_diff.webp`, repeatX, repeatY, true),
    normalMap: loadPbrTexture(`./textures/pbr/${family}_norm.webp`, repeatX, repeatY, false),
    roughnessMap: loadPbrTexture(`./textures/pbr/${family}_rough.webp`, repeatX, repeatY, false),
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
  clone.source = texture.source;
  clone.userData = { ...texture.userData, sharedTexture: false };
  clone.repeat.set(repeatX, repeatY);
  clone.needsUpdate = Boolean(texture.image);
  const baseKey = pbrTextureToBaseKey.get(texture);
  if (baseKey) {
    const list = pbrBaseVariants.get(baseKey);
    if (list) list.push(clone);
    else pbrBaseVariants.set(baseKey, [clone]);
  }
  return clone;
}

/**
 * Fixed 3D signboard mesh (no camera billboarding) with illuminated front & back faces.
 */
export function makeTextBoard(
  text: string,
  background = '#1c120d',
  foreground = '#ffd166',
  width = 10,
  height = 2.5,
  depth = 0.24,
) {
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
  context.shadowBlur = 16;
  context.fillStyle = foreground;
  context.font = 'bold 96px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 88);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.42,
    roughness: 0.45,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x261d18, metalness: 0.45, roughness: 0.55 });
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth),
    [frameMat, frameMat, frameMat, frameMat, faceMat, faceMat],
  );
  return mesh;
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
