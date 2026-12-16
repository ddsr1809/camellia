/**
 * Progresión de niveles (GDD §6 y §9): qué tablero toca en el nivel N de cada modo.
 *
 * Cada nivel tiene una semilla fija (`hash(modo, nivel, versión del generador)`) y unos
 * parámetros que salen de una **curva**: dentro de cada banda de `LEVEL_BANDS` el tablero crece
 * poco a poco (tamaño, tipos y dificultad), con un **ritmo de dientes de sierra**: cada 5 niveles
 * uno más fácil (respiro) y cada 10 uno algo más largo. Así los 1000 niveles de cada modo existen
 * desde el lanzamiento sin costo de contenido, y el servidor (Etapa D) puede regenerarlos.
 *
 * Los valores son de partida [AJUSTAR tras la beta]. Si un cambio altera los parámetros de algún
 * nivel ya publicado, hay que subir `LEVEL_CURVE_VERSION` (las partidas en curso guardadas con otra
 * versión se descartan; el progreso y las estrellas se conservan).
 */
import { LEVEL_BAND_IDS, LEVEL_BANDS, type LevelBand } from './bands';
import { GENERATOR_VERSION, type GeneratorParams } from './generator';
import type { GameMode } from './modes';
import { createRng, deriveSeed } from './rng';
import type { TileKind } from './types';

/** Versión de la curva. Subirla si cambia el tablero de algún nivel. */
export const LEVEL_CURVE_VERSION = 1;

/** Niveles por modo al lanzar (GDD §6: 500–1000). Más allá la curva sigue en la banda difícil. */
export const LEVELS_PER_MODE = 1000;

/** Hasta este nivel no se mezclan diseños confusos (6/9 círculos, 7/8 bambúes…; GDD §6). */
export const EARLY_LEVELS_UNTIL = 50;

/** Máximo de filas y columnas en teléfono (wireframe 2.3: máximo 7 columnas). */
export const MAX_CURVE_ROWS = 10;
export const MAX_CURVE_COLS = 7;

/** Papel del nivel en el ritmo de dientes de sierra. */
export type LevelBeat =
  /** Nivel normal de la curva. */
  | 'normal'
  /** Cada 5 niveles (5, 15, 25…): menos tipos y menos dificultad. */
  | 'breather'
  /** Cada 10 niveles (10, 20, 30…): una fila más y tablero lleno. */
  | 'long';

/** Lo que define un nivel: semilla y parámetros del generador. */
export interface LevelPlan {
  readonly mode: GameMode;
  readonly level: number;
  readonly band: LevelBand;
  readonly beat: LevelBeat;
  readonly seed: number;
  readonly params: GeneratorParams;
}

export interface LevelPlanOptions {
  /** Tipos permitidos hasta `EARLY_LEVELS_UNTIL` (lo aporta `@mahjong/content`). */
  readonly earlyKindPool?: readonly TileKind[];
}

/**
 * Niveles de tutorial con parámetros fijos (GDD §6, D9). El nivel 2 enseña a deslizar: empieza
 * con huecos para que haya deslizamientos desde el principio.
 */
const TUTORIAL_DENSITY: Readonly<Record<number, number>> = { 2: 0.8 };

/** Banda a la que pertenece un nivel (≥ 1). */
export function bandForLevel(level: number): LevelBand {
  const n = normalizeLevel(level);
  for (const id of LEVEL_BAND_IDS) {
    const [first, last] = LEVEL_BANDS[id].levels;
    if (n >= first && (last === null || n <= last)) return id;
  }
  return 'intro';
}

export function levelBeat(level: number): LevelBeat {
  const n = normalizeLevel(level);
  if (n % 10 === 0) return 'long';
  if (n % 5 === 0) return 'breather';
  return 'normal';
}

/** Semilla del nivel `level` del modo `mode` (GDD §9). */
export function levelSeed(mode: GameMode, level: number): number {
  return deriveSeed('level', mode, normalizeLevel(level), GENERATOR_VERSION);
}

/** Posición del nivel dentro de su banda, de 0 (primer nivel) a 1 (último). */
export function bandProgress(level: number): number {
  const n = normalizeLevel(level);
  const [first, last] = LEVEL_BANDS[bandForLevel(n)].levels;
  const end = last ?? LEVELS_PER_MODE;
  if (end <= first) return 1;
  return clamp((n - first) / (end - first), 0, 1);
}

/**
 * Semilla y parámetros del nivel `level` (≥ 1) del modo `mode`. Los modos comparten la curva
 * (el mismo nivel tiene el mismo tamaño en los tres) pero no los tableros: cada modo tiene sus
 * semillas, así el progreso por separado no repite partidas (GDD §4).
 */
export function levelPlan(
  mode: GameMode,
  level: number,
  options: LevelPlanOptions = {},
): LevelPlan {
  const n = normalizeLevel(level);
  const band = bandForLevel(n);
  const beat = levelBeat(n);
  const spec = LEVEL_BANDS[band];
  const t = bandProgress(n);
  // El reparto fino (tipos y densidad) varía un poco entre niveles vecinos, pero no entre modos:
  // la curva es la misma para todos.
  const rng = createRng(deriveSeed('level-params', n, LEVEL_CURVE_VERSION));

  let rows = Math.round(lerp(spec.rows[0], spec.rows[1], t));
  const cols = Math.min(MAX_CURVE_COLS, Math.round(lerp(spec.cols[0], spec.cols[1], t)));
  const kindsBase = lerp(spec.kinds[0], spec.kinds[1], t);
  let kinds = clamp(Math.round(kindsBase + rng.range(-1, 1)), spec.kinds[0], spec.kinds[1]);
  const [dMin, dMax] = spec.density;
  let density = round2(dMin + rng.next() * (dMax - dMin));
  let difficulty = lerp(spec.difficulty, nextDifficulty(band), t * 0.5);

  if (beat === 'breather') {
    kinds = Math.max(4, Math.round(kinds * 0.7));
    difficulty -= 0.2;
    density = dMax;
  } else if (beat === 'long') {
    rows = Math.min(MAX_CURVE_ROWS, rows + 1);
    density = 1;
  }
  const tutorialDensity = TUTORIAL_DENSITY[n];
  if (tutorialDensity !== undefined) density = tutorialDensity;

  const params: GeneratorParams = {
    rows,
    cols,
    kinds,
    density,
    difficulty: round2(clamp(difficulty, 0.05, 0.95)),
    ...(n <= EARLY_LEVELS_UNTIL && options.earlyKindPool
      ? { kindPool: options.earlyKindPool }
      : {}),
  };
  return { mode, level: n, band, beat, seed: levelSeed(mode, n), params };
}

function nextDifficulty(band: LevelBand): number {
  const index = LEVEL_BAND_IDS.indexOf(band);
  const next = LEVEL_BAND_IDS[index + 1];
  return next ? LEVEL_BANDS[next].difficulty : Math.min(0.95, LEVEL_BANDS[band].difficulty + 0.1);
}

function normalizeLevel(level: number): number {
  return Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
