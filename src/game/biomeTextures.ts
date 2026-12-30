import * as THREE from 'three';
import { makeProceduralTexture, markSharedTexture } from './textures';

const cache = new Map<string, THREE.Texture>();

function cached(key: string, build: () => THREE.Texture): THREE.Texture {
  let tex = cache.get(key);
  if (!tex) {
    tex = markSharedTexture(build());
    cache.set(key, tex);
  }
  return tex;
}

/** Woodland/Alpine chalet facade: stone masonry base, timber upper wall, warm lit paned windows. */
export function getCabinFacadeTexture() {
  return cached('cabinFacade', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      ctx.fillStyle = '#7b5030';
      ctx.fillRect(0, 0, size, size * 0.68);
      for (let y = 0; y < size * 0.68; y += 28) {
        const lg = ctx.createLinearGradient(0, y, 0, y + 28);
        lg.addColorStop(0, 'rgba(175, 118, 68, 0.22)');
        lg.addColorStop(0.5, 'rgba(0,0,0,0)');
        lg.addColorStop(1, 'rgba(28, 16, 8, 0.45)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, y, size, 28);
        ctx.strokeStyle = 'rgba(26, 14, 7, 0.62)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#6c7275';
      ctx.fillRect(0, size * 0.68, size, size * 0.32);
      for (let y = size * 0.68; y < size; y += 24) {
        const off = ((y - size * 0.68) / 24) % 2 === 0 ? 0 : 20;
        for (let x = off; x < size; x += 40) {
          ctx.fillStyle = (x + y) % 80 === 0 ? 'rgba(92, 98, 102, 0.5)' : 'rgba(122, 126, 130, 0.4)';
          ctx.fillRect(x + 2, y + 2, 36, 20);
          ctx.strokeStyle = 'rgba(24, 28, 32, 0.6)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, 38, 22);
        }
      }
      for (const wx of [size * 0.24, size * 0.72]) {
        const wy = size * 0.24;
        ctx.fillStyle = '#2d1c10';
        ctx.fillRect(wx - 44, wy - 8, 88, 96);
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + 80);
        wg.addColorStop(0, '#fff5be');
        wg.addColorStop(1, '#ff9830');
        ctx.fillStyle = wg;
        ctx.fillRect(wx - 34, wy + 2, 68, 76);
        ctx.fillStyle = '#2d1c10';
        ctx.fillRect(wx - 3, wy, 6, 80);
        ctx.fillRect(wx - 36, wy + 38, 72, 6);
      }
    }),
  );
}

/** Emissive mask for warm glowing cabin & alpine chalet windows! */
export function getCabinEmissiveTexture() {
  return cached('cabinEmissive', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);
      for (const wx of [size * 0.24, size * 0.72]) {
        const wy = size * 0.24;
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + 80);
        wg.addColorStop(0, '#fff2b0');
        wg.addColorStop(1, '#ff8e24');
        ctx.fillStyle = wg;
        ctx.fillRect(wx - 34, wy + 2, 68, 76);
        ctx.fillStyle = '#000000';
        ctx.fillRect(wx - 3, wy, 6, 80);
        ctx.fillRect(wx - 36, wy + 38, 72, 6);
      }
    }),
  );
}

/** High-res 1024px layered golden Nubian sandstone strata for Desert mesas, arches & Giza pyramids. */
export function getDesertSandstoneTexture() {
  return cached('desertSandstone', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      const bands = ['#c89858', '#b07b42', '#dcb272', '#9a6835', '#e4c286', '#ba864b', '#cfa160', '#a4703c'];
      const bh = size / bands.length;
      for (let i = 0; i < bands.length; i += 1) {
        const g = ctx.createLinearGradient(0, i * bh, 0, (i + 1) * bh);
        g.addColorStop(0, bands[i]);
        g.addColorStop(1, bands[(i + 1) % bands.length]);
        ctx.fillStyle = g;
        ctx.fillRect(0, i * bh, size, bh + 2);
      }
      for (let y = 0; y < size; y += 24) {
        ctx.strokeStyle = 'rgba(66, 38, 16, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 228, 178, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, y + 2);
        ctx.lineTo(size, y + 2);
        ctx.stroke();
        const off = (y / 24) % 2 === 0 ? 0 : 28;
        for (let x = off; x < size; x += 56) {
          ctx.strokeStyle = 'rgba(66, 38, 16, 0.36)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 24);
          ctx.stroke();
        }
      }
      for (let i = 0; i < 7500; i += 1) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 234, 188, 0.16)' : 'rgba(78, 44, 18, 0.18)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    }),
  );
}

/**
 * Natural stratified desert canyon & mesa rock texture (wavy sedimentary layers,
 * vertical erosion cracks, mineral grit — no masonry bricks).
 */
