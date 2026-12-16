import { describe, expect, it } from 'vitest';
import { countKinds, listTiles } from '../board';
import { generateLevel } from '../generator';
import {
  createGameRecord,
  decodeActions,
  encodeActions,
  type GameAction,
  replayActions,
  replayRecord,
  shuffleSeed,
} from '../replay';
import { applyMove, getBoardStatus, hasAnyMove } from '../rules';
import { shuffleBoard } from '../shuffle';
import type { Board } from '../types';
import { at, board } from './helpers';

const occupied = (b: Board): number[] => b.cells.flatMap((tile, index) => (tile ? [index] : []));

describe('barajar (GDD §3.6)', () => {
  it('usa las mismas celdas y las mismas fichas, y deja al menos un par', () => {
    // Bloqueado: ningún par en línea libre ni deslizando.
    const blocked = board('A B', 'B A');
    expect(getBoardStatus(blocked)).toBe('blocked');
    const result = shuffleBoard(blocked, 7);
    expect(occupied(result.board)).toEqual(occupied(blocked));
    expect(countKinds(result.board)).toEqual(countKinds(blocked));
    expect(hasAnyMove(result.board)).toBe(true);
    expect(result.quality).toBe('solvable');
  });

  it('conserva los id y describe qué fichas se movieron', () => {
    const level = generateLevel({ rows: 7, cols: 6, kinds: 12, density: 0.9 }, 42);
    const result = shuffleBoard(level.board, 3);
    const ids = (b: Board): number[] =>
      listTiles(b)
        .map(({ tile }) => tile.id)
        .sort((a, b) => a - b);
    expect(ids(result.board)).toEqual(ids(level.board));
    for (const shift of result.shifts) {
      expect(level.board.cells[shift.from.row * 6 + shift.from.col]).toBe(shift.tile);
      expect(result.board.cells[shift.to.row * 6 + shift.to.col]).toBe(shift.tile);
    }
    expect(result.shifts.length).toBeGreaterThan(0);
    expect(result.quality).not.toBe('blocked');
  });

  it('es determinista', () => {
    const level = generateLevel({ rows: 8, cols: 7, kinds: 20, density: 0.85 }, 9);
    expect(shuffleBoard(level.board, 11)).toEqual(shuffleBoard(level.board, 11));
  });

  it('fuerza un par si ningún intento al azar lo consigue', () => {
    const b = board('A B A B');
    const result = shuffleBoard(b, 1, { attempts: 0 });
    expect(hasAnyMove(result.board)).toBe(true);
    expect(result.quality).toBe('playable');
  });

  it('con menos de dos fichas no hace nada', () => {
    const empty = board('. .');
    expect(shuffleBoard(empty, 1)).toEqual({ board: empty, shifts: [], quality: 'blocked' });
  });
});

describe('acciones con ayudas', () => {
  it('codifica y decodifica acciones (compatible con los movimientos)', () => {
    const actions: GameAction[] = [
      { type: 'tap', a: at(0, 0), b: at(0, 2) },
      { type: 'shuffle' },
      { type: 'slide', from: at(1, 3), dir: 'down', distance: 2 },
      { type: 'undo' },
    ];
    const text = encodeActions(actions);
    expect(text).toBe('t0002xs13D2z');
    expect(decodeActions(text)).toEqual(actions);
    expect(decodeActions('t0002')).toEqual([actions[0]]);
    expect(() => decodeActions('t00')).toThrow(SyntaxError);
  });

  it('deshacer vuelve al tablero de antes del último par', () => {
    const start = board('A A B', 'C C B');
    const result = replayActions(start, [
      { type: 'tap', a: at(0, 0), b: at(0, 1) },
      { type: 'tap', a: at(1, 0), b: at(1, 1) },
      { type: 'undo' },
      { type: 'undo' },
    ]);
    expect(result.error).toBeNull();
    expect(result.board).toBe(start);
    expect(replayActions(start, [{ type: 'undo' }]).error).toEqual({
      index: 0,
      reason: 'nothing-to-undo',
    });
  });

  it('las barajadas se reproducen con la semilla del nivel', () => {
    const spec = { seed: 1234, params: { rows: 6, cols: 5, kinds: 8 } };
    const level = generateLevel(spec.params, spec.seed);
    const first = level.solution[0];
    if (!first) throw new Error('solución vacía');
    const afterMove = applyMove(level.board, first);
    if (!afterMove.ok) throw new Error('movimiento no válido');
    const expected = shuffleBoard(afterMove.board, shuffleSeed(spec.seed, 0)).board;

    const actions: GameAction[] = [first, { type: 'shuffle' }];
    const replayed = replayActions(spec, actions);
    expect(replayed.error).toBeNull();
    expect(replayed.board).toEqual(expected);
    expect(replayRecord(createGameRecord(spec, actions)).board).toEqual(expected);
    expect(shuffleSeed(spec.seed, 0)).not.toBe(shuffleSeed(spec.seed, 1));
  });
});
