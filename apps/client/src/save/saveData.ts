import {
  DEFAULT_GAME_MODE,
  GAME_MODES,
  type GameMode,
  isGameMode,
  MAX_COMBO_LEVEL,
  type Stars,
} from '@mahjong/core';
import type { SavedGame } from '../game/session';

/**
 * Datos guardados del jugador (GDD §10), versionados y con migraciones. Todo se valida al leer:
 * un campo dañado o desconocido vuelve a su valor por defecto sin perder el resto.
 *
 * Esta fase guarda ajustes, tutorial, progreso por modo (nivel desbloqueado y mejor resultado de
 * cada nivel) y estadísticas. Las partidas en curso van aparte, una por modo, porque se escriben
 * en cada par (`saveStore.ts`). El reto diario, trofeos, logros, monedas, compras y eventos se
 * añaden en sus fases subiendo `SAVE_VERSION` con su migración.
 */

export const SAVE_VERSION = 1;

/** Pasos del tutorial (GDD §6): nivel 1 tocar, nivel 2 deslizar, nivel 3 ayudas. */
export const TUTORIAL_STEPS = ['tap', 'slide', 'helpers'] as const;
export type TutorialStep = (typeof TUTORIAL_STEPS)[number];

export interface Settings {
  readonly sound: boolean;
  readonly vibration: boolean;
  /** Último modo elegido en el menú (GDD §4: se recuerda). */
  readonly mode: GameMode;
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

/** Estadísticas (GDD §8.5). Las rachas del reto diario llegan con la Fase 6. */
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
}

export const DEFAULT_SETTINGS: Settings = { sound: true, vibration: true, mode: DEFAULT_GAME_MODE };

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
    },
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

/** Convierte el progreso del prototipo en datos v1 (el nivel pasa al modo Normal). */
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
  // Aquí irán las migraciones: `if (raw.version === 1) raw = migrateV1toV2(raw)`, etc.
  return sanitizeV1(raw, nowIso);
}

function sanitizeV1(raw: Record<string, unknown>, nowIso: string): SaveData {
  const settings = isRecord(raw.settings) ? raw.settings : {};
  const progress = isRecord(raw.progress) ? raw.progress : {};
  const stats = isRecord(raw.stats) ? raw.stats : {};
  const byMode = isRecord(stats.byMode) ? stats.byMode : {};
  return {
    version: SAVE_VERSION,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
    settings: {
      sound: bool(settings.sound, DEFAULT_SETTINGS.sound),
      vibration: bool(settings.vibration, DEFAULT_SETTINGS.vibration),
      mode: isGameMode(settings.mode) ? settings.mode : DEFAULT_SETTINGS.mode,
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
    },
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

/** Valida una partida en curso leída del almacenamiento. */
export function parseSavedGame(raw: unknown, mode: GameMode): SavedGame | null {
  if (!isRecord(raw) || raw.mode !== mode) return null;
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
    level: positiveInt(raw.level, 1),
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

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function positiveInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 ? value : fallback;
}
