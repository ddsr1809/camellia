import { EARLY_KIND_POOL } from '@mahjong/content';
import {
  applyMove,
  canMatch,
  countTiles,
  GAME_MODES,
  replayRecord,
  sameLayout,
} from '@mahjong/core';
import { describe, expect, it } from 'vitest';
import {
  alongDirection,
  clampDragOffset,
  dragDirection,
  slideTowards,
  snapDistance,
} from './gestures';
import { cellAt, cellCenter, computeBoardLayout, MIN_TILE_DP } from './layout';
import { levelSpec } from './levels';
import { formatTime, GameSession, type SavedGame } from './session';
import { slideTarget, tutorialSlideMove, tutorialStepFor, tutorialTapMove } from './tutorial';

describe('layout del tablero', () => {
  // Teléfono de referencia: 360×780 dp a 3x, con HUD arriba y barra abajo.
  const dpr = 3;
  const area = { x: 12 * dpr, y: 70 * dpr, width: 336 * dpr, height: 620 * dpr };

  it('cabe en el área, centrado, y respeta el tamaño mínimo con 7 columnas', () => {
    const layout = computeBoardLayout(area, 10, 7, { dpr });
    const { bounds } = layout;
    expect(bounds.x).toBeGreaterThanOrEqual(area.x);
    expect(bounds.y).toBeGreaterThanOrEqual(area.y);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(area.x + area.width);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(area.y + area.height);
    expect(
      Math.abs(bounds.x - area.x - (area.x + area.width - bounds.x - bounds.width)),
    ).toBeLessThanOrEqual(1);
    expect(layout.tileWidthDp).toBeGreaterThanOrEqual(MIN_TILE_DP);
  });

  it('no agranda la ficha sin límite en tablets', () => {
    const tablet = { x: 0, y: 0, width: 2048, height: 2732 };
    const layout = computeBoardLayout(tablet, 6, 5, { dpr: 2 });
    expect(layout.tileWidthDp).toBeLessThanOrEqual(120);
  });

  it('cellAt es el inverso de cellCenter y devuelve null fuera del tablero', () => {
    const layout = computeBoardLayout(area, 8, 6, { dpr });
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 6; col++) {
        const { x, y } = cellCenter(layout, { row, col });
        expect(cellAt(layout, x, y)).toEqual({ row, col });
      }
    }
    expect(cellAt(layout, layout.bounds.x - layout.pitchX, layout.bounds.y)).toBeNull();
    expect(
      cellAt(layout, layout.bounds.x, layout.bounds.y + layout.bounds.height + layout.pitchY),
    ).toBeNull();
  });
});

describe('gestos', () => {
  it('fija la dirección solo al superar el umbral y sin diagonales', () => {
    expect(dragDirection(3, 4, 8)).toBeNull();
    expect(dragDirection(10, 3, 8)).toBe('right');
    expect(dragDirection(-10, 3, 8)).toBe('left');
    expect(dragDirection(-2, -12, 8)).toBe('up');
    expect(dragDirection(2, 12, 8)).toBe('down');
  });

  it('proyecta, limita y ajusta a la cuadrícula', () => {
    expect(alongDirection('left', -30, 5)).toBe(30);
    expect(alongDirection('up', 5, 30)).toBe(-30);
    expect(clampDragOffset(-20, 100, 2)).toBe(0);
    expect(clampDragOffset(350, 100, 2)).toBe(200);
    expect(snapDistance(40, 100, 2)).toBe(0);
    expect(snapDistance(60, 100, 2)).toBe(1);
    expect(snapDistance(260, 100, 2)).toBe(2);
  });

  it('la alternativa por toques solo vale en la misma fila o columna', () => {
    expect(slideTowards({ row: 2, col: 1 }, { row: 2, col: 4 })).toEqual({
      dir: 'right',
      distance: 3,
    });
    expect(slideTowards({ row: 2, col: 1 }, { row: 0, col: 1 })).toEqual({
      dir: 'up',
      distance: 2,
    });
    expect(slideTowards({ row: 2, col: 1 }, { row: 3, col: 2 })).toBeNull();
    expect(slideTowards({ row: 2, col: 1 }, { row: 2, col: 1 })).toBeNull();
  });
});

describe('niveles por modo', () => {
  it('es determinista, distinto por modo y evita diseños confusos al principio', () => {
    expect(levelSpec('normal', 7)).toEqual(levelSpec('normal', 7));
    expect(levelSpec('normal', 7).seed).not.toBe(levelSpec('normal', 8).seed);
    expect(levelSpec('normal', 7).seed).not.toBe(levelSpec('expert', 7).seed);
    expect(levelSpec('normal', 20).params.kindPool).toEqual(EARLY_KIND_POOL);
    expect(levelSpec('normal', 60).params.kindPool).toBeUndefined();
    expect(levelSpec('relaxed', 201).band).toBe('hard');
  });
});

