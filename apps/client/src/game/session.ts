import {
  applyMove,
  type Board,
  type BoardStatus,
  comboRemainingMs,
  CORE_RULES_VERSION,
  createGameRecord,
  DAILY_MODE,
  DAILY_VERSION,
  decodeActions,
  DEFAULT_GAME_MODE,
  encodeActions,
  finalScore,
  type FinalScore,
  findHint,
  type GameAction,
  type GameMode,
  type GameRecord,
  generateLevel,
  GENERATOR_VERSION,
  getBoardStatus,
  INITIAL_SCORE,
  isTimeRunningOut,
  type Level,
  type LevelBand,
  type LevelBeat,
  LEVEL_CURVE_VERSION,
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
  timeLeftMs,
  timeLimitMs,
} from '@mahjong/core';
import { dailySpec, levelSpec } from './levels';

/** Hueco de guardado de una partida a medias: uno por modo y otro para el reto diario. */
export type GameSlot = GameMode | 'daily';

/** Qué tablero se juega: un nivel del modo o el reto diario de una fecha. */
export type PuzzleTarget = number | { readonly daily: string };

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

/**
 * Partida en curso guardada (GDD §10): `semilla + acciones + tiempos` (se reconstruye con
 * `GameSession.restore`) más lo que no se deduce de las acciones. Las versiones permiten descartar
 * partidas que ya no se pueden reproducir tras una actualización.
 */
export interface SavedGame {
  readonly mode: GameMode;
  /** Fecha del reto diario (`AAAA-MM-DD`); sin ella es un nivel del modo. */
  readonly daily?: string;
  /** Nivel del modo (0 en el reto diario). */
  readonly level: number;
  readonly seed: number;
  readonly rulesVersion: number;
  readonly generatorVersion: number;
  /** `LEVEL_CURVE_VERSION` en los niveles y `DAILY_VERSION` en el reto diario. */
  readonly curveVersion: number;
  /** Acciones con `encodeActions`. */
  readonly actions: string;
  /** Tiempo de partida (ms) en el que se hizo cada acción: los puntos y combos dependen de él. */
  readonly times: readonly number[];
  /** Tiempo jugado (ms, sin pausas). */
  readonly elapsedMs: number;
  readonly hints: number;
  readonly manualShuffles: number;
  readonly autoShuffles: number;
  readonly invalidTaps: number;
  readonly bounces: number;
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
  /** Nivel del modo (0 en el reto diario). */
  readonly levelNumber: number;
  /** Fecha del reto diario (`AAAA-MM-DD`) o `null` si es un nivel. */
  readonly daily: string | null;
  readonly mode: GameMode;
  readonly rules: ModeRules;
  readonly band: LevelBand;
  readonly beat: LevelBeat;
  readonly spec: LevelSpec;
  readonly level: Level;
  /** Tiempo objetivo del tablero (GDD §5.3). */
  readonly targetMs: number;
  /** Tiempo límite (solo Experto; `null` en los demás modos). */
  readonly timeLimitMs: number | null;
  private currentBoard: Board;
  private currentStatus: BoardStatus;
  private timeUp = false;
  private readonly actionList: GameAction[] = [];
  private readonly actionTimes: number[] = [];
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

  /**
   * @param target nivel del modo (número) o `{ daily: 'AAAA-MM-DD' }` para el reto diario, que se
   *   juega siempre en `DAILY_MODE` (se ignora `mode`).
   */
  constructor(
    target: PuzzleTarget,
    mode: GameMode = DEFAULT_GAME_MODE,
    now: () => number = () => performance.now(),
  ) {
    const daily = typeof target === 'number' ? null : target.daily;
    const spec = daily === null ? levelSpec(mode, target as number) : dailySpec(daily);
    this.levelNumber = 'level' in spec ? spec.level : 0;
    this.daily = daily;
    this.mode = spec.mode;
    this.rules = MODE_RULES[this.mode];
    this.band = spec.band;
    this.beat = spec.beat;
    this.spec = { seed: spec.seed, params: spec.params };
    this.level = generateLevel(spec.params, spec.seed);
    this.currentBoard = this.level.board;
    this.currentStatus = getBoardStatus(this.currentBoard);
    this.targetMs = targetTimeMs(this.level.metrics.pairs, this.level.params.difficulty);
    this.timeLimitMs = timeLimitMs(this.mode, this.targetMs);
    this.hintsLeftCount = this.rules.hints;
    this.shufflesLeftCount = this.rules.shuffles;
    this.now = now;
  }

