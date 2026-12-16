/**
 * Repeticiones y serialización: cualquier partida se reconstruye desde `semilla + parámetros +
 * movimientos` (plan maestro §4.2). Sirve para el guardado, las repeticiones, el reto diario y,
 * en la Etapa D, para que el servidor valide puntuaciones.
 */
import { boardFromKinds, countTiles, isValidKind, MAX_BOARD_SIDE } from './board';
import { generateLevel, GENERATOR_VERSION, type GeneratorParams } from './generator';
import { deriveSeed } from './rng';
import { applyMove, getBoardStatus } from './rules';
import { shuffleBoard } from './shuffle';
import type { Board, BoardStatus, Direction, Move, MoveFailureReason, TileKind } from './types';
import { CORE_RULES_VERSION } from './version';

/** Lo necesario para regenerar un tablero: semilla y parámetros del generador. */
export interface LevelSpec {
  readonly seed: number;
  readonly params: GeneratorParams;
}

/**
 * Acción de la partida: un movimiento (quita un par) o una ayuda que cambia el tablero (GDD §3.6).
 * La pista no cambia el tablero y no se graba.
 */
export type GameAction = Move | { readonly type: 'shuffle' } | { readonly type: 'undo' };

/** Motivos por los que una acción no se puede reproducir. */
export type ActionFailureReason =
  | MoveFailureReason
  /** Deshacer sin ningún par que deshacer. */
  | 'nothing-to-undo'
  /** Barajar un tablero vacío. */
  | 'not-playing';

export interface ReplayResult {
  /** Tablero tras la última acción válida. */
  readonly board: Board;
  /** Acciones aplicadas con éxito. */
  readonly applied: number;
  readonly status: BoardStatus;
  /** Primera acción no válida; la repetición se detiene ahí. */
  readonly error: { readonly index: number; readonly reason: ActionFailureReason } | null;
}

/**
 * Semilla de la barajada número `index` (0, 1, 2…) de una partida. Depende solo de la semilla del
 * nivel y del orden, así el cliente y el servidor barajan igual.
 */
export function shuffleSeed(levelSeed: number, index: number): number {
  return deriveSeed('shuffle', levelSeed, index);
}

export interface ReplayActionsOptions {
  /** Semilla del nivel para las barajadas. Si `start` es un `LevelSpec`, se usa la suya. */
  readonly seed?: number;
}

/**
 * Reproduce una partida desde un tablero o desde `semilla + parámetros` (`replay(seed, moves)`
 * del plan). Se detiene en el primer movimiento no válido.
 */
export function replay(start: Board | LevelSpec, moves: readonly Move[]): ReplayResult {
  let board = 'cells' in start ? start : generateLevel(start.params, start.seed).board;
  for (let index = 0; index < moves.length; index++) {
    const result = applyMove(board, moves[index] as Move);
    if (!result.ok) {
      return {
        board,
        applied: index,
        status: getBoardStatus(board),
        error: { index, reason: result.reason },
      };
    }
    board = result.board;
  }
  return { board, applied: moves.length, status: getBoardStatus(board), error: null };
}

/**
 * Reproduce una partida con ayudas: movimientos, barajadas (con `shuffleSeed`) y deshacer (vuelve
 * al tablero de antes del último par). No comprueba los límites del modo (cuántas pistas o
 * barajadas había): eso es cosa de quien valida la partida.
 */
