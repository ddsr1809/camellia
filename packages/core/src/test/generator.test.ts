import { describe, expect, it } from 'vitest';
import { LEVEL_BAND_IDS, LEVEL_BANDS, sampleBandParams } from '../bands';
import { countKinds, countTiles, hasEvenKinds } from '../board';
import { generateLevel, GENERATOR_VERSION, resolveGeneratorParams } from '../generator';
import { encodeBoard, replay } from '../replay';
import { deriveSeed } from '../rng';
import { getBoardStatus } from '../rules';
import { solve } from '../solver';

describe('generador de niveles', () => {
  const params = { rows: 7, cols: 6, kinds: 12, density: 0.9, difficulty: 0.5 };

  it('es determinista: misma semilla y parámetros, mismo tablero', () => {
    const a = generateLevel(params, 1234);
    const b = generateLevel(params, 1234);
    expect(encodeBoard(a.board)).toBe(encodeBoard(b.board));
    expect(a.solution).toEqual(b.solution);
    expect(a.generatorVersion).toBe(GENERATOR_VERSION);
    expect(encodeBoard(generateLevel(params, 1235).board)).not.toBe(encodeBoard(a.board));
  });

  it('respeta tamaño, densidad, tipos en número par y el conjunto de tipos', () => {
    const pool = [3, 5, 8, 13, 21, 34];
    const level = generateLevel({ ...params, kinds: 6, kindPool: pool }, 77);
    expect(level.board.rows).toBe(7);
    expect(level.board.cols).toBe(6);
    expect(countTiles(level.board)).toBe(38); // round(0.9 × 42) = 38
    expect(hasEvenKinds(level.board)).toBe(true);
    const kinds = [...countKinds(level.board).keys()];
    expect(kinds.every((k) => pool.includes(k))).toBe(true);
    expect(kinds).toHaveLength(6);
  });

  it('usa como mucho tantos tipos como pares', () => {
    const level = generateLevel({ rows: 3, cols: 3, kinds: 42 }, 5);
    expect(countTiles(level.board)).toBe(8); // 9 celdas → 8 fichas
    expect(level.metrics.kinds).toBe(4);
    expect(countKinds(level.board).size).toBe(4);
  });

  it('su solución de referencia vacía el tablero y el solver también lo resuelve', () => {
    for (const difficulty of [0, 0.5, 1]) {
      for (let i = 0; i < 10; i++) {
        const level = generateLevel(
          { ...params, difficulty },
          deriveSeed('gen-test', difficulty, i),
          {
            verifyWithSolver: true,
          },
        );
        expect(getBoardStatus(level.board)).toBe('playing');
        expect(replay(level.board, level.solution).status).toBe('won');
        expect(level.solution).toHaveLength(level.metrics.pairs);
        expect(solve(level.board).status).toBe('solved');
      }
    }
  });

  it('genera niveles válidos en todas las bandas del GDD', () => {
    for (const band of LEVEL_BAND_IDS) {
      for (let i = 0; i < 25; i++) {
        const seed = deriveSeed('band-test', band, i);
        const p = sampleBandParams(band, seed);
        const spec = LEVEL_BANDS[band];
        expect(p.rows).toBeGreaterThanOrEqual(spec.rows[0]);
        expect(p.rows).toBeLessThanOrEqual(spec.rows[1]);
        const level = generateLevel(p, seed);
        expect(hasEvenKinds(level.board)).toBe(true);
        expect(replay(level.board, level.solution).status).toBe('won');
      }
    }
  });

  it('a más dificultad, menos holgura de media', () => {
    const meanSlack = (difficulty: number): number => {
      let sum = 0;
      for (let i = 0; i < 30; i++) {
        sum += generateLevel({ ...params, difficulty }, deriveSeed('slack', i)).metrics.slack;
      }
      return sum / 30;
    };
    expect(meanSlack(0)).toBeGreaterThan(meanSlack(1));
  });

  it('rechaza parámetros no válidos', () => {
    expect(() => resolveGeneratorParams({ rows: 1, cols: 5, kinds: 2 })).toThrow(RangeError);
    expect(() => resolveGeneratorParams({ rows: 5, cols: 17, kinds: 2 })).toThrow(RangeError);
    expect(() => resolveGeneratorParams({ rows: 5, cols: 5, kinds: 0 })).toThrow(RangeError);
    expect(() => resolveGeneratorParams({ rows: 5, cols: 5, kinds: 3, density: 0 })).toThrow(
      RangeError,
    );
    expect(() => resolveGeneratorParams({ rows: 5, cols: 5, kinds: 3, difficulty: 2 })).toThrow(
      RangeError,
    );
    expect(() => resolveGeneratorParams({ rows: 5, cols: 5, kinds: 3, kindPool: [1, 1] })).toThrow(
      RangeError,
    );
    expect(() => resolveGeneratorParams({ rows: 5, cols: 5, kinds: 3, kindPool: [99] })).toThrow(
      RangeError,
    );
  });
});
