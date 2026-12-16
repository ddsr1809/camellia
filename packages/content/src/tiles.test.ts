import { describe, expect, it } from 'vitest';
import { CLASSIC_TILES, CONFUSABLE_PAIRS, EARLY_KIND_POOL, tileDesign } from './tiles';

describe('catálogo de fichas', () => {
  it('tiene los 42 diseños del set clásico en orden de kind', () => {
    expect(CLASSIC_TILES).toHaveLength(42);
    CLASSIC_TILES.forEach((design, i) => expect(design.kind).toBe(i));
  });

  it('cuenta las familias del plan §6.2', () => {
    const count = (family: string): number =>
      CLASSIC_TILES.filter((t) => t.family === family).length;
    expect(count('dots')).toBe(9);
    expect(count('bamboo')).toBe(9);
    expect(count('characters')).toBe(9);
    expect(count('wind')).toBe(4);
    expect(count('dragon')).toBe(3);
    expect(count('flower')).toBe(4);
    expect(count('season')).toBe(4);
  });

  it('usa nombres de asset únicos con el prefijo tile_ en snake_case', () => {
    const names = CLASSIC_TILES.map((t) => t.asset);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^tile_[a-z0-9]+(?:_[a-z0-9]+)*$/);
    expect(tileDesign(0)?.asset).toBe('tile_dots_01');
    expect(tileDesign(41)?.asset).toBe('tile_season_winter');
    expect(tileDesign(42)).toBeUndefined();
  });

  it('los pares confusos son de la misma familia', () => {
    for (const [a, b] of CONFUSABLE_PAIRS) {
      expect(tileDesign(a)?.family).toBe(tileDesign(b)?.family);
    }
  });

  it('el pool de los primeros niveles nunca contiene los dos diseños de un par confuso', () => {
    const pool = new Set(EARLY_KIND_POOL);
    for (const [a, b] of CONFUSABLE_PAIRS) {
      expect(pool.has(a) && pool.has(b)).toBe(false);
    }
    expect(EARLY_KIND_POOL.length).toBe(42 - CONFUSABLE_PAIRS.length);
  });
});
