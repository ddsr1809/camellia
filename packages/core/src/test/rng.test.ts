import { describe, expect, it } from 'vitest';
import { createRng, createRngFromState, dailySeed, deriveSeed, hashString, toSeed } from '../rng';

const take = (seed: number, n: number): number[] => {
  const rng = createRng(seed);
  return Array.from({ length: n }, () => rng.nextUint32());
};

describe('RNG con semilla', () => {
  it('es determinista y depende de la semilla', () => {
    expect(take(42, 20)).toEqual(take(42, 20));
    expect(take(42, 20)).not.toEqual(take(43, 20));
  });

  it('respeta los rangos', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const x = rng.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      const n = rng.int(6);
      expect(Number.isInteger(n) && n >= 0 && n < 6).toBe(true);
      const r = rng.range(-2, 2);
      expect(r >= -2 && r <= 2).toBe(true);
    }
    expect(() => rng.int(0)).toThrow(RangeError);
    expect(() => rng.pick([])).toThrow(RangeError);
  });

  it('baraja sin perder elementos ni tocar la lista original', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = createRng(1).shuffle(items);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('se puede guardar el estado y continuar', () => {
    const a = createRng(99);
    a.next();
    a.next();
    const b = createRngFromState(a.getState());
    expect(Array.from({ length: 10 }, () => b.nextUint32())).toEqual(
      Array.from({ length: 10 }, () => a.nextUint32()),
    );
    expect(() => createRngFromState([0, 0, 0, 0])).toThrow(RangeError);
  });

  it('normaliza semillas grandes, negativas o decimales', () => {
    for (const s of [0, -1, 2 ** 40 + 5, 3.7, Number.MAX_SAFE_INTEGER]) {
      const seed = toSeed(s);
      expect(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32).toBe(true);
    }
    expect(toSeed(2 ** 40)).not.toBe(toSeed(0));
    expect(() => toSeed(Number.NaN)).toThrow(RangeError);
  });
});

describe('hashes y semillas derivadas', () => {
  it('son estables y separan las partes', () => {
    expect(hashString('daily-2027-01-15')).toBe(hashString('daily-2027-01-15'));
    expect(hashString('a')).not.toBe(hashString('b'));
    expect(deriveSeed('level', 1, 23)).not.toBe(deriveSeed('level', 12, 3));
  });

  it('la semilla diaria exige AAAA-MM-DD', () => {
    expect(dailySeed('2027-01-15')).toBe(hashString('daily-2027-01-15'));
    expect(dailySeed('2027-01-15')).not.toBe(dailySeed('2027-01-16'));
    expect(() => dailySeed('15/01/2027')).toThrow(RangeError);
    expect(() => dailySeed('2027-13-01')).toThrow(RangeError);
  });
});