export function getCanyonRockTexture() {
  return cached('canyonRock', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      const palette = [
        '#b85432',
        '#d47a46',
        '#9c3e24',
        '#e09a5c',
        '#7d2f1c',
        '#c9683b',
        '#e8b478',
        '#a8482a',
        '#8c3720',
        '#d9874e',
      ];
      for (let y = 0; y < size; y += 2) {
        const bandFloat = (y / size) * palette.length + Math.sin(y * 0.04) * 0.45;
        const idx = Math.abs(Math.floor(bandFloat)) % palette.length;
        ctx.fillStyle = palette[idx];
        ctx.fillRect(0, y, size, 2);
      }
      for (let s = 0; s < 28; s += 1) {
        const baseY = (s / 28) * size;
        ctx.strokeStyle = s % 3 === 0 ? 'rgba(45, 16, 8, 0.48)' : 'rgba(255, 214, 158, 0.28)';
        ctx.lineWidth = 1.5 + (s % 3) * 0.8;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const wy = baseY + Math.sin((x / size) * Math.PI * 4 + s * 1.3) * 6 + Math.cos((x / size) * Math.PI * 8 + s) * 2.5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      for (let c = 0; c < 36; c += 1) {
        let cx = (c * 97) % size;
        let cy = (c * 53) % size;
        const len = 36 + (c % 5) * 18;
        ctx.strokeStyle = c % 2 === 0 ? 'rgba(38, 12, 6, 0.42)' : 'rgba(245, 190, 130, 0.18)';
        ctx.lineWidth = 1.2 + (c % 3) * 0.6;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let step = 0; step < 6; step += 1) {
          cx += Math.sin(c * 2.1 + step) * 5;
          cy += len / 6;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 12000; i += 1) {
        const x = (i * 79) % size;
        const y = (i * 149) % size;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(35, 12, 5, 0.2)' : i % 3 === 1 ? 'rgba(255, 224, 175, 0.16)' : 'rgba(130, 48, 22, 0.18)';
        ctx.fillRect(x, y, 2, 2);
      }
    }),
  );
}

/**
 * Desert rally dirt-track road texture: sun-baked sandy shoulders, compacted
 * dual tire-rut tracks, scattered pebbles, and subtle longitudinal streaks.
 */
export function getDesertDirtRoadTexture() {
  return cached('desertDirtRoad', () =>
    makeProceduralTexture(512, 1, 56, (ctx, size) => {
      // Base cross-road gradient: sandy edges -> compacted ochre -> dark tire ruts -> dusty crown
      const grad = ctx.createLinearGradient(0, 0, size, 0);
      grad.addColorStop(0.0, '#d4a168');
      grad.addColorStop(0.12, '#b97e48');
      grad.addColorStop(0.24, '#8c552b');
      grad.addColorStop(0.36, '#a66b3a');
      grad.addColorStop(0.5, '#ba7e48');
      grad.addColorStop(0.64, '#a66b3a');
      grad.addColorStop(0.76, '#8c552b');
      grad.addColorStop(0.88, '#b97e48');
      grad.addColorStop(1.0, '#d4a168');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Longitudinal tire grooves & wind-swept dust streaks
      for (let i = 0; i < 65; i += 1) {
        const x = (i / 65) * size + Math.sin(i * 2.7) * 4;
        const inRut = (x > size * 0.18 && x < size * 0.34) || (x > size * 0.66 && x < size * 0.82);
        ctx.strokeStyle = inRut ? 'rgba(68, 34, 14, 0.24)' : 'rgba(235, 192, 134, 0.14)';
        ctx.lineWidth = inRut ? 3 + (i % 3) : 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.sin(i) * 3, size);
        ctx.stroke();
      }
    }),
  );
}

/**
 * Painted Egyptian Winged Sun Disk (Disco Solare Alato) cornice lintel texture
 * with crimson solar orb, turquoise/gold/terracotta wings, and hieroglyphic border.
 */
export function getEgyptianWingedDiskTexture() {
  return cached('egyptianWingedDisk', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      // Aged temple sandstone backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, size);
      bg.addColorStop(0, '#bfa074');
      bg.addColorStop(0.5, '#d1b386');
      bg.addColorStop(1, '#a38358');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Top & bottom carved frieze borders (alternating turquoise, terracotta & gold blocks)
      const borderColors = ['#2e7d7b', '#a83c28', '#d4a246', '#3b332b'];
      for (let x = 0; x < size; x += 24) {
        ctx.fillStyle = borderColors[(x / 24) % borderColors.length];
        ctx.fillRect(x, 14, 20, 26);
        ctx.fillRect(x, size - 40, 20, 26);
      }
      ctx.strokeStyle = 'rgba(42, 26, 12, 0.7)';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 46, size - 16, size - 92);

      // Sweeping symmetrical wings (3 feather tiers: gold, turquoise, terracotta)
      const cx = size * 0.5;
      const cy = size * 0.5;
      const wingTiers = [
        { color: '#2b7a78', span: 230, h: 110, yOff: 18 },
        { color: '#c9933b', span: 210, h: 78, yOff: -4 },
        { color: '#a83b24', span: 185, h: 48, yOff: -24 },
      ];
      for (const tier of wingTiers) {
        ctx.fillStyle = tier.color;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(cx + side * 34, cy + tier.yOff - tier.h * 0.35);
          ctx.quadraticCurveTo(cx + side * (tier.span * 0.65), cy + tier.yOff - tier.h * 0.6, cx + side * tier.span, cy + tier.yOff - tier.h * 0.1);
          ctx.quadraticCurveTo(cx + side * (tier.span * 0.65), cy + tier.yOff + tier.h * 0.65, cx + side * 34, cy + tier.yOff + tier.h * 0.42);
          ctx.closePath();
          ctx.fill();
          // Feather lines
          ctx.strokeStyle = 'rgba(32, 20, 10, 0.55)';
          ctx.lineWidth = 2;
          for (let f = 1; f <= 9; f += 1) {
            const fx = cx + side * (40 + f * ((tier.span - 46) / 9));
            ctx.beginPath();
            ctx.moveTo(fx, cy + tier.yOff - tier.h * 0.25);
            ctx.lineTo(fx + side * 8, cy + tier.yOff + tier.h * 0.35);
            ctx.stroke();
          }
        }
      }

      // Central Crimson Solar Orb & twin gold uraei cobras
      ctx.fillStyle = '#b52b1d';
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5b94c';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Subtle weathered sandstone speckles
      for (let i = 0; i < 3200; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(35, 22, 10, 0.14)' : 'rgba(255, 236, 198, 0.12)';
        ctx.fillRect((i * 83) % size, (i * 131) % size, 2, 2);
      }
    }),
  );
}

