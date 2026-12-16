import { describe, expect, it } from 'vitest';
import {
  addDays,
  compareTiers,
  DAILY_MODE,
  dailyAvailability,
  dailyPlan,
  dailySeed,
  dailyStreaks,
  daysBetween,
  daysInMonth,
  generateLevel,
  isDailyPlayable,
  isIsoDate,
  monthDates,
  monthOf,
  nextTrophy,
  parseIsoDate,
  replay,
  shiftMonth,
  targetTimeMs,
  toIsoDate,
  trophyTier,
  weekdayOf,
} from '../index';

describe('fechas del reto diario', () => {
  it('lee y escribe fechas AAAA-MM-DD reales', () => {
    expect(parseIsoDate('2026-12-16')).toEqual({ year: 2026, month: 12, day: 16 });
    expect(parseIsoDate('2027-02-29')).toBeNull();
    expect(parseIsoDate('2028-02-29')).toEqual({ year: 2028, month: 2, day: 29 });
    expect(parseIsoDate('16/12/2026')).toBeNull();
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate(20261216)).toBe(false);
    expect(toIsoDate(2026, 12, 32)).toBe('2027-01-01');
    expect(toIsoDate(2027, 3, 0)).toBe('2027-02-28');
  });

  it('suma días, cuenta días y conoce los meses', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(daysBetween('2026-12-16', '2027-01-15')).toBe(30);
    expect(daysBetween('2027-01-15', '2026-12-16')).toBe(-30);
    expect(daysInMonth(2026, 12)).toBe(31);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(monthDates(2027, 2)).toHaveLength(28);
    expect(monthOf('2026-12-16')).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    // 16 dic 2026 es miércoles (0 = lunes).
    expect(weekdayOf('2026-12-16')).toBe(2);
    expect(weekdayOf('2026-12-20')).toBe(6);
  });

  it('solo deja jugar hoy y los días pasados del mes en curso', () => {
    const today = '2026-12-16';
    expect(dailyAvailability(today, today)).toBe('today');
    expect(dailyAvailability('2026-12-01', today)).toBe('open');
    expect(dailyAvailability('2026-12-17', today)).toBe('future');
    expect(dailyAvailability('2026-11-30', today)).toBe('closed');
    expect(isDailyPlayable('2026-12-02', today)).toBe(true);
    expect(isDailyPlayable('2026-11-30', today)).toBe(false);
    expect(isDailyPlayable('2027-01-01', today)).toBe(false);
  });
});

describe('tablero del reto diario (GDD §8.1)', () => {
  it('es el mismo para todos el mismo día y cambia de un día a otro', () => {
    const a = dailyPlan('2026-12-16');
    expect(a).toEqual(dailyPlan('2026-12-16'));
    expect(a.seed).toBe(dailySeed('2026-12-16'));
    expect(a.mode).toBe(DAILY_MODE);
    expect(dailyPlan('2026-12-17').seed).not.toBe(a.seed);
    expect(() => dailyPlan('2026-02-30')).toThrow(RangeError);
  });

  it('es más corto el lunes y más largo el fin de semana', () => {
    expect(dailyPlan('2026-12-14').params.rows).toBe(8); // lunes
    expect(dailyPlan('2026-12-14').beat).toBe('breather');
    expect(dailyPlan('2026-12-19').params.rows).toBe(10); // sábado
    expect(dailyPlan('2026-12-19').params.density).toBe(1);
  });

  it('genera tableros resolubles de tamaño medio durante un mes', () => {
    for (const date of monthDates(2027, 1)) {
      const plan = dailyPlan(date);
      const { rows, cols, kinds } = plan.params;
      expect(rows).toBeGreaterThanOrEqual(8);
      expect(rows).toBeLessThanOrEqual(10);
      expect(cols).toBeGreaterThanOrEqual(6);
      expect(cols).toBeLessThanOrEqual(7);
      expect(kinds).toBeGreaterThanOrEqual(14);
      expect(kinds).toBeLessThanOrEqual(24);
      const level = generateLevel(plan.params, plan.seed);
      expect(replay(level.board, level.solution).status).toBe('won');
      // Pensado para 3–6 minutos (GDD §8.1).
      const target = targetTimeMs(level.metrics.pairs, level.params.difficulty);
      expect(target).toBeGreaterThanOrEqual(90_000);
      expect(target).toBeLessThanOrEqual(360_000);
    }
  });
});

describe('trofeos mensuales (GDD §8.2)', () => {
  it('da bronce con 10 días, plata con 20 y oro con todos', () => {
    expect(trophyTier(9, 31)).toBeNull();
    expect(trophyTier(10, 31)).toBe('bronze');
    expect(trophyTier(20, 31)).toBe('silver');
    expect(trophyTier(30, 31)).toBe('silver');
    expect(trophyTier(31, 31)).toBe('gold');
    expect(trophyTier(28, 28)).toBe('gold');
  });

  it('dice cuánto falta para el siguiente trofeo', () => {
    expect(nextTrophy(3, 31)).toEqual({ tier: 'bronze', goal: 10, missing: 7 });
    expect(nextTrophy(12, 31)).toEqual({ tier: 'silver', goal: 20, missing: 8 });
    expect(nextTrophy(25, 30)).toEqual({ tier: 'gold', goal: 30, missing: 5 });
    expect(nextTrophy(31, 31)).toBeNull();
  });

  it('ordena los metales', () => {
    expect(compareTiers('gold', 'silver')).toBeGreaterThan(0);
    expect(compareTiers(null, 'bronze')).toBeLessThan(0);
    expect(compareTiers('bronze', 'bronze')).toBe(0);
  });
});

describe('rachas del reto diario', () => {
  const today = '2026-12-16';

  it('cuenta los días seguidos hasta hoy o hasta ayer', () => {
    const days = ['2026-12-14', '2026-12-15', '2026-12-16'];
    expect(dailyStreaks(days, today)).toEqual({ current: 3, best: 3 });
    expect(dailyStreaks(days.slice(0, 2), today)).toEqual({ current: 2, best: 2 });
    expect(dailyStreaks(['2026-12-13', '2026-12-14'], today)).toEqual({ current: 0, best: 2 });
  });

  it('guarda la mejor racha, ignora duplicados, fechas malas y el futuro', () => {
    const days = [
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-01',
      'roto',
      '2026-12-10',
      '2026-12-16',
      '2026-12-17',
    ];
    expect(dailyStreaks(days, today)).toEqual({ current: 1, best: 4 });
    expect(dailyStreaks([], today)).toEqual({ current: 0, best: 0 });
  });
});