describe('GameSession', () => {
  it('se gana aplicando la solución y el cronómetro no cuenta las pausas', () => {
    let now = 0;
    const session = new GameSession(1, 'normal', () => now);
    expect(session.status).toBe('playing');
    session.resume();
    now = 5000;
    session.pause();
    now = 9000;
    expect(session.elapsedMs()).toBe(5000);
    session.resume();
    for (const move of session.level.solution) {
      now += 1000;
      expect(session.apply(move).ok).toBe(true);
    }
    expect(session.status).toBe('won');
    expect(session.isRunning).toBe(false);
    expect(session.counters.pairs).toBe(session.level.solution.length);
    expect(session.elapsedMs()).toBe(5000 + session.level.solution.length * 1000);
    // La partida se puede reproducir desde semilla + parámetros + movimientos (plan §4.2).
    expect(replayRecord(session.gameRecord()).status).toBe('won');
    // Cada par suma puntos; 1 s entre pares está dentro de la ventana, así que el combo sube.
    expect(session.score.points).toBeGreaterThan(session.level.solution.length * 100);
    expect(session.score.bestCombo).toBe(5);
  });

  it('un movimiento no válido no cambia el tablero', () => {
    const session = new GameSession(3);
    const before = session.board;
    const result = session.apply({ type: 'tap', a: { row: 0, col: 0 }, b: { row: 0, col: 0 } });
    expect(result.ok).toBe(false);
    expect(session.board).toBe(before);
    expect(session.actions).toHaveLength(0);
  });

  it('Normal: 3 pistas; repetir la pista del mismo tablero no gasta otra', () => {
    const session = new GameSession(4, 'normal');
    expect(session.hintsLeft).toBe(3);
    for (let used = 1; used <= 3; used++) {
      const hint = session.hint();
      expect(hint).not.toBeNull();
      expect(session.hint()).toEqual(hint);
      expect(session.hintsLeft).toBe(3 - used);
      if (!hint) return;
      expect(session.apply(hint).ok).toBe(true);
    }
    expect(session.status).toBe('playing');
    expect(session.canHint()).toBe(false);
    expect(session.hint()).toBeNull();
    expect(session.counters.hints).toBe(3);
  });

  it('Normal: una barajada incluida que conserva las fichas y se reproduce', () => {
    const session = new GameSession(12, 'normal');
    const tiles = countTiles(session.board);
    expect(session.canShuffle()).toBe(true);
    const result = session.shuffle();
    expect(result).not.toBeNull();
    expect(countTiles(session.board)).toBe(tiles);
    expect(session.shufflesLeft).toBe(0);
    expect(session.canShuffle()).toBe(false);
    expect(session.canShuffle(true)).toBe(false); // sin barajado automático fuera de Relajado
    expect(session.canUndo()).toBe(false);
    expect(sameLayout(replayRecord(session.gameRecord()).board, session.board)).toBe(true);
  });

  it('Relajado: deshacer devuelve el tablero y los puntos de antes', () => {
    let now = 0;
    const session = new GameSession(5, 'relaxed', () => now);
    session.resume();
    const [first, second] = session.level.solution;
    if (!first || !second) throw new Error('solución demasiado corta');
    session.apply(first);
    const afterFirst = session.board;
    const pointsAfterFirst = session.score.points;
    now += 500;
    session.apply(second);
    expect(session.canUndo()).toBe(true);
    const undone = session.undo();
    expect(undone?.board).toBe(afterFirst);
    expect(session.board).toBe(afterFirst);
    expect(session.score.points).toBe(pointsAfterFirst);
    expect(session.hintsLeft).toBeNull();
    expect(session.canShuffle(true)).toBe(true);
    expect(sameLayout(replayRecord(session.gameRecord()).board, afterFirst)).toBe(true);
  });

  it('calcula estrellas y bono de tiempo al ganar', () => {
    let now = 0;
    const session = new GameSession(1, 'normal', () => now);
    session.resume();
    for (const move of session.level.solution) {
      now += 1000;
      session.apply(move);
    }
    const result = session.result();
    expect(result.stars).toBe(3);
    expect(result.timeBonus).toBeGreaterThan(0);
    expect(result.total).toBe(result.pairs + result.timeBonus);
  });

  it('se guarda y se restaura con los mismos puntos, ayudas y deshacer', () => {
    let now = 0;
    const session = new GameSession(6, 'relaxed', () => now);
    session.resume();
    const moves = session.level.solution.slice(0, 4);
    for (const move of moves) {
      now += 700;
      session.apply(move);
    }
    session.undo();
    now += 3000;
    session.hint();
    session.shuffle();
    session.recordBounce();
    now += 1200;
    session.pause();
    const saved = JSON.parse(JSON.stringify(session.snapshot())) as SavedGame;

    const restored = GameSession.restore(saved, () => now);
    expect(restored).not.toBeNull();
    if (!restored) return;
    expect(sameLayout(restored.board, session.board)).toBe(true);
    expect(restored.score).toEqual(session.score);
    expect(restored.counters).toEqual(session.counters);
    expect(restored.elapsedMs()).toBe(session.elapsedMs());
    expect(restored.isRunning).toBe(false);
    // Deshacer tras restaurar recupera también los puntos de antes.
    const a = session.undo();
    const b = restored.undo();
    expect(a && b && sameLayout(a.board, b.board)).toBe(true);
    expect(restored.score.points).toBe(session.score.points);
  });

  it('Normal: las pistas y barajadas gastadas siguen gastadas al restaurar', () => {
    const session = new GameSession(14, 'normal');
    session.hint();
    session.hint(); // la misma pista: no gasta otra
    session.shuffle();
    const restored = GameSession.restore(session.snapshot());
    expect(restored?.hintsLeft).toBe(2);
    expect(restored?.shufflesLeft).toBe(0);
    expect(restored?.counters.manualShuffles).toBe(1);
  });

  it('descarta partidas guardadas que no se pueden reproducir', () => {
    const session = new GameSession(8, 'normal');
    const [move] = session.level.solution;
    if (move) session.apply(move);
    const saved = session.snapshot();
    expect(GameSession.restore({ ...saved, curveVersion: saved.curveVersion + 1 })).toBeNull();
    expect(GameSession.restore({ ...saved, seed: saved.seed + 1 })).toBeNull();
    expect(GameSession.restore({ ...saved, actions: 'nope!' })).toBeNull();
    expect(GameSession.restore({ ...saved, times: [] })).toBeNull();
    expect(GameSession.restore({ ...saved, mode: 'expert' })).toBeNull();
  });

  it('Experto: la cuenta atrás avisa al final y el tablero se pierde al agotarse', () => {
    let now = 0;
    const session = new GameSession(3, 'expert', () => now);
    const limit = session.timeLimitMs;
    expect(limit).toBe(session.targetMs * 2);
    if (limit === null) return;
    session.resume();
    now = limit * 0.5;
    expect(session.timeLeftMs()).toBe(limit * 0.5);
    expect(session.isTimeRunningOut()).toBe(false);
    expect(session.checkTimeUp()).toBe(false);
    now = limit * 0.9;
    expect(session.isTimeRunningOut()).toBe(true);
    now = limit + 5000;
    expect(session.checkTimeUp()).toBe(true);
    expect(session.checkTimeUp()).toBe(false);
    expect(session.timedOut).toBe(true);
    expect(session.isRunning).toBe(false);
    expect(session.elapsedMs()).toBe(limit);
    expect(session.timeLeftMs()).toBe(0);
    const [move] = session.level.solution;
    if (move) expect(session.apply(move).ok).toBe(false);
    expect(session.canHint()).toBe(false);
    expect(session.canShuffle()).toBe(false);
    // Normal no tiene límite.
    expect(new GameSession(3, 'normal').timeLeftMs()).toBeNull();
  });

  it('formatea el tiempo como mm:ss', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(61_999)).toBe('01:01');
    expect(formatTime(-5)).toBe('00:00');
  });
});