/**
 * Rich painted Egyptian temple pillar mural texture with carved figure panels,
 * terracotta/turquoise/gold reliefs, and vertical hieroglyphic columns.
 */
export function getEgyptianMuralTexture() {
  return cached('egyptianMural', () =>
    makeProceduralTexture(512, 1, 2, (ctx, size) => {
      ctx.fillStyle = '#bfa072';
      ctx.fillRect(0, 0, size, size);

      // Horizontal carved register bands
      const rows = 4;
      const rh = size / rows;
      for (let r = 0; r < rows; r += 1) {
        const y0 = r * rh;
        ctx.fillStyle = r % 2 === 0 ? '#c9ab7c' : '#b8986a';
        ctx.fillRect(0, y0, size, rh);
        // Painted divider band
        ctx.fillStyle = '#2d706e';
        ctx.fillRect(0, y0, size, 10);
        ctx.fillStyle = '#9c3622';
        ctx.fillRect(0, y0 + 10, size, 6);
        ctx.strokeStyle = 'rgba(40, 24, 10, 0.65)';
        ctx.lineWidth = 3;
        ctx.strokeRect(4, y0 + 18, size - 8, rh - 22);

        // Painted stylized Egyptian figures in each panel
        for (let f = 0; f < 3; f += 1) {
          const fx = 86 + f * 170;
          const fy = y0 + 34;
          // Body (terracotta ochre)
          ctx.fillStyle = f % 2 === 0 ? '#9e4326' : '#c98e3e';
          ctx.fillRect(fx - 12, fy + 26, 24, 34);
          // White/gold kilt
          ctx.fillStyle = '#e8dcc0';
          ctx.fillRect(fx - 14, fy + 52, 28, 22);
          // Turquoise broad collar
          ctx.fillStyle = '#2a7d7b';
          ctx.fillRect(fx - 16, fy + 24, 32, 10);
          // Head & headdress (Anubis black jackal or Pharaoh crown)
          ctx.fillStyle = f === 1 ? '#22201e' : '#9e4326';
          ctx.beginPath();
          ctx.arc(fx, fy + 14, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#d4a33d';
          ctx.fillRect(fx - 9, fy - 4, 18, 12);
          // Legs
          ctx.fillStyle = '#9e4326';
          ctx.fillRect(fx - 12, fy + 74, 9, 26);
          ctx.fillRect(fx + 3, fy + 74, 9, 26);
          // Staff
          ctx.strokeStyle = '#d4a33d';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(fx + 26, fy + 12);
          ctx.lineTo(fx + 26, fy + 98);
          ctx.stroke();

          // Vertical hieroglyph column next to each figure
          ctx.fillStyle = '#3d2814';
          for (let h = 0; h < 6; h += 1) {
            const hy = fy + 10 + h * 14;
            if ((h + f + r) % 3 === 0) {
              ctx.fillRect(fx - 44, hy, 18, 5);
            } else if ((h + f + r) % 3 === 1) {
              ctx.beginPath();
              ctx.arc(fx - 35, hy + 4, 5, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.fillStyle = '#2a7d7b';
              ctx.fillRect(fx - 42, hy, 14, 8);
              ctx.fillStyle = '#3d2814';
            }
          }
        }
      }

      // Stone weathering & grime
      for (let i = 0; i < 6000; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(32, 18, 8, 0.16)' : 'rgba(255, 238, 200, 0.1)';
        ctx.fillRect((i * 73) % size, (i * 137) % size, 2, 2);
      }
    }),
  );
}

/**
 * Ancient Egyptian carved sandstone flagstone pavers for the dark pyramid interior floor.
 */
export function getAncientFlagstoneTexture() {
  return cached('ancientFlagstone', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = '#4a3a2a';
      ctx.fillRect(0, 0, size, size);

      const rows = 8;
      const rh = size / rows;
      const stoneShades = ['#7d654b', '#6e573f', '#8c7256', '#614c37', '#786048'];
      for (let r = 0; r < rows; r += 1) {
        const y = r * rh;
        const offset = (r % 2) * 48;
        let x = -offset;
        let colIdx = r * 3;
        while (x < size) {
          const w = 78 + ((colIdx * 29) % 52);
          ctx.fillStyle = stoneShades[colIdx % stoneShades.length];
          ctx.fillRect(x + 3, y + 3, w - 6, rh - 6);
          // Warm sunlit bevel highlight on stone edge
          ctx.strokeStyle = 'rgba(220, 185, 138, 0.22)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 4, y + 4, w - 8, rh - 8);
          // Dark mortar joint
          ctx.strokeStyle = 'rgba(18, 12, 8, 0.72)';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 1, y + 1, w - 2, rh - 2);
          x += w;
          colIdx += 1;
        }
      }
      // Fine dusty stone grit
      for (let i = 0; i < 4500; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 16, 10, 0.22)' : 'rgba(222, 186, 138, 0.14)';
        ctx.fillRect((i * 97) % size, (i * 163) % size, 2, 2);
      }
    }),
  );
}

/**
 * Weathered Giza limestone masonry blocks for the colossal sloped Great Pyramid exterior.
 */
