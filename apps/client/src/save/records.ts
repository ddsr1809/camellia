import { type GameMode, LEVELS_PER_MODE, MAX_COMBO_LEVEL, type Stars } from '@mahjong/core';
import type { LevelRecord, ModeProgress, ModeStats, SaveData, TutorialStep } from './saveData';

/**
 * Cambios del progreso y las estadísticas (funciones puras: reciben `SaveData` y devuelven otro).
 * Las estadísticas se suman al **terminar** un tablero (ganado, perdido por tiempo o abandonado),
 * no en cada par: así una partida guardada y retomada no cuenta dos veces.
 */

/** Resumen de un tablero que termina. */
export interface GameSummary {
  readonly mode: GameMode;
  readonly level: number;
  readonly outcome: 'won' | 'timeout' | 'abandoned';
  readonly timeMs: number;
  readonly pairs: number;
  readonly slidePairs: number;
  readonly hints: number;
  readonly shuffles: number;
  readonly undos: number;
  readonly bestCombo: number;
  /** Solo si se ganó. */
  readonly result?: { readonly stars: Stars; readonly score: number };
}

export function recordGame(save: SaveData, game: GameSummary): SaveData {
  // Un tablero abierto y cerrado sin jugar no es una partida.
  if (game.outcome === 'abandoned' && game.pairs === 0) return save;
  const won = game.outcome === 'won' && game.result;
  const modeStats = save.stats.byMode[game.mode];
  const nextModeStats: ModeStats = {
    games: modeStats.games + 1,
    wins: modeStats.wins + (won ? 1 : 0),
    timeouts: modeStats.timeouts + (game.outcome === 'timeout' ? 1 : 0),
    bestTimeMs:
      won && (modeStats.bestTimeMs === null || game.timeMs < modeStats.bestTimeMs)
        ? game.timeMs
        : modeStats.bestTimeMs,
    bestScore: won ? Math.max(modeStats.bestScore, game.result?.score ?? 0) : modeStats.bestScore,
  };
  const stats = save.stats;
  const next: SaveData = {
    ...save,
    stats: {
      ...stats,
      pairs: stats.pairs + game.pairs,
      slidePairs: stats.slidePairs + game.slidePairs,
      hints: stats.hints + game.hints,
      shuffles: stats.shuffles + game.shuffles,
      undos: stats.undos + game.undos,
      bestCombo: Math.max(stats.bestCombo, game.bestCombo),
      comboMasters: stats.comboMasters + (game.bestCombo >= MAX_COMBO_LEVEL ? 1 : 0),
      playTimeMs: stats.playTimeMs + Math.max(0, Math.round(game.timeMs)),
      byMode: { ...stats.byMode, [game.mode]: nextModeStats },
    },
  };
  if (!won || !game.result) return next;
  return winLevel(next, game.mode, game.level, {
    stars: game.result.stars,
    score: game.result.score,
    timeMs: Math.round(game.timeMs),
  });
}

/** Guarda el mejor resultado del nivel y desbloquea el siguiente. */
function winLevel(
  save: SaveData,
  mode: GameMode,
  level: number,
  result: Omit<LevelRecord, 'wins'>,
): SaveData {
  const progress = save.progress[mode];
  const old = progress.levels[String(level)];
  const record: LevelRecord = old
    ? {
        stars: Math.max(old.stars, result.stars) as Stars,
        score: Math.max(old.score, result.score),
        timeMs: Math.min(old.timeMs || result.timeMs, result.timeMs),
        wins: old.wins + 1,
      }
    : { ...result, wins: 1 };
  const next: ModeProgress = {
    unlocked: Math.max(progress.unlocked, level + 1),
    levels: { ...progress.levels, [String(level)]: record },
  };
  return { ...save, progress: { ...save.progress, [mode]: next } };
}

/** Desbloquea hasta `level` sin ganar (botón "Otro tablero": nunca se queda uno atascado). */
export function unlockLevel(save: SaveData, mode: GameMode, level: number): SaveData {
  const progress = save.progress[mode];
  if (level <= progress.unlocked) return save;
  return { ...save, progress: { ...save.progress, [mode]: { ...progress, unlocked: level } } };
}

export function markTutorial(save: SaveData, step: TutorialStep): SaveData {
  if (save.tutorial.includes(step)) return save;
  return { ...save, tutorial: [...save.tutorial, step] };
}

/** Resumen de un modo para el menú, el selector y las estadísticas. */
export interface ModeSummary {
  /** Siguiente nivel por jugar (el más alto desbloqueado). */
  readonly nextLevel: number;
  readonly completed: number;
  readonly stars: number;
  readonly threeStars: number;
  /** Niveles del modo al lanzar (o más, si ya se pasó de ellos). */
  readonly total: number;
}

export function modeSummary(progress: ModeProgress): ModeSummary {
  let stars = 0;
  let threeStars = 0;
  const records = Object.values(progress.levels);
  for (const record of records) {
    stars += record.stars;
    if (record.stars === 3) threeStars++;
  }
  return {
    nextLevel: progress.unlocked,
    completed: records.length,
    stars,
    threeStars,
    total: Math.max(LEVELS_PER_MODE, progress.unlocked),
  };
}

/** Victorias / partidas de todos los modos (0–1). */
export function winRate(save: SaveData): number {
  let games = 0;
  let wins = 0;
  for (const stats of Object.values(save.stats.byMode)) {
    games += stats.games;
    wins += stats.wins;
  }
  return games === 0 ? 0 : wins / games;
}
