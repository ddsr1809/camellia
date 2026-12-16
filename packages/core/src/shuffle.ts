/**
 * Barajar (GDD §3.6): reordena las fichas que quedan entre las **mismas celdas ocupadas** sin dejar
 * el tablero bloqueado y, si el solver lo confirma a tiempo, con solución.
 *
 * Es determinista (la misma semilla da el mismo resultado), así una partida con barajadas se
 * reproduce desde `semilla + acciones` (ver `replayActions`). Cambiar este algoritmo cambia las
 * partidas grabadas: hay que subir `CORE_RULES_VERSION`.
 */
import { cellToIndex, indexToCell, listTiles } from './board';
import { hasAnyMove, toGrid } from './grid';
import { createRng } from './rng';
import { solve } from './solver';
import type { Board, Tile, TileShift } from './types';

/** Intentos al azar antes de forzar un par. */
export const SHUFFLE_ATTEMPTS = 24;
/** Nodos del solver por intento. */
export const SHUFFLE_SOLVER_NODES = 4_000;
/**
 * Nodos del solver entre todos los intentos: la barajada no debe congelar la pantalla. Con estos
 * límites, en tableros de la banda `hard` a medio jugar, la mediana es < 1 ms y el peor caso
 * ~150–250 ms en escritorio, y todos salieron `solvable`.
 */
export const SHUFFLE_TOTAL_NODES = 12_000;

/**
 * Calidad del tablero barajado, de mejor a peor:
 * - `solvable`: el solver encontró una solución completa.
 * - `playable`: hay al menos un par, pero el solver no confirmó la solución (sin presupuesto o sin
 *   salida más adelante).
 * - `blocked`: no se consiguió ningún par (solo pasa con muy pocas fichas mal repartidas).
 */
export type ShuffleQuality = 'solvable' | 'playable' | 'blocked';

export interface ShuffleResult {
  readonly board: Board;
  /** Fichas que cambiaron de celda (conservan su `id` para animarlas). */
  readonly shifts: readonly TileShift[];
  readonly quality: ShuffleQuality;
}

export interface ShuffleOptions {
  readonly attempts?: number;
  readonly solverMaxNodes?: number;
  readonly totalMaxNodes?: number;
}

/** Baraja las fichas de `board` con la semilla dada. Con menos de 2 fichas no cambia nada. */
export function shuffleBoard(
  board: Board,
  seed: number,
  options: ShuffleOptions = {},
): ShuffleResult {
  const attempts = options.attempts ?? SHUFFLE_ATTEMPTS;
  const perAttempt = options.solverMaxNodes ?? SHUFFLE_SOLVER_NODES;
  const totalNodes = options.totalMaxNodes ?? SHUFFLE_TOTAL_NODES;

  const placed = listTiles(board);
  if (placed.length < 2) return { board, shifts: [], quality: 'blocked' };
  const slots = placed.map(({ cell }) => cellToIndex(board, cell));
  const tiles = placed.map(({ tile }) => tile);
  const rng = createRng(seed);

  let playable: Board | null = null;
  let last: Board = board;
  let spent = 0;
  for (let i = 0; i < attempts; i++) {
    const candidate = place(board, slots, rng.shuffle(tiles));
    last = candidate;
    if (!hasAnyMove(toGrid(candidate))) continue;
    if (spent >= totalNodes) {
      playable ??= candidate;
      break;
    }
    const result = solve(candidate, { maxNodes: Math.min(perAttempt, totalNodes - spent) });
    spent += result.nodes;
    if (result.status === 'solved') return finish(board, candidate, 'solvable');
    playable ??= candidate;
  }
  if (playable) return finish(board, playable, 'playable');

  const forced = forcePair(last, slots);
  return finish(board, forced, hasAnyMove(toGrid(forced)) ? 'playable' : 'blocked');
}

function place(board: Board, slots: readonly number[], tiles: readonly Tile[]): Board {
  const cells: (Tile | null)[] = new Array<Tile | null>(board.cells.length).fill(null);
  slots.forEach((slot, i) => {
    cells[slot] = tiles[i] ?? null;
  });
  return { rows: board.rows, cols: board.cols, cells };
}

/**
 * Último recurso: busca dos fichas seguidas en una fila o columna (siempre en línea libre) y
 * cambia una por la pareja de la otra, así queda al menos un par para tocar.
 */
function forcePair(board: Board, slots: readonly number[]): Board {
  const occupied = new Set(slots);
  const { rows, cols } = board;
  for (const a of slots) {
    const row = Math.floor(a / cols);
    const col = a % cols;
    const neighbour =
      nextOccupied(occupied, rows, cols, row, col, 0, 1) ??
      nextOccupied(occupied, rows, cols, row, col, 1, 0);
    if (neighbour === null) continue;
    const kind = board.cells[a]?.kind;
    const twin = slots.find((s) => s !== a && s !== neighbour && board.cells[s]?.kind === kind);
    if (kind === undefined || twin === undefined) continue;
    const cells = board.cells.slice();
    [cells[neighbour], cells[twin]] = [cells[twin] ?? null, cells[neighbour] ?? null];
    return { rows, cols, cells };
  }
  return board;
}

/** Primera celda ocupada después de (row, col) hacia (dr, dc); `null` si no hay. */
function nextOccupied(
  occupied: ReadonlySet<number>,
  rows: number,
  cols: number,
  row: number,
  col: number,
  dr: number,
  dc: number,
): number | null {
  for (let r = row + dr, c = col + dc; r < rows && c < cols; r += dr, c += dc) {
    const index = r * cols + c;
    if (occupied.has(index)) return index;
  }
  return null;
}

function finish(before: Board, after: Board, quality: ShuffleQuality): ShuffleResult {
  const from = new Map<number, number>();
  before.cells.forEach((tile, index) => {
    if (tile) from.set(tile.id, index);
  });
  const shifts: TileShift[] = [];
  after.cells.forEach((tile, index) => {
    if (!tile) return;
    const origin = from.get(tile.id);
    if (origin === undefined || origin === index) return;
    shifts.push({ tile, from: indexToCell(before, origin), to: indexToCell(after, index) });
  });
  return { board: after, shifts, quality };
}