export function getGizaMasonryTexture() {
  return cached('gizaMasonry', () =>
    makeProceduralTexture(512, 16, 2, (ctx, size) => {
      ctx.fillStyle = '#5c4732';
      ctx.fillRect(0, 0, size, size);

      const rows = 8;
      const rh = size / rows;
      const shades = ['#9c7f5c', '#8f7250', '#ab8d68', '#806444', '#a38560', '#947755'];
      for (let r = 0; r < rows; r += 1) {
        const y = r * rh;
        const offset = (r % 2) * 32;
        let x = -offset;
        let idx = r * 7;
        while (x < size) {
          const w = 52 + ((idx * 19) % 36);
          ctx.fillStyle = shades[idx % shades.length];
          ctx.fillRect(x + 2, y + 2, w - 4, rh - 4);
          // Chiseled top highlight & bottom shadow for 3D block depth
          ctx.fillStyle = 'rgba(240, 212, 168, 0.24)';
          ctx.fillRect(x + 2, y + 2, w - 4, 4);
          ctx.fillStyle = 'rgba(32, 20, 10, 0.45)';
          ctx.fillRect(x + 2, y + rh - 6, w - 4, 4);
          ctx.strokeStyle = 'rgba(28, 18, 8, 0.65)';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 1, y + 1, w - 2, rh - 2);
          x += w;
          idx += 1;
        }
      }
      for (let i = 0; i < 4500; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(28, 18, 8, 0.2)' : 'rgba(235, 205, 160, 0.14)';
        ctx.fillRect((i * 89) % size, (i * 151) % size, 2, 2);
      }
    }),
  );
}

/** Weathered 1950s Route 66 diner stucco wall with turquoise/coral stripes and desert dust aging. */
export function getDinerFacadeTexture() {
  return cached('dinerFacade', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      // Warm cream stucco base
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, '#f3e5cc');
      grad.addColorStop(0.7, '#e8d5b5');
      grad.addColorStop(1, '#c9ab82'); // Desert dust near ground
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Horizontal 1950s turquoise & coral racing stripes
      ctx.fillStyle = '#249ea0';
      ctx.fillRect(0, size * 0.68, size, 48);
      ctx.fillStyle = '#d63229';
      ctx.fillRect(0, size * 0.65, size, 12);
      ctx.fillStyle = '#e6edf2';
      ctx.fillRect(0, size * 0.64, size, 5);
      ctx.fillRect(0, size * 0.77, size, 5);

      // Subtle vertical stucco seam lines & weathered cracks
      ctx.strokeStyle = 'rgba(110, 82, 52, 0.22)';
      ctx.lineWidth = 2;
      for (let x = 64; x < size; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      for (let i = 0; i < 4500; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(105, 76, 46, 0.12)' : 'rgba(255, 248, 232, 0.14)';
        ctx.fillRect((i * 79) % size, (i * 137) % size, 2, 2);
      }
    }),
  );
}

/** Warm illuminated 1950s diner interior seen through the panoramic front windows. */
export function getDinerWindowTexture() {
  return cached('dinerWindow', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      // Warm amber diner interior glow
      const bg = ctx.createLinearGradient(0, 0, 0, size);
      bg.addColorStop(0, '#4a2a12');
      bg.addColorStop(0.35, '#c97c2c');
      bg.addColorStop(0.85, '#f2b857');
      bg.addColorStop(1, '#7a441a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);

      // Retro checkerboard back wall band
      const tile = 24;
      for (let y = Math.floor(size * 0.45); y < size * 0.65; y += tile) {
        for (let x = 0; x < size; x += tile) {
          ctx.fillStyle = ((x / tile + y / tile) % 2 === 0) ? 'rgba(30, 20, 14, 0.55)' : 'rgba(255, 240, 205, 0.45)';
          ctx.fillRect(x, y, tile, tile);
        }
      }
      // Hanging glowing diner pendant lamps
      for (let x = 85; x < size; x += 170) {
        ctx.strokeStyle = '#261810';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 95);
        ctx.stroke();
        ctx.fillStyle = '#fff3c4';
        ctx.beginPath();
        ctx.arc(x, 110, 26, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 232, 150, 0.35)';
        ctx.beginPath();
        ctx.arc(x, 130, 56, 0, Math.PI * 2);
        ctx.fill();
      }
      // Red vinyl counter booths silhouette at bottom
      ctx.fillStyle = '#9c221b';
      for (let x = 35; x < size; x += 125) {
        ctx.fillRect(x, size * 0.72, 85, size * 0.28);
      }
      // Diagonal glass reflection streaks
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 18;
      for (let x = -60; x < size; x += 140) {
        ctx.beginPath();
        ctx.moveTo(x, size);
        ctx.lineTo(x + 120, 0);
        ctx.stroke();
      }
    }),
  );
}

/** Vintage 1950s gas pump mechanical price/gallon dial face. */
export function getVintagePumpDialTexture() {
  return cached('vintagePumpDial', () =>
    makeProceduralTexture(256, 1, 1, (ctx, size) => {
      ctx.fillStyle = '#f5ebd4';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#b82921';
      ctx.lineWidth = 12;
      ctx.strokeRect(10, 10, size - 20, size - 20);

      // Header badge
      ctx.fillStyle = '#b82921';
      ctx.fillRect(28, 26, size - 56, 42);
      ctx.fillStyle = '#fff5d6';
      ctx.font = 'bold 26px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('PREMIUM 98', size / 2, 56);

      // Mechanical digit counters
      const labels = ['SALE $', 'GALLONS'];
      for (let r = 0; r < 2; r += 1) {
        const y = 92 + r * 68;
        ctx.fillStyle = '#2b241d';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(labels[r], size / 2, y);
        ctx.fillStyle = '#181818';
        ctx.fillRect(42, y + 8, size - 84, 34);
        ctx.fillStyle = '#f5f5f0';
        ctx.font = 'bold 24px monospace';
        ctx.fillText(r === 0 ? '0 4 . 8 5' : '1 2 . 4 0', size / 2, y + 33);
      }
    }),
  );
}

