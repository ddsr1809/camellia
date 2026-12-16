import { EARLY_KIND_POOL } from '@mahjong/content';
import { type GameMode, levelPlan, type LevelPlan } from '@mahjong/core';

/**
 * Nivel `level` del modo `mode`: semilla fija y parámetros de la curva de `@mahjong/core`
 * (GDD §6), con los diseños fáciles de distinguir en los primeros niveles.
 */
export function levelSpec(mode: GameMode, level: number): LevelPlan {
  return levelPlan(mode, level, { earlyKindPool: EARLY_KIND_POOL });
}
