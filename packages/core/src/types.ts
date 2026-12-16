/**
 * Tipos públicos del núcleo. Todo es inmutable: las funciones devuelven tableros nuevos y nunca
 * modifican los que reciben.
 */

/**
 * Tipo (diseño) de ficha. Es un índice dentro del set de fichas: 0–41 en el set clásico
 * (ver `docs/style-guide.md`). Solo se emparejan fichas del mismo tipo.
 */
export type TileKind = number;

/** Una ficha del tablero. `id` es estable durante la partida (útil para animar sprites). */
export interface Tile {
  readonly id: number;
  readonly kind: TileKind;
}

/** Celda de la cuadrícula (fila y columna empiezan en 0, arriba a la izquierda). */
export interface Cell {
  readonly row: number;
  readonly col: number;
}

/** Direcciones de deslizamiento. No hay diagonales. */
export type Direction = 'up' | 'down' | 'left' | 'right';

/**
 * Tablero de `rows × cols` celdas en orden por filas (`index = row * cols + col`).
 * Cada celda está vacía (`null`) o tiene una ficha.
 */
export interface Board {
  readonly rows: number;
  readonly cols: number;
  readonly cells: readonly (Tile | null)[];
}

/** Emparejar tocando dos fichas iguales en línea libre (GDD §3.3). */
export interface TapMove {
  readonly type: 'tap';
  readonly a: Cell;
  readonly b: Cell;
}

/**
 * Emparejar deslizando (GDD §3.4): se arrastra la ficha de `from` `distance` celdas hacia `dir`,
 * empujando el bloque de fichas contiguas que tiene delante. Solo es un movimiento válido si al
 * soltar la ficha arrastrada queda en línea libre con otra de su tipo.
 */
export interface SlideMove {
  readonly type: 'slide';
  readonly from: Cell;
  readonly dir: Direction;
  readonly distance: number;
}

/** Un movimiento válido siempre quita exactamente un par de fichas. */
export type Move = TapMove | SlideMove;

/** Ficha que cambió de celda en un deslizamiento. */
export interface TileShift {
  readonly tile: Tile;
  readonly from: Cell;
  readonly to: Cell;
}

/** Motivos por los que un movimiento no se aplica (para la UI y para validar repeticiones). */
export type MoveFailureReason =
  /** Una celda está fuera del tablero. */
  | 'outside'
  /** Una celda indicada está vacía. */
  | 'empty'
  /** Se tocó dos veces la misma ficha. */
  | 'same-tile'
  /** Las fichas no son del mismo tipo. */
  | 'kind-mismatch'
  /** Mismo tipo, pero no están en línea libre. */
  | 'not-free'
  /** La distancia del deslizamiento no es un entero positivo. */
  | 'bad-distance'
  /** No hay sitio para deslizar tanto (o nada) en esa dirección. */
  | 'no-room'
  /** Tras deslizar, la ficha no queda en línea libre con otra de su tipo (rebota). */
  | 'no-pair';

export type MoveResult =
  | {
      readonly ok: true;
      /** Tablero resultante. */
      readonly board: Board;
      /** Las dos fichas quitadas; la primera es la tocada primero o la arrastrada. */
      readonly pair: readonly [Tile, Tile];
      /** Celdas desde las que se quitaron (posición final, después de deslizar). */
      readonly pairCells: readonly [Cell, Cell];
      /** Fichas que se movieron al deslizar (incluida la arrastrada). Vacío al tocar. */
      readonly shifts: readonly TileShift[];
    }
  | { readonly ok: false; readonly reason: MoveFailureReason };

/** Estado de un tablero. */
export type BoardStatus = 'won' | 'blocked' | 'playing';
