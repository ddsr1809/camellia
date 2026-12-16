import {
  type Board,
  type Cell,
  type Direction,
  findMatches,
  findSlideMoves,
  type SlideMove,
  type TapMove,
} from '@mahjong/core';
import type { TutorialStep } from '../save/saveData';

/**
 * Tutorial interactivo (GDD §6, wireframe 2.12): nivel 1 tocar, nivel 2 deslizar y nivel 3
 * ayudas. Aquí solo la parte pura (qué paso toca y qué par se enseña); el controlador lo dibuja.
 */

const STEP_BY_LEVEL: Readonly<Record<number, TutorialStep>> = {
  1: 'tap',
  2: 'slide',
  3: 'helpers',
};

/** Paso del tutorial del nivel (en cualquier modo), si aún no se ha completado. */
export function tutorialStepFor(level: number, done: readonly TutorialStep[]): TutorialStep | null {
  const step = STEP_BY_LEVEL[level];
  return step && !done.includes(step) ? step : null;
}

/**
 * Par para enseñar a tocar: el más fácil de ver (fichas vecinas) y, entre ellos, el más cercano
 * al centro del tablero.
 */
export function tutorialTapMove(board: Board): TapMove | null {
  return best(
    findMatches(board),
    (m) => distance(m.a, m.b) * 100 + centerDistance(board, m.a, m.b),
  );
}

/** Deslizamiento para enseñar: el más corto y cercano al centro. */
export function tutorialSlideMove(board: Board): SlideMove | null {
  return best(
    findSlideMoves(board),
    (m) => m.distance * 100 + centerDistance(board, m.from, slideTarget(m)),
  );
}

/** Celda a la que llega la ficha arrastrada. */
export function slideTarget(move: SlideMove): Cell {
  const v = VECTORS[move.dir];
  return { row: move.from.row + v.dy * move.distance, col: move.from.col + v.dx * move.distance };
}

const VECTORS: Readonly<Record<Direction, { readonly dx: number; readonly dy: number }>> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

function best<T>(items: readonly T[], cost: (item: T) => number): T | null {
  let chosen: T | null = null;
  let lowest = Infinity;
  for (const item of items) {
    const c = cost(item);
    if (c < lowest) {
      lowest = c;
      chosen = item;
    }
  }
  return chosen;
}

function distance(a: Cell, b: Cell): number {
  return Math.abs(a.row - b.row) + Math.abs(a.col - b.col);
}

function centerDistance(board: Board, a: Cell, b: Cell): number {
  const cy = (board.rows - 1) / 2;
  const cx = (board.cols - 1) / 2;
  return Math.abs((a.row + b.row) / 2 - cy) + Math.abs((a.col + b.col) / 2 - cx);
}
