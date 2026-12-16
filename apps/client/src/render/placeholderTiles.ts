import type { TileDesign } from '@mahjong/content';
import { colors } from '../theme';

/**
 * Fichas **placeholder** de la Fase 3 (plan §7, Fase 3: "rectángulos con letras"). Se dibujan por
 * código en un canvas 2D al tamaño exacto de la ficha en pantalla, así se ven nítidas en cualquier
 * densidad y no hace falta ningún archivo ni licencia. En la Fase 7 las sustituyen los atlas del
 * arte final (`tile_*`), con la misma interfaz: una textura por tipo y otra para cada brillo.
 *
 * Cada familia tiene una forma distinta, así nada se distingue solo por color (guía de estilo §2.5).
 */

/** Margen alrededor de la ficha dentro de la textura, para la sombra y el brillo (fracción del ancho). */
export const TILE_TEXTURE_PADDING = 0.14;

export interface TileTextureSize {
  /** Tamaño de la ficha (cara + canto). */
  readonly tileWidth: number;
  readonly tileHeight: number;
  /** Margen a cada lado. */
  readonly padding: number;
  /** Tamaño total de la textura. */
  readonly width: number;
  readonly height: number;
}

export function tileTextureSize(tileWidth: number, tileHeight: number): TileTextureSize {
  const padding = Math.ceil(tileWidth * TILE_TEXTURE_PADDING);
  return {
    tileWidth,
    tileHeight,
    padding,
    width: tileWidth + padding * 2,
    height: tileHeight + padding * 2,
  };
}

const FONT_STACK = "'Atkinson Hyperlegible', 'Nunito', 'Noto Sans', system-ui, sans-serif";

const SUIT_COLOR: Partial<Record<TileDesign['family'], string>> = {
  dots: colors.symbolBlue,
  bamboo: colors.symbolGreen,
  characters: colors.symbolRed,
};

function createCanvas(
  width: number,
  height: number,
): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D no disponible');
  return { canvas, ctx };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Canto (parte inferior y derecha) en fracción del alto: guía de estilo §4 (8–10 %). */
const EDGE_RATIO = 0.085;

/** Dibuja una ficha placeholder completa (sombra, canto, cara y símbolo). */
export function drawPlaceholderTile(
  design: TileDesign | undefined,
  size: TileTextureSize,
): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(size.width, size.height);
  const { tileWidth: w, tileHeight: h, padding: p } = size;
  const radius = w * 0.1;
  const edge = Math.max(2, Math.round(h * EDGE_RATIO));

  // Sombra suave hacia abajo a la derecha (luz arriba a la izquierda).
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
  ctx.shadowBlur = w * 0.08;
  ctx.shadowOffsetX = w * 0.03;
  ctx.shadowOffsetY = w * 0.05;
  ctx.fillStyle = colors.tileEdge;
  roundRect(ctx, p, p, w, h, radius);
  ctx.fill();
  ctx.restore();

  // Cara.
  const fw = w - edge;
  const fh = h - edge;
  ctx.fillStyle = colors.tileFace;
  roundRect(ctx, p, p, fw, fh, radius);
  ctx.fill();
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  roundRect(
    ctx,
    p + ctx.lineWidth / 2,
    p + ctx.lineWidth / 2,
    fw - ctx.lineWidth,
    fh - ctx.lineWidth,
    radius,
  );
  ctx.stroke();

  if (design) drawSymbol(ctx, design, p, p, fw, fh);
  else drawUnknown(ctx, p, p, fw, fh);
  return canvas;
}

/**
 * Contorno con brillo (`tile_glow`, plan §6.2), del mismo tamaño que la textura de ficha. Es
 * blanco: la escena lo tiñe de jade (selección) o de ámbar (pista y pareja al deslizar).
 */
export function drawTileGlow(size: TileTextureSize): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(size.width, size.height);
  const { tileWidth: w, tileHeight: h, padding: p } = size;
  const line = Math.max(3, Math.round(w * 0.065));
  ctx.lineWidth = line;
  ctx.strokeStyle = '#FFFFFF';
  ctx.shadowColor = '#FFFFFF';
  ctx.shadowBlur = p * 0.9;
  roundRect(ctx, p - line / 2, p - line / 2, w + line, h + line, w * 0.14);
  ctx.stroke();
  return canvas;
}

