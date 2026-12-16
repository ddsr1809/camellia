import { describe, expect, it } from 'vitest';
import { sameLayout } from '../board';
import { generateLevel } from '../generator';
import {
  createGameRecord,
  decodeBoard,
  decodeMoves,
  encodeBoard,
  encodeMoves,
  isRecordCompatible,
  replay,
  replayRecord,
} from '../replay';
import type { Move } from '../types';
import { CORE_RULES_VERSION } from '../version';
import { at, board, rowsOf } from './helpers';

describe('serialización', () => {
  it('codifica y decodifica tableros', () => {
    const b = board('A . B', 'B . A');
    const text = encodeBoard(b);
    expect(text).toBe('2x3:0.11.0');
    expect(sameLayout(decodeBoard(text), b)).toBe(true);
    expect(() => decodeBoard('2x3:0.1')).toThrow(SyntaxError);
    expect(() => decodeBoard('hola')).toThrow(SyntaxError);
    expect(() => decodeBoard('1x2:0!')).toThrow(SyntaxError);
  });

  it('codifica y decodifica movimientos (5 caracteres cada uno)', () => {
    const moves: Move[] = [
      { type: 'tap', a: at(0, 0), b: at(0, 2) },
      { type: 'slide', from: at(11, 3), dir: 'left', distance: 2 },
    ];
    const text = encodeMoves(moves);
    expect(text).toBe('t0002sb3L2');
    expect(decodeMoves(text)).toEqual(moves);
    expect(() => decodeMoves('t000')).toThrow(SyntaxError);
    expect(() => decodeMoves('s00X1')).toThrow(SyntaxError);
    expect(() => decodeMoves('x0000')).toThrow(SyntaxError);
  });
});

describe('replay', () => {
  it('reproduce una partida desde un tablero', () => {
    const start = board('A B . .', '. A . B');
    const result = replay(start, [
      { type: 'slide', from: at(0, 0), dir: 'right', distance: 1 },
      { type: 'tap', a: at(0, 2), b: at(1, 3) },
    ]);
    // El segundo toque falla: B quedó en (0,2) y no está en línea con (1,3).
    expect(result.applied).toBe(1);
    expect(result.error).toEqual({ index: 1, reason: 'not-free' });
    expect(rowsOf(result.board)).toEqual(['..B.', '...B']);
  });

  it('reproduce una partida desde semilla y parámetros', () => {
    const spec = { seed: 2027, params: { rows: 6, cols: 5, kinds: 7 } };
    const level = generateLevel(spec.params, spec.seed);
    const half = level.solution.slice(0, 5);
    const result = replay(spec, half);
    expect(result.error).toBeNull();
    expect(result.status).toBe('playing');
    expect(replay(spec, level.solution).status).toBe('won');
  });

  it('guarda y reproduce un registro de partida', () => {
    const spec = { seed: 9, params: { rows: 6, cols: 5, kinds: 7 } };
    const level = generateLevel(spec.params, spec.seed);
    const record = createGameRecord(spec, level.solution);
    const restored = JSON.parse(JSON.stringify(record)) as typeof record;
    expect(isRecordCompatible(restored)).toBe(true);
    expect(replayRecord(restored).status).toBe('won');
    const old = { ...restored, rulesVersion: CORE_RULES_VERSION + 1 };
    expect(isRecordCompatible(old)).toBe(false);
    expect(() => replayRecord(old)).toThrow();
  });
});
