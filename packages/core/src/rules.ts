/**
 * Reglas públicas del juego (GDD §3). Todas las funciones son puras e inmutables.
 */
import { cellToIndex, countTiles, getTile, indexToCell, isInside, sameCell } from './board';
import {
  DIR_COL,
  DIR_ROW,
  type GridMove,
  gridMoves,
  hasAnyMove as gridHasAnyMove,
  isFreeLine as gridIsFreeLine,
  resolveSlide,
  slideFinalCells,
  slideMoves,
  slidePartner,
  slideShape,
  tapPairs,
  toGrid,
} from './grid';
import type {
  Board,
  BoardStatus,
  Cell,
  Direction,
  Move,
  MoveResult,
  SlideMove,
  TapMove,
  Tile,
  TileShift,
} from './types';

/** Dos celdas en línea libre: misma fila o columna y solo huecos entre ellas (GDD §3.2). */
export function isFreeLine(board: Board, a: Cell, b: Cell): boolean {
  if (!isInside(board, a) || !isInside(board, b)) return false;
  return gridIsFreeLine(toGrid(board), cellToIndex(board, a), cellToIndex(board, b));
}

/** ¿Se pueden quitar tocando las fichas de `a` y `b`? (GDD §3.3) */
export function canMatch(board: Board, a: Cell, b: Cell): boolean {
  const ta = getTile(board, a);
  const tb = getTile(board, b);
  return !!ta && !!tb && !sameCell(a, b) && ta.kind === tb.kind && isFreeLine(board, a, b);
}

/** Todos los pares que se pueden quitar tocando. */
export function findMatches(board: Board): TapMove[] {
  return tapPairs(toGrid(board)).map(([a, b]) => ({
    type: 'tap',
    a: indexToCell(board, a),
    b: indexToCell(board, b),
  }));
}

/** Todos los deslizamientos que forman un par. */
export function findSlideMoves(board: Board): SlideMove[] {
  return slideMoves(toGrid(board)).map((m) => toPublicMove(board, m) as SlideMove);
}

/** Todos los movimientos válidos: primero los toques y luego los deslizamientos. */
export function findAllMoves(board: Board): Move[] {
  return gridMoves(toGrid(board)).map((m) => toPublicMove(board, m));
}

/** ¿Queda algún par posible, tocando o deslizando? */
export function hasAnyMove(board: Board): boolean {
  return gridHasAnyMove(toGrid(board));
}

export function isWon(board: Board): boolean {
  return countTiles(board) === 0;
}

/** Bloqueo (GDD §3.5): quedan fichas pero ningún par posible. */
export function isBlocked(board: Board): boolean {
  return !isWon(board) && !hasAnyMove(board);
}

export function getBoardStatus(board: Board): BoardStatus {
  if (isWon(board)) return 'won';
  return hasAnyMove(board) ? 'playing' : 'blocked';
}

/** Bloque que empujaría la ficha de `from` hacia `dir` y cuánto puede avanzar como máximo. */
export interface SlideRange {
  /** Celdas del bloque antes de moverse; la primera es la ficha arrastrada. */
  readonly block: readonly Cell[];
  /** `k_max`: 0 si no se puede deslizar en esa dirección. */
  readonly maxDistance: number;
}

/** Para la UI al empezar a arrastrar: qué fichas se mueven y hasta dónde (GDD §3.4.2–3). */
export function getSlideRange(board: Board, from: Cell, dir: Direction): SlideRange | null {
  if (!isInside(board, from)) return null;
  const g = toGrid(board);
  const shape = slideShape(g, cellToIndex(board, from), dir);
  if (!shape) return null;
  const block: Cell[] = [];
  for (let j = 0; j < shape.length; j++) {
    block.push({ row: from.row + DIR_ROW[dir] * j, col: from.col + DIR_COL[dir] * j });
  }
  return { block, maxDistance: shape.maxDistance };
}

/** Vista previa mientras se arrastra (GDD §3.4.4). */
export interface SlidePreview extends SlideRange {
  /** Celda (ya desplazada) de la pareja que brillaría al soltar aquí; `null` si rebotaría. */
  readonly partner: Cell | null;
}

/**
 * Qué pasaría al soltar la ficha de `from` tras deslizarla `distance` celdas hacia `dir`.
 * Devuelve `null` si no se puede deslizar esa distancia.
 */
