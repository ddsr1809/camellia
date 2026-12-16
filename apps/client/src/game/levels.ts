import { EARLY_KIND_POOL } from '@mahjong/content';
import {
  deriveSeed,
  type GeneratorParams,
  LEVEL_BAND_IDS,
  LEVEL_BANDS,
  type LevelBand,
  type LevelSpec,
  sampleBandParams,
} from '@mahjong/core';

/**
 * Niveles del prototipo (Fase 3): cada número de nivel tiene una semilla fija y usa las bandas
 * iniciales del GDD §6. La curva definitiva por nivel, los modos y el guardado llegan en la Fase 5.
 */

/** Prefijo de las semillas de nivel. Cambiarlo cambia todos los tableros. */
const LEVEL_SEED_NAMESPACE = 'level';

/** Hasta este nivel no se mezclan diseños confusos (GDD §6). */
const EARLY_LEVELS_UNTIL = 50;

export function bandForLevel(level: number): LevelBand {
  for (const id of LEVEL_BAND_IDS) {
    const [first, last] = LEVEL_BANDS[id].levels;
    if (level >= first && (last === null || level <= last)) return id;
  }
  return 'intro';
}

/** Semilla y parámetros del generador del nivel `level` (≥ 1). */
export function levelSpec(level: number): LevelSpec & { readonly band: LevelBand } {
  const n = Math.max(1, Math.floor(level));
  const band = bandForLevel(n);
  const seed = deriveSeed(LEVEL_SEED_NAMESPACE, n);
  const sampled = sampleBandParams(band, deriveSeed(LEVEL_SEED_NAMESPACE, 'params', n));
  const params: GeneratorParams =
    n <= EARLY_LEVELS_UNTIL ? { ...sampled, kindPool: EARLY_KIND_POOL } : sampled;
  return { seed, params, band };
}
