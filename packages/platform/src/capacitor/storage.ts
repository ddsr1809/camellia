import { Preferences } from '@capacitor/preferences';
import type { StorageService } from '../types';
import { createWebStorage } from '../web/storage';

/** Clave interna que marca la copia de `localStorage` ya hecha. No se ve desde `keys()`. */
export const MIGRATION_KEY = '__migrated_from_webview__';

/** Lo mínimo de un almacenamiento clave-valor asíncrono (Preferences o un doble de pruebas). */
export interface KeyValueBackend {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

/** Lo mínimo de `localStorage` que hace falta leer para migrar. */
export type LegacyStorage = Pick<Storage, 'length' | 'key' | 'getItem'>;

/**
 * Copia una sola vez las claves `<namespace>*` del `localStorage` del WebView (APK de las fases 3
 * a 7) a la plataforma nativa. No pisa claves que ya existan y no borra el original: queda como
 * respaldo. Devuelve cuántas claves copió.
 */
export async function migrateLegacyStorage(
  target: KeyValueBackend,
  legacy: LegacyStorage | null,
  namespace: string,
  now: () => Date = () => new Date(),
): Promise<number> {
  if ((await target.get(MIGRATION_KEY)) !== null) return 0;
  let copied = 0;
  if (legacy) {
    const existing = new Set(await target.keys());
    for (let i = 0; i < legacy.length; i++) {
      const fullKey = legacy.key(i);
      if (!fullKey?.startsWith(namespace)) continue;
      const key = fullKey.slice(namespace.length);
      const value = legacy.getItem(fullKey);
      if (key === '' || value === null || existing.has(key)) continue;
      await target.set(key, value);
      copied++;
    }
  }
  await target.set(MIGRATION_KEY, now().toISOString());
  return copied;
}

/** Envuelve un backend para que la clave interna de migración no se vea ni se pueda tocar. */
export function hideInternalKeys(backend: KeyValueBackend): KeyValueBackend {
  return {
    get: (key) => (key === MIGRATION_KEY ? Promise.resolve(null) : backend.get(key)),
    set: (key, value) => (key === MIGRATION_KEY ? Promise.resolve() : backend.set(key, value)),
    remove: (key) => (key === MIGRATION_KEY ? Promise.resolve() : backend.remove(key)),
    keys: async () => (await backend.keys()).filter((key) => key !== MIGRATION_KEY),
  };
}

export interface CapacitorStorageOptions {
  /** Grupo de Preferences (en Android, el archivo de `SharedPreferences`). */
  group?: string;
  /** Prefijo de las claves en el `localStorage` del WebView (versiones anteriores). */
  legacyNamespace?: string;
}

const preferencesBackend: KeyValueBackend = {
  get: async (key) => (await Preferences.get({ key })).value,
  set: (key, value) => Preferences.set({ key, value }),
  remove: (key) => Preferences.remove({ key }),
  keys: async () => (await Preferences.keys()).keys,
};

function legacyStorage(): LegacyStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Guardado nativo con `@capacitor/preferences` (`SharedPreferences` en Android). A diferencia del
 * `localStorage` del WebView, entra en la copia de seguridad automática de Android y el sistema no
 * lo borra para liberar espacio. Si el plugin falla al arrancar, se usa `localStorage` para no
 * perder la partida.
 */
export function createCapacitorStorage({
  group = 'CamelliaTiles',
  legacyNamespace = 'mahjong:',
}: CapacitorStorageOptions = {}): StorageService {
  const backend: Promise<KeyValueBackend> = (async () => {
    await Preferences.configure({ group });
    const copied = await migrateLegacyStorage(preferencesBackend, legacyStorage(), legacyNamespace);
    if (copied > 0) {
      console.info(`[platform/capacitor] ${copied} claves copiadas del almacenamiento del WebView`);
    }
    return hideInternalKeys(preferencesBackend);
  })().catch((error: unknown) => {
    console.warn('[platform/capacitor] Preferences no disponible: se usa localStorage', error);
    return createWebStorage(legacyNamespace);
  });

  return {
    available: true,
    get: async (key) => (await backend).get(key),
    set: async (key, value) => (await backend).set(key, value),
    remove: async (key) => (await backend).remove(key),
    keys: async () => (await backend).keys(),
  };
}
