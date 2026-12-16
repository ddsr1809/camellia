import {
  applyMove,
  type Board,
  type BoardStatus,
  comboRemainingMs,
  createGameRecord,
  DEFAULT_GAME_MODE,
  finalScore,
  type FinalScore,
  findHint,
  type GameAction,
  type GameMode,
  type GameRecord,
  generateLevel,
  getBoardStatus,
  INITIAL_SCORE,
  type Level,
  type LevelBand,
  type LevelSpec,
  MODE_RULES,
  type ModeRules,
  type Move,
  type MoveResult,
  type PairScore,
  scorePair,
  type ScoreState,
  shuffleBoard,
  type ShuffleResult,
  shuffleSeed,
  targetTimeMs,
  timeLimitMs,
} from '@mahjong/core';
import { levelSpec } from './levels';

/** Contadores de la partida, también para la prueba con usuarios (docs/playtest-fase3.md). */
export interface SessionStats {
  /** Pares quitados (incluidos los que luego se deshicieron). */
  readonly pairs: number;
  /** Pares formados deslizando. */
  readonly slidePairs: number;
  /** Toques sobre una ficha del mismo tipo que no estaba en línea libre. */
  readonly invalidTaps: number;
  /** Deslizamientos soltados sin formar par (rebote). */
  readonly bounces: number;
  /** Pistas pedidas (solo las que costaron una pista). */
  readonly hints: number;
  /** Barajadas pedidas por el jugador. */
  readonly manualShuffles: number;
  /** Barajadas automáticas de Relajado al quedarse sin parejas. */
  readonly autoShuffles: number;
  readonly undos: number;
}

/** Pistas o barajadas que quedan: `null` = ilimitadas. */
export type Allowance = number | null;

/** Presupuesto del solver para una pista (la pantalla no debe congelarse). */
const HINT_SOLVER_NODES = 20_000;

interface Snapshot {
  readonly board: Board;
  readonly score: ScoreState;
}

/**
 * Estado de una partida sobre un nivel: tablero, acciones, cronómetro, ayudas y puntos. No sabe
 * nada de Phaser ni del DOM; la escena y la interfaz lo consultan.
 */
export class GameSession {
  readonly levelNumber: number;
  readonly mode: GameMode;
  readonly rules: ModeRules;
  readonly band: LevelBand;
  readonly spec: LevelSpec;
  readonly level: Level;
  /** Tiempo objetivo del tablero (GDD §5.3). */
  readonly targetMs: number;
  /** Tiempo límite (solo Experto; la cuenta atrás llega en la Fase 5). */
  readonly timeLimitMs: number | null;
  private currentBoard: Board;
  private currentStatus: BoardStatus;
  private readonly actionList: GameAction[] = [];
  private readonly history: Snapshot[] = [];
  private stats: SessionStats = {
    pairs: 0,
    slidePairs: 0,
    invalidTaps: 0,
    bounces: 0,
    hints: 0,
    manualShuffles: 0,
    autoShuffles: 0,
    undos: 0,
  };
  private scoreState: ScoreState = INITIAL_SCORE;
  private lastPair: PairScore | null = null;
  private hintsLeftCount: Allowance;
  private shufflesLeftCount: Allowance;
  private shuffleCount = 0;
  /** Cambia con cada cambio de tablero: la pista ya mostrada para este tablero no se cobra dos veces. */
  private boardVersion = 0;
  private shownHint: { readonly version: number; readonly move: Move } | null = null;
  private accumulatedMs = 0;
  private runningSince: number | null = null;
  private readonly now: () => number;

  constructor(
    levelNumber: number,
    mode: GameMode = DEFAULT_GAME_MODE,
    now: () => number = () => performance.now(),
  ) {
    const spec = levelSpec(levelNumber);
    this.levelNumber = Math.max(1, Math.floor(levelNumber));
    this.mode = mode;
    this.rules = MODE_RULES[mode];
    this.band = spec.band;
    this.spec = { seed: spec.seed, params: spec.params };
    this.level = generateLevel(spec.params, spec.seed);
    this.currentBoard = this.level.board;
    this.currentStatus = getBoardStatus(this.currentBoard);
    this.targetMs = targetTimeMs(this.level.metrics.pairs, this.level.params.difficulty);
    this.timeLimitMs = timeLimitMs(mode, this.targetMs);
    this.hintsLeftCount = this.rules.hints;
    this.shufflesLeftCount = this.rules.shuffles;
    this.now = now;
  }

  get board(): Board {
    return this.currentBoard;
  }

  get status(): BoardStatus {
    return this.currentStatus;
  }

  /** Movimientos y ayudas que cambiaron el tablero, en orden. */
  get actions(): readonly GameAction[] {
    return this.actionList;
  }

  get counters(): SessionStats {
    return this.stats;
  }

  get score(): ScoreState {
    return this.scoreState;
  }

  /** Lo que ganó el último par (para los textos y efectos de combo). */
  get lastPairScore(): PairScore | null {
    return this.lastPair;
  }

  get hintsLeft(): Allowance {
    return this.hintsLeftCount;
  }

  get shufflesLeft(): Allowance {
    return this.shufflesLeftCount;
  }

  get isRunning(): boolean {
    return this.runningSince !== null;
  }