export function replayActions(
  start: Board | LevelSpec,
  actions: readonly GameAction[],
  options: ReplayActionsOptions = {},
): ReplayResult {
  const fromSpec = !('cells' in start);
  let board = fromSpec ? generateLevel(start.params, start.seed).board : start;
  const seed = fromSpec ? start.seed : (options.seed ?? 0);
  const history: Board[] = [];
  let shuffles = 0;
  const stop = (index: number, reason: ActionFailureReason): ReplayResult => ({
    board,
    applied: index,
    status: getBoardStatus(board),
    error: { index, reason },
  });

  for (let index = 0; index < actions.length; index++) {
    const action = actions[index] as GameAction;
    if (action.type === 'shuffle') {
      if (countTiles(board) === 0) return stop(index, 'not-playing');
      board = shuffleBoard(board, shuffleSeed(seed, shuffles++)).board;
    } else if (action.type === 'undo') {
      const previous = history.pop();
      if (!previous) return stop(index, 'nothing-to-undo');
      board = previous;
    } else {
      const result = applyMove(board, action);
      if (!result.ok) return stop(index, result.reason);
      history.push(board);
      board = result.board;
    }
  }
  return { board, applied: actions.length, status: getBoardStatus(board), error: null };
}

// ---------------------------------------------------------------------------------------------
// Codificación compacta
// ---------------------------------------------------------------------------------------------

/** 62 símbolos: tipos de ficha 0–61, filas, columnas y distancias. */
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const EMPTY_CHAR = '.';
const DIR_TO_CHAR: Readonly<Record<Direction, string>> = {
  up: 'U',
  down: 'D',
  left: 'L',
  right: 'R',
};
const CHAR_TO_DIR: Readonly<Record<string, Direction>> = {
  U: 'up',
  D: 'down',
  L: 'left',
  R: 'right',
};

function encodeDigit(value: number): string {
  const ch = ALPHABET[value];
  if (!Number.isInteger(value) || ch === undefined) {
    throw new RangeError(`No se puede codificar el valor ${value}`);
  }
  return ch;
}

function decodeDigit(ch: string | undefined): number {
  const value = ch === undefined ? -1 : ALPHABET.indexOf(ch);
  if (value < 0) throw new SyntaxError(`Carácter no válido: "${ch ?? ''}"`);
  return value;
}

/**
 * Tablero → texto: `"<filas>x<columnas>:<celdas>"`, un carácter por celda (`.` = vacía).
 * Los `id` de las fichas no se guardan: al decodificar se reasignan en orden por filas.
 */
export function encodeBoard(board: Board): string {
  const cells = board.cells.map((tile) => (tile ? encodeDigit(tile.kind) : EMPTY_CHAR)).join('');
  return `${board.rows}x${board.cols}:${cells}`;
}

export function decodeBoard(text: string): Board {
  const match = /^(\d{1,2})x(\d{1,2}):(.*)$/.exec(text);
  if (!match) throw new SyntaxError('Formato de tablero no válido');
  const rows = Number(match[1]);
  const cols = Number(match[2]);
  const body = match[3] ?? '';
  if (rows < 1 || cols < 1 || rows > MAX_BOARD_SIDE || cols > MAX_BOARD_SIDE) {
    throw new SyntaxError(`Tamaño de tablero no válido: ${rows}x${cols}`);
  }
  if (body.length !== rows * cols) {
    throw new SyntaxError(`Se esperaban ${rows * cols} celdas y hay ${body.length}`);
  }
  const kinds = Array.from(body, (ch): TileKind | null => {
    if (ch === EMPTY_CHAR) return null;
    const kind = decodeDigit(ch);
    if (!isValidKind(kind)) throw new SyntaxError(`Tipo no válido: ${ch}`);
    return kind;
  });
  return boardFromKinds(rows, cols, kinds);
}

/**
 * Movimientos → texto. Cada movimiento ocupa 5 caracteres:
 * - tocar: `t` + fila A + columna A + fila B + columna B
 * - deslizar: `s` + fila + columna + dirección (`U`/`D`/`L`/`R`) + distancia
 */
export function encodeMoves(moves: readonly Move[]): string {
  return moves
    .map((m) =>
      m.type === 'tap'
        ? `t${encodeDigit(m.a.row)}${encodeDigit(m.a.col)}${encodeDigit(m.b.row)}${encodeDigit(m.b.col)}`
        : `s${encodeDigit(m.from.row)}${encodeDigit(m.from.col)}${DIR_TO_CHAR[m.dir]}${encodeDigit(m.distance)}`,
    )
    .join('');
}

