import type { TileTextureSize } from './placeholderTiles';

/**
 * Texturas **placeholder** de los efectos de la Fase 4 (plan §6.2 y §6.5), dibujadas por código en
 * un canvas 2D. Son blancas para teñirlas con `setTint` (así una sola textura sirve para la
 * selección jade, la pista ámbar o las chispas doradas, igual que hará el arte final). La clave de
 * cada textura es el nombre del asset definitivo: en la Fase 7 se cargan los PNG del atlas con
 * esos mismos nombres y la escena no cambia.
 */

/** Efectos de tamaño fijo (independientes del tamaño de ficha); la escena los escala. */
export type FxName =
  'fx_spark' | 'fx_star_small' | 'fx_ring' | 'fx_burst' | 'fx_rays' | 'fx_hint_arrow';

/** Lado en píxeles de cada textura de efecto. */
export const FX_SIZE: Readonly<Record<FxName, number>> = {
  fx_spark: 64,
  fx_star_small: 64,
  fx_ring: 128,
  fx_burst: 256,
  fx_rays: 512,
  fx_hint_arrow: 128,
};

const WHITE = '#FFFFFF';

function canvas(
  width: number,
  height = width,
): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  return { canvas: c, ctx };
}

export function drawFx(name: FxName): HTMLCanvasElement {
  const size = FX_SIZE[name];
  const { canvas: c, ctx } = canvas(size);
  const h = size / 2;
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = WHITE;
  switch (name) {
    case 'fx_spark': {
      // Destello de 4 puntas con núcleo suave.
      const glow = ctx.createRadialGradient(h, h, 0, h, h, h * 0.55);
      glow.addColorStop(0, 'rgba(255,255,255,0.9)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = WHITE;
      starPath(ctx, h, h, 4, h * 0.95, h * 0.16, 0);
      ctx.fill();
      break;
    }
    case 'fx_star_small':
      starPath(ctx, h, h, 5, h * 0.92, h * 0.42, -Math.PI / 2);
      ctx.fill();
      break;
    case 'fx_ring': {
      ctx.lineWidth = size * 0.07;
      ctx.shadowColor = WHITE;
      ctx.shadowBlur = size * 0.08;
      ctx.beginPath();
      ctx.arc(h, h, h * 0.78, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'fx_burst': {
      const g = ctx.createRadialGradient(h, h, 0, h, h, h);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      break;
    }
    case 'fx_rays': {
      // Rayos de sol que se desvanecen hacia fuera (se giran despacio en el Combo Master).
      const g = ctx.createRadialGradient(h, h, h * 0.1, h, h, h);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      const rays = 14;
      for (let i = 0; i < rays; i++) {
        const a = (i / rays) * Math.PI * 2;
        const w = Math.PI / rays / 1.6;
        ctx.beginPath();
        ctx.moveTo(h, h);
        ctx.arc(h, h, h, a - w, a + w);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'fx_hint_arrow': {
      // Flecha gruesa apuntando a la derecha; la escena la gira según la dirección del deslizamiento.
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = size * 0.05;
      ctx.shadowOffsetY = size * 0.02;
      ctx.beginPath();
      ctx.moveTo(size * 0.12, h - size * 0.1);
      ctx.lineTo(size * 0.55, h - size * 0.1);
      ctx.lineTo(size * 0.55, h - size * 0.28);
      ctx.lineTo(size * 0.9, h);
      ctx.lineTo(size * 0.55, h + size * 0.28);
      ctx.lineTo(size * 0.55, h + size * 0.1);
      ctx.lineTo(size * 0.12, h + size * 0.1);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  return c;
}

/** Sombra suave bajo la ficha levantada al arrastrar (`tile_shadow`). */
export function drawTileShadow(size: TileTextureSize): HTMLCanvasElement {
  const { canvas: c, ctx } = canvas(size.width, size.height);
  const { tileWidth: w, tileHeight: h, padding: p } = size;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = p * 0.9;
  // La forma va fuera del lienzo y solo se ve su sombra desplazada hacia dentro.
  ctx.shadowOffsetX = size.width;
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.roundRect(p - size.width, p, w, h, w * 0.1);
  ctx.fill();
  return c;
}

/** Brillo especular sobre la cara (`tile_highlight`): luz desde arriba a la izquierda. */
export function drawTileHighlight(size: TileTextureSize): HTMLCanvasElement {
  const { canvas: c, ctx } = canvas(size.width, size.height);
  const { tileWidth: w, tileHeight: h, padding: p } = size;
  const g = ctx.createLinearGradient(p, p, p + w * 0.9, p + h * 0.9);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(p, p, w * 0.92, h * 0.92, w * 0.1);
  ctx.fill();
  return c;
}

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outer: number,
  inner: number,
  rotation: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rotation + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}