/** Retro 1950s illuminated red soda vending machine front. */
export function getSodaMachineTexture() {
  return cached('sodaMachine', () =>
    makeProceduralTexture(256, 1, 1, (ctx, size) => {
      ctx.fillStyle = '#c9261e';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#e6edf2';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, size - 20, size - 20);
      // Glowing marquee
      ctx.fillStyle = '#fff2cc';
      ctx.fillRect(26, 26, size - 52, 84);
      ctx.fillStyle = '#c9261e';
      ctx.font = 'bold 34px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('ICE COLD', size / 2, 62);
      ctx.fillText('COLA', size / 2, 98);
      // Selection buttons & chute
      ctx.fillStyle = '#dfe6eb';
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(38 + i * 48, 130, 34, 22);
      }
      ctx.fillStyle = '#1c1e20';
      ctx.fillRect(44, 178, size - 88, 52);
    }),
  );
}

/** Monumental weathered Mokattam limestone specifically sculpted for the Great Sphinx of Giza. */
export function getSphinxLimestoneTexture() {
  return cached('sphinxLimestone', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      const layers = ['#dbb67c', '#c89e62', '#e5c68e', '#b6894e', '#d6ae72', '#c09256', '#e0be84', '#ae8046'];
      const lh = size / layers.length;
      for (let i = 0; i < layers.length; i += 1) {
        const g = ctx.createLinearGradient(0, i * lh, 0, (i + 1) * lh);
        g.addColorStop(0, layers[i]);
        g.addColorStop(1, layers[(i + 1) % layers.length]);
        ctx.fillStyle = g;
        ctx.fillRect(0, i * lh, size, lh + 2);
      }
      for (let y = 0; y < size; y += 12) {
        ctx.strokeStyle = y % 24 === 0 ? 'rgba(255, 238, 198, 0.26)' : 'rgba(82, 52, 22, 0.34)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 24) {
          const dy = Math.sin(x * 0.025 + y * 0.06) * 3.5;
          if (x === 0) ctx.moveTo(x, y + dy);
          else ctx.lineTo(x, y + dy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 8000; i += 1) {
        ctx.fillStyle = Math.random() > 0.48 ? 'rgba(255, 240, 205, 0.15)' : 'rgba(72, 44, 18, 0.17)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
      for (let i = 0; i < 90; i += 1) {
        ctx.fillStyle = 'rgba(72, 46, 20, 0.24)';
        ctx.beginPath();
        ctx.ellipse(Math.random() * size, Math.random() * size, 3 + Math.random() * 9, 1.5 + Math.random() * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  );
}

/** Royal Egyptian pleated Nemes headdress texture: alternating burnished gold & deep lapis lazuli stripes! */
export function getSphinxNemesTexture() {
  return cached('sphinxNemes', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      const stripeH = 24;
      for (let y = 0; y < size; y += stripeH) {
        const isGold = Math.floor(y / stripeH) % 2 === 0;
        const g = ctx.createLinearGradient(0, y, 0, y + stripeH);
        if (isGold) {
          g.addColorStop(0, '#f0c558');
          g.addColorStop(0.5, '#d49d35');
          g.addColorStop(1, '#a87722');
        } else {
          g.addColorStop(0, '#24589e');
          g.addColorStop(0.5, '#173a6e');
          g.addColorStop(1, '#0f274d');
        }
        ctx.fillStyle = g;
        ctx.fillRect(0, y, size, stripeH);
        // Pleat shadow seam
        ctx.strokeStyle = 'rgba(18, 12, 6, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      // Ancient weathered sandstone dust & gold-leaf patina
      for (let i = 0; i < 10000; i += 1) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(235, 204, 148, 0.16)' : 'rgba(25, 18, 10, 0.14)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    }),
  );
}

/** Carved sandstone with golden/ochre ancient hieroglyphic bands for Desert obelisks, Dream Stele & arches. */
export function getHieroglyphTexture() {
  return cached('hieroglyph', () =>
    makeProceduralTexture(512, 1, 2, (ctx, size) => {
      ctx.fillStyle = '#cfa062';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 14000; i += 1) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,235,190,0.15)' : 'rgba(88,52,20,0.19)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
      ctx.strokeStyle = '#6b411c';
      ctx.lineWidth = 5;
      for (let x = 64; x < size; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      ctx.fillStyle = '#5a3414';
      for (let y = 24; y < size; y += 52) {
        for (let col = 0; col < 4; col += 1) {
          const cx = col * 128 + 64;
          const kind = (col + Math.floor(y / 52)) % 5;
          if (kind === 0) {
            // Sun disk / Eye of Horus glyph
            ctx.beginPath();
            ctx.arc(cx, y + 16, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#e5b246';
            ctx.beginPath();
            ctx.arc(cx, y + 16, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#5a3414';
          } else if (kind === 1) {
            // Ankh-inspired symbol
            ctx.strokeStyle = '#5a3414';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.arc(cx, y + 8, 8, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillRect(cx - 16, y + 18, 32, 6);
            ctx.fillRect(cx - 3, y + 16, 6, 22);
          } else if (kind === 2) {
            // Pyramid triad
            ctx.beginPath();
            ctx.moveTo(cx, y);
            ctx.lineTo(cx + 20, y + 30);
            ctx.lineTo(cx - 20, y + 30);
            ctx.closePath();
            ctx.fill();
          } else if (kind === 3) {
            // Royal Cartouche
            ctx.strokeStyle = '#dca238';
            ctx.lineWidth = 4;
            ctx.strokeRect(cx - 22, y + 4, 44, 26);
            ctx.fillStyle = '#1e4c8a';
            ctx.fillRect(cx - 12, y + 12, 24, 10);
            ctx.fillStyle = '#5a3414';
          } else {
            // Scarab/waves
            ctx.fillRect(cx - 24, y + 6, 48, 6);
            ctx.fillRect(cx - 18, y + 18, 36, 6);
            ctx.fillRect(cx - 12, y + 30, 24, 5);
          }
        }
      }
    }),
  );
}

/** Architectural skyscraper glass curtain-wall texture (3 glowing cyber/modern variants, 512px). */
export function getCityTowerTexture(variant: 0 | 1 | 2) {
  return cached(`cityTower:${variant}`, () =>
    makeProceduralTexture(512, 1, 2, (ctx, size) => {
      const bases = ['#121b26', '#1c2430', '#111824'];
      const litPalettes = [
        ['#ffe699', '#5ce1e6', '#ffffff', '#ffd166'],
        ['#ffd166', '#ff6b4a', '#b8e8ff', '#ff9e3d'],
        ['#5ce1e6', '#b78bfa', '#ff5a9e', '#ffffff'],
      ];
      ctx.fillStyle = bases[variant];
      ctx.fillRect(0, 0, size, size);
      // Reflective glass curtain vertical mullions
      for (let x = 0; x < size; x += 32) {
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(x, 0, 3, size);
      }
      const pal = litPalettes[variant];
      let seed = 77 + variant * 131;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let y = 14; y < size - 14; y += 28) {
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(0, y - 5, size, 3);
        for (let x = 14; x < size - 14; x += 32) {
          const lit = rnd() > 0.36;
          ctx.fillStyle = lit ? pal[Math.floor(rnd() * pal.length)] : 'rgba(10, 16, 26, 0.9)';
          ctx.fillRect(x, y, 20, 18);
        }
      }
      ctx.fillStyle = variant === 0 ? '#5ce1e6' : variant === 1 ? '#ff5a36' : '#ff5a9e';
      ctx.fillRect(0, 0, size, 10);
      ctx.fillRect(0, size * 0.5, size, 6);
    }),
  );
}

/** Matching glowing emissive map for City skyscrapers so windows & neon trims bloom at twilight! */
export function getCityTowerEmissiveTexture(variant: 0 | 1 | 2) {
  return cached(`cityTowerEmissive:${variant}`, () =>
    makeProceduralTexture(512, 1, 2, (ctx, size) => {
      const litPalettes = [
        ['#ffe699', '#5ce1e6', '#e8f7ff', '#ffd166'],
        ['#ffd166', '#ff6b4a', '#a8e4ff', '#ff9e3d'],
        ['#5ce1e6', '#b78bfa', '#ff5a9e', '#e8f7ff'],
      ];
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);
      const pal = litPalettes[variant];
      let seed = 77 + variant * 131;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let y = 14; y < size - 14; y += 28) {
        for (let x = 14; x < size - 14; x += 32) {
          const lit = rnd() > 0.36;
          const col = pal[Math.floor(rnd() * pal.length)];
          if (lit) {
            ctx.fillStyle = col;
            ctx.fillRect(x, y, 20, 18);
          }
        }
      }
      ctx.fillStyle = variant === 0 ? '#5ce1e6' : variant === 1 ? '#ff5a36' : '#ff5a9e';
      ctx.fillRect(0, 0, size, 10);
      ctx.fillRect(0, size * 0.5, size, 6);
    }),
  );
}

/** Futuristic glowing neon billboard artwork for City skyscrapers & roadside holo-totems. */
export function getCyberBillboardTexture(variant: 0 | 1 | 2) {
  return cached(`cyberBillboard:${variant}`, () => {
    const tex = makeProceduralTexture(512, 1, 1, (ctx, size) => {
      const bgs = ['#091726', '#210a1e', '#1a1408'];
      const accents = ['#5ce1e6', '#ff4d94', '#ffd166'];
      const titles = ['APEX NEO', 'TURBO 2099', 'HYPER GP'];
      const subs = ['VELOCITY CLUB', 'NITRO SYNDICATE', 'ZERO GRAVITY'];
      ctx.fillStyle = bgs[variant];
      ctx.fillRect(0, 0, size, size);
      // Scanline grid
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      for (let y = 0; y < size; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      ctx.strokeStyle = accents[variant];
      ctx.lineWidth = 14;
      ctx.strokeRect(18, 18, size - 36, size - 36);
      ctx.shadowColor = accents[variant];
      ctx.shadowBlur = 24;
      ctx.fillStyle = accents[variant];
      ctx.font = 'bold 76px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(titles[variant], size * 0.5, size * 0.45);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px Arial';
      ctx.fillText(subs[variant], size * 0.5, size * 0.68);
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });
}

/** High-res 1024px faceted glacial ice texture with deep sapphire crevasses & crystalline frost veins. */
export function getGlacialIceTexture() {
  return cached('glacialIce', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#ecfcff');
      grad.addColorStop(0.35, '#98dff6');
      grad.addColorStop(0.7, '#46a4d4');
      grad.addColorStop(1, '#c8f4ff');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 75; i += 1) {
        let x = Math.random() * size;
        let y = Math.random() * size;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.72)' : 'rgba(20, 88, 145, 0.48)';
        ctx.lineWidth = 1.5 + Math.random() * 3.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 5; s += 1) {
          x += (Math.random() - 0.5) * 60;
          y += (Math.random() - 0.5) * 60;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 6000; i += 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.24)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    }),
  );
}

/** Polar Antarctic Research Station high-visibility orange & white insulated pod facade. */
export function getPolarPodTexture() {
  return cached('polarPod', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      ctx.fillStyle = '#e85a2a';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#f2f6f8';
      ctx.fillRect(0, 0, size, size * 0.24);
      ctx.fillStyle = '#202b36';
      ctx.fillRect(0, size * 0.24, size, 12);
      ctx.fillRect(0, size * 0.78, size, size * 0.22);
      for (let x = 44; x < size; x += 96) {
        ctx.fillStyle = '#18222c';
        ctx.beginPath();
        ctx.roundRect(x - 26, size * 0.38, 52, 68, 10);
        ctx.fill();
        ctx.fillStyle = '#ffe99e';
        ctx.beginPath();
        ctx.roundRect(x - 20, size * 0.38 + 6, 40, 56, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#18222c';
      ctx.font = 'bold 34px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('HALLEY-04 POLAR', size * 0.5, size * 0.16);
    }),
  );
}

/** Emissive mask for Antarctic Halley Polar Station glowing amber windows! */
export function getPolarPodEmissiveTexture() {
  return cached('polarPodEmissive', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);
      for (let x = 44; x < size; x += 96) {
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.roundRect(x - 20, size * 0.38 + 6, 40, 56, 7);
        ctx.fill();
      }
    }),
  );
}

