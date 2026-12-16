import { createMemoryStorage } from '@mahjong/platform';
import { describe, expect, it, vi } from 'vitest';
import { GameSession } from '../game/session';
import { ACHIEVEMENT_REWARDS } from '@mahjong/content';
import {
  achievementValues,
  COINS,
  dailyStreaksOf,
  type GameSummary,
  markTutorial,
  modeSummary,
  monthProgress,
  recordGame,
  rewardsBetween,
  unlockAchievements,
  unlockLevel,
} from './records';
import {
  createSaveData,
  DEFAULT_SETTINGS,
  migrateLegacyProgress,
  parseSavedGame,
  parseSaveData,
  SAVE_VERSION,
} from './saveData';
import { BACKUP_KEY, gameKey, LEGACY_KEY, openSaveStore, SAVE_KEY } from './saveStore';

const NOW = '2026-12-16T10:00:00.000Z';
const TODAY = '2026-12-16';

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
    today: TODAY,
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
    expect(data.settings).toMatchObject({ sound: true, vibration: false, mode: 'normal' });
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
    // Un nivel no vale como reto diario ni al revés.
    expect(parseSavedGame(saved, 'daily')).toBeNull();
    const daily = new GameSession({ daily: TODAY }).snapshot();
    expect(parseSavedGame(JSON.parse(JSON.stringify(daily)), 'daily')).toEqual(daily);
    expect(parseSavedGame(daily, 'normal')).toBeNull();
    expect(parseSavedGame({ ...daily, daily: '2026-02-30' }, 'daily')).toBeNull();
  });

  it('migra los datos v1 de la Fase 5 a la versión actual sin perder nada', () => {
    const v1 = {
      version: 1,
      settings: { sound: false, vibration: true, mode: 'expert' },
      tutorial: ['tap'],
      progress: {
        normal: { unlocked: 6, levels: { '5': { stars: 2, score: 9, timeMs: 1, wins: 1 } } },
      },
      stats: { pairs: 40, byMode: { normal: { games: 5, wins: 5 } } },
    };
    const data = parseSaveData(v1, NOW);
    expect(data?.version).toBe(SAVE_VERSION);
    expect(data?.settings).toEqual({
      ...DEFAULT_SETTINGS,
      sound: false,
      vibration: true,
      mode: 'expert',
    });
    expect(data?.progress.normal.unlocked).toBe(6);
    expect(data?.stats.pairs).toBe(40);
    expect(data?.stats.daily).toEqual(createSaveData(NOW).stats.daily);
    expect(data?.daily).toEqual({});
    expect(data?.trophies).toEqual({});
    expect(data?.achievements).toEqual({});
    expect(data?.wallet).toEqual({ coins: 0, earned: 0, comboBonusOn: null });
  });

  it('migra los ajustes v2 de la Fase 6 a v3 con los valores por defecto nuevos', () => {
    const data = parseSaveData(
      {
        version: 2,
        settings: { sound: false, vibration: false, mode: 'relaxed', dailyReminder: true },
      },
      NOW,
    );
    expect(data?.settings).toEqual({
      ...DEFAULT_SETTINGS,
      sound: false,
      vibration: false,
      mode: 'relaxed',
      dailyReminder: true,
    });
  });

  it('sanea los ajustes de la Fase 7 (audio, idioma, tema, fichas y accesibilidad)', () => {
    const data = parseSaveData(
      {
        version: 3,
        settings: {
          soundVolume: 140,
          musicVolume: 33.4,
          music: false,
          language: 'pt-BR',
          theme: 'volcán',
          tileSet: 'contrast',
          cornerNumbers: false,
          tileSize: 'max',
          textSize: 'enorme',
          motion: 'reduced',
        },
      },
      NOW,
    );
    expect(data?.settings).toMatchObject({
      soundVolume: 100,
      musicVolume: 33,
      music: false,
      language: 'pt-BR',
      theme: DEFAULT_SETTINGS.theme,
      tileSet: 'contrast',
      cornerNumbers: false,
      tileSize: 'max',
      textSize: DEFAULT_SETTINGS.textSize,
      motion: 'reduced',
    });
  });

  it('sanea el reto diario, los trofeos, los logros y las monedas', () => {
    const days: Record<string, unknown> = { roto: {}, '2026-12-40': { stars: 3 } };
    for (let d = 1; d <= 12; d++) {
      days[`2026-11-${String(d).padStart(2, '0')}`] = { stars: 2, score: 5, completedOn: 'x' };
    }
    const data = parseSaveData(
      {
        version: 2,
        daily: days,
        trophies: { '2026-10': 'gold', '2026-13': 'gold', '2026-09': 'platino' },
        achievements: { first_pair: TODAY, 'MAL ID': TODAY, pairs_100: 'ayer' },
        wallet: { coins: 120, earned: 3, comboBonusOn: 'nunca' },
      },
      NOW,
    );
    expect(Object.keys(data?.daily ?? {})).toHaveLength(12);
    expect(data?.daily['2026-11-01']).toMatchObject({ wins: 1, completedOn: '2026-11-01' });
    // Los trofeos guardados se conservan y se completan con los días (12 en noviembre: bronce).
    expect(data?.trophies).toEqual({ '2026-10': 'gold', '2026-11': 'bronze' });
    expect(data?.achievements).toEqual({ first_pair: TODAY });
    expect(data?.wallet).toEqual({ coins: 120, earned: 120, comboBonusOn: null });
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
      today: TODAY,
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

  it('paga monedas por niveles nuevos, estrellas nuevas y el primer Combo Master del día', () => {
    let data = createSaveData(NOW);
    const first = { ...win(1, 2, 1000, 50_000), bestCombo: 1 };
    data = recordGame(data, first);
    const levelCoins = COINS.levelBase + 2 * COINS.perStar;
    // Primer par: también el logro `first_pair` y el primer deslizamiento.
    const achievementCoins = ACHIEVEMENT_REWARDS.bronze * 2;
    expect(data.wallet.coins).toBe(levelCoins + achievementCoins);
    const before = data.wallet.coins;
    data = recordGame(data, { ...first, result: { stars: 3, score: 1100 } });
    expect(data.wallet.coins - before).toBe(COINS.perStar);
    const beforeMaster = data.wallet.coins;
    data = recordGame(data, { ...first, bestCombo: 5 });
    data = recordGame(data, { ...first, bestCombo: 5 });
    expect(data.wallet.coins - beforeMaster).toBe(
      COINS.comboMasterOfDay + ACHIEVEMENT_REWARDS.bronze,
    );
    expect(data.wallet.comboBonusOn).toBe(TODAY);
    expect(data.wallet.earned).toBe(data.wallet.coins);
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

describe('reto diario, trofeos y logros', () => {
  const daily = (date: string, today = date, stars: 1 | 2 | 3 = 3): GameSummary => ({
    ...win(0, stars, 2000, 200_000),
    level: 0,
    daily: date,
    today,
    bestCombo: 2,
  });

  it('sella el día, paga una vez y no cuenta como nivel del modo', () => {
    const before = createSaveData(NOW);
    const after = recordGame(before, daily(TODAY));
    expect(after.daily[TODAY]).toEqual({
      stars: 3,
      score: 2000,
      timeMs: 200_000,
      wins: 1,
      completedOn: TODAY,
    });
    expect(after.stats.daily).toMatchObject({ games: 1, wins: 1, bestScore: 2000 });
    expect(after.stats.byMode.normal.games).toBe(0);
    expect(after.progress.normal.unlocked).toBe(1);
    const rewards = rewardsBetween(before, after);
    expect(rewards.stamp).toBe(TODAY);
    expect(rewards.coins).toBe(after.wallet.coins);
    expect(rewards.achievements.map((a) => a.id)).toContain('first_daily');

    // Repetirlo mejora el récord pero no vuelve a pagar ni a sellar.
    const again = recordGame(after, { ...daily(TODAY), result: { stars: 3, score: 2500 } });
    expect(again.daily[TODAY]).toMatchObject({ score: 2500, wins: 2 });
    expect(rewardsBetween(after, again)).toMatchObject({ coins: 0, stamp: null, trophy: null });
  });

  it('sube el trofeo del mes a bronce, plata y oro', () => {
    let data = createSaveData(NOW);
    const earned: string[] = [];
    for (let d = 1; d <= 31; d++) {
      const date = `2026-12-${String(d).padStart(2, '0')}`;
      const last = data;
      data = recordGame(data, daily(date, TODAY));
      const trophy = rewardsBetween(last, data).trophy;
      if (trophy) earned.push(`${d}:${trophy.tier}`);
    }
    expect(earned).toEqual(['10:bronze', '20:silver', '31:gold']);
    expect(data.trophies).toEqual({ '2026-12': 'gold' });
    expect(monthProgress(data, '2026-12')).toMatchObject({
      completed: 31,
      days: 31,
      tier: 'gold',
      next: null,
    });
    expect(data.achievements.first_gold_trophy).toBe(TODAY);
  });

  it('la racha solo cuenta los retos completados el mismo día', () => {
    let data = createSaveData(NOW);
    data = recordGame(data, daily('2026-12-14'));
    data = recordGame(data, daily('2026-12-15'));
    data = recordGame(data, daily('2026-12-13', TODAY)); // día pasado jugado hoy: no alarga
    expect(dailyStreaksOf(data, TODAY)).toEqual({ current: 2, best: 2 });
    data = recordGame(data, daily(TODAY));
    expect(dailyStreaksOf(data, TODAY)).toEqual({ current: 3, best: 3 });
    expect(data.achievements.streak_3).toBe(TODAY);
    expect(achievementValues(data, TODAY).dailies).toBe(4);
  });

  it('desbloquea logros con lo que ya había (datos de antes de la Fase 6)', () => {
    let data = createSaveData(NOW);
    for (let level = 1; level <= 10; level++) data = recordGame(data, win(level, 3, 900, 9_000));
    const v1 = { ...data, achievements: {}, wallet: createSaveData(NOW).wallet };
    const unlocked = unlockAchievements(v1, TODAY);
    expect(Object.keys(unlocked.achievements)).toEqual(
      expect.arrayContaining(['first_pair', 'pairs_100', 'levels_10', 'first_combo_master']),
    );
    expect(unlockAchievements(unlocked, TODAY)).toBe(unlocked);
    expect(unlocked.wallet.coins).toBeGreaterThan(0);
  });
});

describe('almacén del guardado', () => {
  it('la primera vez crea los datos y lo indica', async () => {
    const storage = createMemoryStorage();
    const store = await openSaveStore(storage, clock);
    expect(store.firstRun).toBe(true);
    await store.flush();
    expect(JSON.parse((await storage.get(SAVE_KEY)) ?? '{}')).toMatchObject({
      version: SAVE_VERSION,
    });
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

  it('guarda el reto diario a medias aparte del modo Normal', async () => {
    const storage = createMemoryStorage();
    const store = await openSaveStore(storage, clock);
    const daily = new GameSession({ daily: TODAY });
    const level = new GameSession(3, 'normal');
    for (const s of [daily, level]) {
      const [move] = s.level.solution;
      if (move) s.apply(move);
      await store.saveGame(s.snapshot());
    }
    const reopened = await openSaveStore(storage, clock);
    expect(reopened.savedDaily()).toBe(TODAY);
    expect(reopened.savedLevels()).toEqual({ normal: 3 });
    const saved = await reopened.loadGame('daily');
    const restored = saved ? GameSession.restore(saved) : null;
    expect(restored?.daily).toBe(TODAY);
    expect(restored?.slot).toBe('daily');
    expect(restored?.mode).toBe('normal');
    expect(restored?.actions).toHaveLength(1);
  });
});
