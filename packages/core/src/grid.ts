/**
 * Motor interno de reglas sobre una representación compacta (un `Int8Array` con el tipo de cada
 * celda). Lo usan las reglas públicas, el solver y el generador, así que solo hay **una**
 * implementación de las reglas. No se exporta desde `index.ts`.
 */
import type { Board, Direction } from './types';

/** Celda vacía en un `Grid`. */
export const EMPTY = -1;

export interface Grid {
  readonly rows: number;
  readonly cols: number;
  /** Tipo de ficha de cada celda en orden por filas; `EMPTY` si está vacía. */
  readonly cells: Int8Array;
}

/**
 * Direcciones en orden de prioridad para desempatar parejas a la misma distancia tras deslizar:
 * primero la fila (izquierda, derecha) y luego la columna (arriba, abajo). GDD §3.4.6.
 */
export const DIRECTIONS: readonly Direction[] = ['left', 'right', 'up', 'down'];

export const DIR_ROW: Readonly<Record<Direction, number>> = { up: -1, down: 1, left: 0, right: 0 };
export const DIR_COL: Readonly<Record<Direction, number>> = { up: 0, down: 0, left: -1, right: 1 };
export const OPPOSITE: Readonly<Record<Direction, Direction>> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};
const PRIORITY: Readonly<Record<Direction, number>> = { left: 0, right: 1, up: 2, down: 3 };

export function toGrid(board: Board): Grid {
  const cells = new Int8Array(board.cells.length);
  board.cells.forEach((tile, i) => {
    cells[i] = tile ? tile.kind : EMPTY;
  });
  return { rows: board.rows, cols: board.cols, cells };
}

export function kindAt(g: Grid, index: number): number {
  return g.cells[index] ?? EMPTY;
}

function inside(g: Grid, row: number, col: number): boolean {
  return row >= 0 && col >= 0 && row < g.rows && col < g.cols;
}

/** Distancia en celdas entre dos índices de la misma fila o columna. */
function lineDistance(g: Grid, a: number, b: number): number {
  return (
    Math.abs(Math.floor(a / g.cols) - Math.floor(b / g.cols)) +
    Math.abs((a % g.cols) - (b % g.cols))
  );
}

/** Índice de la primera ficha desde (row, col), sin incluirla, en la dirección dada; -1 si no hay. */
export function firstTileFrom(g: Grid, row: number, col: number, dr: number, dc: number): number {
  let r = row + dr;
  let c = col + dc;
  while (inside(g, r, c)) {
    const index = r * g.cols + c;
    if (kindAt(g, index) !== EMPTY) return index;
    r += dr;
    c += dc;
  }
  return -1;
}

/**
 * Línea libre (GDD §3.2): misma fila o columna y todas las celdas intermedias vacías. Las celdas
 * contiguas siempre lo están. No mira si las celdas `a` y `b` tienen ficha.
 */
export function isFreeLine(g: Grid, a: number, b: number): boolean {
  if (a === b) return false;
  const ra = Math.floor(a / g.cols);
  const ca = a % g.cols;
  const rb = Math.floor(b / g.cols);
  const cb = b % g.cols;
  if (ra !== rb && ca !== cb) return false;
  const dr = Math.sign(rb - ra);
  const dc = Math.sign(cb - ca);
  let r = ra + dr;
  let c = ca + dc;
  while (r !== rb || c !== cb) {
    if (kindAt(g, r * g.cols + c) !== EMPTY) return false;
    r += dr;
    c += dc;
  }
  return true;
}

/** Todos los pares que se pueden quitar tocando, sin repetir (cada par una vez, `a < b`). */
export function tapPairs(g: Grid): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < g.cells.length; i++) {
    const kind = kindAt(g, i);
    if (kind === EMPTY) continue;
    const row = Math.floor(i / g.cols);
    const col = i % g.cols;
    const right = firstTileFrom(g, row, col, 0, 1);
    if (right >= 0 && kindAt(g, right) === kind) out.push([i, right]);
    const down = firstTileFrom(g, row, col, 1, 0);
    if (down >= 0 && kindAt(g, down) === kind) out.push([i, down]);
  }
  return out;
}

/** Forma de un deslizamiento: bloque empujado y distancia máxima (GDD §3.4.2–3). */
export interface SlideShape {
  /** Fichas del bloque, incluida la arrastrada (≥ 1). */
  readonly length: number;
  /** Celdas vacías seguidas delante del bloque (`k_max`). 0 = no se puede deslizar. */
  readonly maxDistance: number;
}