export function decodeMoves(text: string): Move[] {
  if (text.length % 5 !== 0) throw new SyntaxError('Longitud de movimientos no válida');
  const moves: Move[] = [];
  for (let i = 0; i < text.length; i += 5) {
    const token = text.slice(i, i + 5);
    if (token[0] === 't') {
      moves.push({
        type: 'tap',
        a: { row: decodeDigit(token[1]), col: decodeDigit(token[2]) },
        b: { row: decodeDigit(token[3]), col: decodeDigit(token[4]) },
      });
    } else if (token[0] === 's') {
      const dir = CHAR_TO_DIR[token[3] ?? ''];
      if (!dir) throw new SyntaxError(`Dirección no válida en "${token}"`);
      moves.push({
        type: 'slide',
        from: { row: decodeDigit(token[1]), col: decodeDigit(token[2]) },
        dir,
        distance: decodeDigit(token[4]),
      });
    } else {
      throw new SyntaxError(`Movimiento no válido: "${token}"`);
    }
  }
  return moves;
}

const SHUFFLE_TOKEN = 'x';
const UNDO_TOKEN = 'z';

/**
 * Acciones → texto: los movimientos como en `encodeMoves` (5 caracteres) y las ayudas con un
 * carácter (`x` = barajar, `z` = deshacer). Un texto solo con movimientos es igual que el de
 * `encodeMoves`.
 */
export function encodeActions(actions: readonly GameAction[]): string {
  return actions
    .map((a) =>
      a.type === 'shuffle' ? SHUFFLE_TOKEN : a.type === 'undo' ? UNDO_TOKEN : encodeMoves([a]),
    )
    .join('');
}

export function decodeActions(text: string): GameAction[] {
  const actions: GameAction[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === SHUFFLE_TOKEN) {
      actions.push({ type: 'shuffle' });
      i += 1;
    } else if (ch === UNDO_TOKEN) {
      actions.push({ type: 'undo' });
      i += 1;
    } else {
      const token = text.slice(i, i + 5);
      if (token.length < 5) throw new SyntaxError(`Acción incompleta: "${token}"`);
      actions.push(...decodeMoves(token));
      i += 5;
    }
  }
  return actions;
}

// ---------------------------------------------------------------------------------------------
// Registro de partida
// ---------------------------------------------------------------------------------------------

/**
 * Registro serializable de una partida (para el guardado y, en la Etapa D, para enviarlo al
 * servidor). Guarda las versiones para detectar registros que ya no se pueden reproducir.
 */
export interface GameRecord {
  readonly rulesVersion: number;
  readonly generatorVersion: number;
  readonly seed: number;
  readonly params: GeneratorParams;
  /** Acciones codificadas con `encodeActions` (sin ayudas es igual que `encodeMoves`). */
  readonly moves: string;
}

export function createGameRecord(spec: LevelSpec, actions: readonly GameAction[]): GameRecord {
  return {
    rulesVersion: CORE_RULES_VERSION,
    generatorVersion: GENERATOR_VERSION,
    seed: spec.seed,
    params: spec.params,
    moves: encodeActions(actions),
  };
}

/** ¿Se puede reproducir este registro con la versión actual del núcleo? */
export function isRecordCompatible(record: GameRecord): boolean {
  return (
    record.rulesVersion === CORE_RULES_VERSION && record.generatorVersion === GENERATOR_VERSION
  );
}

/** Reproduce un registro. Lanza un error si fue creado con otra versión de reglas o generador. */
export function replayRecord(record: GameRecord): ReplayResult {
  if (!isRecordCompatible(record)) {
    throw new Error(
      `Registro de reglas v${record.rulesVersion}/generador v${record.generatorVersion}; ` +
        `el núcleo actual es reglas v${CORE_RULES_VERSION}/generador v${GENERATOR_VERSION}`,
    );
  }
  return replayActions({ seed: record.seed, params: record.params }, decodeActions(record.moves));
}
