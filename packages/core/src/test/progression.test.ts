import { describe, expect, it } from 'vitest';
import {
  bandForLevel,
  bandProgress,
  EARLY_LEVELS_UNTIL,
  GAME_MODES,
  generateLevel,
  getBoardStatus,
  isTimeRunningOut,
  levelBeat,
  levelPlan,
  LEVELS_PER_MODE,
  levelSeed,
  MAX_CURVE_COLS,
  MAX_CURVE_ROWS,
  replay,
  resolveGeneratorParams,
  timeLeftMs,
} from '../index';

describe('curva de niveles (GDD §6)', () => {
  it('asigna cada nivel a su banda', () => {
    expect(bandForLevel(1)).toBe('intro');
    expect(bandForLevel(10)).toBe('intro');
    expect(bandForLevel(11)).toBe('easy');
    expect(bandForLevel(50)).toBe('easy');
    expect(bandForLevel(51)).toBe('medium');
    expect(bandForLevel(200)).toBe('medium');
    expect(bandForLevel(201)).toBe('hard');
    expect(bandForLevel(5000)).toBe('hard');
    expect(bandForLevel(0)).toBe('intro');
    expect(bandForLevel(Number.NaN)).toBe('intro');
  });

  it('sigue el ritmo de dientes de sierra: respiro cada 5 y nivel largo cada 10', () => {
    expect(levelBeat(4)).toBe('normal');
    expect(levelBeat(5)).toBe('breather');
    expect(levelBeat(10)).toBe('long');
    expect(levelBeat(15)).toBe('breather');
    expect(levelBeat(20)).toBe('long');
  });

  it('avanza dentro de la banda de 0 a 1', () => {
    expect(bandProgress(11)).toBe(0);
    expect(bandProgress(50)).toBe(1);
    expect(bandProgress(LEVELS_PER_MODE)).toBe(1);
    expect(bandProgress(LEVELS_PER_MODE + 500)).toBe(1);
    expect(bandProgress(30)).toBeGreaterThan(0);
    expect(bandProgress(30)).toBeLessThan(1);
  });

  it('es determinista y cada modo tiene sus propias semillas', () => {
    expect(levelPlan('normal', 37)).toEqual(levelPlan('normal', 37));
    expect(levelSeed('normal', 37)).not.toBe(levelSeed('relaxed', 37));
    expect(levelSeed('normal', 37)).not.toBe(levelSeed('expert', 37));
    expect(levelSeed('normal', 37)).not.toBe(levelSeed('normal', 38));
    // La curva (tamaño, tipos) es la misma en los tres modos.
    const params = GAME_MODES.map((mode) => levelPlan(mode, 120).params);
    expect(params[0]).toEqual(params[1]);
    expect(params[1]).toEqual(params[2]);
  });

  it('da parámetros válidos y crecientes a lo largo de los 1000 niveles', () => {
    let previousTiles = 0;
    for (let n = 1; n <= LEVELS_PER_MODE; n++) {
      const { params, beat } = levelPlan('normal', n);
      expect(params.rows).toBeLessThanOrEqual(MAX_CURVE_ROWS);
      expect(params.cols).toBeLessThanOrEqual(MAX_CURVE_COLS);
      expect(params.kinds).toBeGreaterThanOrEqual(4);
      expect(params.kinds).toBeLessThanOrEqual(42);
      expect(params.difficulty).toBeGreaterThan(0);
      expect(params.difficulty).toBeLessThan(1);
      const resolved = resolveGeneratorParams(params);
      if (n % 50 === 0) {
        // Los niveles largos crecen (o se mantienen) con la curva.
        expect(beat).toBe('long');
        expect(resolved.tiles).toBeGreaterThanOrEqual(previousTiles);
        previousTiles = resolved.tiles;
      }
    }
  });

  it('el respiro tiene menos tipos que sus vecinos', () => {
    const kinds = (n: number): number => levelPlan('normal', n).params.kinds;
    for (const n of [25, 75, 155, 355]) {
      expect(kinds(n)).toBeLessThan(Math.max(kinds(n - 1), kinds(n + 1)));
    }
  });

  it('usa el pool de diseños fáciles solo en los primeros niveles', () => {
    const pool = [0, 4, 13, 30];
    expect(levelPlan('normal', 1, { earlyKindPool: pool }).params.kindPool).toEqual(pool);
    expect(
      levelPlan('normal', EARLY_LEVELS_UNTIL, { earlyKindPool: pool }).params.kindPool,
    ).toEqual(pool);
    expect(
      levelPlan('normal', EARLY_LEVELS_UNTIL + 1, { earlyKindPool: pool }).params.kindPool,
    ).toBeUndefined();
  });

  it('el nivel 2 (tutorial de deslizar) empieza con huecos', () => {
    expect(levelPlan('normal', 2).params.density).toBeLessThan(1);
    const plan = levelPlan('normal', 2);
    const level = generateLevel(plan.params, plan.seed);
    expect(level.metrics.density).toBeLessThan(1);
  });

  it('genera tableros resolubles en una muestra de niveles de cada modo', () => {
    for (const mode of GAME_MODES) {
      for (const n of [1, 2, 3, 5, 10, 11, 49, 50, 51, 120, 200, 201, 555, 1000]) {
        const plan = levelPlan(mode, n);
        const level = generateLevel(plan.params, plan.seed);
        expect(getBoardStatus(level.board)).toBe('playing');
        expect(replay(level.board, level.solution).status).toBe('won');
      }
    }
  });
});

describe('tiempo límite de Experto', () => {
  it('cuenta hacia atrás sin pasar de 0', () => {
    expect(timeLeftMs(null, 5000)).toBeNull();
    expect(timeLeftMs(60_000, 15_000)).toBe(45_000);
    expect(timeLeftMs(60_000, 90_000)).toBe(0);
  });

  it('avisa en el último 20 % (o 10 s)', () => {
    expect(isTimeRunningOut(null, 1000)).toBe(false);
    expect(isTimeRunningOut(100_000, 70_000)).toBe(false);
    expect(isTimeRunningOut(100_000, 81_000)).toBe(true);
    expect(isTimeRunningOut(100_000, 100_000)).toBe(false);
    expect(isTimeRunningOut(20_000, 9_000)).toBe(false);
    expect(isTimeRunningOut(20_000, 11_000)).toBe(true);
  });
});