export function slideShape(g: Grid, index: number, dir: Direction): SlideShape | null {
  if (kindAt(g, index) === EMPTY) return null;
  const dr = DIR_ROW[dir];
  const dc = DIR_COL[dir];
  let r = Math.floor(index / g.cols);
  let c = index % g.cols;
  let length = 0;
  while (inside(g, r, c) && kindAt(g, r * g.cols + c) !== EMPTY) {
    length++;
    r += dr;
    c += dc;
  }
  let maxDistance = 0;
  while (inside(g, r, c) && kindAt(g, r * g.cols + c) === EMPTY) {
    maxDistance++;
    r += dr;
    c += dc;
  }
  return { length, maxDistance };
}

/** Pareja de la ficha arrastrada tras deslizar. */
export interface SlidePartner {
  /** Índice de la pareja en el tablero **antes** de deslizar. */
  readonly index: number;
  /** La pareja es la ficha del bloque que va justo delante (se movió con él). */
  readonly inBlock: boolean;
}

/**
 * Busca la pareja de la ficha arrastrada `distance` celdas hacia `dir`, sin construir el tablero
 * desplazado. Si hay varias, gana la más cercana; si empatan, la de la fila (GDD §3.4.6). Solo
 * cuenta la ficha arrastrada (GDD §3.4.7).
 */
export function slidePartner(
  g: Grid,
  index: number,
  dir: Direction,
  distance: number,
  shape: SlideShape,
): SlidePartner | null {
  const kind = kindAt(g, index);
  if (kind === EMPTY) return null;
  const dr = DIR_ROW[dir];
  const dc = DIR_COL[dir];
  const row = Math.floor(index / g.cols);
  const col = index % g.cols;
  const landRow = row + dr * distance;
  const landCol = col + dc * distance;

  let best: SlidePartner | null = null;
  let bestDist = Infinity;
  let bestPriority = Infinity;

  for (const d of DIRECTIONS) {
    let j = -1;
    let dist = 0;
    let inBlock = false;
    if (d === dir) {
      if (shape.length > 1) {
        // Delante queda la siguiente ficha del bloque, que se movió junto con la arrastrada.
        j = index + dr * g.cols + dc;
        dist = 1;
        inBlock = true;
      } else {
        // Delante solo hay huecos hasta el obstáculo que limitó el deslizamiento.
        const r = row + dr * (shape.maxDistance + 1);
        const c = col + dc * (shape.maxDistance + 1);
        if (inside(g, r, c)) {
          j = r * g.cols + c;
          dist = shape.maxDistance + 1 - distance;
        }
      }
    } else if (d === OPPOSITE[dir]) {
      // Detrás quedan las celdas que dejó libres y, después, lo que ya había detrás.
      j = firstTileFrom(g, row, col, -dr, -dc);
      if (j >= 0) dist = distance + lineDistance(g, index, j);
    } else {
      // En perpendicular nada cambió: el bloque solo se mueve sobre su propia línea.
      j = firstTileFrom(g, landRow, landCol, DIR_ROW[d], DIR_COL[d]);
      if (j >= 0) dist = lineDistance(g, landRow * g.cols + landCol, j);
    }
    if (j < 0 || kindAt(g, j) !== kind) continue;
    const priority = PRIORITY[d];
    if (dist < bestDist || (dist === bestDist && priority < bestPriority)) {
      best = { index: j, inBlock };
      bestDist = dist;
      bestPriority = priority;
    }
  }
  return best;
}

/** Movimiento sobre un `Grid` (índices de celda). */
export type GridMove =
  | { readonly type: 'tap'; readonly a: number; readonly b: number }
  | {
      readonly type: 'slide';
      readonly from: number;
      readonly dir: Direction;
      readonly distance: number;
      readonly length: number;
      readonly partner: number;
      readonly inBlock: boolean;
    };

