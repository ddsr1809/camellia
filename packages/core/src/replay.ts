/**
 * Repeticiones y serialización: cualquier partida se reconstruye desde `semilla + parámetros +
 * movimientos` (plan maestro §4.2). Sirve para el guardado, las repeticiones, el reto diario y,
 * en la Etapa D, para que el servidor valide puntuaciones.
 */
import { boardFromKinds, isValidKind, MAX_BOARD_SIDE } from './board';
import { generateLevel, GENERATOR_VERSION, type GeneratorParams } from './generator';
import { applyMove, getBoardStatus } from './rules';
import type { Board, BoardStatus, Direction, Move, MoveFailureReason, TileKind } from './types';
import { CORE_RULES_VERSION } from './version';

/** Lo necesario para regenerar un tablero: semilla y parámetros del generador. */
export interface LevelSpec {
  readonly seed: number;
  readonly params: GeneratorParams;
}

export interface ReplayResult {
  /** Tablero tras el último movimiento válido. */
  readonly board: Board;
  /** Movimientos aplicados con éxito. */
  readonly applied: number;
  readonly status: BoardStatus;
  /** Primer movimiento no válido; la repetición se detiene ahí. */
  readonly error: { readonly index: number; readonly reason: MoveFailureReason } | null;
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
  /** Movimientos codificados con `encodeMoves`. */
  readonly moves: string;
}

export function createGameRecord(spec: LevelSpec, moves: readonly Move[]): GameRecord {
  return {
    rulesVersion: CORE_RULES_VERSION,
    generatorVersion: GENERATOR_VERSION,
    seed: spec.seed,
    params: spec.params,
    moves: encodeMoves(moves),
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
  return replay({ seed: record.seed, params: record.params }, decodeMoves(record.moves));
}
