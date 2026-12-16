/**
 * Solver: busca una solución completa (vaciar el tablero) con búsqueda en profundidad, poda de
 * estados repetidos y memorización de estados sin salida. Lo usan las pistas y la validación de
 * niveles.
 */
import {
  type Grid,
  type GridMove,
  applyGridMove,
  countGridTiles,
  gridKey,
  gridMoves,
  kindAt,
  toGrid,
} from './grid';
import { toPublicMove } from './rules';
import type { Board, Move } from './types';

/** Nodos que explora `solve` por defecto antes de rendirse. */
export const DEFAULT_SOLVER_MAX_NODES = 200_000;

export interface SolveOptions {
  /** Límite de estados explorados. Al superarlo el resultado es `unknown`. */
  readonly maxNodes?: number;
}

export type SolveResult =
  | { readonly status: 'solved'; readonly moves: readonly Move[]; readonly nodes: number }
  /** Se exploraron todas las jugadas y ninguna vacía el tablero. */
  | { readonly status: 'unsolvable'; readonly nodes: number }
  /** Se agotó el presupuesto de nodos sin encontrar solución ni descartarla. */
  | { readonly status: 'unknown'; readonly nodes: number };

class BudgetExceeded extends Error {}

/**
 * Orden de exploración: primero los toques de tipos con solo 2 fichas (quitarlos solo abre
 * líneas), luego el resto de toques y al final los deslizamientos.
 */
function orderMoves(g: Grid, moves: GridMove[]): GridMove[] {
  const counts = new Map<number, number>();
  for (const v of g.cells) if (v >= 0) counts.set(v, (counts.get(v) ?? 0) + 1);
  const rank = (m: GridMove): number => {
    if (m.type === 'slide') return 2;
    return counts.get(kindAt(g, m.a)) === 2 ? 0 : 1;
  };
  return moves
    .map((m, i) => ({ m, i, r: rank(m) }))
    .sort((x, y) => x.r - y.r || x.i - y.i)
    .map((x) => x.m);
}

export function solve(board: Board, options: SolveOptions = {}): SolveResult {
  const maxNodes = options.maxNodes ?? DEFAULT_SOLVER_MAX_NODES;
  const start = toGrid(board);
  const dead = new Set<string>();
  const path: GridMove[] = [];
  let nodes = 0;

  const search = (cells: Int8Array, tiles: number): boolean => {
    if (tiles === 0) return true;
    if (++nodes > maxNodes) throw new BudgetExceeded();
    const g: Grid = { rows: start.rows, cols: start.cols, cells };
    const tried = new Set<string>();
    for (const move of orderMoves(g, gridMoves(g))) {
      const child = applyGridMove(g, move);
      const key = gridKey(child);
      if (tried.has(key) || dead.has(key)) continue;
      tried.add(key);
      path.push(move);
      if (search(child, tiles - 2)) return true;
      path.pop();
      dead.add(key);
    }
    return false;
  };

  try {
    const tiles = countGridTiles(start.cells);
    if (tiles % 2 !== 0) return { status: 'unsolvable', nodes };
    if (search(start.cells, tiles)) {
      return { status: 'solved', moves: path.map((m) => toPublicMove(board, m)), nodes };
    }
    return { status: 'unsolvable', nodes };
  } catch (error) {
    if (error instanceof BudgetExceeded) return { status: 'unknown', nodes: maxNodes };
    throw error;
  }
}

/**
 * Pista (GDD §3.6): el primer paso de una solución. Si el solver no encuentra solución (o se
 * queda sin presupuesto), sugiere cualquier par disponible; `null` si el tablero está bloqueado o
 * vacío.
 */
export function findHint(board: Board, options: SolveOptions = {}): Move | null {
  const result = solve(board, options);
  if (result.status === 'solved') return result.moves[0] ?? null;
  const g = toGrid(board);
  const [first] = orderMoves(g, gridMoves(g));
  return first ? toPublicMove(board, first) : null;
}
