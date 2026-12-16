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

/**
 * Traductor con sustitución `{nombre}` y plurales en formato ICU:
 * `{count, plural, one {# nivel} other {# niveles}}` (también `=0 {…}`). `#` se sustituye por el
 * número formateado según el idioma. Los números de `{nombre}` se escriben tal cual: si necesitan
 * separador de miles, se pasan ya formateados.
 */
export function createTranslator(locale: Locale): Translate {
  const messages = MESSAGES[locale];
  const fallback = MESSAGES[DEFAULT_LOCALE];
  const plurals = new Intl.PluralRules(locale);
  const numbers = new Intl.NumberFormat(locale);
  return (key, params) => {
    const template = messages[key] || fallback[key] || key;
    if (!params) return template;
    const withPlurals = replacePlurals(template, (name, branches) => {
      const value = params[name];
      if (typeof value !== 'number') return null;
      const branch = branches[`=${value}`] ?? branches[plurals.select(value)] ?? branches.other;
      return branch?.replace(/#/g, numbers.format(value)) ?? null;
    });
    return withPlurals.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  };
}

/** Sustituye cada bloque `{nombre, plural, …}` por lo que devuelva `pick` (o lo deja si `null`). */
function replacePlurals(
  template: string,
  pick: (name: string, branches: Readonly<Record<string, string>>) => string | null,
): string {
  const head = /\{(\w+),\s*plural,/g;
  let out = '';
  let last = 0;
  for (let match = head.exec(template); match; match = head.exec(template)) {
    // Busca el cierre del bloque contando llaves (las ramas van entre llaves).
    let depth = 1;
    let i = head.lastIndex;
    const branches: Record<string, string> = {};
    let selector = '';
    while (i < template.length && depth > 0) {
      const ch = template[i] as string;
      if (ch === '{') {
        const start = i + 1;
        let inner = 1;
        i++;
        while (i < template.length && inner > 0) {
          if (template[i] === '{') inner++;
          else if (template[i] === '}') inner--;
          i++;
        }
        branches[selector.trim()] = template.slice(start, i - 1);
        selector = '';
        continue;
      }
      if (ch === '}') depth--;
      else selector += ch;
      i++;
    }
    const name = match[1] as string;
    const replacement = pick(name, branches);
    out += template.slice(last, match.index) + (replacement ?? template.slice(match.index, i));
    last = i;
    head.lastIndex = i;
  }
  return out + template.slice(last);
}
