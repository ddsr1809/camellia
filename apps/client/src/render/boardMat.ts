import { type ColorName, colors } from '../theme';

/**
 * Superficie del tablero (plan §6.3, "marco o superficie del tablero"): un tapete con borde de
 * madera. Se dibuja por código al tamaño exacto del tablero, así cumple lo que haría una imagen
 * 9-slice (se adapta a cualquier número de filas y columnas) sin escalar ni pixelar las esquinas.
 */

/** Margen de sombra alrededor del tapete (píxeles) para un borde de `rim` píxeles. */
export function matShadow(rim: number): number {
  return Math.max(2, rim * 0.8);
}

export interface MatColors {
  readonly felt: ColorName;
  readonly rim: ColorName;
}

/**
 * Tapete de `width × height` píxeles: incluye el margen alrededor de las fichas, el borde de
 * madera (`rim` píxeles) y la sombra (`matShadow(rim)` a cada lado). El tapete queda centrado en
 * horizontal y `matShadow(rim) / 2` por encima del centro en vertical (la sombra cae hacia abajo).
 */
export function drawBoardMat(
  width: number,
  height: number,
  rim: number,
  mat: MatColors,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  const radius = Math.min(width, height) * 0.045 + rim;

  // Sombra del tapete sobre el fondo y borde de madera con luz arriba a la izquierda.
  const shadow = matShadow(rim);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
  ctx.shadowBlur = shadow * 2;
  ctx.shadowOffsetY = shadow * 0.6;
  const wood = ctx.createLinearGradient(0, 0, width, height);
  wood.addColorStop(0, shade(colors[mat.rim], 0.12));
  wood.addColorStop(1, shade(colors[mat.rim], -0.22));
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(shadow, shadow * 0.5, width - shadow * 2, height - shadow * 2, radius);
  ctx.fill();
  ctx.restore();

  // Fieltro: color de la mesa con un degradado muy suave (lo que tiene que destacar son las fichas).
  const x = shadow + rim;
  const y = shadow * 0.5 + rim;
  const w = width - shadow * 2 - rim * 2;
  const h = height - shadow * 2 - rim * 2;
  ctx.fillStyle = colors[mat.felt];
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(2, radius - rim));
  ctx.fill();
  // Luz desde arriba a la izquierda (guía de estilo §4): el fieltro se oscurece hacia abajo.
  const light = ctx.createLinearGradient(x, y, x + w * 0.6, y + h);
  light.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
  light.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = light;
  ctx.fill();
  // Filo interior oscuro: separa el fieltro de la madera.
  ctx.lineWidth = Math.max(1, rim * 0.18);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.stroke();
  return canvas;
}

/** Aclara (`amount` > 0) u oscurece un color `#RRGGBB`. */
export function shade(hex: string, amount: number): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift: number): number => {
    const c = (value >> shift) & 0xff;
    const out = amount >= 0 ? c + (255 - c) * amount : c * (1 + amount);
    return Math.round(Math.min(255, Math.max(0, out)));
  };
  return `rgb(${channel(16)}, ${channel(8)}, ${channel(0)})`;
}
