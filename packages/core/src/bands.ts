/**
 * Bandas de dificultad (GDD §6). Son valores de partida [AJUSTAR]. La curva por nivel
 * (`progression.ts`) avanza dentro de cada banda; la validación masiva (GDD §9) las usa también
 * para muestrear tableros al azar.
 */
import type { GeneratorParams } from './generator';
import { createRng } from './rng';

export type LevelBand = 'intro' | 'easy' | 'medium' | 'hard';

type Range = readonly [min: number, max: number];

export interface LevelBandSpec {
  /** Niveles a los que se aplica (el último `null` = sin límite). */
  readonly levels: readonly [first: number, last: number | null];
  readonly rows: Range;
  readonly cols: Range;
  readonly kinds: Range;
  readonly density: Range;
  readonly difficulty: number;
}

export const LEVEL_BANDS: Readonly<Record<LevelBand, LevelBandSpec>> = {
  intro: {
    levels: [1, 10],
    rows: [6, 6],
    cols: [5, 5],
    kinds: [6, 8],
    density: [1, 1],
    difficulty: 0.1,
  },
  easy: {
    levels: [11, 50],
    rows: [7, 7],
    cols: [6, 6],
    kinds: [10, 14],
    density: [0.9, 1],
    difficulty: 0.35,
  },
  medium: {
    levels: [51, 200],
    rows: [8, 9],
    cols: [6, 7],
    kinds: [16, 28],
    density: [0.8, 1],
    difficulty: 0.6,
  },
  hard: {
    levels: [201, null],
    rows: [9, 10],
    cols: [7, 7],
    kinds: [28, 42],
    density: [0.7, 1],
    difficulty: 0.85,
  },
};

export const LEVEL_BAND_IDS = Object.keys(LEVEL_BANDS) as LevelBand[];

/** Parámetros del generador elegidos al azar (con semilla) dentro de una banda. */
export function sampleBandParams(band: LevelBand, seed: number): GeneratorParams {
  const spec = LEVEL_BANDS[band];
  const rng = createRng(seed);
  const [dMin, dMax] = spec.density;
  return {
    rows: rng.range(spec.rows[0], spec.rows[1]),
    cols: rng.range(spec.cols[0], spec.cols[1]),
    kinds: rng.range(spec.kinds[0], spec.kinds[1]),
    density: Math.round((dMin + rng.next() * (dMax - dMin)) * 100) / 100,
    difficulty: spec.difficulty,
  };
}
