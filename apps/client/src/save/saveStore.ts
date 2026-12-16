import { GAME_MODES, type GameMode } from '@mahjong/core';
import type { StorageService } from '@mahjong/platform';
import type { GameSlot, SavedGame } from '../game/session';
import {
  createSaveData,
  type LegacyPrototypeProgress,
  migrateLegacyProgress,
  parseSavedGame,
  parseSaveData,
  type SaveData,
} from './saveData';

/**
 * Guardado en el almacenamiento de la plataforma (GDD §10, pilar "nunca perder progreso").
 *
 * Claves (con el prefijo de la plataforma, p. ej. `mahjong:` en la web):
 * - `save`: `SaveData` (ajustes, progreso, estadísticas). Se escribe al cambiar algo de eso.
 * - `save.prev`: la versión anterior de `save` que se leyó bien. Si `save` aparece dañado, se
 *   recupera de aquí.
 * - `game.<modo>`: la partida en curso de cada modo. Se escribe en cada par, ayuda, pausa y al ir
 *   a segundo plano; pesa poco (acciones de 5 caracteres + tiempos).
 * - `game.daily`: la partida en curso del reto diario (una sola, de cualquier fecha).
 * - `prototype.v1`: progreso de las fases 3 y 4. Se migra una vez y se borra.
 *
 * Las escrituras van en cola, en orden; un fallo se avisa por consola y no rompe el juego.
 */

export const SAVE_KEY = 'save';
export const BACKUP_KEY = 'save.prev';
export const LEGACY_KEY = 'prototype.v1';
export const GAME_FORMAT_VERSION = 1;

/** Huecos de partida a medias: uno por modo y otro para el reto diario. */
export const GAME_SLOTS: readonly GameSlot[] = [...GAME_MODES, 'daily'];

export function gameKey(slot: GameSlot): string {
  return `game.${slot}`;
}

export function slotOf(game: Pick<SavedGame, 'mode' | 'daily'>): GameSlot {
  return game.daily === undefined ? game.mode : 'daily';
}

export interface SaveStore {
  /** Datos actuales (se reemplazan, nunca se mutan). */
  readonly data: SaveData;
  /** No había nada guardado: primera vez que se abre el juego. */
  readonly firstRun: boolean;
  /** Aplica un cambio y lo guarda. */
  update(change: (data: SaveData) => SaveData): Promise<void>;
  loadGame(slot: GameSlot): Promise<SavedGame | null>;
  saveGame(game: SavedGame): Promise<void>;
  clearGame(slot: GameSlot): Promise<void>;
  /** Partidas en curso guardadas por modo (nivel), para el menú. */
  savedLevels(): Readonly<Partial<Record<GameMode, number>>>;
  /** Fecha del reto diario a medias guardado, o `null`. */
  savedDaily(): string | null;
  /** Espera a que terminen las escrituras pendientes. */
  flush(): Promise<void>;
}

export async function openSaveStore(
  storage: StorageService,
  clock: () => Date = () => new Date(),
): Promise<SaveStore> {
  const nowIso = (): string => clock().toISOString();
  let firstRun = false;
  let lastGoodRaw: string | null = null;
  let data: SaveData;

  const current = await readJson(storage, SAVE_KEY);
  const parsed = current.value === undefined ? null : parseSaveData(current.value, nowIso());
  if (parsed) {
    data = parsed;
    lastGoodRaw = current.raw;
  } else {
    const backup = await readJson(storage, BACKUP_KEY);
    const restored = backup.value === undefined ? null : parseSaveData(backup.value, nowIso());
    if (restored) {
      console.warn('[guardado] datos dañados: se recupera la copia anterior');
      data = restored;
      lastGoodRaw = backup.raw;
    } else {
      const legacy = await readJson(storage, LEGACY_KEY);
      if (isObject(legacy.value)) {
        data = migrateLegacyProgress(legacy.value as LegacyPrototypeProgress, nowIso());
      } else {
        data = createSaveData(nowIso());
        // Primera vez solo si no hay nada de nada (un `save` ilegible no cuenta como nuevo).
        firstRun = current.raw === null;
      }
    }
  }

  const games: Partial<Record<GameSlot, SavedGame>> = {};
  for (const slot of GAME_SLOTS) {
    const stored = await readJson(storage, gameKey(slot));
    const payload = isObject(stored.value) ? (stored.value as { game?: unknown }) : null;
    const game = payload ? parseSavedGame(payload.game, slot) : null;
    if (game) games[slot] = game;
  }

  let queue: Promise<void> = Promise.resolve();
  const enqueue = (task: () => Promise<void>): Promise<void> => {
    queue = queue.then(task).catch((error: unknown) => {
      console.warn('[guardado] no se pudo escribir', error);
    });
    return queue;
  };

  const writeSave = (): Promise<void> => {
    const raw = JSON.stringify(data);
    return enqueue(async () => {
      if (lastGoodRaw !== null && lastGoodRaw !== raw) await storage.set(BACKUP_KEY, lastGoodRaw);
      await storage.set(SAVE_KEY, raw);
      lastGoodRaw = raw;
      await storage.remove(LEGACY_KEY);
    });
  };

  // Deja escrito el formato actual desde el arranque si no salió de `save` (primera vez,
  // migración del prototipo o copia recuperada).
  if (!parsed) await writeSave();

  return {
    get data() {
      return data;
    },
    firstRun,
    update(change) {
      const next = change(data);
      if (next === data) return Promise.resolve();
      data = { ...next, updatedAt: nowIso() };
      return writeSave();
    },
    loadGame(slot) {
      return Promise.resolve(games[slot] ?? null);
    },
    saveGame(game) {
      const slot = slotOf(game);
      games[slot] = game;
      const raw = JSON.stringify({ version: GAME_FORMAT_VERSION, savedAt: nowIso(), game });
      return enqueue(() => storage.set(gameKey(slot), raw));
    },
    clearGame(slot) {
      if (!games[slot]) return queue;
      delete games[slot];
      return enqueue(() => storage.remove(gameKey(slot)));
    },
    savedLevels() {
      const levels: Partial<Record<GameMode, number>> = {};
      for (const mode of GAME_MODES) {
        const game = games[mode];
        if (game) levels[mode] = game.level;
      }
      return levels;
    },
    savedDaily() {
      return games.daily?.daily ?? null;
    },
    flush() {
      return queue;
    },
  };
}

async function readJson(
  storage: StorageService,
  key: string,
): Promise<{ readonly raw: string | null; readonly value: unknown }> {
  let raw: string | null = null;
  try {
    raw = await storage.get(key);
    if (raw === null) return { raw, value: undefined };
    return { raw, value: JSON.parse(raw) as unknown };
  } catch (error) {
    console.warn(`[guardado] no se pudo leer "${key}"`, error);
    return { raw, value: undefined };
  }
}

function isObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
