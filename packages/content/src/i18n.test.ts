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
    expect(t('boot.platform', { platform: 'web' })).toBe('Plataforma: web');
  });
});
