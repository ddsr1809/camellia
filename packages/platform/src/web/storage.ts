import { createMemoryStorage } from '../memory-storage';
import type { StorageService } from '../types';

/**
 * `localStorage` con un prefijo de espacio de nombres. Si no está disponible (modo privado,
 * cuota llena, iframe sin permisos) usa memoria y lo avisa una vez por consola.
 */
export function createWebStorage(namespace = 'mahjong:'): StorageService {
  let ls: Storage;
  try {
    ls = window.localStorage;
    const probe = `${namespace}__probe__`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
  } catch {
    console.warn('[platform/web] localStorage no disponible: el progreso no se conservará.');
    return { ...createMemoryStorage(), available: false };
  }

  return {
    available: true,
    get: (key) => Promise.resolve(ls.getItem(namespace + key)),
    set: (key, value) => {
      try {
        ls.setItem(namespace + key, value);
        return Promise.resolve();
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
    },
    remove: (key) => {
      ls.removeItem(namespace + key);
      return Promise.resolve();
    },
    keys: () => {
      const result: string[] = [];
      for (let i = 0; i < ls.length; i++) {
        const key = ls.key(i);
        if (key?.startsWith(namespace)) result.push(key.slice(namespace.length));
      }
      return Promise.resolve(result);
    },
  };
}
