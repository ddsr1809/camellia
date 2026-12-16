import { createMemoryStorage } from '@mahjong/platform';
import { describe, expect, it, vi } from 'vitest';
import { GameSession } from '../game/session';
import { type GameSummary, markTutorial, modeSummary, recordGame, unlockLevel } from './records';
import {
  createSaveData,
  migrateLegacyProgress,
  parseSavedGame,
  parseSaveData,
  SAVE_VERSION,
} from './saveData';
import { BACKUP_KEY, gameKey, LEGACY_KEY, openSaveStore, SAVE_KEY } from './saveStore';

const NOW = '2026-12-16T10:00:00.000Z';

/** `progress.normal.unlocked` de unos datos guardados en texto. */
function unlockedIn(raw: string | null): number {
  const data = parseSaveData(JSON.parse(raw ?? '{}') as unknown, NOW);
  return data?.progress.normal.unlocked ?? 0;
}
const clock = (): Date => new Date(NOW);

function win(level: number, stars: 1 | 2 | 3, score: number, timeMs: number): GameSummary {
  return {
    mode: 'normal',
    level,
    outcome: 'won',
    timeMs,
    pairs: 15,
    slidePairs: 3,
    hints: 1,
    shuffles: 0,
    undos: 0,
    bestCombo: 5,
    result: { stars, score },
  };
}

describe('SaveData', () => {
  it('rechaza lo que no son datos del juego y sanea campos dañados', () => {
    expect(parseSaveData(null, NOW)).toBeNull();
    expect(parseSaveData('hola', NOW)).toBeNull();
    expect(parseSaveData({ version: 0 }, NOW)).toBeNull();

    const data = parseSaveData(
      {
        version: 1,
        settings: { sound: 'sí', vibration: false, mode: 'imposible' },
        tutorial: ['tap', 'otro', 'helpers'],
        progress: {
          normal: {
            unlocked: 2,
            levels: { '7': { stars: 3, score: 900, timeMs: 40_000, wins: 2 }, x: {}, '3': {} },
          },
          relaxed: 'roto',
        },
        stats: { pairs: -4, bestCombo: 99, byMode: { expert: { games: 3, bestTimeMs: -1 } } },
      },
      NOW,
    );
    expect(data).not.toBeNull();
    if (!data) return;
    expect(data.version).toBe(SAVE_VERSION);
    expect(data.settings).toEqual({ sound: true, vibration: false, mode: 'normal' });
    expect(data.tutorial).toEqual(['tap', 'helpers']);
    // Un nivel ganado desbloquea el siguiente aunque `unlocked` diga otra cosa.
    expect(data.progress.normal.unlocked).toBe(8);
    expect(Object.keys(data.progress.normal.levels)).toEqual(['7']);
    expect(data.progress.relaxed).toEqual({ unlocked: 1, levels: {} });
    expect(data.stats.pairs).toBe(0);
    expect(data.stats.bestCombo).toBe(5);
    expect(data.stats.byMode.expert.games).toBe(3);
    expect(data.stats.byMode.expert.bestTimeMs).toBeNull();
  });

  it('migra el progreso del prototipo al modo Normal', () => {
    const data = migrateLegacyProgress(
      { level: 12, sound: false, vibration: true, tipsSeen: ['tap', 'slide'] },
      NOW,
    );
    expect(data.progress.normal.unlocked).toBe(12);
    expect(data.progress.relaxed.unlocked).toBe(1);
    expect(data.settings.sound).toBe(false);
    expect(data.tutorial).toEqual(['tap', 'slide']);
  });

  it('valida la partida en curso guardada', () => {
    const session = new GameSession(4, 'relaxed');
    const saved = session.snapshot();
    expect(parseSavedGame(JSON.parse(JSON.stringify(saved)), 'relaxed')).toEqual(saved);
    expect(parseSavedGame(saved, 'normal')).toBeNull();
    expect(parseSavedGame({ ...saved, times: ['a'] }, 'relaxed')).toBeNull();
    expect(parseSavedGame({ ...saved, seed: 'x' }, 'relaxed')).toBeNull();
  });
});

