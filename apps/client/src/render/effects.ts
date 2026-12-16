import type { TileTextureSize } from './tileTextures';

/**
 * Texturas de los efectos (plan §6.2 y §6.5), dibujadas por código en un canvas 2D al arrancar
 * (ADR-0007 y ADR-0010: pesan 0 bytes de descarga y no hace falta atlas). Son blancas para teñirlas
 * con `setTint`: una sola textura sirve para la selección jade, la pista ámbar o las chispas
 * doradas. La clave de cada textura es su nombre de asset (`fx_*`).
 */

/** Efectos de tamaño fijo (independientes del tamaño de ficha); la escena los escala. */
export type FxName =
  | 'fx_spark'
  | 'fx_star_small'
  | 'fx_ring'
  | 'fx_burst'
  | 'fx_rays'
  | 'fx_hint_arrow'
  | 'fx_trail'
  | 'fx_confetti';

/** Lado en píxeles de cada textura de efecto. */
export const FX_SIZE: Readonly<Record<FxName, number>> = {
  fx_spark: 64,
  fx_star_small: 64,
  fx_ring: 128,
  fx_burst: 256,
  fx_rays: 512,
  fx_hint_arrow: 128,
  fx_trail: 64,
  // Tira de 6 piezas de confeti de 48 px (ver `CONFETTI_FRAMES`).
  fx_confetti: 48,
};

/** Piezas de confeti (fotogramas de `fx_confetti`): 6 formas distintas, todas blancas. */
export const CONFETTI_FRAMES = 6;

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
  if (name === 'fx_confetti') return drawConfetti(size);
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
    case 'fx_trail': {
      // Estela al deslizar: mancha alargada y difusa que se desvanece.
      const g = ctx.createRadialGradient(h, h, 0, h, h, h);
      g.addColorStop(0, 'rgba(255,255,255,0.8)');
      g.addColorStop(0.6, 'rgba(255,255,255,0.25)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(h, h, h, h * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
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

/**
 * Confeti de la victoria (plan §6.5): una tira horizontal con 6 fotogramas (rectángulo, círculo,
 * triángulo, cinta ondulada, pétalo de camelia y estrella). La escena les pone los colores.
 */
function drawConfetti(cell: number): HTMLCanvasElement {
  const { canvas: c, ctx } = canvas(cell * CONFETTI_FRAMES, cell);
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = WHITE;
  const h = cell / 2;
  for (let i = 0; i < CONFETTI_FRAMES; i++) {
    ctx.save();
    ctx.translate(i * cell + h, h);
    ctx.beginPath();
    switch (i) {
      case 0:
        ctx.rect(-cell * 0.32, -cell * 0.16, cell * 0.64, cell * 0.32);
        ctx.fill();
        break;
      case 1:
        ctx.arc(0, 0, cell * 0.24, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 2:
        ctx.moveTo(0, -cell * 0.3);
        ctx.lineTo(cell * 0.28, cell * 0.22);
        ctx.lineTo(-cell * 0.28, cell * 0.22);
        ctx.closePath();
        ctx.fill();
        break;
      case 3:
        ctx.lineWidth = cell * 0.12;
        ctx.lineCap = 'round';
        ctx.moveTo(-cell * 0.34, 0);
        ctx.bezierCurveTo(-cell * 0.15, -cell * 0.3, cell * 0.05, cell * 0.3, cell * 0.34, 0);
        ctx.stroke();
        break;
      case 4:
        ctx.moveTo(0, cell * 0.32);
        ctx.bezierCurveTo(-cell * 0.36, cell * 0.05, -cell * 0.2, -cell * 0.34, 0, -cell * 0.18);
        ctx.bezierCurveTo(cell * 0.2, -cell * 0.34, cell * 0.36, cell * 0.05, 0, cell * 0.32);
        ctx.fill();
        break;
      default:
        starPath(ctx, 0, 0, 5, cell * 0.32, cell * 0.14, -Math.PI / 2);
        ctx.fill();
    }
    ctx.restore();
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