/** High-res 1024px mossy carved ancient Mayan temple stone blocks for Amazon pyramids & jungle arches. */
export function getMayanStoneTexture() {
  return cached('mayanStone', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = '#6c6e5c';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 32) {
        const off = (y / 32) % 2 === 0 ? 0 : 32;
        for (let x = off; x < size; x += 64) {
          ctx.fillStyle = (x + y) % 128 === 0 ? 'rgba(90, 94, 76, 0.55)' : 'rgba(124, 122, 100, 0.45)';
          ctx.fillRect(x + 2, y + 2, 60, 28);
          ctx.strokeStyle = 'rgba(24, 30, 20, 0.7)';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x, y, 64, 32);
        }
      }
      ctx.strokeStyle = 'rgba(34, 40, 26, 0.62)';
      ctx.lineWidth = 3;
      for (let x = 16; x < size; x += 64) {
        ctx.strokeRect(x, 104, 32, 18);
        ctx.strokeRect(x + 8, 109, 16, 8);
      }
      for (let i = 0; i < 110; i += 1) {
        const mx = Math.random() * size;
        const my = Math.random() * size;
        ctx.fillStyle = `rgba(${28 + Math.random() * 32}, ${96 + Math.random() * 62}, ${34 + Math.random() * 26}, 0.58)`;
        ctx.beginPath();
        ctx.ellipse(mx, my, 8 + Math.random() * 24, 6 + Math.random() * 18, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 5500; i += 1) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(220,220,195,0.12)' : 'rgba(22,26,18,0.16)';
        ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
      }
    }),
  );
}

