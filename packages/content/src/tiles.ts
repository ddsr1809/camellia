/**
 * Catálogo del set clásico (plan maestro §6.2): qué diseño corresponde a cada `TileKind` (0–41)
 * del núcleo. Es la fuente única del orden de los tipos: el arte (`tile_*`), los placeholders de
 * la Fase 3 y la selección de tipos por nivel salen de aquí.
 */

export type TileFamily = 'dots' | 'bamboo' | 'characters' | 'wind' | 'dragon' | 'flower' | 'season';

export interface TileDesign {
  /** Índice del tipo en el núcleo (`TileKind`). */
  readonly kind: number;
  readonly family: TileFamily;
  /** Número dentro de la familia: 1–9 en los palos, 1–4 en vientos, flores y estaciones, 1–3 en dragones. */
  readonly rank: number;
  /** Nombre del asset (`docs/ASSET_LICENSES.md`, plan §6.10), p. ej. `tile_dots_03`. */
  readonly asset: string;
}

const SUITS: readonly { family: TileFamily; asset: string }[] = [
  { family: 'dots', asset: 'dots' },
  { family: 'bamboo', asset: 'bamboo' },
  { family: 'characters', asset: 'char' },
];

const HONORS: readonly { family: TileFamily; names: readonly string[] }[] = [
  { family: 'wind', names: ['east', 'south', 'west', 'north'] },
  { family: 'dragon', names: ['red', 'green', 'white'] },
  { family: 'flower', names: ['plum', 'orchid', 'chrysanthemum', 'bamboo'] },
  { family: 'season', names: ['spring', 'summer', 'autumn', 'winter'] },
];

function buildClassicSet(): TileDesign[] {
  const out: TileDesign[] = [];
  for (const suit of SUITS) {
    for (let rank = 1; rank <= 9; rank++) {
      out.push({
        kind: out.length,
        family: suit.family,
        rank,
        asset: `tile_${suit.asset}_${String(rank).padStart(2, '0')}`,
      });
    }
  }
  for (const honor of HONORS) {
    honor.names.forEach((name, i) => {
      out.push({
        kind: out.length,
        family: honor.family,
        rank: i + 1,
        asset: `tile_${honor.family}_${name}`,
      });
    });
  }
  return out;
}

/** Los 42 diseños del set clásico, en orden de `kind`. */
export const CLASSIC_TILES: readonly TileDesign[] = buildClassicSet();

/** Diseño de un tipo; `undefined` si el tipo no existe en el set clásico. */
export function tileDesign(kind: number): TileDesign | undefined {
  return CLASSIC_TILES[kind];
}

/**
 * Pares de diseños que se confunden con facilidad (guía de estilo §5). No deben coincidir en un
 * mismo tablero hasta el nivel ~50 (GDD §6).
 */
export const CONFUSABLE_PAIRS: readonly (readonly [number, number])[] = [
  [5, 8], // círculos 6 / 9
  [6, 7], // círculos 7 / 8
  [15, 16], // bambúes 7 / 8
  [23, 26], // caracteres 6 / 9
  [24, 25], // caracteres 7 / 8
  [29, 30], // vientos Oeste / Norte
];

/**
 * Tipos permitidos para los primeros niveles: el set completo sin el segundo diseño de cada par
 * confuso, así nunca aparecen juntos (GDD §6). Sirve como `kindPool` del generador.
 */
export const EARLY_KIND_POOL: readonly number[] = CLASSIC_TILES.map((t) => t.kind).filter(
  (kind) => !CONFUSABLE_PAIRS.some(([, second]) => second === kind),
);
