import type { Board, Cell, Tile, TileKind } from './types';

/** Lado máximo del tablero (filas o columnas). Sobra para teléfono, tablet y escritorio. */
export const MAX_BOARD_SIDE = 16;

/** Mayor tipo de ficha admitido (la serialización usa 62 símbolos: 0–61). */
export const MAX_TILE_KIND = 61;

function assertDimensions(rows: number, cols: number): void {
  for (const [name, value] of [
    ['rows', rows],
    ['cols', cols],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > MAX_BOARD_SIDE) {
      throw new RangeError(
        `${name} debe ser un entero entre 1 y ${MAX_BOARD_SIDE}, recibió ${value}`,
      );
    }
  }
}

/** Comprueba que un tipo de ficha es un entero dentro del rango admitido. */
export function isValidKind(kind: number): boolean {
  return Number.isInteger(kind) && kind >= 0 && kind <= MAX_TILE_KIND;
}

/** Tablero vacío. */
export function createEmptyBoard(rows: number, cols: number): Board {
  assertDimensions(rows, cols);
  return { rows, cols, cells: new Array<Tile | null>(rows * cols).fill(null) };
}

/**
 * Crea un tablero a partir de los tipos de cada celda en orden por filas (`null` = vacía).
 * Los `id` se asignan en ese mismo orden, empezando en 1.
 */
export function boardFromKinds(
  rows: number,
  cols: number,
  kinds: readonly (TileKind | null)[],
): Board {
  assertDimensions(rows, cols);
  if (kinds.length !== rows * cols) {
    throw new RangeError(`Se esperaban ${rows * cols} celdas y llegaron ${kinds.length}`);
  }
  let nextId = 1;
  const cells = kinds.map((kind): Tile | null => {
    if (kind === null) return null;
    if (!isValidKind(kind)) throw new RangeError(`Tipo de ficha no válido: ${kind}`);
    return { id: nextId++, kind };
  });
  return { rows, cols, cells };
}

/** Tipos de cada celda en orden por filas (`null` = vacía). */
export function boardKinds(board: Board): (TileKind | null)[] {
  return board.cells.map((tile) => (tile ? tile.kind : null));
}

export function isInside(board: Pick<Board, 'rows' | 'cols'>, cell: Cell): boolean {
  return (
    Number.isInteger(cell.row) &&
    Number.isInteger(cell.col) &&
    cell.row >= 0 &&
    cell.col >= 0 &&
    cell.row < board.rows &&
    cell.col < board.cols
  );
}

export function cellToIndex(board: Pick<Board, 'cols'>, cell: Cell): number {
  return cell.row * board.cols + cell.col;
}

export function indexToCell(board: Pick<Board, 'cols'>, index: number): Cell {
  return { row: Math.floor(index / board.cols), col: index % board.cols };
}

/** Ficha de una celda, o `null` si está vacía o fuera del tablero. */
export function getTile(board: Board, cell: Cell): Tile | null {
  if (!isInside(board, cell)) return null;
  return board.cells[cellToIndex(board, cell)] ?? null;
}

/** Número de fichas que quedan. */
export function countTiles(board: Board): number {
  let n = 0;
  for (const tile of board.cells) if (tile) n++;
  return n;
}

/** Cuántas fichas hay de cada tipo. */
export function countKinds(board: Board): Map<TileKind, number> {
  const counts = new Map<TileKind, number>();
  for (const tile of board.cells) {
    if (tile) counts.set(tile.kind, (counts.get(tile.kind) ?? 0) + 1);
  }
  return counts;
}

/** Regla del tablero (GDD §3.1): cada tipo aparece un número par de veces. */
export function hasEvenKinds(board: Board): boolean {
  for (const count of countKinds(board).values()) if (count % 2 !== 0) return false;
  return true;
}

/** Celdas ocupadas, con su ficha, en orden por filas. */
export function listTiles(board: Board): { tile: Tile; cell: Cell }[] {
  const out: { tile: Tile; cell: Cell }[] = [];
  board.cells.forEach((tile, index) => {
    if (tile) out.push({ tile, cell: indexToCell(board, index) });
  });
  return out;
}

/** Dos tableros con la misma disposición de tipos (ignora los `id`). */
export function sameLayout(a: Board, b: Board): boolean {
  if (a.rows !== b.rows || a.cols !== b.cols) return false;
  for (let i = 0; i < a.cells.length; i++) {
    if ((a.cells[i]?.kind ?? null) !== (b.cells[i]?.kind ?? null)) return false;
  }
  return true;
}

export function sameCell(a: Cell, b: Cell): boolean {
  return a.row === b.row && a.col === b.col;
}
