import { describe, expect, it } from 'vitest';
import { replay } from '../replay';
import { applyMove } from '../rules';
import { findHint, solve } from '../solver';
import { board } from './helpers';

describe('solver', () => {
  it('encuentra una solución que vacía el tablero', () => {
    const start = board('A B . C', 'C . B .', 'A . D D');
    const result = solve(start);
    expect(result.status).toBe('solved');
    if (result.status !== 'solved') return;
    expect(result.moves).toHaveLength(4);
    expect(replay(start, result.moves).status).toBe('won');
  });

  it('usa deslizamientos cuando hacen falta', () => {
    const start = board('A B .', 'B A .');
    const result = solve(start);
    expect(result.status).toBe('solved');
    if (result.status !== 'solved') return;
    expect(result.moves[0]?.type).toBe('slide');
  });

  it('resuelve tableros con más de dos fichas de un tipo', () => {
    const start = board('A B A B A', 'C . . . C', '. . . . A');
    const result = solve(start);
    expect(result.status).toBe('solved');
    if (result.status === 'solved') expect(replay(start, result.moves).status).toBe('won');
  });

  it('reconoce un tablero sin solución', () => {
    expect(solve(board('A B', 'B A')).status).toBe('unsolvable');
    expect(solve(board('A B C', 'B C A', 'C A B')).status).toBe('unsolvable');
  });

  it('se rinde al agotar el presupuesto', () => {
    expect(solve(board('A A B B'), { maxNodes: 1 }).status).toBe('unknown');
  });

  it('la pista es un movimiento válido, o null si no hay ninguno', () => {
    const start = board('A B .', 'B A .');
    const hint = findHint(start);
    expect(hint).not.toBeNull();
    if (hint) expect(applyMove(start, hint).ok).toBe(true);
    expect(findHint(board('A B', 'B A'))).toBeNull();
    expect(findHint(board('. .'))).toBeNull();
  });
});
