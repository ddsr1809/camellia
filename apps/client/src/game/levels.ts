import { EARLY_KIND_POOL } from '@mahjong/content';
import { dailyPlan, type DailyPlan, type GameMode, levelPlan, type LevelPlan } from '@mahjong/core';

/**
 * Nivel `level` del modo `mode`: semilla fija y parámetros de la curva de `@mahjong/core`
 * (GDD §6), con los diseños fáciles de distinguir en los primeros niveles.
 */
export function levelSpec(mode: GameMode, level: number): LevelPlan {
  return levelPlan(mode, level, { earlyKindPool: EARLY_KIND_POOL });
}

/** Reto diario de `date` (`AAAA-MM-DD`; GDD §8.1): el mismo tablero para todos ese día. */
export function dailySpec(date: string): DailyPlan {
  return dailyPlan(date);
}
