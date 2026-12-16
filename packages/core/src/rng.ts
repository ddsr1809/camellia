/**
 * Generador de números pseudoaleatorios con semilla (xoshiro128**, sembrado con splitmix32).
 *
 * Es determinista en cualquier plataforma: la misma semilla produce la misma secuencia en el
 * cliente, el servidor y las pruebas. Nunca se usa `Math.random()` dentro de `core`.
 */

/** Estado interno del generador: cuatro enteros de 32 bits sin signo. */
export type RngState = readonly [number, number, number, number];

export interface Rng {
  /** Número en [0, 1). */
  next(): number;
  /** Entero de 32 bits sin signo. */
  nextUint32(): number;
  /** Entero en [0, maxExclusive). */
  int(maxExclusive: number): number;
  /** Entero en [min, max] (ambos incluidos). */
  range(min: number, max: number): number;
  /** Elemento al azar de una lista no vacía. */
  pick<T>(items: readonly T[]): T;
  /** Copia barajada de la lista (Fisher-Yates). */
  shuffle<T>(items: readonly T[]): T[];
  /** Estado actual, para guardarlo y continuar después con `createRngFromState`. */
  getState(): RngState;
}

const UINT32 = 0x1_0000_0000;

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** Avanza splitmix32 y devuelve [valor, nuevo estado]. */
function splitmix32(state: number): [number, number] {
  const next = (state + 0x9e3779b9) | 0;
  let z = next;
  z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
  z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
  z ^= z >>> 15;
  return [z >>> 0, next];
}

/** Normaliza cualquier número a un entero de 32 bits sin signo. */
export function toSeed(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Semilla no válida: ${value}`);
  }
  // Las semillas fuera de 32 bits se pliegan para no perder la parte alta.
  const truncated = Math.trunc(value);
  const high = Math.floor(truncated / UINT32);
  return (truncated ^ Math.imul(high, 0x9e3779b1)) >>> 0;
}

/** Crea un generador a partir de una semilla entera. */
export function createRng(seed: number): Rng {
  let sm = toSeed(seed);
  const draw = (): number => {
    const [value, next] = splitmix32(sm);
    sm = next;
    return value;
  };
  const state: [number, number, number, number] = [draw(), draw(), draw(), draw()];
  // xoshiro no admite el estado todo a cero.
  if ((state[0] | state[1] | state[2] | state[3]) === 0) state[0] = 1;
  return createRngFromState(state);
}

/** Reconstruye un generador desde un estado guardado con `getState()`. */
export function createRngFromState(initial: RngState): Rng {
  let [s0, s1, s2, s3] = initial.map((v) => v >>> 0) as [number, number, number, number];
  if ((s0 | s1 | s2 | s3) === 0) {
    throw new RangeError('El estado del RNG no puede ser todo cero');
  }

  const nextUint32 = (): number => {
    const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 = (s2 ^ s0) >>> 0;
    s3 = (s3 ^ s1) >>> 0;
    s1 = (s1 ^ s2) >>> 0;
    s0 = (s0 ^ s3) >>> 0;
    s2 = (s2 ^ t) >>> 0;
    s3 = rotl(s3, 11);
    return result;
  };

  const next = (): number => nextUint32() / UINT32;

  const int = (maxExclusive: number): number => {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new RangeError(`int() necesita un entero positivo, recibió ${maxExclusive}`);
    }
    return Math.floor(next() * maxExclusive);
  };

  return {
    next,
    nextUint32,
    int,
    range: (min, max) => {
      if (max < min) throw new RangeError(`range(${min}, ${max}): max < min`);
      return min + int(max - min + 1);
    },
    pick: <T>(items: readonly T[]): T => {
      if (items.length === 0) throw new RangeError('pick() sobre una lista vacía');
      return items[int(items.length)] as T;
    },
    shuffle: <T>(items: readonly T[]): T[] => {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(i + 1);
        const tmp = out[i] as T;
        out[i] = out[j] as T;
        out[j] = tmp;
      }
      return out;
    },
    getState: () => [s0, s1, s2, s3],
  };
}

/**
 * Hash de 32 bits de un texto (FNV-1a con mezcla final de murmur3). Sirve para derivar semillas
 * legibles, por ejemplo `hashString('daily-2027-01-15')`.
 */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Deriva una semilla estable a partir de varias partes, p. ej. `deriveSeed('level', 'normal', 12, 1)`.
 * Las partes se separan con un carácter que no aparece en números para evitar colisiones como
 * `('1', '23')` frente a `('12', '3')`.
 */
export function deriveSeed(...parts: readonly (string | number)[]): number {
  return hashString(parts.map((p) => String(p)).join('\u001f'));
}

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Semilla del reto diario (GDD §8.1): `hash("daily-" + AAAA-MM-DD)` con la fecha local. */
export function dailySeed(isoDate: string): number {
  if (!ISO_DATE.test(isoDate)) {
    throw new RangeError(`Fecha no válida para el reto diario: "${isoDate}" (formato AAAA-MM-DD)`);
  }
  return hashString(`daily-${isoDate}`);
}
