import type { StorageService } from './types';

/** Almacenamiento en memoria: respaldo cuando no hay persistencia y base del mock. */
export function createMemoryStorage(
  initial: Readonly<Record<string, string>> = {},
): StorageService {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    available: true,
    get: (key) => Promise.resolve(data.get(key) ?? null),
    set: (key, value) => {
      data.set(key, value);
      return Promise.resolve();
    },
    remove: (key) => {
      data.delete(key);
      return Promise.resolve();
    },
    keys: () => Promise.resolve([...data.keys()]),
  };
}
