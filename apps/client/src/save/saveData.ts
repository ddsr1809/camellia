import {
  DAILY_MODE,
  daysInMonth,
  DEFAULT_GAME_MODE,
  GAME_MODES,
  type GameMode,
  isGameMode,
  isIsoDate,
  MAX_COMBO_LEVEL,
  monthOf,
  parseMonthKey,
  type Stars,
  TROPHY_TIERS,
  trophyTier,
  type TrophyTier,
} from '@mahjong/core';
import { LOCALES, type Locale } from '@mahjong/content';
import type { GameSlot, SavedGame } from '../game/session';

/**
 * Datos guardados del jugador (GDD §10), versionados y con migraciones. Todo se valida al leer:
 * un campo dañado o desconocido vuelve a su valor por defecto sin perder el resto.
 *
 * Guarda ajustes, tutorial, progreso por modo (nivel desbloqueado y mejor resultado de cada nivel),
 * estadísticas y, desde la versión 2 (Fase 6), el reto diario, los trofeos mensuales, los logros y
 * las monedas. Las partidas en curso van aparte, una por modo y otra para el reto, porque se
 * escriben en cada par (`saveStore.ts`). Compras y eventos se añaden en sus fases subiendo
 * `SAVE_VERSION` con su migración.
 *
 * Historial:
 * - v1 (Fase 5) → v2 (Fase 6): se añaden `daily`, `trophies`, `achievements`, `wallet`,
 *   `stats.daily` y los ajustes del recordatorio.
 * - v2 → v3 (Fase 7): ajustes de audio (música y volúmenes), idioma, tema, set de fichas, número de
 *   esquina, tamaños de ficha y de texto y animaciones.
 * Las migraciones solo rellenan valores por defecto.
 */

export const SAVE_VERSION = 3;

