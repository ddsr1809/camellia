import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, LOCALES, MESSAGES, createTranslator, resolveLocale } from './i18n';

describe('i18n', () => {
  const referenceKeys = Object.keys(MESSAGES[DEFAULT_LOCALE]).sort();

  it.each(LOCALES)(
    '%s tiene exactamente las mismas claves que el idioma de referencia',
    (locale) => {
      expect(Object.keys(MESSAGES[locale]).sort()).toEqual(referenceKeys);
    },
  );

  it.each(LOCALES)('%s no tiene textos vacíos', (locale) => {
    for (const value of Object.values(MESSAGES[locale])) expect(value.trim()).not.toBe('');
  });

  it('resuelve el idioma por coincidencia exacta, por idioma base o con respaldo', () => {
    expect(resolveLocale(['pt-BR'])).toBe('pt-BR');
    expect(resolveLocale(['pt-PT'])).toBe('pt-BR');
    expect(resolveLocale(['en-GB', 'es'])).toBe('en');
    expect(resolveLocale(['fr-FR', 'es-MX'])).toBe('es');
    expect(resolveLocale(['de'])).toBe(DEFAULT_LOCALE);
  });

  it('sustituye parámetros', () => {
    const t = createTranslator('es');
    expect(t('hud.level', { level: 3 })).toBe('Nivel 3');
  });

  it('elige la forma plural según el idioma (ICU)', () => {
    const es = createTranslator('es');
    expect(es('stats.levelsCompleted', { count: 1 })).toBe('1 nivel');
    expect(es('stats.levelsCompleted', { count: 12 })).toBe('12 niveles');
    expect(es('stats.levelsCompleted', { count: 0 })).toBe('Ninguno');
    const en = createTranslator('en');
    expect(en('stats.levelsCompleted', { count: 1 })).toBe('1 level');
    expect(en('stats.levelsCompleted', { count: 2500 })).toBe('2,500 levels');
    expect(en('levels.won', { level: 4, count: 1 })).toBe('Level 4, 1 star');
  });

  it.each(LOCALES)('%s: los bloques plurales tienen rama "other"', (locale) => {
    for (const value of Object.values(MESSAGES[locale])) {
      if (value.includes(', plural,')) expect(value).toMatch(/other \{/);
    }
  });
});
