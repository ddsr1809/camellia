import type { Cell } from '@mahjong/core';

/**
 * Cálculo del tamaño y la posición del tablero (sin Phaser, para poder probarlo). Todas las
 * medidas van en píxeles del canvas (píxeles físicos: CSS × devicePixelRatio).
 */

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Proporción de la ficha, ancho / alto (plan §6.2: 4:5). */
export const TILE_ASPECT = 4 / 5;

/** Separación entre fichas como fracción del ancho de la ficha. */
export const TILE_GAP_RATIO = 0.06;

/** Lado menor mínimo recomendado de la ficha en dp (GDD §12). Por debajo se avisa en consola. */
export const MIN_TILE_DP = 44;

/** Ancho máximo de la ficha en dp: en tablets la ficha no crece sin límite. */
export const MAX_TILE_DP = 120;

export interface BoardLayout {
  readonly rows: number;
  readonly cols: number;
  /** Ancho y alto de una ficha. */
  readonly tileWidth: number;
  readonly tileHeight: number;
  /** Distancia entre centros de celdas contiguas. */
  readonly pitchX: number;
  readonly pitchY: number;
  /** Esquina superior izquierda de la celda (0, 0). */
  readonly originX: number;
  readonly originY: number;
  /** Rectángulo que ocupa el tablero completo. */
  readonly bounds: Rect;
  /** Ancho de la ficha en dp (para comprobar la accesibilidad). */
  readonly tileWidthDp: number;
}

export interface LayoutOptions {
  /** Píxeles físicos por dp (devicePixelRatio). */
  readonly dpr: number;
  readonly gapRatio?: number;
  readonly maxTileDp?: number;
}

/**
 * Encaja un tablero de `rows × cols` en `area`, centrado, con la ficha más grande posible (sin
 * pasar de `maxTileDp`). Sirve igual en vertical (16:9–21:9) que en tablets 4:3 o en horizontal.
 */
export function computeBoardLayout(
  area: Rect,
  rows: number,
  cols: number,
  options: LayoutOptions,
): BoardLayout {
  const gapRatio = options.gapRatio ?? TILE_GAP_RATIO;
  const maxTile = (options.maxTileDp ?? MAX_TILE_DP) * options.dpr;
  // Ancho total = cols·w + (cols − 1)·g·w; alto total = rows·h + (rows − 1)·g·w, con h = w / aspecto.
  const widthUnits = cols + (cols - 1) * gapRatio;
  const heightUnits = rows / TILE_ASPECT + (rows - 1) * gapRatio;
  const byWidth = area.width / widthUnits;
  const byHeight = area.height / heightUnits;
  const tileWidth = Math.max(1, Math.floor(Math.min(byWidth, byHeight, maxTile)));
  const tileHeight = Math.round(tileWidth / TILE_ASPECT);
  const gap = Math.round(tileWidth * gapRatio);
  const pitchX = tileWidth + gap;
  const pitchY = tileHeight + gap;
  const width = cols * tileWidth + (cols - 1) * gap;
  const height = rows * tileHeight + (rows - 1) * gap;
  const originX = Math.round(area.x + (area.width - width) / 2);
  const originY = Math.round(area.y + (area.height - height) / 2);
  return {
    rows,
    cols,
    tileWidth,
    tileHeight,
    pitchX,
    pitchY,
    originX,
    originY,
    bounds: { x: originX, y: originY, width, height },
    tileWidthDp: tileWidth / options.dpr,
  };
}

/** Centro de una celda (puede estar fuera del tablero, útil para animar). */
export function cellCenter(layout: BoardLayout, cell: Cell): { x: number; y: number } {
  return {
    x: layout.originX + cell.col * layout.pitchX + layout.tileWidth / 2,
    y: layout.originY + cell.row * layout.pitchY + layout.tileHeight / 2,
  };
}

/**
 * Celda bajo un punto, o `null` si cae fuera del tablero. El hueco entre fichas cuenta como parte
 * de la celda más cercana para que tocar sea fácil con el dedo.
 */
export function cellAt(layout: BoardLayout, x: number, y: number): Cell | null {
  const col = Math.floor(
    (x - layout.originX + (layout.pitchX - layout.tileWidth) / 2) / layout.pitchX,
  );
  const row = Math.floor(
    (y - layout.originY + (layout.pitchY - layout.tileHeight) / 2) / layout.pitchY,
  );
  if (row < 0 || col < 0 || row >= layout.rows || col >= layout.cols) return null;
  return { row, col };
}
