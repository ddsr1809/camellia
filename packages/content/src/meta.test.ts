import { describe, expect, it } from 'vitest';
import { LOCALES, MESSAGES } from './i18n';
import { ACHIEVEMENTS, MONTHLY_TROPHIES, monthlyTrophy } from './meta';

describe('metajuego', () => {
  it('tiene un trofeo distinto para cada mes', () => {
    expect(MONTHLY_TROPHIES.map((t) => t.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(new Set(MONTHLY_TROPHIES.map((t) => t.object)).size).toBe(12);
    expect(monthlyTrophy(12).asset).toBe('trophy_month_12');
    expect(monthlyTrophy(13).month).toBe(1);
  });

  it('tiene entre 20 y 30 logros con identificadores únicos (GDD §8.3)', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
    expect(ACHIEVEMENTS.length).toBeLessThanOrEqual(30);
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9_]{1,40}$/);
  });

  it.each(LOCALES)('%s tiene los textos de cada trofeo y logro', (locale) => {
    const messages: Record<string, string> = MESSAGES[locale];
    for (const trophy of MONTHLY_TROPHIES) expect(messages[`trophy.${trophy.object}`]).toBeTruthy();
    for (const achievement of ACHIEVEMENTS) {
      expect(messages[`achievement.${achievement.id}`]).toBeTruthy();
      expect(messages[`achievementGoal.${achievement.metric}`]).toBeTruthy();
    }
  });
});