  get board(): Board {
    return this.currentBoard;
  }

  /** Hueco de guardado de la partida. */
  get slot(): GameSlot {
    return this.daily === null ? this.mode : 'daily';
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

  /** ¿Se jugó algo en este tablero? (para guardar la partida y contar abandonos). */
  get hasProgress(): boolean {
    return this.actionList.length > 0 || this.stats.hints > 0;
  }

  /** Se agotó el tiempo de Experto: el tablero queda perdido (GDD §3.5). */
  get timedOut(): boolean {
    return this.timeUp;
  }

  /** Se puede seguir jugando: tablero en juego y con tiempo. */
  get isPlayable(): boolean {
    return this.currentStatus === 'playing' && !this.timeUp;
  }

  /** Aplica un movimiento. Si no es válido, el tablero no cambia. */
  apply(move: Move): MoveResult {
    return this.applyAt(move, this.elapsedMs());
  }

  private applyAt(move: Move, atMs: number): MoveResult {
    if (!this.isPlayable) return { ok: false, reason: 'empty' };
    const result = applyMove(this.currentBoard, move);
    if (!result.ok) return result;
    this.history.push({ board: this.currentBoard, score: this.scoreState });
    const scored = scorePair(this.scoreState, this.mode, atMs, move.type === 'slide');
    this.scoreState = scored.state;
    this.lastPair = scored.pair;
    this.record(move, atMs);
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
    return this.isPlayable && (this.hintIsShown() || allows(this.hintsLeftCount));
  }

  /**
   * Pista: el primer paso de una solución (o cualquier par si el solver no la confirma). Pedirla
   * otra vez sobre el mismo tablero devuelve la misma sin gastar otra. `null` si no hay pistas o
   * no hay ningún par.
   */
  hint(): Move | null {
    if (!this.isPlayable) return null;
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
    if (this.currentStatus === 'won' || this.timeUp) return false;
    return auto ? this.rules.autoShuffle : allows(this.shufflesLeftCount);
  }

  /** Baraja las fichas que quedan (GDD §3.6). `auto`: barajada gratuita de Relajado al bloquearse. */
  shuffle(auto = false): ShuffleResult | null {
    if (!this.canShuffle(auto)) return null;
    return this.shuffleAt(auto, this.elapsedMs());
  }

  private shuffleAt(auto: boolean, atMs: number): ShuffleResult {
    const result = shuffleBoard(this.currentBoard, shuffleSeed(this.spec.seed, this.shuffleCount));
    this.shuffleCount++;
    if (!auto) this.shufflesLeftCount = decrement(this.shufflesLeftCount);
    this.stats = auto
      ? { ...this.stats, autoShuffles: this.stats.autoShuffles + 1 }
      : { ...this.stats, manualShuffles: this.stats.manualShuffles + 1 };
    this.record({ type: 'shuffle' }, atMs);
    this.setBoard(result.board);
    return result;
  }

  canUndo(): boolean {
    return (
      this.rules.undo && this.currentStatus !== 'won' && !this.timeUp && this.history.length > 0
    );
  }

  /** Deshace el último par (solo Relajado): vuelve el tablero y los puntos de antes. */
  undo(): { readonly before: Board; readonly board: Board } | null {
    if (!this.canUndo()) return null;
    return this.undoAt(this.elapsedMs());
  }

  private undoAt(atMs: number): { readonly before: Board; readonly board: Board } | null {
    const snapshot = this.history.pop();
    if (!snapshot) return null;
    const before = this.currentBoard;
    this.scoreState = snapshot.score;
    this.lastPair = null;
    this.record({ type: 'undo' }, atMs);
    this.stats = { ...this.stats, undos: this.stats.undos + 1 };
    this.setBoard(snapshot.board);
    return { before, board: snapshot.board };
  }

  // -------------------------------------------------------------------------------------------
  // Tiempo, combos y resultado
  // -------------------------------------------------------------------------------------------

  /** Arranca o reanuda el cronómetro (solo mientras se juega). */
  resume(): void {
    if (this.runningSince === null && this.isPlayable) {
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

  /** Tiempo que queda en Experto (ms); `null` sin límite. */
  timeLeftMs(): number | null {
    return timeLeftMs(this.timeLimitMs, this.elapsedMs());
  }

  /** El reloj de Experto está en su último tramo (GDD §5.3: aviso de color y sonido). */
  isTimeRunningOut(): boolean {
    return !this.timeUp && isTimeRunningOut(this.timeLimitMs, this.elapsedMs());
  }

  /**
   * Comprueba el tiempo límite. Si se agotó mientras se jugaba, para el reloj, marca el tablero
   * como perdido y devuelve `true` (una sola vez).
   */
  checkTimeUp(): boolean {
    if (this.timeUp || this.currentStatus !== 'playing') return false;
    if (this.timeLeftMs() !== 0) return false;
    this.pause();
    if (this.timeLimitMs !== null) {
      this.accumulatedMs = Math.min(this.accumulatedMs, this.timeLimitMs);
    }
    this.timeUp = true;
    return true;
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
  gameRecord(): GameRecord {
    return createGameRecord(this.spec, this.actionList);
  }

  // -------------------------------------------------------------------------------------------
  // Guardado (GDD §10)
  // -------------------------------------------------------------------------------------------

  /** Estado para guardar la partida en curso. */
  snapshot(): SavedGame {
    return {
      mode: this.mode,
      ...(this.daily === null ? {} : { daily: this.daily }),
      level: this.levelNumber,
      seed: this.spec.seed,
      rulesVersion: CORE_RULES_VERSION,
      generatorVersion: GENERATOR_VERSION,
      curveVersion: this.daily === null ? LEVEL_CURVE_VERSION : DAILY_VERSION,
      actions: encodeActions(this.actionList),
      times: [...this.actionTimes],
      elapsedMs: Math.round(this.elapsedMs()),
      hints: this.stats.hints,
      manualShuffles: this.stats.manualShuffles,
      autoShuffles: this.stats.autoShuffles,
      invalidTaps: this.stats.invalidTaps,
      bounces: this.stats.bounces,
    };
  }

  /**
   * Reconstruye una partida guardada repitiendo sus acciones con sus tiempos (mismos puntos,
   * combos y deshacer). Devuelve `null` si no se puede reproducir con esta versión del juego (y
   * entonces se descarta; el progreso del modo no se pierde).
   */
  static restore(saved: SavedGame, now?: () => number): GameSession | null {
    const daily = saved.daily ?? null;
    if (
      saved.rulesVersion !== CORE_RULES_VERSION ||
      saved.generatorVersion !== GENERATOR_VERSION ||
      saved.curveVersion !== (daily === null ? LEVEL_CURVE_VERSION : DAILY_VERSION) ||
      (daily !== null && saved.mode !== DAILY_MODE)
    ) {
      return null;
    }
    let actions: GameAction[];
    try {
      actions = decodeActions(saved.actions);
    } catch {
      return null;
    }
    if (actions.length !== saved.times.length) return null;
    const session = new GameSession(daily === null ? saved.level : { daily }, saved.mode, now);
    if (session.spec.seed !== saved.seed) return null;

    const shuffles = actions.filter((a) => a.type === 'shuffle').length;
    if (shuffles !== saved.manualShuffles + saved.autoShuffles) return null;
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i] as GameAction;
      const at = saved.times[i] as number;
      if (action.type === 'shuffle') {
        if (session.currentStatus === 'won') return null;
        // El reparto entre manuales y automáticas se fija al final con los contadores guardados.
        session.shuffleAt(true, at);
      } else if (action.type === 'undo') {
        if (!session.undoAt(at)) return null;
      } else if (session.currentStatus !== 'playing' || !session.applyAt(action, at).ok) {
        return null;
      }
    }
    if (session.currentStatus === 'won') return null;

    const hints = clampCount(saved.hints);
    const manual = clampCount(saved.manualShuffles);
    session.hintsLeftCount = subtract(session.rules.hints, hints);
    session.shufflesLeftCount = subtract(session.rules.shuffles, manual);
    session.stats = {
      ...session.stats,
      hints,
      manualShuffles: manual,
      autoShuffles: clampCount(saved.autoShuffles),
      invalidTaps: clampCount(saved.invalidTaps),
      bounces: clampCount(saved.bounces),
    };
    session.lastPair = null;
    session.runningSince = null;
    session.accumulatedMs = Math.max(0, saved.elapsedMs, saved.times.at(-1) ?? 0);
    // Si se guardó con el tiempo ya agotado, se marca al comprobarlo.
    session.checkTimeUp();
    return session;
  }

  private record(action: GameAction, atMs: number): void {
    this.actionList.push(action);
    this.actionTimes.push(Math.round(atMs));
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

function subtract(allowance: Allowance, used: number): Allowance {
  return allowance === null ? null : Math.max(0, allowance - used);
}

function clampCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** `mm:ss` para el HUD. */
export function formatTime(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