/** Procedural Earthrise texture (512px sapphire oceans, continents, swirling white cloud bands) for Moon sky! */
export function getEarthTexture() {
  return cached('earthrise', () =>
    makeProceduralTexture(512, 1, 1, (ctx, size) => {
      const ocean = ctx.createRadialGradient(size * 0.4, size * 0.4, 20, size * 0.5, size * 0.5, size * 0.65);
      ocean.addColorStop(0, '#3694f5');
      ocean.addColorStop(0.6, '#1458b5');
      ocean.addColorStop(1, '#072459');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, size, size);
      const landmasses = [
        [150, 170, 95, 65, '#3b8c4e'],
        [210, 290, 62, 90, '#4f9c54'],
        [345, 190, 110, 72, '#8fa354'],
        [370, 310, 58, 52, '#c8a165'],
        [250, 65, 170, 36, '#eef7fc'],
        [250, 465, 180, 34, '#eef7fc'],
      ] as const;
      for (const [cx, cy, rx, ry, col] of landmasses) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 55; i += 1) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.26 + Math.random() * 0.46})`;
        ctx.beginPath();
        ctx.ellipse(
          Math.random() * size,
          38 + Math.random() * (size - 76),
          20 + Math.random() * 72,
          6 + Math.random() * 14,
          (Math.random() - 0.5) * 0.42,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }),
  );
}

/** Crisp monochrome lunar breccia & impact rock texture for Moon highlands & craters. */
export function getLunarRockTexture() {
  return cached('lunarRock', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = '#75777c';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 18000; i += 1) {
        const shade = Math.floor(62 + Math.random() * 128);
        ctx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.3)`;
        ctx.fillRect(Math.random() * size, Math.random() * size, 1.5 + Math.random() * 3.5, 1.5 + Math.random() * 3.5);
      }
      for (let i = 0; i < 95; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const r = 5 + Math.random() * 22;
        ctx.fillStyle = 'rgba(26, 28, 32, 0.45)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(220, 224, 230, 0.38)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }),
  );
}

