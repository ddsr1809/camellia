import en from './i18n/en.json';
import es from './i18n/es.json';
import ptBR from './i18n/pt-BR.json';

/** Idiomas del lanzamiento (GDD §13). El primero es el idioma de referencia y de respaldo. */
export const LOCALES = ['es', 'en', 'pt-BR'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

/** Las claves salen del idioma de referencia, así TypeScript avisa de claves que no existen. */
export type MessageKey = keyof typeof es;
export type Messages = Record<MessageKey, string>;

export const MESSAGES: Record<Locale, Messages> = {
  es,
  en,
  'pt-BR': ptBR,
};

/**
 * Elige el mejor idioma disponible para una lista de preferencias (p. ej. `navigator.languages`).
 * Coincidencia exacta primero (`pt-BR`), luego por idioma base (`pt-PT` → `pt-BR`, `en-GB` → `en`).
 */
export function resolveLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const exact = LOCALES.find((l) => l.toLowerCase() === tag.toLowerCase());
    if (exact) return exact;
    const base = tag.split('-')[0]?.toLowerCase();
    const byBase = LOCALES.find((l) => l.split('-')[0]?.toLowerCase() === base);
    if (byBase) return byBase;
  }
  return DEFAULT_LOCALE;
}

export type Translate = (
  key: MessageKey,
  params?: Readonly<Record<string, string | number>>,
) => string;

/** Traductor mínimo con sustitución `{nombre}`. Los plurales ICU llegan cuando hagan falta (Fase 5). */
export function createTranslator(locale: Locale): Translate {
  const messages = MESSAGES[locale];
  const fallback = MESSAGES[DEFAULT_LOCALE];
  return (key, params) => {
    const template = messages[key] || fallback[key] || key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  };
}