/** Temas del tablero (fondo, tapete, base de ficha y música; `themes.ts`). */
export const THEME_IDS = ['garden', 'tea', 'night'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Sets de caras: clásico y alto contraste / números grandes (plan §6.2). */
export const TILE_SETS = ['classic', 'contrast'] as const;
export type TileSet = (typeof TILE_SETS)[number];

/** Tres pasos de tamaño (fichas y texto). */
export const SIZE_STEPS = ['normal', 'large', 'max'] as const;
export type SizeStep = (typeof SIZE_STEPS)[number];

/** Animaciones: las del sistema (`prefers-reduced-motion`), reducidas o completas. */
export const MOTION_PREFS = ['system', 'reduced', 'full'] as const;
export type MotionPref = (typeof MOTION_PREFS)[number];

/** Idioma: el del sistema o uno fijo. */
export const LANGUAGE_PREFS = ['auto', ...LOCALES] as const;
export type LanguagePref = 'auto' | Locale;

/** Pasos del tutorial (GDD §6): nivel 1 tocar, nivel 2 deslizar, nivel 3 ayudas. */
export const TUTORIAL_STEPS = ['tap', 'slide', 'helpers'] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

export interface Settings {
  /** Efectos de sonido. */
  readonly sound: boolean;
  /** Volumen de los efectos, 0–100. */
  readonly soundVolume: number;
  readonly music: boolean;
  /** Volumen de la música, 0–100. */
  readonly musicVolume: number;
  readonly vibration: boolean;
  readonly language: LanguagePref;
  readonly theme: ThemeId;
  readonly tileSet: TileSet;
  /** Número de esquina en las fichas del set clásico (guía de estilo §5). */
  readonly cornerNumbers: boolean;
  readonly tileSize: SizeStep;
  readonly textSize: SizeStep;
  readonly motion: MotionPref;
  /** Último modo elegido en el menú (GDD §4: se recuerda). */
  readonly mode: GameMode;
  /** Notificación local diaria "Tu reto de hoy está listo" (GDD §8.1: desactivada por defecto). */
  readonly dailyReminder: boolean;
  /** Ya se ofreció el recordatorio tras el primer reto completado (solo se ofrece una vez). */
  readonly reminderOffered: boolean;
}

/** Mejor resultado de un nivel ganado. */
export interface LevelRecord {
  readonly stars: Stars;
  /** Mejor puntuación total. */
  readonly score: number;
  /** Mejor tiempo (ms). */
  readonly timeMs: number;
  /** Veces ganado. */
  readonly wins: number;
}

export interface ModeProgress {
  /** Nivel más alto que se puede jugar (los anteriores también). */
  readonly unlocked: number;
  /** Niveles ganados por número. */
  readonly levels: Readonly<Record<string, LevelRecord>>;
}

export interface ModeStats {
  /** Tableros terminados o abandonados tras jugar al menos un par. */
  readonly games: number;
  readonly wins: number;
  /** Tableros perdidos por tiempo (Experto). */
  readonly timeouts: number;
  readonly bestTimeMs: number | null;
  readonly bestScore: number;
}

/** Estadísticas (GDD §8.5). Las rachas del reto diario se calculan desde `SaveData.daily`. */
export interface PlayStats {
  readonly pairs: number;
  readonly slidePairs: number;
  readonly hints: number;
  readonly shuffles: number;
  readonly undos: number;
  /** Mejor nivel de combo alcanzado (1–5). */
  readonly bestCombo: number;
  /** Tableros en los que se llegó al Combo Master. */
  readonly comboMasters: number;
  /** Tiempo jugado (ms, sin pausas). */
  readonly playTimeMs: number;
  readonly byMode: Readonly<Record<GameMode, ModeStats>>;
  /** Tableros del reto diario (no cuentan en `byMode`: no son niveles del modo). */
  readonly daily: ModeStats;
}

/** Mejor resultado del reto de un día completado (GDD §8.1). */
export interface DailyRecord {
  readonly stars: Stars;
  readonly score: number;
  readonly timeMs: number;
  readonly wins: number;
  /** Fecha local (`AAAA-MM-DD`) en que se completó por primera vez: si es la del reto, cuenta para la racha. */
  readonly completedOn: string;
}

/** Monedas ("hojas de té", GDD §7.1). Se ganan desde la Fase 6 y se gastan desde la Fase 9. */
export interface Wallet {
  readonly coins: number;
  /** Total ganado desde el principio (estadísticas y logros futuros). */
  readonly earned: number;
  /** Último día en que se cobró el bono del primer Combo Master del día. */
  readonly comboBonusOn: string | null;
}

export interface SaveData {
  readonly version: typeof SAVE_VERSION;
  /** Fechas ISO (solo informativas: copias de seguridad y depuración). */
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly settings: Settings;
  readonly tutorial: readonly TutorialStep[];
  readonly progress: Readonly<Record<GameMode, ModeProgress>>;
  readonly stats: PlayStats;
  /** Retos diarios completados, por fecha `AAAA-MM-DD`. */
  readonly daily: Readonly<Record<string, DailyRecord>>;
  /** Mejor trofeo de cada mes (`AAAA-MM`). */
  readonly trophies: Readonly<Record<string, TrophyTier>>;
  /** Logros conseguidos: identificador → fecha local `AAAA-MM-DD`. */
  readonly achievements: Readonly<Record<string, string>>;
  readonly wallet: Wallet;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  soundVolume: 80,
  music: true,
  musicVolume: 50,
  vibration: true,
  language: 'auto',
  theme: 'garden',
  tileSet: 'classic',
  cornerNumbers: true,
  tileSize: 'normal',
  textSize: 'normal',
  motion: 'system',
  mode: DEFAULT_GAME_MODE,
  dailyReminder: false,
  reminderOffered: false,
};

const EMPTY_WALLET: Wallet = { coins: 0, earned: 0, comboBonusOn: null };

const EMPTY_PROGRESS: ModeProgress = { unlocked: 1, levels: {} };

const EMPTY_MODE_STATS: ModeStats = {
  games: 0,
  wins: 0,
  timeouts: 0,
  bestTimeMs: null,
  bestScore: 0,
};

export function createSaveData(nowIso: string): SaveData {
  return {
    version: SAVE_VERSION,
    createdAt: nowIso,
    updatedAt: nowIso,
    settings: DEFAULT_SETTINGS,
    tutorial: [],
    progress: perMode(() => EMPTY_PROGRESS),
    stats: {
      pairs: 0,
      slidePairs: 0,
      hints: 0,
      shuffles: 0,
      undos: 0,
      bestCombo: 0,
      comboMasters: 0,
      playTimeMs: 0,
      byMode: perMode(() => EMPTY_MODE_STATS),
      daily: EMPTY_MODE_STATS,
    },
    daily: {},
    trophies: {},
    achievements: {},
    wallet: EMPTY_WALLET,
  };
}

// ---------------------------------------------------------------------------------------------
// Lectura y migraciones
// ---------------------------------------------------------------------------------------------

/** Progreso del prototipo (fases 3 y 4, clave `prototype.v1`): solo el modo Normal. */
export interface LegacyPrototypeProgress {
  readonly level?: unknown;
  readonly sound?: unknown;
  readonly vibration?: unknown;
  readonly tipsSeen?: unknown;
}

/** Convierte el progreso del prototipo en datos actuales (el nivel pasa al modo Normal). */
export function migrateLegacyProgress(legacy: LegacyPrototypeProgress, nowIso: string): SaveData {
  const base = createSaveData(nowIso);
  const level = positiveInt(legacy.level, 1);
  return {
    ...base,
    settings: {
      ...base.settings,
      sound: bool(legacy.sound, true),
      vibration: bool(legacy.vibration, true),
    },
    tutorial: tutorialSteps(legacy.tipsSeen),
    progress: { ...base.progress, normal: { unlocked: level, levels: {} } },
  };
}

/**
 * Lee unos datos guardados (ya parseados de JSON). Aplica las migraciones de versiones anteriores
 * y sanea cada campo. Devuelve `null` si no parecen datos del juego.
 */
export function parseSaveData(raw: unknown, nowIso: string): SaveData | null {
  if (!isRecord(raw) || typeof raw.version !== 'number' || raw.version < 1) return null;
  if (raw.version > SAVE_VERSION) {
    // Datos de una versión más nueva del juego (p. ej. tras volver a una versión anterior): se lee
    // lo que se entiende. El original queda en `save.prev` al primer guardado (saveStore.ts).
    console.warn(`[guardado] versión ${raw.version} > ${SAVE_VERSION}: lectura parcial`);
  }
  // v1 → v2 → v3: los campos nuevos no existen y se leen con su valor por defecto. Las migraciones
  // que cambien la forma de un campo irán aquí: `if (raw.version === 3) raw = migrateV3toV4(raw)`.
  return sanitize(raw, nowIso);
}

function sanitize(raw: Record<string, unknown>, nowIso: string): SaveData {
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const progress = isRecord(raw.progress) ? raw.progress : {};
  const stats = isRecord(raw.stats) ? raw.stats : {};
  const byMode = isRecord(stats.byMode) ? stats.byMode : {};
  const daily = sanitizeDaily(raw.daily);
  return {
    version: SAVE_VERSION,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
    settings: {
      sound: bool(settings.sound, DEFAULT_SETTINGS.sound),
      soundVolume: percent(settings.soundVolume, DEFAULT_SETTINGS.soundVolume),
      music: bool(settings.music, DEFAULT_SETTINGS.music),
      musicVolume: percent(settings.musicVolume, DEFAULT_SETTINGS.musicVolume),
      vibration: bool(settings.vibration, DEFAULT_SETTINGS.vibration),
      language: oneOf(LANGUAGE_PREFS, settings.language, DEFAULT_SETTINGS.language),
      theme: oneOf(THEME_IDS, settings.theme, DEFAULT_SETTINGS.theme),
      tileSet: oneOf(TILE_SETS, settings.tileSet, DEFAULT_SETTINGS.tileSet),
      cornerNumbers: bool(settings.cornerNumbers, DEFAULT_SETTINGS.cornerNumbers),
      tileSize: oneOf(SIZE_STEPS, settings.tileSize, DEFAULT_SETTINGS.tileSize),
      textSize: oneOf(SIZE_STEPS, settings.textSize, DEFAULT_SETTINGS.textSize),
      motion: oneOf(MOTION_PREFS, settings.motion, DEFAULT_SETTINGS.motion),
      mode: isGameMode(settings.mode) ? settings.mode : DEFAULT_SETTINGS.mode,
      dailyReminder: bool(settings.dailyReminder, DEFAULT_SETTINGS.dailyReminder),
      reminderOffered: bool(settings.reminderOffered, DEFAULT_SETTINGS.reminderOffered),
    },
    tutorial: tutorialSteps(raw.tutorial),
    progress: perMode((mode) => sanitizeProgress(progress[mode])),
    stats: {
      pairs: count(stats.pairs),
      slidePairs: count(stats.slidePairs),
      hints: count(stats.hints),
      shuffles: count(stats.shuffles),
      undos: count(stats.undos),
      bestCombo: Math.min(MAX_COMBO_LEVEL, count(stats.bestCombo)),
      comboMasters: count(stats.comboMasters),
      playTimeMs: count(stats.playTimeMs),
      byMode: perMode((mode) => sanitizeModeStats(byMode[mode])),
      daily: sanitizeModeStats(stats.daily),
    },
    daily,
    trophies: sanitizeTrophies(raw.trophies, daily),
    achievements: sanitizeAchievements(raw.achievements),
    wallet: sanitizeWallet(raw.wallet),
  };
}

function sanitizeDaily(raw: unknown): Record<string, DailyRecord> {
  const days: Record<string, DailyRecord> = {};
  if (!isRecord(raw)) return days;
  for (const [date, value] of Object.entries(raw)) {
    if (!isIsoDate(date) || !isRecord(value)) continue;
    const stars = value.stars;
    if (stars !== 1 && stars !== 2 && stars !== 3) continue;
    days[date] = {
      stars,
      score: count(value.score),
      timeMs: count(value.timeMs),
      wins: Math.max(1, count(value.wins)),
      // No se puede completar antes del propio día; si falta, se toma un día después (sin racha).
      completedOn:
        isIsoDate(value.completedOn) && value.completedOn >= date ? value.completedOn : date,
    };
  }
  return days;
}

/** Trofeos guardados, nunca por debajo de lo que dicen los días completados. */
function sanitizeTrophies(
  raw: unknown,
  daily: Readonly<Record<string, DailyRecord>>,
): Record<string, TrophyTier> {
  const trophies: Record<string, TrophyTier> = {};
  if (isRecord(raw)) {
    for (const [month, tier] of Object.entries(raw)) {
      if (!parseMonthKey(month)) continue;
      if (typeof tier === 'string' && (TROPHY_TIERS as readonly string[]).includes(tier)) {
        trophies[month] = tier as TrophyTier;
      }
    }
  }
  for (const [month, tier] of Object.entries(monthlyTiers(daily))) {
    const stored = trophies[month];
    if (!stored || TROPHY_TIERS.indexOf(tier) > TROPHY_TIERS.indexOf(stored)) {
      trophies[month] = tier;
    }
  }
  return trophies;
}

/** Trofeo que dan los días completados de cada mes. */
export function monthlyTiers(
  daily: Readonly<Record<string, DailyRecord>>,
): Record<string, TrophyTier> {
  const counts = new Map<string, number>();
  for (const date of Object.keys(daily)) {
    const month = monthOf(date);
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  const tiers: Record<string, TrophyTier> = {};
  for (const [month, completed] of counts) {
    const parsed = parseMonthKey(month);
    if (!parsed) continue;
    const tier = trophyTier(completed, daysInMonth(parsed.year, parsed.month));
    if (tier) tiers[month] = tier;
  }
  return tiers;
}

function sanitizeAchievements(raw: unknown): Record<string, string> {
  const unlocked: Record<string, string> = {};
  if (!isRecord(raw)) return unlocked;
  // Se conservan también los de versiones más nuevas del juego (ids desconocidos).
  for (const [id, date] of Object.entries(raw)) {
    if (/^[a-z0-9_]{1,40}$/.test(id) && isIsoDate(date)) unlocked[id] = date;
  }
  return unlocked;
}

function sanitizeWallet(raw: unknown): Wallet {
  if (!isRecord(raw)) return EMPTY_WALLET;
  const coins = count(raw.coins);
  return {
    coins,
    earned: Math.max(coins, count(raw.earned)),
    comboBonusOn: isIsoDate(raw.comboBonusOn) ? raw.comboBonusOn : null,
  };
}

function sanitizeProgress(raw: unknown): ModeProgress {
  if (!isRecord(raw)) return EMPTY_PROGRESS;
  const levels: Record<string, LevelRecord> = {};
  let highestWon = 0;
  if (isRecord(raw.levels)) {
    for (const [key, value] of Object.entries(raw.levels)) {
      const level = Number(key);
      if (!Number.isInteger(level) || level < 1 || !isRecord(value)) continue;
      const stars = value.stars;
      if (stars !== 1 && stars !== 2 && stars !== 3) continue;
      levels[String(level)] = {
        stars,
        score: count(value.score),
        timeMs: count(value.timeMs),
        wins: Math.max(1, count(value.wins)),
      };
      highestWon = Math.max(highestWon, level);
    }
  }
  // Un nivel ganado siempre desbloquea el siguiente, aunque `unlocked` venga dañado.
  return { unlocked: Math.max(positiveInt(raw.unlocked, 1), highestWon + 1), levels };
}

function sanitizeModeStats(raw: unknown): ModeStats {
  if (!isRecord(raw)) return EMPTY_MODE_STATS;
  const best = raw.bestTimeMs;
  return {
    games: count(raw.games),
    wins: count(raw.wins),
    timeouts: count(raw.timeouts),
    bestTimeMs: typeof best === 'number' && Number.isFinite(best) && best > 0 ? best : null,
    bestScore: count(raw.bestScore),
  };
}

/** Valida una partida en curso leída del almacenamiento (`slot`: un modo o el reto diario). */
export function parseSavedGame(raw: unknown, slot: GameSlot): SavedGame | null {
  if (!isRecord(raw)) return null;
  const mode = slot === 'daily' ? DAILY_MODE : slot;
  if (raw.mode !== mode) return null;
  const daily = raw.daily;
  if (slot === 'daily' ? !isIsoDate(daily) : daily !== undefined) return null;
  const times = raw.times;
  if (!Array.isArray(times) || !times.every((t) => typeof t === 'number' && t >= 0)) return null;
  const numbers = [
    'level',
    'seed',
    'rulesVersion',
    'generatorVersion',
    'curveVersion',
    'elapsedMs',
    'hints',
    'manualShuffles',
    'autoShuffles',
    'invalidTaps',
    'bounces',
  ] as const;
  for (const key of numbers) {
    const value = raw[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  }
  if (typeof raw.actions !== 'string') return null;
  return {
    mode,
    ...(slot === 'daily' ? { daily: daily as string } : {}),
    level: slot === 'daily' ? 0 : positiveInt(raw.level, 1),
    seed: raw.seed as number,
    rulesVersion: raw.rulesVersion as number,
    generatorVersion: raw.generatorVersion as number,
    curveVersion: raw.curveVersion as number,
    actions: raw.actions,
    times: times as number[],
    elapsedMs: count(raw.elapsedMs),
    hints: count(raw.hints),
    manualShuffles: count(raw.manualShuffles),
    autoShuffles: count(raw.autoShuffles),
    invalidTaps: count(raw.invalidTaps),
    bounces: count(raw.bounces),
  };
}

// ---------------------------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------------------------

export function perMode<T>(make: (mode: GameMode) => T): Record<GameMode, T> {
  return Object.fromEntries(GAME_MODES.map((mode) => [mode, make(mode)])) as Record<GameMode, T>;
}

function tutorialSteps(raw: unknown): TutorialStep[] {
  if (!Array.isArray(raw)) return [];
  return TUTORIAL_STEPS.filter((step) => raw.includes(step));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

/** Porcentaje entero 0–100. */
function percent(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(Math.min(100, Math.max(0, value)))
    : fallback;
}

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function positiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback;
}
