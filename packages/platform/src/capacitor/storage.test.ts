import { describe, expect, it } from 'vitest';
import { createMemoryStorage } from '../memory-storage';
import {
  hideInternalKeys,
  type LegacyStorage,
  migrateLegacyStorage,
  MIGRATION_KEY,
} from './storage';

function legacyFrom(entries: Record<string, string>): LegacyStorage {
  const keys = Object.keys(entries);
  return {
    length: keys.length,
    key: (i) => keys[i] ?? null,
    getItem: (key) => entries[key] ?? null,
  };
}

const NOW = () => new Date('2026-12-17T10:00:00Z');

describe('migrateLegacyStorage', () => {
  it('copia las claves del espacio de nombres una sola vez', async () => {
    const target = createMemoryStorage();
    const legacy = legacyFrom({
      'mahjong:save': '{"version":3}',
      'mahjong:game.relaxed': '{"game":1}',
      'camellia.language': 'es',
      'otra:clave': 'x',
    });

    expect(await migrateLegacyStorage(target, legacy, 'mahjong:', NOW)).toBe(2);
    expect(await target.get('save')).toBe('{"version":3}');
    expect(await target.get('game.relaxed')).toBe('{"game":1}');
    expect(await target.get('camellia.language')).toBeNull();
    expect(await target.get(MIGRATION_KEY)).toBe('2026-12-17T10:00:00.000Z');

    // Segunda vez: ya migrado, no vuelve a copiar aunque el original cambie.
    const changed = legacyFrom({ 'mahjong:save': '{"version":1}' });
    expect(await migrateLegacyStorage(target, changed, 'mahjong:', NOW)).toBe(0);
    expect(await target.get('save')).toBe('{"version":3}');
  });

  it('no pisa datos nativos que ya existen', async () => {
    const target = createMemoryStorage({ save: 'nativo' });
    const legacy = legacyFrom({ 'mahjong:save': 'web', 'mahjong:save.prev': 'web-prev' });
    expect(await migrateLegacyStorage(target, legacy, 'mahjong:', NOW)).toBe(1);
    expect(await target.get('save')).toBe('nativo');
    expect(await target.get('save.prev')).toBe('web-prev');
  });

  it('marca la migración aunque no haya localStorage', async () => {
    const target = createMemoryStorage();
    expect(await migrateLegacyStorage(target, null, 'mahjong:', NOW)).toBe(0);
    expect(await target.get(MIGRATION_KEY)).not.toBeNull();
  });
});

describe('hideInternalKeys', () => {
  it('oculta la marca de migración', async () => {
    const inner = createMemoryStorage({ [MIGRATION_KEY]: 'x', save: '{}' });
    const visible = hideInternalKeys(inner);
    expect(await visible.keys()).toEqual(['save']);
    expect(await visible.get(MIGRATION_KEY)).toBeNull();
    await visible.remove(MIGRATION_KEY);
    expect(await inner.get(MIGRATION_KEY)).toBe('x');
  });
});
