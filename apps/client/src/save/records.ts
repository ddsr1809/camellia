import {
  type Achievement,
  ACHIEVEMENT_REWARDS,
  type AchievementMetric,
  ACHIEVEMENTS,
} from '@mahjong/content';
import {
  compareTiers,
  type DailyStreaks,
  dailyStreaks,
  daysInMonth,
  type GameMode,
  GAME_MODES,
  LEVELS_PER_MODE,
  MAX_COMBO_LEVEL,
  monthOf,
  nextTrophy,
  parseMonthKey,
  type Stars,
  trophyTier,
  type TrophyTier,
} from '@mahjong/core';
import type {
  DailyRecord,
  LevelRecord,
  ModeProgress,
  ModeStats,
  SaveData,
  TutorialStep,
} from './saveData';

/**
 * Cambios del progreso, las estadísticas y el metajuego (funciones puras: reciben `SaveData` y
 * devuelven otro). Las estadísticas se suman al **terminar** un tablero (ganado, perdido por
 * tiempo o abandonado), no en cada par: así una partida guardada y retomada no cuenta dos veces.
 * Al terminar también se cobran las monedas, se sella el reto diario, se sube el trofeo del mes y
 * se desbloquean los logros (`rewardsBetween` dice qué cambió para enseñarlo).
 */

/** Monedas que se ganan jugando (GDD §7.1) [AJUSTAR]. Los logros dan `ACHIEVEMENT_REWARDS`. */
export const COINS = {
  /** Primera vez que se completa un nivel… */
  levelBase: 10,
  /** …más esto por estrella (y por cada estrella nueva al mejorar un nivel ya completado). */
  perStar: 5,
  /** Primera vez que se completa el reto de un día. */
  daily: 50,
  /** Primer Combo Master del día. */
  comboMasterOfDay: 20,
} as const;

/** Resumen de un tablero que termina. */
export interface GameSummary {
  readonly mode: GameMode;
  /** Nivel del modo (0 en el reto diario). */
  readonly level: number;
  /** Fecha del reto diario (`AAAA-MM-DD`); sin ella es un nivel del modo. */
  readonly daily?: string;
  /** Fecha local al terminar (racha del reto, bono del día y fecha de los logros). */
  readonly today: string;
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
  const stats = save.stats;
  const isDaily = game.daily !== undefined;
  const nextModeStats = addGameStats(isDaily ? stats.daily : stats.byMode[game.mode], game);
  let next: SaveData = {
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
      ...(isDaily
        ? { daily: nextModeStats }
        : { byMode: { ...stats.byMode, [game.mode]: nextModeStats } }),
    },
  };
  // Primer Combo Master del día (GDD §7.1).
  if (game.bestCombo >= MAX_COMBO_LEVEL && next.wallet.comboBonusOn !== game.today) {
    next = addCoins(next, COINS.comboMasterOfDay);
    next = { ...next, wallet: { ...next.wallet, comboBonusOn: game.today } };
  }
  if (won && game.result) {
    const result = {
      stars: game.result.stars,
      score: game.result.score,
      timeMs: Math.round(game.timeMs),
    };
    next =
      game.daily !== undefined
        ? winDaily(next, game.daily, result, game.today)
        : winLevel(next, game.mode, game.level, result);
  }
  return unlockAchievements(next, game.today);
}

function addGameStats(stats: ModeStats, game: GameSummary): ModeStats {
  const won = game.outcome === 'won' && game.result;
  return {
    games: stats.games + 1,
    wins: stats.wins + (won ? 1 : 0),
    timeouts: stats.timeouts + (game.outcome === 'timeout' ? 1 : 0),
    bestTimeMs:
      won && (stats.bestTimeMs === null || game.timeMs < stats.bestTimeMs)
        ? game.timeMs
        : stats.bestTimeMs,
    bestScore: won ? Math.max(stats.bestScore, game.result?.score ?? 0) : stats.bestScore,
  };
}

export function addCoins(save: SaveData, coins: number): SaveData {
  if (coins <= 0) return save;
  const wallet = save.wallet;
  return {
    ...save,
    wallet: { ...wallet, coins: wallet.coins + coins, earned: wallet.earned + coins },
  };
}

/** Guarda el mejor resultado del nivel, desbloquea el siguiente y paga las estrellas nuevas. */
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
  const coins = old
    ? COINS.perStar * Math.max(0, result.stars - old.stars)
    : COINS.levelBase + COINS.perStar * result.stars;
  return addCoins({ ...save, progress: { ...save.progress, [mode]: next } }, coins);
}

/**
 * Sella el reto del día `date` (GDD §8.1): guarda el mejor resultado, paga las monedas la primera
 * vez y sube el trofeo del mes si toca (GDD §8.2). Repetir un día ya sellado solo mejora el récord.
 */
