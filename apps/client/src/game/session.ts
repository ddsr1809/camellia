import {
  applyMove,
  type Board,
  type BoardStatus,
  createGameRecord,
  type GameRecord,
  generateLevel,
  getBoardStatus,
  type Level,
  type LevelBand,
  type LevelSpec,
  type Move,
  type MoveResult,
} from '@mahjong/core';
import { levelSpec } from './levels';

/** Contadores de la partida, también para la prueba con usuarios (docs/playtest-fase3.md). */
export interface SessionStats {
  /** Pares quitados. */
  readonly pairs: number;
  /** Pares formados deslizando. */
  readonly slidePairs: number;
  /** Toques sobre una ficha del mismo tipo que no estaba en línea libre. */
  readonly invalidTaps: number;
  /** Deslizamientos soltados sin formar par (rebote). */
  readonly bounces: number;
}

/**
 * Estado de una partida sobre un nivel: tablero, movimientos, cronómetro y contadores. No sabe
 * nada de Phaser ni del DOM; la escena y la interfaz lo consultan.
 */
export class GameSession {
  readonly levelNumber: number;
  readonly band: LevelBand;
  readonly spec: LevelSpec;
  readonly level: Level;
  private currentBoard: Board;
  private currentStatus: BoardStatus;
  private readonly moveList: Move[] = [];
  private stats: SessionStats = { pairs: 0, slidePairs: 0, invalidTaps: 0, bounces: 0 };
  private accumulatedMs = 0;
  private runningSince: number | null = null;
  private readonly now: () => number;

  constructor(levelNumber: number, now: () => number = () => performance.now()) {
    const spec = levelSpec(levelNumber);
    this.levelNumber = Math.max(1, Math.floor(levelNumber));
    this.band = spec.band;
    this.spec = { seed: spec.seed, params: spec.params };
    this.level = generateLevel(spec.params, spec.seed);
    this.currentBoard = this.level.board;
    this.currentStatus = getBoardStatus(this.currentBoard);
    this.now = now;
  }

  get board(): Board {
    return this.currentBoard;
  }

  get status(): BoardStatus {
    return this.currentStatus;
  }

  get moves(): readonly Move[] {
    return this.moveList;
  }

  get counters(): SessionStats {
    return this.stats;
  }

  get isRunning(): boolean {
    return this.runningSince !== null;
  }

  /** Aplica un movimiento. Si no es válido, el tablero no cambia. */
  apply(move: Move): MoveResult {
    if (this.currentStatus !== 'playing') return { ok: false, reason: 'empty' };
    const result = applyMove(this.currentBoard, move);
    if (!result.ok) return result;
    this.currentBoard = result.board;
    this.moveList.push(move);
    this.stats = {
      ...this.stats,
      pairs: this.stats.pairs + 1,
      slidePairs: this.stats.slidePairs + (move.type === 'slide' ? 1 : 0),
    };
    this.currentStatus = getBoardStatus(this.currentBoard);
    if (this.currentStatus !== 'playing') this.pause();
    return result;
  }

  recordInvalidTap(): void {
    this.stats = { ...this.stats, invalidTaps: this.stats.invalidTaps + 1 };
  }

  recordBounce(): void {
    this.stats = { ...this.stats, bounces: this.stats.bounces + 1 };
  }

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

  /** Partida reproducible (`semilla + parámetros + movimientos`; plan §4.2). */
  record(): GameRecord {
    return createGameRecord(this.spec, this.moveList);
  }
}

/** `mm:ss` para el HUD. */
export function formatTime(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