describe('tutorial', () => {
  it('toca en los niveles 1–3 de cualquier modo y solo hasta completarlo', () => {
    expect(tutorialStepFor(1, [])).toBe('tap');
    expect(tutorialStepFor(2, [])).toBe('slide');
    expect(tutorialStepFor(3, ['tap'])).toBe('helpers');
    expect(tutorialStepFor(1, ['tap'])).toBeNull();
    expect(tutorialStepFor(4, [])).toBeNull();
  });

  it('enseña un par de fichas vecinas en el nivel 1 de cada modo', () => {
    for (const mode of GAME_MODES) {
      const { board } = new GameSession(1, mode);
      const move = tutorialTapMove(board);
      expect(move).not.toBeNull();
      if (!move) continue;
      expect(canMatch(board, move.a, move.b)).toBe(true);
      expect(Math.abs(move.a.row - move.b.row) + Math.abs(move.a.col - move.b.col)).toBe(1);
    }
  });

  it('el nivel 2 de cada modo tiene un deslizamiento que enseñar desde el principio', () => {
    for (const mode of GAME_MODES) {
      const { board } = new GameSession(2, mode);
      const move = tutorialSlideMove(board);
      expect(move).not.toBeNull();
      if (!move) continue;
      expect(applyMove(board, move).ok).toBe(true);
      const target = slideTarget(move);
      expect(target.row >= 0 && target.row < board.rows).toBe(true);
      expect(target.col >= 0 && target.col < board.cols).toBe(true);
    }
  });
});
