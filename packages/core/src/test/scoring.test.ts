import { describe, expect, it } from 'vitest';
import { GAME_MODES, isGameMode, MODE_RULES } from '../modes';
import {
  comboMultiplier,
  comboRemainingMs,
  finalScore,
  INITIAL_COMBO,
  INITIAL_SCORE,
  MAX_COMBO_LEVEL,
  nextCombo,
  pairPoints,
  scorePair,
  type ScoreState,
  starsFor,
  targetTimeMs,
  timeBonus,
  timeLimitMs,
} from '../scoring';

describe('modos (GDD §4 y §3.6)', () => {
  it('Relajado: ayudas ilimitadas, barajar automático, deshacer y sin reloj', () => {
    const r = MODE_RULES.relaxed;
    expect(r.hints).toBeNull();
    expect(r.shuffles).toBeNull();
    expect(r.autoShuffle).toBe(true);
    expect(r.undo).toBe(true);
    expect(r.showTimer).toBe(false);
  });

  it('Normal y Experto: pistas y barajadas limitadas, sin deshacer', () => {
    expect(MODE_RULES.normal).toMatchObject({ hints: 3, shuffles: 1, undo: false });
    expect(MODE_RULES.expert).toMatchObject({ hints: 1, shuffles: 0, undo: false });
    expect(MODE_RULES.expert.comboWindowMs).toBeLessThan(MODE_RULES.normal.comboWindowMs);
  });

  it('reconoce los nombres de modo', () => {
    for (const mode of GAME_MODES) expect(isGameMode(mode)).toBe(true);
    expect(isGameMode('facil')).toBe(false);
    expect(isGameMode(3)).toBe(false);
  });
});

describe('combos (GDD §5.2)', () => {
  it('sube dentro de la ventana, tiene tope y vuelve a 1 fuera de ella', () => {
    let combo = INITIAL_COMBO;
    const levels: number[] = [];
    for (const at of [1000, 3000, 5000, 8000, 9000, 10_000, 11_000]) {
      combo = nextCombo(combo, at, 4000);
      levels.push(combo.level);
    }
    expect(levels).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(nextCombo(combo, 15_001, 4000).level).toBe(1);
    expect(nextCombo(combo, 15_000, 4000).level).toBe(MAX_COMBO_LEVEL);
  });

  it('calcula el tiempo que queda a la ventana', () => {
    const combo = nextCombo(INITIAL_COMBO, 2000, 4000);
    expect(comboRemainingMs(INITIAL_COMBO, 0, 4000)).toBe(0);
    expect(comboRemainingMs(combo, 3000, 4000)).toBe(3000);
    expect(comboRemainingMs(combo, 9000, 4000)).toBe(0);
  });

  it('multiplicador x1 → x3 y bono por deslizar', () => {
    expect([1, 2, 3, 4, 5, 6].map(comboMultiplier)).toEqual([1, 1.5, 2, 2.5, 3, 3]);
    expect(pairPoints(1, false)).toBe(100);
    expect(pairPoints(1, true)).toBe(120);
    expect(pairPoints(3, true)).toBe(240);
    expect(pairPoints(5, false)).toBe(300);
  });

  it('suma los pares al marcador y recuerda el mejor combo', () => {
    let state: ScoreState = INITIAL_SCORE;
    const gained: number[] = [];
    for (const [at, slide] of [
      [1000, false],
      [2000, true],
      [3000, false],
      [20_000, false],
    ] as const) {
      const next = scorePair(state, 'normal', at, slide);
      state = next.state;
      gained.push(next.pair.points);
    }
    expect(gained).toEqual([100, 180, 200, 100]);
    expect(state.points).toBe(580);
    expect(state.bestCombo).toBe(3);
    expect(state.combo.level).toBe(1);
  });
});

describe('tiempo y estrellas (GDD §5.1 y §5.3)', () => {
  it('tiempo objetivo entre 3 y 6 s por par, en múltiplos de 5 s', () => {
    expect(targetTimeMs(15, 0)).toBe(45_000);
    expect(targetTimeMs(15, 1)).toBe(90_000);
    expect(targetTimeMs(7, 0.5)).toBe(35_000); // 31,5 s → 35 s
    expect(targetTimeMs(10, 2)).toBe(targetTimeMs(10, 1));
  });

  it('límite solo en Experto y bono de tiempo solo en Normal y Experto', () => {
    expect(timeLimitMs('expert', 60_000)).toBe(120_000);
    expect(timeLimitMs('normal', 60_000)).toBeNull();
    expect(timeBonus('normal', 60_000, 45_500)).toBe(140);
    expect(timeBonus('expert', 60_000, 70_000)).toBe(0);
    expect(timeBonus('relaxed', 60_000, 10_000)).toBe(0);
  });

  it('Relajado: por ayudas', () => {
    const base = { mode: 'relaxed' as const, timeMs: 999_999, targetMs: 1 };
    expect(starsFor({ ...base, helpers: 0 })).toBe(3);
    expect(starsFor({ ...base, helpers: 2 })).toBe(2);
    expect(starsFor({ ...base, helpers: 3 })).toBe(1);
  });

  it('Normal: por tiempo frente al objetivo', () => {
    const base = { mode: 'normal' as const, targetMs: 60_000, helpers: 9 };
    expect(starsFor({ ...base, timeMs: 60_000 })).toBe(3);
    expect(starsFor({ ...base, timeMs: 90_000 })).toBe(2);
    expect(starsFor({ ...base, timeMs: 90_001 })).toBe(1);
  });

  it('Experto: por tiempo restante frente al límite', () => {
    const base = { mode: 'expert' as const, targetMs: 60_000, helpers: 0 };
    expect(starsFor({ ...base, timeMs: 60_000 })).toBe(3); // 50 % restante
    expect(starsFor({ ...base, timeMs: 96_000 })).toBe(2); // 20 %
    expect(starsFor({ ...base, timeMs: 100_000 })).toBe(1);
    expect(starsFor({ ...base, timeMs: 200_000 })).toBe(1);
  });

  it('resultado final', () => {
    const state: ScoreState = { ...INITIAL_SCORE, points: 2400, bestCombo: 4 };
    expect(
      finalScore(state, { mode: 'normal', timeMs: 50_200, targetMs: 60_000, helpers: 0 }),
    ).toEqual({ pairs: 2400, timeBonus: 90, total: 2490, stars: 3, bestCombo: 4 });
  });
});
