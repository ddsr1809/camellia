import type { TileDesign, TileFamily } from '@mahjong/content';
import type { TileSet } from '../save/saveData';
import { type ColorName, colors } from '../theme';

/**
 * Texturas de las fichas (plan §6.2): base con volumen (cara + canto + sombra), cara del set
 * elegido y número de esquina opcional. Se dibujan en un canvas 2D al tamaño exacto de la ficha en
 * pantalla, así se ven nítidas en cualquier densidad (ADR-0006 y ADR-0010).
 *
 * La cara es el SVG final (`tileArt.ts`); mientras no está decodificada (o si falla) se dibuja el
 * símbolo de respaldo de la Fase 3, que distingue cada familia por su forma.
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

/** Bases de ficha (plan §6.2): marfil clásico y oscura (tema noche). */
export type TileBaseId = 'ivory' | 'ebony';

export interface TileBase {
  /** Color de la cara (sustituye al marfil de los SVG). */
  readonly face: ColorName;
  /** Canto: arriba y abajo del degradado. */
  readonly edge: ColorName;
  readonly edgeShade: ColorName;
  /** Opacidad del contorno fino de la cara. */
  readonly outline: number;
  /** Opacidad de la sombra sobre la mesa. */
  readonly shadow: number;
}

export const TILE_BASES: Readonly<Record<TileBaseId, TileBase>> = {
  ivory: {
    face: 'tileFace',
    edge: 'tileEdge',
    edgeShade: 'tileEdgeShade',
    outline: 0.14,
    shadow: 0.3,
  },
  ebony: {
    face: 'nightTileFace',
    edge: 'ebonyEdge',
    edgeShade: 'ebonyShade',
    outline: 0.3,
    shadow: 0.5,
  },
};

/** Fondo de la cara por familia en el set de alto contraste (guía de estilo §2.5). */
const CONTRAST_FACE: Readonly<Record<TileFamily, ColorName>> = {
  dots: 'hcDots',
  bamboo: 'hcBamboo',
  characters: 'hcCharacters',
  wind: 'hcWind',
  dragon: 'hcDragon',
  flower: 'hcFlower',
  season: 'hcSeason',
};

export interface TileStyle {
  readonly base: TileBaseId;
  readonly set: TileSet;
  /** Número (o letra) de esquina del set clásico (guía de estilo §5). */
  readonly cornerNumbers: boolean;
  /** Letras de los vientos en el idioma del jugador (Este, Sur, Oeste, Norte). */
  readonly windLetters: readonly string[];
  /** Escala del símbolo dentro de la cara (1 = normal; más para "fichas grandes"). */
  readonly symbolScale: number;
}

/** Color con el que se decodifican las caras de un estilo (el de la cara de su base). */
export function faceColorOf(style: TileStyle): string {
  return colors[TILE_BASES[style.base].face];
}

const FONT_STACK = "'Nunito', 'Atkinson Hyperlegible Next', 'Noto Sans', system-ui, sans-serif";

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

/** Zona de la cara que ocupa el símbolo a escala 1 (el SVG lleva ya su propio margen). */
const FACE_INSET = 0.035;

/**
 * Dibuja una ficha completa: sombra, canto, cara (o el fondo de color del alto contraste),
 * símbolo y número de esquina. `face`: imagen del SVG final, o `null` para el símbolo de respaldo.
 */