/** Todos los deslizamientos que forman un par. */
export function slideMoves(g: Grid): GridMove[] {
  const out: GridMove[] = [];
  for (let i = 0; i < g.cells.length; i++) {
    if (kindAt(g, i) === EMPTY) continue;
    for (const dir of DIRECTIONS) {
      const shape = slideShape(g, i, dir);
      if (!shape) continue;
      for (let distance = 1; distance <= shape.maxDistance; distance++) {
        const partner = slidePartner(g, i, dir, distance, shape);
        if (partner) {
          out.push({
            type: 'slide',
            from: i,
            dir,
            distance,
            length: shape.length,
            partner: partner.index,
            inBlock: partner.inBlock,
          });
        }
      }
    }
  }
  return out;
}

/** Todos los movimientos válidos: primero los toques y luego los deslizamientos. */
export function gridMoves(g: Grid): GridMove[] {
  const taps: GridMove[] = tapPairs(g).map(([a, b]) => ({ type: 'tap', a, b }));
  return taps.concat(slideMoves(g));
}

/** ¿Queda algún par posible? Sale en cuanto encuentra uno. */
export function hasAnyMove(g: Grid): boolean {
  if (tapPairs(g).length > 0) return true;
  for (let i = 0; i < g.cells.length; i++) {
    if (kindAt(g, i) === EMPTY) continue;
    for (const dir of DIRECTIONS) {
      const shape = slideShape(g, i, dir);
      if (!shape) continue;
      for (let distance = 1; distance <= shape.maxDistance; distance++) {
        if (slidePartner(g, i, dir, distance, shape)) return true;
      }
    }
  }
  return false;
}

/** Celdas que ocupan la ficha arrastrada y su pareja después de deslizar. */
export function slideFinalCells(
  g: Grid,
  move: Extract<GridMove, { type: 'slide' }>,
): [number, number] {
  const delta = (DIR_ROW[move.dir] * g.cols + DIR_COL[move.dir]) * move.distance;
  return [move.from + delta, move.inBlock ? move.partner + delta : move.partner];
}

/** Aplica un movimiento ya validado y devuelve las celdas nuevas. */
export function applyGridMove(g: Grid, move: GridMove): Int8Array {
  const out = g.cells.slice();
  if (move.type === 'tap') {
    out[move.a] = EMPTY;
    out[move.b] = EMPTY;
    return out;
  }
  const step = DIR_ROW[move.dir] * g.cols + DIR_COL[move.dir];
  // Se mueve primero la ficha más adelantada para no pisar a las demás.
  for (let j = move.length - 1; j >= 0; j--) {
    const src = move.from + j * step;
    out[src + move.distance * step] = out[src] ?? EMPTY;
    out[src] = EMPTY;
  }
  const [dragged, partner] = slideFinalCells(g, move);
  out[dragged] = EMPTY;
  out[partner] = EMPTY;
  return out;
}

/**
 * Valida y resuelve un deslizamiento (para repeticiones y para el generador). Devuelve `null` si
 * no es un movimiento válido.
 */
export function resolveSlide(
  g: Grid,
  from: number,
  dir: Direction,
  distance: number,
): Extract<GridMove, { type: 'slide' }> | null {
  if (!Number.isInteger(distance) || distance < 1) return null;
  const shape = slideShape(g, from, dir);
  if (!shape || distance > shape.maxDistance) return null;
  const partner = slidePartner(g, from, dir, distance, shape);
  if (!partner) return null;
  return {
    type: 'slide',
    from,
    dir,
    distance,
    length: shape.length,
    partner: partner.index,
    inBlock: partner.inBlock,
  };
}

/** Par de fichas (índices antes del movimiento) que quita un movimiento, ordenado. */
export function movePair(move: GridMove): [number, number] {
  const a = move.type === 'tap' ? move.a : move.from;
  const b = move.type === 'tap' ? move.b : move.partner;
  return a < b ? [a, b] : [b, a];
}

/**
 * Holgura de un estado (GDD §6): cuántos pares **distintos** se pueden quitar ahora, contando
 * tanto los que se forman tocando como deslizando.
 */
export function countDistinctPairs(g: Grid): number {
  const seen = new Set<number>();
  for (const move of gridMoves(g)) {
    const [a, b] = movePair(move);
    seen.add(a * 1024 + b);
  }
  return seen.size;
}

export function countGridTiles(cells: Int8Array): number {
  let n = 0;
  for (const v of cells) if (v !== EMPTY) n++;
  return n;
}

/** Clave compacta del estado (un carácter por celda) para memorizar en el solver. */
export function gridKey(cells: Int8Array): string {
  let key = '';
  for (const v of cells) key += String.fromCharCode(v + 66);
  return key;
}
