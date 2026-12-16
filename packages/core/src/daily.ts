/**
 * Reto diario y trofeos mensuales (GDD §8.1 y §8.2).
 *
 * - **Tablero del día:** semilla `dailySeed(fecha)` (= `hash("daily-AAAA-MM-DD")`, fecha local).
 *   El mismo tablero para todos sin servidor y sin conexión. Se juega en modo Normal para que sea
 *   comparable (GDD §4). Los parámetros salen de la misma semilla: tablero mediano-grande y
 *   dificultad media, pensado para 3–6 minutos, con un ritmo semanal (más corto el lunes y más
 *   largo el fin de semana).
 * - **Trofeo del mes:** bronce con 10 días completados, plata con 20 y oro con todos.
 * - **Racha:** días seguidos en los que se completó el reto **de ese mismo día** (jugar días
 *   pasados rellena el calendario y cuenta para el trofeo, pero no alarga la racha).
 *
 * Las fechas son cadenas `AAAA-MM-DD` (fecha local del jugador, calculada fuera del núcleo):
 * se comparan como texto y se operan con `Date.UTC`, sin zonas horarias. Valores de partida
 * [AJUSTAR tras la beta]. Si un cambio altera el tablero de algún día, hay que subir
 * `DAILY_VERSION` (las partidas a medias guardadas con otra versión se descartan).
 */
import type { LevelBand } from './bands';
import type { GeneratorParams } from './generator';
import type { GameMode } from './modes';
import type { LevelBeat } from './progression';
import { createRng, dailySeed, deriveSeed } from './rng';

/** Versión de los tableros del reto. Subirla si cambia el tablero de algún día. */
export const DAILY_VERSION = 1;

/** Modo del reto diario (GDD §4: fijo, para que sea comparable entre jugadores). */
export const DAILY_MODE: GameMode = 'normal';

/** Días completados del mes para cada trofeo (GDD §8.2). El oro pide todos los días del mes. */
export const TROPHY_THRESHOLDS = { bronze: 10, silver: 20 } as const;

export type TrophyTier = 'bronze' | 'silver' | 'gold';
export const TROPHY_TIERS: readonly TrophyTier[] = ['bronze', 'silver', 'gold'];

// ---------------------------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------------------------