  /** Aplica un movimiento. Si no es válido, el tablero no cambia. */
  apply(move: Move): MoveResult {
    if (this.currentStatus !== 'playing') return { ok: false, reason: 'empty' };
    const result = applyMove(this.currentBoard, move);
    if (!result.ok) return result;
    this.history.push({ board: this.currentBoard, score: this.scoreState });
    const scored = scorePair(this.scoreState, this.mode, this.elapsedMs(), move.type === 'slide');
    this.scoreState = scored.state;
    this.lastPair = scored.pair;
    this.actionList.push(move);
    this.stats = {
      ...this.stats,
      pairs: this.stats.pairs + 1,
      slidePairs: this.stats.slidePairs + (move.type === 'slide' ? 1 : 0),
    };
    this.setBoard(result.board);
    return result;
  }

  recordInvalidTap(): void {
    this.stats = { ...this.stats, invalidTaps: this.stats.invalidTaps + 1 };
  }

  recordBounce(): void {
    this.stats = { ...this.stats, bounces: this.stats.bounces + 1 };
  }

  // -------------------------------------------------------------------------------------------
  // Ayudas (GDD §3.6)
  // -------------------------------------------------------------------------------------------

  canHint(): boolean {
    return this.currentStatus === 'playing' && (this.hintIsShown() || allows(this.hintsLeftCount));
  }

  /**
   * Pista: el primer paso de una solución (o cualquier par si el solver no la confirma). Pedirla
   * otra vez sobre el mismo tablero devuelve la misma sin gastar otra. `null` si no hay pistas o
   * no hay ningún par.
   */
  hint(): Move | null {
    if (this.currentStatus !== 'playing') return null;
    if (this.shownHint && this.hintIsShown()) return this.shownHint.move;
    if (!allows(this.hintsLeftCount)) return null;
    const move = findHint(this.currentBoard, { maxNodes: HINT_SOLVER_NODES });
    if (!move) return null;
    this.hintsLeftCount = decrement(this.hintsLeftCount);
    this.stats = { ...this.stats, hints: this.stats.hints + 1 };
    this.shownHint = { version: this.boardVersion, move };
    return move;
  }

  /** ¿Se puede barajar? Las automáticas de Relajado no gastan barajadas. */
  canShuffle(auto = false): boolean {
    if (this.currentStatus === 'won') return false;
    return auto ? this.rules.autoShuffle : allows(this.shufflesLeftCount);
  }

  /** Baraja las fichas que quedan (GDD §3.6). `auto`: barajada gratuita de Relajado al bloquearse. */
  shuffle(auto = false): ShuffleResult | null {
    if (!this.canShuffle(auto)) return null;
    const result = shuffleBoard(this.currentBoard, shuffleSeed(this.spec.seed, this.shuffleCount));
    this.shuffleCount++;
    if (!auto) this.shufflesLeftCount = decrement(this.shufflesLeftCount);
    this.stats = auto
      ? { ...this.stats, autoShuffles: this.stats.autoShuffles + 1 }
      : { ...this.stats, manualShuffles: this.stats.manualShuffles + 1 };
    this.actionList.push({ type: 'shuffle' });
    this.setBoard(result.board);
    return result;
  }

  canUndo(): boolean {
    return this.rules.undo && this.currentStatus !== 'won' && this.history.length > 0;
  }

  /** Deshace el último par (solo Relajado): vuelve el tablero y los puntos de antes. */
  undo(): { readonly before: Board; readonly board: Board } | null {
    if (!this.canUndo()) return null;
    const snapshot = this.history.pop();
    if (!snapshot) return null;
    const before = this.currentBoard;
    this.scoreState = snapshot.score;
    this.lastPair = null;
    this.actionList.push({ type: 'undo' });
    this.stats = { ...this.stats, undos: this.stats.undos + 1 };
    this.setBoard(snapshot.board);
    return { before, board: snapshot.board };
  }

  // -------------------------------------------------------------------------------------------
  // Tiempo, combos y resultado
  // -------------------------------------------------------------------------------------------

  /** Arranca o reanuda el cronómetro (solo mientras se juega). */
  resume(): void {
    if (this.runningSince === null && this.currentStatus === 'playing') {
      this.runningSince = this.now();
    }
  }

  pause(): void {
    if (this.runningSince !== null) {
      this.accumulatedMs += this.now() - this.runningSince;
      this.runningSince = null;
    }
  }

  /** Tiempo jugado en milisegundos (sin contar pausas). */
  elapsedMs(): number {
    return this.accumulatedMs + (this.runningSince === null ? 0 : this.now() - this.runningSince);
  }

  /** Lo que le queda a la ventana del combo ahora mismo (ms). */
  comboRemainingMs(): number {
    return comboRemainingMs(this.scoreState.combo, this.elapsedMs(), this.rules.comboWindowMs);
  }

  /** Puntos, bono de tiempo y estrellas (cuando el tablero está ganado). */
  result(): FinalScore {
    return finalScore(this.scoreState, {
      mode: this.mode,
      timeMs: this.elapsedMs(),
      targetMs: this.targetMs,
      helpers: this.stats.hints + this.stats.manualShuffles,
    });
  }

  /** Partida reproducible (`semilla + parámetros + acciones`; plan §4.2). */
  record(): GameRecord {
    return createGameRecord(this.spec, this.actionList);
  }

  private setBoard(board: Board): void {
    this.currentBoard = board;
    this.boardVersion++;
    this.currentStatus = getBoardStatus(board);
    if (this.currentStatus === 'playing') return;
    this.pause();
  }

  private hintIsShown(): boolean {
    return this.shownHint !== null && this.shownHint.version === this.boardVersion;
  }
}

function allows(allowance: Allowance): boolean {
  return allowance === null || allowance > 0;
}

function decrement(allowance: Allowance): Allowance {
  return allowance === null ? null : Math.max(0, allowance - 1);
}

/** `mm:ss` para el HUD. */
export function formatTime(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
