import { describe, expect, it } from 'vitest';
import * as core from '../index';

describe('@mahjong/core (API pública)', () => {
  it('expone la versión de las reglas y del generador', () => {
    expect(core.CORE_RULES_VERSION).toBeGreaterThanOrEqual(1);
    expect(core.GENERATOR_VERSION).toBeGreaterThanOrEqual(1);
  });

  it('permite jugar una partida completa solo con la API pública', () => {
    const level = core.generateLevel({ rows: 6, cols: 5, kinds: 6, difficulty: 0.2 }, 1);
    let board = level.board;
    while (!core.isWon(board)) {
      const hint = core.findHint(board);
      expect(hint).not.toBeNull();
      if (!hint) return;
      const result = core.applyMove(board, hint);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      board = result.board;
    }
    expect(core.getBoardStatus(board)).toBe('won');
  });
});
