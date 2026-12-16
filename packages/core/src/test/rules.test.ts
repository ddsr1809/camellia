import { describe, expect, it } from 'vitest';
import {
  applyMove,
  canMatch,
  findAllMoves,
  findMatches,
  findSlideMoves,
  getBoardStatus,
  getSlideRange,
  isBlocked,
  isFreeLine,
  isWon,
  previewSlide,
} from '../rules';
import type { Move } from '../types';
import { at, board, rowsOf } from './helpers';

describe('línea libre y emparejar tocando (GDD §3.2–3.3)', () => {
  const b = board('A . B A', 'B . . .', 'A C . .');

  it('detecta la línea libre en fila y columna', () => {
    expect(isFreeLine(b, at(0, 2), at(0, 3))).toBe(true); // contiguas
    expect(isFreeLine(b, at(0, 0), at(0, 2))).toBe(true); // hueco en medio
    expect(isFreeLine(b, at(0, 0), at(0, 3))).toBe(false); // B en medio
    expect(isFreeLine(b, at(0, 0), at(2, 0))).toBe(false); // B en medio (columna)
    expect(isFreeLine(b, at(0, 0), at(1, 1))).toBe(false); // diagonal
  });

  it('solo empareja fichas iguales, distintas y en línea libre', () => {
    expect(canMatch(b, at(0, 0), at(0, 3))).toBe(false);
    expect(canMatch(b, at(0, 2), at(1, 0))).toBe(false);
    expect(canMatch(b, at(0, 0), at(0, 0))).toBe(false);
    const open = board('A . A', 'B C B');
    expect(canMatch(open, at(0, 0), at(0, 2))).toBe(true);
    expect(canMatch(open, at(1, 0), at(1, 2))).toBe(false);
  });

  it('lista cada par tocable una sola vez', () => {
    const moves = findMatches(board('A . A', '. . .', 'A . B'));
    expect(moves).toEqual([
      { type: 'tap', a: at(0, 0), b: at(0, 2) },
      { type: 'tap', a: at(0, 0), b: at(2, 0) },
    ]);
  });

  it('aplica un toque sin modificar el tablero original', () => {
    const start = board('A . A', 'B . B');
    const result = applyMove(start, { type: 'tap', a: at(0, 0), b: at(0, 2) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(rowsOf(result.board)).toEqual(['...', 'B.B']);
    expect(result.pair.map((t) => t.kind)).toEqual([0, 0]);
    expect(result.shifts).toEqual([]);
    expect(rowsOf(start)).toEqual(['A.A', 'B.B']);
  });

  it('explica por qué un toque no es válido', () => {
    const b2 = board('A B A', 'B . .');
    const reason = (move: Move): string | null => {
      const r = applyMove(b2, move);
      return r.ok ? null : r.reason;
    };
    expect(reason({ type: 'tap', a: at(0, 0), b: at(0, 1) })).toBe('kind-mismatch');
    expect(reason({ type: 'tap', a: at(0, 0), b: at(0, 2) })).toBe('not-free');
    expect(reason({ type: 'tap', a: at(0, 0), b: at(1, 1) })).toBe('empty');
    expect(reason({ type: 'tap', a: at(0, 0), b: at(0, 0) })).toBe('same-tile');
    expect(reason({ type: 'tap', a: at(0, 0), b: at(5, 0) })).toBe('outside');
  });
});

describe('deslizar (GDD §3.4)', () => {
  it('calcula el bloque empujado y la distancia máxima', () => {
    const range = getSlideRange(board('A B . . A'), at(0, 0), 'right');
    expect(range).toEqual({ block: [at(0, 0), at(0, 1)], maxDistance: 2 });
    expect(getSlideRange(board('A B . . A'), at(0, 0), 'left')?.maxDistance).toBe(0);
    expect(getSlideRange(board('A . B'), at(0, 1), 'right')).toBeNull();
  });

  it('empareja con una ficha de la columna tras deslizar y deja el bloque movido', () => {
    const start = board('A B . .', '. A . .');
    const result = applyMove(start, { type: 'slide', from: at(0, 0), dir: 'right', distance: 1 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(rowsOf(result.board)).toEqual(['..B.', '....']);
    expect(result.pairCells).toEqual([at(0, 1), at(1, 1)]);
    expect(result.shifts.map((s) => [s.from, s.to])).toEqual([
      [at(0, 0), at(0, 1)],
      [at(0, 1), at(0, 2)],
    ]);
  });

  it('rebota si al soltar no hay pareja, y avisa si no cabe', () => {
    const start = board('A B . .', '. A . .');
    const slide = (distance: number) =>
      applyMove(start, { type: 'slide', from: at(0, 0), dir: 'right', distance });
    expect(slide(2)).toEqual({ ok: false, reason: 'no-pair' });
    expect(slide(3)).toEqual({ ok: false, reason: 'no-room' });
    expect(slide(0)).toEqual({ ok: false, reason: 'bad-distance' });
  });

  it('solo cuenta la ficha arrastrada, no el resto del bloque', () => {
    const start = board('B A . .', '. . A .');
    const result = applyMove(start, { type: 'slide', from: at(0, 0), dir: 'right', distance: 1 });
    expect(result).toEqual({ ok: false, reason: 'no-pair' });
  });

  it('elige la pareja más cercana', () => {
    const start = board('A . . . A', '. . A . .');
    const result = applyMove(start, { type: 'slide', from: at(0, 0), dir: 'right', distance: 2 });
    expect(result.ok && result.pairCells).toEqual([at(0, 2), at(1, 2)]);
  });

  it('con un empate de distancia prefiere la fila', () => {
    const start = board('. A .', 'A . A', '. A .');
    const result = applyMove(start, { type: 'slide', from: at(0, 1), dir: 'down', distance: 1 });
    expect(result.ok && result.pairCells).toEqual([at(1, 1), at(1, 0)]);
    expect(result.ok && rowsOf(result.board)).toEqual(['...', '..A', '.A.']);
  });

  it('puede emparejar con la ficha del bloque que va delante', () => {
    const result = applyMove(board('A A . .'), {
      type: 'slide',
      from: at(0, 0),
      dir: 'right',
      distance: 1,
    });
    expect(result.ok && result.pairCells).toEqual([at(0, 1), at(0, 2)]);
  });

  it('la vista previa indica la pareja que brillaría', () => {
    const start = board('A B . .', '. A . .');
    expect(previewSlide(start, at(0, 0), 'right', 1)?.partner).toEqual(at(1, 1));
    expect(previewSlide(start, at(0, 0), 'right', 2)?.partner).toBeNull();
    expect(previewSlide(start, at(0, 0), 'right', 3)).toBeNull();
  });

  it('cada deslizamiento listado es un movimiento válido', () => {
    const start = board('A B . C', '. . B .', 'C . . A');
    const slides = findSlideMoves(start);
    expect(slides.length).toBeGreaterThan(0);
    for (const move of slides) expect(applyMove(start, move).ok).toBe(true);
  });
});

describe('victoria y bloqueo (GDD §3.5)', () => {
  it('detecta victoria, bloqueo y partida en curso', () => {
    expect(isWon(board('. .', '. .'))).toBe(true);
    expect(getBoardStatus(board('. .', '. .'))).toBe('won');

    const blocked = board('A B', 'B A');
    expect(isBlocked(blocked)).toBe(true);
    expect(getBoardStatus(blocked)).toBe('blocked');
    expect(findAllMoves(blocked)).toEqual([]);

    // Sin pares tocables, pero sí deslizando.
    const onlySlides = board('A B .', 'B A .');
    expect(findMatches(onlySlides)).toEqual([]);
    expect(getBoardStatus(onlySlides)).toBe('playing');
  });
});
