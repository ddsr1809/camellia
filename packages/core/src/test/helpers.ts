import { boardFromKinds } from '../board';
import type { Board, Cell } from '../types';

/**
 * Tablero a partir de filas de texto: `.` = vacía, `A`–`Z` = tipos 0–25. Los espacios se ignoran,
 * así que `'A B . A'` y `'AB.A'` son lo mismo.
 */
export function board(...rows: string[]): Board {
  const parsed = rows.map((r) => r.replace(/\s+/g, ''));
  const cols = parsed[0]?.length ?? 0;
  const kinds = parsed.flatMap((r) => {
    if (r.length !== cols) throw new Error('Todas las filas deben tener la misma longitud');
    return Array.from(r, (ch) => (ch === '.' ? null : ch.charCodeAt(0) - 65));
  });
  return boardFromKinds(parsed.length, cols, kinds);
}

/** Tablero → filas de texto (inverso de `board`). */
export function rowsOf(b: Board): string[] {
  const out: string[] = [];
  for (let r = 0; r < b.rows; r++) {
    let line = '';
    for (let c = 0; c < b.cols; c++) {
      const tile = b.cells[r * b.cols + c];
      line += tile ? String.fromCharCode(65 + tile.kind) : '.';
    }
    out.push(line);
  }
  return out;
}

export const at = (row: number, col: number): Cell => ({ row, col });