describe('progreso y estadísticas', () => {
  it('guarda el mejor resultado de cada nivel y desbloquea el siguiente', () => {
    let data = createSaveData(NOW);
    data = recordGame(data, win(1, 2, 1500, 60_000));
    data = recordGame(data, win(1, 3, 1200, 70_000));
    const record = data.progress.normal.levels['1'];
    expect(record).toEqual({ stars: 3, score: 1500, timeMs: 60_000, wins: 2 });
    expect(data.progress.normal.unlocked).toBe(2);
    expect(data.stats.byMode.normal).toMatchObject({
      games: 2,
      wins: 2,
      bestTimeMs: 60_000,
      bestScore: 1500,
    });
    expect(data.stats.pairs).toBe(30);
    expect(data.stats.comboMasters).toBe(2);
    expect(data.stats.playTimeMs).toBe(130_000);
    expect(modeSummary(data.progress.normal)).toMatchObject({
      nextLevel: 2,
      completed: 1,
      stars: 3,
      threeStars: 1,
      total: 1000,
    });
  });

  it('cuenta derrotas por tiempo y abandonos, pero no un tablero sin jugar', () => {
    let data = createSaveData(NOW);
    const won = win(3, 1, 0, 30_000);
    const base: GameSummary = {
      mode: 'expert',
      level: won.level,
      outcome: 'abandoned',
      timeMs: won.timeMs,
      pairs: won.pairs,
      slidePairs: won.slidePairs,
      hints: won.hints,
      shuffles: won.shuffles,
      undos: won.undos,
      bestCombo: won.bestCombo,
    };
    expect(recordGame(data, { ...base, outcome: 'abandoned', pairs: 0 })).toBe(data);
    data = recordGame(data, { ...base, outcome: 'abandoned' });
    data = recordGame(data, { ...base, outcome: 'timeout' });
    expect(data.stats.byMode.expert).toMatchObject({ games: 2, wins: 0, timeouts: 1 });
    expect(data.progress.expert.unlocked).toBe(1);
  });

  it('desbloquea sin ganar y recuerda el tutorial', () => {
    let data = createSaveData(NOW);
    data = unlockLevel(data, 'relaxed', 4);
    expect(data.progress.relaxed.unlocked).toBe(4);
    expect(unlockLevel(data, 'relaxed', 2)).toBe(data);
    data = markTutorial(data, 'tap');
    expect(markTutorial(data, 'tap')).toBe(data);
    expect(data.tutorial).toEqual(['tap']);
  });
});

describe('almacén del guardado', () => {
  it('la primera vez crea los datos y lo indica', async () => {
    const storage = createMemoryStorage();
    const store = await openSaveStore(storage, clock);
    expect(store.firstRun).toBe(true);
    await store.flush();
    expect(JSON.parse((await storage.get(SAVE_KEY)) ?? '{}')).toMatchObject({ version: 1 });
  });

  it('migra la clave del prototipo y la borra', async () => {
    const storage = createMemoryStorage({
      [LEGACY_KEY]: JSON.stringify({ level: 9, sound: true, vibration: false, tipsSeen: [] }),
    });
    const store = await openSaveStore(storage, clock);
    await store.flush();
    expect(store.firstRun).toBe(false);
    expect(store.data.progress.normal.unlocked).toBe(9);
    expect(await storage.get(LEGACY_KEY)).toBeNull();
  });

  it('guarda una copia anterior y la recupera si los datos se dañan', async () => {
    const storage = createMemoryStorage();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const store = await openSaveStore(storage, clock);
    await store.update((d) => recordGame(d, win(1, 3, 1000, 20_000)));
    await store.update((d) => recordGame(d, win(2, 3, 1000, 20_000)));
    expect(unlockedIn(await storage.get(BACKUP_KEY))).toBe(2);

    await storage.set(SAVE_KEY, '{roto');
    const reopened = await openSaveStore(storage, clock);
    expect(reopened.firstRun).toBe(false);
    expect(reopened.data.progress.normal.unlocked).toBe(2);
    await reopened.flush();
    // La copia recuperada se vuelve a escribir como datos actuales.
    expect(unlockedIn(await storage.get(SAVE_KEY))).toBe(2);
    warn.mockRestore();
  });

  it('guarda y retoma la partida en curso de cada modo', async () => {
    const storage = createMemoryStorage();
    const store = await openSaveStore(storage, clock);
    const session = new GameSession(5, 'expert');
    const [move] = session.level.solution;
    if (move) session.apply(move);
    await store.saveGame(session.snapshot());
    expect(store.savedLevels()).toEqual({ expert: 5 });

    const reopened = await openSaveStore(storage, clock);
    const saved = await reopened.loadGame('expert');
    expect(saved).toEqual(session.snapshot());
    expect(await reopened.loadGame('normal')).toBeNull();
    const restored = saved ? GameSession.restore(saved) : null;
    expect(restored?.actions).toHaveLength(1);

    await reopened.clearGame('expert');
    await reopened.flush();
    expect(await storage.get(gameKey('expert'))).toBeNull();
    expect(reopened.savedLevels()).toEqual({});
  });
});