function drawSymbol(
  ctx: CanvasRenderingContext2D,
  design: TileDesign,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const unit = Math.min(w, h);
  switch (design.family) {
    case 'dots':
    case 'bamboo':
    case 'characters': {
      const color = SUIT_COLOR[design.family] ?? colors.symbolBlack;
      drawFamilyMark(ctx, design.family, cx, y + h * 0.2, unit * 0.13, color);
      drawText(ctx, String(design.rank), cx, y + h * 0.6, h * 0.5, color);
      break;
    }
    case 'wind':
      drawArrow(ctx, design.rank, cx, cy, unit * 0.62, colors.symbolBlack);
      break;
    case 'dragon':
      drawDragon(ctx, design.rank, cx, cy, unit * 0.32);
      break;
    case 'flower':
      drawFlower(ctx, design.rank + 3, cx, cy + h * 0.06, unit * 0.3, colors.symbolRed);
      drawCornerRank(ctx, design.rank, x, y, h);
      break;
    case 'season':
      drawStar(ctx, design.rank + 3, cx, cy + h * 0.06, unit * 0.34, colors.symbolBlue);
      drawCornerRank(ctx, design.rank, x, y, h);
      break;
  }
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.font = `800 ${Math.round(size)}px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Número pequeño de esquina (guía de estilo §5), arriba a la izquierda. */
function drawCornerRank(
  ctx: CanvasRenderingContext2D,
  rank: number,
  x: number,
  y: number,
  h: number,
): void {
  drawText(ctx, String(rank), x + h * 0.16, y + h * 0.15, h * 0.2, colors.ink);
}

function drawFamilyMark(
  ctx: CanvasRenderingContext2D,
  family: 'dots' | 'bamboo' | 'characters',
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (family === 'dots') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (family === 'bamboo') {
    ctx.roundRect(cx - r * 0.45, cy - r * 1.1, r * 0.9, r * 2.2, r * 0.4);
  } else {
    ctx.moveTo(cx, cy - r * 1.15);
    ctx.lineTo(cx + r * 1.15, cy);
    ctx.lineTo(cx, cy + r * 1.15);
    ctx.lineTo(cx - r * 1.15, cy);
    ctx.closePath();
  }
  ctx.fill();
}

/** Vientos: flecha hacia el punto cardinal (Este → derecha, Sur → abajo, Oeste → izquierda, Norte → arriba). */
function drawArrow(
  ctx: CanvasRenderingContext2D,
  rank: number,
  cx: number,
  cy: number,
  length: number,
  color: string,
): void {
  const angle = [0, Math.PI / 2, Math.PI, -Math.PI / 2][rank - 1] ?? 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  const half = length / 2;
  const shaft = length * 0.13;
  const head = length * 0.42;
  ctx.beginPath();
  ctx.moveTo(-half, -shaft);
  ctx.lineTo(half - head, -shaft);
  ctx.lineTo(half - head, -head * 0.75);
  ctx.lineTo(half, 0);
  ctx.lineTo(half - head, head * 0.75);
  ctx.lineTo(half - head, shaft);
  ctx.lineTo(-half, shaft);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Dragones: rojo = círculo, verde = triángulo, blanco = marco cuadrado (forma distinta, no solo color). */
function drawDragon(
  ctx: CanvasRenderingContext2D,
  rank: number,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  if (rank === 1) {
    ctx.fillStyle = colors.symbolRed;
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (rank === 2) {
    ctx.fillStyle = colors.symbolGreen;
    ctx.moveTo(cx, cy - r * 1.1);
    ctx.lineTo(cx + r * 1.05, cy + r * 0.8);
    ctx.lineTo(cx - r * 1.05, cy + r * 0.8);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = colors.symbolBlue;
    ctx.lineWidth = r * 0.32;
    ctx.rect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7);
    ctx.stroke();
  }
}

/** Flores: tantos pétalos como `petals` (4–7) para que no dependan del número de esquina. */
function drawFlower(
  ctx: CanvasRenderingContext2D,
  petals: number,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = colors.tileFace;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
}

/** Estaciones: estrella de `points` puntas (4–7). */
function drawStar(
  ctx: CanvasRenderingContext2D,
  points: number,
  cx: number,
  cy: number,
  r: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(a) * rr;
    const py = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawUnknown(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  drawText(ctx, '?', x + w / 2, y + h / 2, h * 0.5, colors.inkSoft);
}