export function previewSlide(
  board: Board,
  from: Cell,
  dir: Direction,
  distance: number,
): SlidePreview | null {
  const range = getSlideRange(board, from, dir);
  if (!range || !Number.isInteger(distance) || distance < 1 || distance > range.maxDistance) {
    return null;
  }
  const g = toGrid(board);
  const index = cellToIndex(board, from);
  const partner = slidePartner(g, index, dir, distance, {
    length: range.block.length,
    maxDistance: range.maxDistance,
  });
  if (!partner) return { ...range, partner: null };
  const delta = (DIR_ROW[dir] * board.cols + DIR_COL[dir]) * distance;
  return {
    ...range,
    partner: indexToCell(board, partner.inBlock ? partner.index + delta : partner.index),
  };
}

/**
 * Aplica un movimiento y devuelve el tablero nuevo, o el motivo por el que no es válido.
 * Un deslizamiento que no forma par no es un movimiento: todo vuelve a su sitio (GDD §3.4.5).
 */
export function applyMove(board: Board, move: Move): MoveResult {
  return move.type === 'tap' ? applyTap(board, move) : applySlide(board, move);
}

function applyTap(board: Board, move: TapMove): MoveResult {
  if (!isInside(board, move.a) || !isInside(board, move.b)) return fail('outside');
  const ta = getTile(board, move.a);
  const tb = getTile(board, move.b);
  if (!ta || !tb) return fail('empty');
  if (sameCell(move.a, move.b)) return fail('same-tile');
  if (ta.kind !== tb.kind) return fail('kind-mismatch');
  if (!isFreeLine(board, move.a, move.b)) return fail('not-free');
  const cells = board.cells.slice();
  cells[cellToIndex(board, move.a)] = null;
  cells[cellToIndex(board, move.b)] = null;
  return {
    ok: true,
    board: { rows: board.rows, cols: board.cols, cells },
    pair: [ta, tb],
    pairCells: [move.a, move.b],
    shifts: [],
  };
}

function applySlide(board: Board, move: SlideMove): MoveResult {
  if (!isInside(board, move.from)) return fail('outside');
  if (!getTile(board, move.from)) return fail('empty');
  if (!Number.isInteger(move.distance) || move.distance < 1) return fail('bad-distance');
  const g = toGrid(board);
  const from = cellToIndex(board, move.from);
  const shape = slideShape(g, from, move.dir);
  if (!shape || move.distance > shape.maxDistance) return fail('no-room');
  const resolved = resolveSlide(g, from, move.dir, move.distance);
  if (!resolved) return fail('no-pair');

  const step = DIR_ROW[move.dir] * board.cols + DIR_COL[move.dir];
  const cells = board.cells.slice();
  const shifts: TileShift[] = [];
  for (let j = resolved.length - 1; j >= 0; j--) {
    const src = from + j * step;
    const dst = src + resolved.distance * step;
    const tile = board.cells[src] ?? null;
    if (!tile) continue;
    cells[dst] = tile;
    cells[src] = null;
    shifts.unshift({ tile, from: indexToCell(board, src), to: indexToCell(board, dst) });
  }
  const [draggedAt, partnerAt] = slideFinalCells(g, resolved);
  const dragged = cells[draggedAt] as Tile;
  const partner = cells[partnerAt] as Tile;
  cells[draggedAt] = null;
  cells[partnerAt] = null;
  return {
    ok: true,
    board: { rows: board.rows, cols: board.cols, cells },
    pair: [dragged, partner],
    pairCells: [indexToCell(board, draggedAt), indexToCell(board, partnerAt)],
    shifts,
  };
}

function fail(reason: Extract<MoveResult, { ok: false }>['reason']): MoveResult {
  return { ok: false, reason };
}

/** Convierte un movimiento interno a la forma pública. */
export function toPublicMove(board: Pick<Board, 'cols'>, move: GridMove): Move {
  if (move.type === 'tap') {
    return { type: 'tap', a: indexToCell(board, move.a), b: indexToCell(board, move.b) };
  }
  return {
    type: 'slide',
    from: indexToCell(board, move.from),
    dir: move.dir,
    distance: move.distance,
  };
}
