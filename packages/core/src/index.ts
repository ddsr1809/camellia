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
  createGameRecord,
  decodeBoard,
  decodeMoves,
  encodeBoard,
  encodeMoves,
  type GameRecord,
  isRecordCompatible,
  type LevelSpec,
  replay,
  replayRecord,
  type ReplayResult,
} from './replay';