export function drawTile(
  design: TileDesign | undefined,
  size: TileTextureSize,
  style: TileStyle,
  face: HTMLImageElement | null,
): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(size.width, size.height);
  const { tileWidth: w, tileHeight: h, padding: p } = size;
  const base = TILE_BASES[style.base];
  const radius = w * 0.1;
  const edge = Math.max(2, Math.round(h * EDGE_RATIO));

  // Sombra suave hacia abajo a la derecha (luz arriba a la izquierda) y canto con degradado.
  ctx.save();
  ctx.shadowColor = `rgba(0, 0, 0, ${base.shadow})`;
  ctx.shadowBlur = w * 0.08;
  ctx.shadowOffsetX = w * 0.03;
  ctx.shadowOffsetY = w * 0.05;
  const side = ctx.createLinearGradient(p, p, p + w, p + h);
  side.addColorStop(0, colors[base.edge]);
  side.addColorStop(1, colors[base.edgeShade]);
  ctx.fillStyle = side;
  roundRect(ctx, p, p, w, h, radius);
  ctx.fill();
  ctx.restore();

  // Cara: color de la base o fondo por familia en alto contraste, con un brillo muy suave.
  const fw = w - edge;
  const fh = h - edge;
  const faceColor =
    style.set === 'contrast' && design ? colors[CONTRAST_FACE[design.family]] : colors[base.face];
  ctx.fillStyle = faceColor;
  roundRect(ctx, p, p, fw, fh, radius);
  ctx.fill();
  const sheen = ctx.createLinearGradient(p, p, p + fw * 0.6, p + fh);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  roundRect(ctx, p, p, fw, fh, radius);
  ctx.fill();
  ctx.lineWidth = Math.max(1, w * 0.012);
  ctx.strokeStyle = `rgba(0, 0, 0, ${base.outline})`;
  roundRect(
    ctx,
    p + ctx.lineWidth / 2,
    p + ctx.lineWidth / 2,
    fw - ctx.lineWidth,
    fh - ctx.lineWidth,
    radius,
  );
  ctx.stroke();

  // Símbolo, recortado a la cara (con "fichas grandes" el símbolo crece hasta el borde).
  ctx.save();
  roundRect(ctx, p, p, fw, fh, radius);
  ctx.clip();
  const corner =
    !!design && style.cornerNumbers && style.set === 'classic' && hasCornerNumber(design);
  if (design && face) {
    // Con número de esquina, el símbolo se reduce un poco y baja hacia la derecha para no quedar
    // tapado por el círculo del número.
    const scale = style.symbolScale * (corner ? 0.92 : 1);
    const boxW = fw * (1 - FACE_INSET * 2) * scale;
    const boxH = fh * (1 - FACE_INSET * 2) * scale;
    // La cara conserva su proporción 4:5 dentro de la caja.
    const fit = Math.min(boxW / 80, boxH / 100);
    const dw = 80 * fit;
    const dh = 100 * fit;
    const shiftX = corner ? fw * 0.035 : 0;
    const shiftY = corner ? fh * 0.035 : 0;
    ctx.drawImage(face, p + (fw - dw) / 2 + shiftX, p + (fh - dh) / 2 + shiftY, dw, dh);
  } else if (design) {
    drawSymbol(ctx, design, p, p, fw, fh);
  } else {
    drawUnknown(ctx, p, p, fw, fh);
  }
  ctx.restore();

  if (design && corner) {
    const label =
      design.family === 'wind' ? (style.windLetters[design.rank - 1] ?? '') : String(design.rank);
    drawCornerBadge(ctx, label, p, p, fh, colors[base.face]);
  }
  return canvas;
}

/** Los dragones no llevan número (no tienen orden); el resto sí. */
function hasCornerNumber(design: TileDesign): boolean {
  return design.family !== 'dragon';
}

/**
 * Número de esquina (guía de estilo §5): Nunito ExtraBold sobre un círculo de la cara. En los
 * vientos es la letra del punto cardinal en el idioma del jugador (no va dentro de la imagen).
 */
function drawCornerBadge(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  h: number,
  face: string,
): void {
  const r = h * 0.11;
  const cx = x + r * 1.05;
  const cy = y + r * 1.05;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = face;
  ctx.fill();
  ctx.lineWidth = Math.max(1, h * 0.012);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.stroke();
  drawText(ctx, label, cx, cy + h * 0.008, h * 0.19, colors.symbolBlack);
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

/** Símbolo de respaldo (Fase 3): forma distinta por familia, sin depender del arte final. */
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
      break;
    case 'season':
      drawStar(ctx, design.rank + 3, cx, cy + h * 0.06, unit * 0.34, colors.symbolBlue);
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
