import type { Cell, Direction } from '@mahjong/core';

/**
 * Reglas del gesto de arrastrar (GDD §3.4), sin Phaser, para poder probarlas.
 */

/** Movimiento mínimo en dp para fijar la dirección del arrastre (GDD §3.4.1: ~8 dp). */
export const DRAG_THRESHOLD_DP = 8;

/**
 * Dirección del arrastre a partir del desplazamiento del dedo, o `null` mientras no supere el
 * umbral. Gana el eje con más movimiento (no hay diagonales).
 */
export function dragDirection(dx: number, dy: number, threshold: number): Direction | null {
  if (Math.hypot(dx, dy) < threshold) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

/** Desplazamiento del dedo proyectado sobre la dirección (positivo = hacia `dir`). */
export function alongDirection(dir: Direction, dx: number, dy: number): number {
  switch (dir) {
    case 'right':
      return dx;
    case 'left':
      return -dx;
    case 'down':
      return dy;
    case 'up':
      return -dy;
  }
}

/** Desplazamiento visual del bloque: sigue al dedo, sin retroceder ni pasar de `maxDistance`. */
export function clampDragOffset(offset: number, pitch: number, maxDistance: number): number {
  return Math.min(Math.max(offset, 0), maxDistance * pitch);
}

/** Celdas que avanza el bloque al soltar: se ajusta a la cuadrícula más cercana (0…maxDistance). */
export function snapDistance(offset: number, pitch: number, maxDistance: number): number {
  if (pitch <= 0) return 0;
  return Math.min(maxDistance, Math.max(0, Math.round(offset / pitch)));
}

/**
 * Alternativa por toques al arrastre (GDD §12, decisión D6): tocar una ficha y después una celda
 * vacía de su misma fila o columna equivale a deslizarla hasta esa celda. Devuelve la dirección y
 * la distancia, o `null` si la celda no está en línea.
 */
export function slideTowards(
  from: Cell,
  target: Cell,
): { dir: Direction; distance: number } | null {
  if (from.row === target.row && from.col !== target.col) {
    const delta = target.col - from.col;
    return { dir: delta > 0 ? 'right' : 'left', distance: Math.abs(delta) };
  }
  if (from.col === target.col && from.row !== target.row) {
    const delta = target.row - from.row;
    return { dir: delta > 0 ? 'down' : 'up', distance: Math.abs(delta) };
  }
  return null;
}

/** Vector unitario de una dirección (columna, fila). */
export function directionVector(dir: Direction): { dx: number; dy: number } {
  switch (dir) {
    case 'right':
      return { dx: 1, dy: 0 };
    case 'left':
      return { dx: -1, dy: 0 };
    case 'down':
      return { dx: 0, dy: 1 };
    case 'up':
      return { dx: 0, dy: -1 };
  }
}