function winDaily(
  save: SaveData,
  date: string,
  result: Omit<LevelRecord, 'wins'>,
  today: string,
): SaveData {
  const old = save.daily[date];
  const record: DailyRecord = old
    ? {
        stars: Math.max(old.stars, result.stars) as Stars,
        score: Math.max(old.score, result.score),
        timeMs: Math.min(old.timeMs || result.timeMs, result.timeMs),
        wins: old.wins + 1,
        completedOn: old.completedOn,
      }
    : { ...result, wins: 1, completedOn: today < date ? date : today };
  let next: SaveData = { ...save, daily: { ...save.daily, [date]: record } };
  if (old) return next;
  next = addCoins(next, COINS.daily);
  const month = monthOf(date);
  const progress = monthProgress(next, month);
  const stored = next.trophies[month] ?? null;
  if (progress.reached && compareTiers(progress.reached, stored) > 0) {
    next = { ...next, trophies: { ...next.trophies, [month]: progress.reached } };
  }
  return next;
}

// ---------------------------------------------------------------------------------------------
// Logros (GDD §8.3)
// ---------------------------------------------------------------------------------------------

/** Valor actual de cada métrica de logros. */
export function achievementValues(
  save: SaveData,
  today: string,
): Readonly<Record<AchievementMetric, number>> {
  let levels = 0;
  let threeStars = 0;
  let modes = 0;
  for (const mode of GAME_MODES) {
    const records = Object.values(save.progress[mode].levels);
    levels += records.length;
    threeStars += records.filter((r) => r.stars === 3).length;
    if (records.length > 0) modes++;
  }
  const tiers = Object.values(save.trophies);
  return {
    pairs: save.stats.pairs,
    slidePairs: save.stats.slidePairs,
    comboMasters: save.stats.comboMasters,
    levels,
    threeStars,
    modes,
    expertWins: save.stats.byMode.expert.wins,
    dailies: Object.keys(save.daily).length,
    streak: dailyStreaksOf(save, today).best,
    trophies: tiers.length,
    goldTrophies: tiers.filter((tier) => tier === 'gold').length,
  };
}

/** Desbloquea los logros conseguidos (con fecha `today`) y paga su premio. */
export function unlockAchievements(save: SaveData, today: string): SaveData {
  const values = achievementValues(save, today);
  let next = save;
  for (const achievement of ACHIEVEMENTS) {
    if (next.achievements[achievement.id] !== undefined) continue;
    if (values[achievement.metric] < achievement.goal) continue;
    next = { ...next, achievements: { ...next.achievements, [achievement.id]: today } };
    next = addCoins(next, ACHIEVEMENT_REWARDS[achievement.tier]);
  }
  return next;
}

// ---------------------------------------------------------------------------------------------
// Qué cambió (para enseñarlo al jugador)
// ---------------------------------------------------------------------------------------------

export interface GameRewards {
  /** Monedas ganadas. */
  readonly coins: number;
  /** Fecha del reto que se acaba de sellar (primera vez). */
  readonly stamp: string | null;
  /** Trofeo nuevo o mejorado. */
  readonly trophy: { readonly month: string; readonly tier: TrophyTier } | null;
  readonly achievements: readonly Achievement[];
}

export function rewardsBetween(before: SaveData, after: SaveData): GameRewards {
  const stamp = Object.keys(after.daily).find((date) => before.daily[date] === undefined) ?? null;
  let trophy: GameRewards['trophy'] = null;
  for (const [month, tier] of Object.entries(after.trophies)) {
    if (compareTiers(tier, before.trophies[month] ?? null) > 0) trophy = { month, tier };
  }
  return {
    coins: Math.max(0, after.wallet.coins - before.wallet.coins),
    stamp,
    trophy,
    achievements: ACHIEVEMENTS.filter(
      (a) => after.achievements[a.id] !== undefined && before.achievements[a.id] === undefined,
    ),
  };
}

// ---------------------------------------------------------------------------------------------
// Resúmenes del reto diario y los trofeos (menú, calendario, vitrina y estadísticas)
// ---------------------------------------------------------------------------------------------

/** Rachas a partir de los retos completados el mismo día. */
export function dailyStreaksOf(save: SaveData, today: string): DailyStreaks {
  const onTime: string[] = [];
  for (const [date, record] of Object.entries(save.daily)) {
    if (record.completedOn === date) onTime.push(date);
  }
  return dailyStreaks(onTime, today);
}

export interface MonthProgress {
  /** Mes `AAAA-MM`. */
  readonly month: string;
  readonly completed: number;
  readonly days: number;
  /** Trofeo que dan los días completados. */
  readonly reached: TrophyTier | null;
  /** Trofeo guardado (nunca menor que `reached`). */
  readonly tier: TrophyTier | null;
  /** Siguiente trofeo y días que faltan; `null` con el oro. */
  readonly next: ReturnType<typeof nextTrophy>;
}

export function monthProgress(save: SaveData, month: string): MonthProgress {
  const parsed = parseMonthKey(month);
  const days = parsed ? daysInMonth(parsed.year, parsed.month) : 30;
  const prefix = `${month}-`;
  const completed = Object.keys(save.daily).filter((date) => date.startsWith(prefix)).length;
  const reached = trophyTier(completed, days);
  const stored = save.trophies[month] ?? null;
  return {
    month,
    completed,
    days,
    reached,
    tier: compareTiers(stored, reached) >= 0 ? stored : reached,
    next: nextTrophy(completed, days),
  };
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