export interface DateParts {
  readonly year: number;
  /** 1–12. */
  readonly month: number;
  /** 1–31. */
  readonly day: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Lee una fecha `AAAA-MM-DD` que exista en el calendario; `null` si no es válida. */
export function parseIsoDate(iso: string): DateParts | null {
  const match = ISO_DATE.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && parseIsoDate(value) !== null;
}

/**
 * `AAAA-MM-DD` de un año, mes (1–12) y día. Los desbordes se normalizan como en `Date.UTC`
 * (`toIsoDate(2026, 12, 32)` → `2027-01-01`).
 */
export function toIsoDate(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  return [
    String(date.getUTCFullYear()).padStart(4, '0'),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

function requireDate(iso: string): DateParts {
  const parts = parseIsoDate(iso);
  if (!parts) throw new RangeError(`Fecha no válida: "${iso}" (formato AAAA-MM-DD)`);
  return parts;
}

function dayNumber(iso: string): number {
  const { year, month, day } = requireDate(iso);
  return Math.round(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function addDays(iso: string, days: number): string {
  const { year, month, day } = requireDate(iso);
  return toIsoDate(year, month, day + days);
}

/** Días de `from` a `to` (negativo si `to` es anterior). */
export function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Día de la semana ISO: 0 = lunes … 6 = domingo. */
export function weekdayOf(iso: string): number {
  const { year, month, day } = requireDate(iso);
  return (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
}

/** Mes de una fecha (`AAAA-MM`), clave de los trofeos. */
export function monthOf(iso: string): string {
  requireDate(iso);
  return iso.slice(0, 7);
}

/** Año y mes (1–12) de una clave `AAAA-MM`; `null` si no es válida. */
export function parseMonthKey(
  key: string,
): { readonly year: number; readonly month: number } | null {
  const match = ISO_MONTH.exec(key);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? { year, month } : null;
}

export function monthKey(year: number, month: number): string {
  return toIsoDate(year, month, 1).slice(0, 7);
}

/** Mes anterior (`delta` < 0) o siguiente de una clave `AAAA-MM`. */
export function shiftMonth(key: string, delta: number): string {
  const parsed = parseMonthKey(key);
  if (!parsed) throw new RangeError(`Mes no válido: "${key}" (formato AAAA-MM)`);
  return monthKey(parsed.year, parsed.month + delta);
}

/** Fechas de todos los días de un mes. */
export function monthDates(year: number, month: number): string[] {
  const days = daysInMonth(year, month);
  return Array.from({ length: days }, (_, i) => toIsoDate(year, month, i + 1));
}

// ---------------------------------------------------------------------------------------------
// Qué días se pueden jugar (GDD §8.1)
// ---------------------------------------------------------------------------------------------

export type DailyAvailability =
  /** El reto de hoy. */
  | 'today'
  /** Un día anterior del mes en curso: se puede jugar sin límite. */
  | 'open'
  /** Un día de un mes anterior: el mes quedó cerrado. */
  | 'closed'
  /** Un día futuro. */
  | 'future';

export function dailyAvailability(date: string, today: string): DailyAvailability {
  if (date === today) return 'today';
  if (date > today) return 'future';
  return monthOf(date) === monthOf(today) ? 'open' : 'closed';
}

/** ¿Se puede jugar (o repetir) el reto de `date` hoy? */
export function isDailyPlayable(date: string, today: string): boolean {
  const availability = dailyAvailability(date, today);
  return availability === 'today' || availability === 'open';
}

// ---------------------------------------------------------------------------------------------
// Tablero del día
// ---------------------------------------------------------------------------------------------

export interface DailyPlan {
  readonly date: string;
  readonly mode: GameMode;
  readonly band: LevelBand;
  readonly beat: LevelBeat;
  readonly seed: number;
  readonly params: GeneratorParams;
}

/** Tamaño base del reto según el día de la semana (0 = lunes): el fin de semana, algo más largo. */
const WEEK_RHYTHM: readonly { readonly rows: number; readonly beat: LevelBeat }[] = [
  { rows: 8, beat: 'breather' }, // lunes: el más corto
  { rows: 8, beat: 'normal' },
  { rows: 9, beat: 'normal' },
  { rows: 8, beat: 'normal' },
  { rows: 9, beat: 'normal' },
  { rows: 10, beat: 'long' }, // sábado
  { rows: 10, beat: 'long' }, // domingo
];

/**
 * Semilla y parámetros del reto de `date` (GDD §8.1): banda media (6–7 columnas, 16–24 tipos,
 * densidad 85–100 %, dificultad ~0,5). Con 3–6 s por par sale en 3–6 minutos.
 */
export function dailyPlan(date: string): DailyPlan {
  requireDate(date);
  const seed = dailySeed(date);
  const rng = createRng(deriveSeed('daily-params', seed, DAILY_VERSION));
  const rhythm = WEEK_RHYTHM[weekdayOf(date)] ?? { rows: 8, beat: 'normal' as const };
  const cols = rhythm.rows >= 9 ? 7 : rng.range(6, 7);
  const kinds = rhythm.beat === 'breather' ? rng.range(14, 18) : rng.range(18, 24);
  const density = rhythm.beat === 'long' ? 1 : Math.round((0.85 + rng.next() * 0.15) * 100) / 100;
  const difficulty =
    Math.round((0.45 + rng.next() * 0.1 - (rhythm.beat === 'breather' ? 0.1 : 0)) * 100) / 100;
  return {
    date,
    mode: DAILY_MODE,
    band: 'medium',
    beat: rhythm.beat,
    seed,
    params: { rows: rhythm.rows, cols, kinds, density, difficulty },
  };
}

// ---------------------------------------------------------------------------------------------
// Trofeos (GDD §8.2)
// ---------------------------------------------------------------------------------------------

/** Trofeo con `completed` días completados de un mes de `days` días; `null` si aún ninguno. */
export function trophyTier(completed: number, days: number): TrophyTier | null {
  if (days > 0 && completed >= days) return 'gold';
  if (completed >= TROPHY_THRESHOLDS.silver) return 'silver';
  if (completed >= TROPHY_THRESHOLDS.bronze) return 'bronze';
  return null;
}

/** Días necesarios para cada trofeo en un mes de `days` días. */
export function trophyGoal(tier: TrophyTier, days: number): number {
  return tier === 'gold' ? days : Math.min(days, TROPHY_THRESHOLDS[tier]);
}

/** Siguiente trofeo que se puede conseguir y cuántos días faltan; `null` con el oro. */
export function nextTrophy(
  completed: number,
  days: number,
): { readonly tier: TrophyTier; readonly goal: number; readonly missing: number } | null {
  for (const tier of TROPHY_TIERS) {
    const goal = trophyGoal(tier, days);
    if (completed < goal) return { tier, goal, missing: goal - completed };
  }
  return null;
}

export function compareTiers(a: TrophyTier | null, b: TrophyTier | null): number {
  return (a ? TROPHY_TIERS.indexOf(a) + 1 : 0) - (b ? TROPHY_TIERS.indexOf(b) + 1 : 0);
}

// ---------------------------------------------------------------------------------------------
// Rachas
// ---------------------------------------------------------------------------------------------

export interface DailyStreaks {
  /**
   * Racha viva: días seguidos hasta hoy (o hasta ayer, si hoy aún no se ha jugado; se mantiene
   * hasta medianoche).
   */
  readonly current: number;
  readonly best: number;
}

/**
 * Rachas a partir de las fechas en las que se completó el reto **del mismo día** (`onTimeDates`,
 * en cualquier orden y con duplicados).
 */
export function dailyStreaks(onTimeDates: Iterable<string>, today: string): DailyStreaks {
  const days = [...new Set([...onTimeDates].filter(isIsoDate))].filter((d) => d <= today).sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of days) {
    run = previous !== null && daysBetween(previous, date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  const last = days.at(-1);
  const alive = last !== undefined && daysBetween(last, today) <= 1;
  return { current: alive ? run : 0, best };
}
