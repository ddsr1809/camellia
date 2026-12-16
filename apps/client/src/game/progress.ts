import type { StorageService } from '@mahjong/platform';

/**
 * Progreso mínimo del prototipo (Fase 3): nivel actual, ajustes de sonido y vibración y consejos
 * ya vistos. El guardado versionado completo (`SaveData` con migraciones, partida en curso y
 * estadísticas) llega en la Fase 5 y sustituirá esta clave.
 */
export interface PrototypeProgress {
  readonly level: number;
  readonly sound: boolean;
  readonly vibration: boolean;
  readonly tipsSeen: readonly string[];
}

const KEY = 'prototype.v1';

export const DEFAULT_PROGRESS: PrototypeProgress = {
  level: 1,
  sound: true,
  vibration: true,
  tipsSeen: [],
};

export async function loadProgress(storage: StorageService): Promise<PrototypeProgress> {
  try {
    const raw = await storage.get(KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const data = JSON.parse(raw) as Partial<Record<keyof PrototypeProgress, unknown>>;
    return {
      level:
        typeof data.level === 'number' && Number.isInteger(data.level) && data.level >= 1
          ? data.level
          : DEFAULT_PROGRESS.level,
      sound: typeof data.sound === 'boolean' ? data.sound : DEFAULT_PROGRESS.sound,
      vibration: typeof data.vibration === 'boolean' ? data.vibration : DEFAULT_PROGRESS.vibration,
      tipsSeen: Array.isArray(data.tipsSeen)
        ? data.tipsSeen.filter((tip): tip is string => typeof tip === 'string')
        : [],
    };
  } catch (error) {
    console.warn('[progreso] no se pudo leer; se empieza de cero', error);
    return DEFAULT_PROGRESS;
  }
}

export async function saveProgress(
  storage: StorageService,
  progress: PrototypeProgress,
): Promise<void> {
  try {
    await storage.set(KEY, JSON.stringify(progress));
  } catch (error) {
    console.warn('[progreso] no se pudo guardar', error);
  }
}
