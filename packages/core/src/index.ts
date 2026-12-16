/**
 * @mahjong/core: lógica pura del juego (reglas, tablero, solver, generador, RNG y repeticiones).
 *
 * Sin dependencias, sin DOM ni Node, determinista e inmutable. Ver `packages/core/README.md`.
 */
export { CORE_RULES_VERSION } from './version';

export type {
  Board,
  BoardStatus,
  Cell,
  Direction,
  Move,
  MoveFailureReason,
  MoveResult,
  SlideMove,
  TapMove,
  Tile,
  TileKind,
  TileShift,
} from './types';

export {
  boardFromKinds,
  boardKinds,
  cellToIndex,
  countKinds,
  countTiles,
  createEmptyBoard,
  getTile,
  hasEvenKinds,
  indexToCell,
  isInside,
  isValidKind,
  listTiles,
  MAX_BOARD_SIDE,
  MAX_TILE_KIND,
  sameCell,
  sameLayout,
} from './board';

export {
  applyMove,
  canMatch,
  findAllMoves,
  findMatches,
  findSlideMoves,
  getBoardStatus,
  getSlideRange,
  hasAnyMove,
  isBlocked,
  isFreeLine,
  isWon,
  previewSlide,
  type SlidePreview,
  type SlideRange,
} from './rules';

export {
  createRng,
  createRngFromState,
  dailySeed,
  deriveSeed,
  hashString,
  type Rng,
  type RngState,
  toSeed,
} from './rng';

export {
  DEFAULT_SOLVER_MAX_NODES,
  findHint,
  solve,
  type SolveOptions,
  type SolveResult,
} from './solver';

export {
  CLASSIC_KIND_COUNT,
  type GenerateOptions,
  generateLevel,
  GENERATOR_VERSION,
  type GeneratorParams,
  type Level,
  type LevelMetrics,
  resolveGeneratorParams,
  type ResolvedGeneratorParams,
} from './generator';

export {
  LEVEL_BAND_IDS,
  LEVEL_BANDS,
  type LevelBand,
  type LevelBandSpec,
  sampleBandParams,
} from './bands';

export {
  type ActionFailureReason,
  createGameRecord,
  decodeActions,
  decodeBoard,
  decodeMoves,
  encodeActions,
  encodeBoard,
  encodeMoves,
  type GameAction,
  type GameRecord,
  isRecordCompatible,
  type LevelSpec,
  replay,
  replayActions,
  type ReplayActionsOptions,
  replayRecord,
  type ReplayResult,
  shuffleSeed,
} from './replay';

export {
  SHUFFLE_ATTEMPTS,
  SHUFFLE_SOLVER_NODES,
  SHUFFLE_TOTAL_NODES,
  shuffleBoard,
  type ShuffleOptions,
  type ShuffleQuality,
  type ShuffleResult,
} from './shuffle';

export {
  DEFAULT_GAME_MODE,
  GAME_MODES,
  type GameMode,
  isGameMode,
  MODE_RULES,
  type ModeRules,
  type StarRule,
} from './modes';

export {
  BASE_PAIR_POINTS,
  COMBO_MULTIPLIERS,
  comboMultiplier,
  comboRemainingMs,
  type ComboState,
  finalScore,
  type FinalScore,
  INITIAL_COMBO,
  INITIAL_SCORE,
  MAX_COMBO_LEVEL,
  nextCombo,
  pairPoints,
  type PairScore,
  scorePair,
  type ScoreState,
  SLIDE_BONUS,
  type Stars,
  starsFor,
  type StarsInput,
  TARGET_SECONDS_PER_PAIR,
  targetTimeMs,
  TIME_BONUS_PER_SECOND,
  TIME_WARNING_FRACTION,
  timeBonus,
  timeLeftMs,
  timeLimitMs,
  isTimeRunningOut,
} from './scoring';

export {
  bandForLevel,
  bandProgress,
  EARLY_LEVELS_UNTIL,
  LEVEL_CURVE_VERSION,
  levelBeat,
  type LevelBeat,
  levelPlan,
  type LevelPlan,
  type LevelPlanOptions,
  LEVELS_PER_MODE,
  levelSeed,
  MAX_CURVE_COLS,
  MAX_CURVE_ROWS,
} from './progression';

export {
  addDays,
  compareTiers,
  DAILY_MODE,
  DAILY_VERSION,
  dailyAvailability,
  type DailyAvailability,
  dailyPlan,
  type DailyPlan,
  dailyStreaks,
  type DailyStreaks,
  type DateParts,
  daysBetween,
  daysInMonth,
  isDailyPlayable,
  isIsoDate,
  monthDates,
  monthKey,
  monthOf,
  nextTrophy,
  parseIsoDate,
  parseMonthKey,
  shiftMonth,
  toIsoDate,
  TROPHY_THRESHOLDS,
  TROPHY_TIERS,
  trophyGoal,
  trophyTier,
  type TrophyTier,
  weekdayOf,
} from './daily';