/** Authentic Apollo US Flag texture (13 red/white stripes + star-spangled blue canton). */
export function getUsFlagTexture() {
  return cached('usFlag', () => {
    const tex = makeProceduralTexture(512, 1, 1, (ctx, size) => {
      const stripeH = size / 13;
      for (let i = 0; i < 13; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#b82432' : '#f4f4ee';
        ctx.fillRect(0, i * stripeH, size, stripeH + 1);
      }
      const cw = size * 0.44;
      const ch = stripeH * 7;
      ctx.fillStyle = '#1b386b';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#ffffff';
      for (let row = 0; row < 9; row += 1) {
        const cols = row % 2 === 0 ? 6 : 5;
        const y = (row + 0.8) * (ch / 9.6);
        for (let col = 0; col < cols; col += 1) {
          const x = (col + (row % 2 === 0 ? 0.6 : 1.1)) * (cw / 6.2);
          ctx.beginPath();
          ctx.arc(x, y, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      for (let x = 0; x < size; x += 48) {
        const g = ctx.createLinearGradient(x, 0, x + 48, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.08)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.09)');
        g.addColorStop(1, 'rgba(0,0,0,0.08)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 48, size);
      }
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });
}

/** Procedural animal fur texture with organic hair strokes & optional fawn spots. */
export function getFurTexture(baseHex: string, accentHex: string, spotted = false) {
  return cached(`fur:${baseHex}:${accentHex}:${spotted ? 1 : 0}`, () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 8500; i += 1) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        ctx.strokeStyle = i % 3 === 0 ? accentHex : 'rgba(0,0,0,0.13)';
        ctx.lineWidth = 1.2 + Math.random() * 1.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 6, y + 8 + Math.random() * 14);
        ctx.stroke();
      }
      if (spotted) {
        ctx.fillStyle = 'rgba(252, 246, 228, 0.82)';
        for (let s = 0; s < 65; s += 1) {
          ctx.beginPath();
          ctx.ellipse(
            Math.random() * size,
            Math.random() * size,
            6 + Math.random() * 10,
            5 + Math.random() * 8,
            Math.random() * Math.PI,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    }),
  );
}

/** Carved snow-ice brick texture for Antarctic igloos. */
export function getIglooBlockTexture() {
  return cached('iglooBlocks', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = '#eaf7fc';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 64) {
        const off = (y / 64) % 2 === 0 ? 0 : 56;
        for (let x = off; x < size; x += 112) {
          ctx.fillStyle = (x + y) % 128 === 0 ? 'rgba(202, 236, 250, 0.65)' : 'rgba(255, 255, 255, 0.65)';
          ctx.fillRect(x + 3, y + 3, 106, 58);
          ctx.strokeStyle = 'rgba(98, 166, 204, 0.7)';
          ctx.lineWidth = 4;
          ctx.strokeRect(x, y, 112, 64);
        }
      }
    }),
  );
}

/** Ornate butterfly wing texture (monarch, blue morpho, golden swallowtail). */
export function getButterflyWingTexture(primary: string, trim: string) {
  return cached(`butterfly:${primary}:${trim}`, () => {
    const tex = makeProceduralTexture(128, 1, 1, (ctx, size) => {
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.ellipse(size * 0.55, size * 0.36, size * 0.42, size * 0.3, -0.25, 0, Math.PI * 2);
      ctx.ellipse(size * 0.46, size * 0.7, size * 0.32, size * 0.24, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(size * 0.54, size * 0.37, size * 0.32, size * 0.22, -0.25, 0, Math.PI * 2);
      ctx.ellipse(size * 0.45, size * 0.7, size * 0.23, size * 0.16, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.arc(size * (0.76 + (i % 2) * 0.08), size * (0.18 + i * 0.1), 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  });
}

/** High-res 512px bioluminescent chitin/scale carapace texture for Martian canyon monsters. */
export function getAlienSkinTexture() {
  return cached('alienSkin', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = '#251428';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 44) {
        const off = (y / 44) % 2 === 0 ? 0 : 28;
        for (let x = off; x < size; x += 56) {
          const g = ctx.createRadialGradient(x + 28, y + 20, 4, x + 28, y + 22, 26);
          g.addColorStop(0, (x + y) % 88 === 0 ? '#5c2c50' : '#43203d');
          g.addColorStop(1, '#1d0f20');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x + 28, y + 22, 24, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(72, 255, 198, 0.42)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }
      for (let i = 0; i < 85; i += 1) {
        ctx.fillStyle = 'rgba(84, 255, 214, 0.78)';
        ctx.beginPath();
        ctx.arc(Math.random() * size, Math.random() * size, 3 + Math.random() * 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  );
}

/** Matching glowing bioluminescent emissive map for Martian monsters! */
export function getAlienEmissiveTexture() {
  return cached('alienEmissive', () =>
    makeProceduralTexture(512, 2, 2, (ctx, size) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 44) {
        const off = (y / 44) % 2 === 0 ? 0 : 28;
        for (let x = off; x < size; x += 56) {
          ctx.strokeStyle = 'rgba(48, 255, 192, 0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x + 28, y + 22, 22, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      let seed = 419;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 65; i += 1) {
        const cx = rnd() * size;
        const cy = rnd() * size;
        const r = 4 + rnd() * 7;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2);
        g.addColorStop(0, '#72ffe0');
        g.addColorStop(0.5, 'rgba(40, 235, 175, 0.65)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }),
  );
}
