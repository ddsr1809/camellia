/**
 * Generador de niveles resolvibles (GDD §9).
 *
 * Construye el tablero **en orden inverso**: parte del tablero vacío y va colocando pares, de modo
 * que cada par colocado sea exactamente el movimiento que lo quita en la partida hacia delante.
 * Así cada nivel nace con una solución conocida (`level.solution`), que además se reproduce al
 * final para comprobarla.
 *
 * Para no quedarse atascado al llenar el tablero, mantiene un **certificado**: un emparejamiento
 * de celdas vacías contiguas con tamaño suficiente para los pares que faltan. Colocar un par
 * contiguo siempre es válido, así que mientras el certificado exista la construcción termina.
 */
import { boardFromKinds, isValidKind, MAX_BOARD_SIDE } from './board';
import {
  applyGridMove,
  countDistinctPairs,
  DIR_COL,
  DIR_ROW,
  DIRECTIONS,
  EMPTY,
  firstTileFrom,
  type Grid,
  type GridMove,
  isFreeLine,
  kindAt,
  resolveSlide,
} from './grid';
import { createRng, type Rng } from './rng';
import { toPublicMove } from './rules';
import { solve } from './solver';
import type { Board, Move, TileKind } from './types';

/**
 * Versión del generador. Si un cambio hace que la misma semilla y los mismos parámetros produzcan
 * otro tablero, hay que subirla (los niveles guardados conservan su estado; GDD §9).
 */
export const GENERATOR_VERSION = 1;

/** Número de diseños del set clásico (GDD / guía de estilo). */
export const CLASSIC_KIND_COUNT = 42;

export interface GeneratorParams {
  /** Filas del tablero (2–16). */
  readonly rows: number;
  /** Columnas del tablero (2–16). */
  readonly cols: number;
  /**
   * Tipos de ficha distintos que se quieren usar. Si el tablero tiene menos pares que tipos, se
   * usan tantos tipos como pares.
   */
  readonly kinds: number;
  /** Fracción de celdas con ficha al empezar, (0, 1]. Por defecto 1 (tablero lleno). */
  readonly density?: number;
  /**
   * Dificultad en [0, 1]. Sube la distancia entre parejas, evita parejas "regaladas" y usa más
   * deslizamientos en la solución. Por defecto 0.5.
   */
  readonly difficulty?: number;
  /** Probabilidad de intentar un paso de deslizamiento en cada par. Por defecto según dificultad. */
  readonly slideRatio?: number;
  /** Tipos permitidos (p. ej. para evitar diseños parecidos al principio). Por defecto 0–41. */
  readonly kindPool?: readonly TileKind[];
}

/** Parámetros con los valores por defecto ya aplicados y validados. */
export interface ResolvedGeneratorParams {
  readonly rows: number;
  readonly cols: number;
  readonly kinds: number;
  readonly density: number;
  readonly difficulty: number;
  readonly slideRatio: number;
  readonly kindPool: readonly TileKind[];
  /** Fichas iniciales (par). */
  readonly tiles: number;
}

export interface LevelMetrics {
  /** Pares del tablero inicial. */
  readonly pairs: number;
  /** Tipos de ficha distintos usados. */
  readonly kinds: number;
  /** Densidad real (fichas / celdas). */
  readonly density: number;
  /** Holgura: media de pares distintos disponibles en cada paso de la solución (GDD §6). */
  readonly slack: number;
  /** Menor número de pares disponibles en algún paso de la solución. */
  readonly minSlack: number;
  /** Pasos de la solución de referencia que son deslizamientos. */
  readonly slideSteps: number;
}

export interface Level {
  readonly seed: number;
  readonly generatorVersion: number;
  readonly params: ResolvedGeneratorParams;
  readonly board: Board;
  /** Tipos usados en el nivel. */
  readonly kinds: readonly TileKind[];
  /** Una solución completa (hay muchas más). */
  readonly solution: readonly Move[];
  readonly metrics: LevelMetrics;
}

export interface GenerateOptions {
  /**
   * Además de reproducir la solución de referencia, confirma con el solver que el tablero se
   * resuelve. Es redundante y más lento; lo usa la validación masiva.
   */
  readonly verifyWithSolver?: boolean;
  readonly solverMaxNodes?: number;
}

const TAP_ATTEMPTS = 8;
const SLIDE_ATTEMPTS = 6;
const MAX_TAIL = 3;

function assertUnit(name: string, value: number, allowZero: boolean): void {
  if (!Number.isFinite(value) || value > 1 || value < 0 || (!allowZero && value === 0)) {
    throw new RangeError(`${name} debe estar en ${allowZero ? '[0' : '(0'}, 1], recibió ${value}`);
  }
}

/** Aplica valores por defecto y valida los parámetros. Lanza `RangeError` si no son válidos. */
export function resolveGeneratorParams(params: GeneratorParams): ResolvedGeneratorParams {
  const { rows, cols } = params;
  for (const [name, value] of [
    ['rows', rows],
    ['cols', cols],
  ] as const) {
    if (!Number.isInteger(value) || value < 2 || value > MAX_BOARD_SIDE) {
      throw new RangeError(
        `${name} debe ser un entero entre 2 y ${MAX_BOARD_SIDE}, recibió ${value}`,
      );
    }
  }
  const density = params.density ?? 1;
  assertUnit('density', density, false);
  const difficulty = params.difficulty ?? 0.5;
  assertUnit('difficulty', difficulty, true);
  const slideRatio = params.slideRatio ?? 0.15 + 0.35 * difficulty;
  assertUnit('slideRatio', slideRatio, true);

  const kindPool = params.kindPool ?? Array.from({ length: CLASSIC_KIND_COUNT }, (_, i) => i);
  if (kindPool.length === 0 || new Set(kindPool).size !== kindPool.length) {
    throw new RangeError('kindPool debe tener tipos sin repetir');
  }
  for (const kind of kindPool) {
    if (!isValidKind(kind)) throw new RangeError(`Tipo de ficha no válido en kindPool: ${kind}`);
  }
  if (!Number.isInteger(params.kinds) || params.kinds < 1) {
    throw new RangeError(`kinds debe ser un entero ≥ 1, recibió ${params.kinds}`);
  }

  const cells = rows * cols;
  const tiles = Math.max(2, Math.floor(Math.round(density * cells) / 2) * 2);
  const pairs = tiles / 2;
  return {
    rows,
    cols,
    kinds: Math.min(params.kinds, pairs, kindPool.length),
    density,
    difficulty,
    slideRatio,
    kindPool: kindPool.slice(),
    tiles,
  };
}

/** Emparejamiento inicial de un tablero vacío: fichas de dominó por filas. */
function initialMatching(rows: number, cols: number): [number, number][] {
  const out: [number, number][] = [];
  const evenCols = cols - (cols % 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < evenCols; c += 2) out.push([r * cols + c, r * cols + c + 1]);
  }
  if (cols % 2 === 1) {
    const c = cols - 1;
    for (let r = 0; r + 1 < rows; r += 2) out.push([r * cols + c, (r + 1) * cols + c]);
  }
  return out;
}

/**
 * Emparejamiento voraz de celdas vacías contiguas: empieza por las celdas con menos vecinas
 * libres, que es lo que mejor funciona en cuadrículas.
 */
function greedyMatching(rows: number, cols: number, cells: Int8Array): [number, number][] {
  const n = cells.length;
  const free = new Uint8Array(n);
  for (let i = 0; i < n; i++) free[i] = cells[i] === EMPTY ? 1 : 0;
  const neighbors = (i: number): number[] => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const out: number[] = [];
    if (c > 0 && free[i - 1]) out.push(i - 1);
    if (c + 1 < cols && free[i + 1]) out.push(i + 1);
    if (r > 0 && free[i - cols]) out.push(i - cols);
    if (r + 1 < rows && free[i + cols]) out.push(i + cols);
    return out;
  };
  const result: [number, number][] = [];
  for (;;) {
    let best = -1;
    let bestDegree = Infinity;
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue;
      const degree = neighbors(i).length;
      if (degree > 0 && degree < bestDegree) {
        best = i;
        bestDegree = degree;
        if (degree === 1) break;
      }
    }
    if (best < 0) return result;
    let mate = -1;
    let mateDegree = Infinity;
    for (const j of neighbors(best)) {
      const degree = neighbors(j).length;
      if (degree < mateDegree) {
        mate = j;
        mateDegree = degree;
      }
    }
    free[best] = 0;
    free[mate] = 0;
    result.push([best, mate]);
  }
}

/** Mantiene el certificado tras un cambio: lo reutiliza si basta y, si no, lo recalcula. */
function updateCertificate(
  certificate: readonly [number, number][],
  rows: number,
  cols: number,
  cells: Int8Array,
  needed: number,
): [number, number][] | null {
  const kept = certificate.filter(([a, b]) => cells[a] === EMPTY && cells[b] === EMPTY);
  if (kept.length >= needed) return kept;
  const fresh = greedyMatching(rows, cols, cells);
  return fresh.length >= needed ? fresh : null;
}

/** Fichas de tipo `kind` que se ven desde la celda `index` en las 4 direcciones. */
function visibleOfKind(g: Grid, index: number, kind: number): number {
  const row = Math.floor(index / g.cols);
  const col = index % g.cols;
  let n = 0;
  for (const d of DIRECTIONS) {
    const j = firstTileFrom(g, row, col, DIR_ROW[d], DIR_COL[d]);
    if (j >= 0 && kindAt(g, j) === kind) n++;
  }
  return n;
}

function emptyCells(cells: Int8Array): number[] {
  const out: number[] = [];
  cells.forEach((v, i) => {
    if (v === EMPTY) out.push(i);
  });
  return out;
}

function sameCells(a: Int8Array, b: Int8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Estado mutable de una construcción. */
interface Build {
  readonly rng: Rng;
  readonly p: ResolvedGeneratorParams;
  cells: Int8Array;
  certificate: [number, number][];
  /** Pares que quedan por colocar de cada tipo. */
  readonly remaining: Map<TileKind, number>;
  /** Movimientos hacia delante, en orden de colocación (la solución es la lista al revés). */
  readonly steps: GridMove[];
}

/**
 * Elige el tipo del par nuevo. Con probabilidad `difficulty` escoge el que crea menos parejas
 * "regaladas" con fichas ya colocadas; si no, uno al azar proporcional a lo que queda de cada tipo.
 */
function chooseKind(build: Build, g: Grid, a: number, b: number): TileKind {
  const available = [...build.remaining].filter(([, n]) => n > 0);
  if (build.rng.next() < build.p.difficulty) {
    let bestScore = Infinity;
    let best: TileKind[] = [];
    for (const [kind] of available) {
      const score = visibleOfKind(g, a, kind) + visibleOfKind(g, b, kind);
      if (score < bestScore) {
        bestScore = score;
        best = [kind];
      } else if (score === bestScore) {
        best.push(kind);
      }
    }
    return build.rng.pick(best);
  }
  let total = 0;
  for (const [, n] of available) total += n;
  let roll = build.rng.int(total);
  for (const [kind, n] of available) {
    if (roll < n) return kind;
    roll -= n;
  }
  return (available[0] as [TileKind, number])[0];
}

function commit(build: Build, cells: Int8Array, kind: TileKind, step: GridMove): void {
  build.cells = cells;
  build.remaining.set(kind, (build.remaining.get(kind) ?? 0) - 1);
  build.steps.push(step);
}

/**
 * Coloca un par que se quita **tocando**: dos celdas vacías en línea libre. La distancia entre
 * ellas se elige según la dificultad.
 */
function tryTapStep(build: Build, needed: number): boolean {
  const { rng, p } = build;
  const g: Grid = { rows: p.rows, cols: p.cols, cells: build.cells };
  const empties = emptyCells(build.cells);
  const exponent = 4 * (p.difficulty - 0.5);
  for (let attempt = 0; attempt < TAP_ATTEMPTS; attempt++) {
    const a = rng.pick(empties);
    const dir = rng.pick(DIRECTIONS);
    const candidates: number[] = [];
    let r = Math.floor(a / p.cols) + DIR_ROW[dir];
    let c = (a % p.cols) + DIR_COL[dir];
    while (r >= 0 && c >= 0 && r < p.rows && c < p.cols && build.cells[r * p.cols + c] === EMPTY) {
      candidates.push(r * p.cols + c);
      r += DIR_ROW[dir];
      c += DIR_COL[dir];
    }
    if (candidates.length === 0) continue;
    const weights = candidates.map((_, i) => Math.pow(i + 1, exponent));
    let roll = rng.next() * weights.reduce((s, w) => s + w, 0);
    let b = candidates[candidates.length - 1] as number;
    for (let i = 0; i < candidates.length; i++) {
      roll -= weights[i] as number;
      if (roll < 0) {
        b = candidates[i] as number;
        break;
      }
    }
    const next = build.cells.slice();
    next[a] = 0;
    next[b] = 0;
    const certificate = updateCertificate(build.certificate, p.rows, p.cols, next, needed);
    if (!certificate) continue;
    const kind = chooseKind(build, g, a, b);
    next[a] = kind;
    next[b] = kind;
    build.certificate = certificate;
    commit(build, next, kind, { type: 'tap', a, b });
    return true;
  }
  return false;
}

/**
 * Coloca un par que se quita **deslizando**. Se elige dónde aterriza la ficha arrastrada, cuánto
 * se desliza, cuántas fichas empuja y dónde está su pareja; se deshace el deslizamiento y se
 * comprueba hacia delante con las reglas reales que el resultado es exactamente el tablero previo.
 */
function trySlideStep(build: Build, needed: number): boolean {
  const { rng, p } = build;
  const { rows, cols } = p;
  const cells = build.cells;
  const at = (r: number, c: number): number =>
    r >= 0 && c >= 0 && r < rows && c < cols ? (cells[r * cols + c] ?? EMPTY) : -2;
  const empties = emptyCells(cells);

  for (let attempt = 0; attempt < SLIDE_ATTEMPTS; attempt++) {
    const land = rng.pick(empties);
    const dir = rng.pick(DIRECTIONS);
    const dr = DIR_ROW[dir];
    const dc = DIR_COL[dir];
    const lr = Math.floor(land / cols);
    const lc = land % cols;

    // Celdas libres detrás del punto de aterrizaje: las que la ficha recorrió.
    let maxDistance = 0;
    while (at(lr - dr * (maxDistance + 1), lc - dc * (maxDistance + 1)) === EMPTY) maxDistance++;
    if (maxDistance === 0) continue;
    const distance = 1 + rng.int(maxDistance);

    // Fichas que van delante y que el bloque empujó.
    let run = 0;
    while (at(lr + dr * (run + 1), lc + dc * (run + 1)) >= 0) run++;
    const tail = rng.int(Math.min(run, MAX_TAIL) + 1);

    // Posibles parejas: celdas vacías en línea libre con el punto de aterrizaje.
    const partners: number[] = [];
    for (const d of DIRECTIONS) {
      let r = lr + DIR_ROW[d];
      let c = lc + DIR_COL[d];
      while (at(r, c) === EMPTY) {
        partners.push(r * cols + c);
        r += DIR_ROW[d];
        c += DIR_COL[d];
      }
    }
    if (partners.length === 0) continue;
    const partner = rng.pick(partners);

    // Deshacer el deslizamiento: el bloque retrocede `distance` celdas.
    const step = dr * cols + dc;
    const before = cells.slice();
    for (let j = 1; j <= tail; j++) {
      const src = land + j * step;
      before[src - distance * step] = before[src] ?? EMPTY;
      before[src] = EMPTY;
    }
    const origin = land - distance * step;
    if (origin === partner || before[origin] !== EMPTY || before[partner] !== EMPTY) continue;

    const geometry: Grid = { rows, cols, cells: before };
    const kind = chooseKind(build, geometry, origin, partner);
    before[origin] = kind;
    before[partner] = kind;

    // Comprobación hacia delante con las reglas reales.
    const forward = resolveSlide(geometry, origin, dir, distance);
    if (!forward || !sameCells(applyGridMove(geometry, forward), cells)) continue;

    const certificate = updateCertificate(build.certificate, rows, cols, before, needed);
    if (!certificate) continue;
    build.certificate = certificate;
    commit(build, before, kind, forward);
    return true;
  }
  return false;
}

/** Último recurso: un par contiguo del certificado (siempre válido). */
function certificateStep(build: Build, needed: number): void {
  const { rng, p } = build;
  const index = rng.int(build.certificate.length);
  const [a, b] = build.certificate[index] as [number, number];
  const g: Grid = { rows: p.rows, cols: p.cols, cells: build.cells };
  const kind = chooseKind(build, g, a, b);
  const next = build.cells.slice();
  next[a] = kind;
  next[b] = kind;
  build.certificate = build.certificate.filter((_, i) => i !== index);
  if (build.certificate.length < needed) {
    throw new Error('Generador: el certificado no alcanza (error interno)');
  }
  commit(build, next, kind, { type: 'tap', a, b });
}

/**
 * Reproduce la solución sobre el tablero inicial con las reglas reales y devuelve la holgura de
 * cada paso. Lanza un error si algún paso no es válido o si el tablero no queda vacío.
 */
function verifyAndMeasure(start: Grid, forward: readonly GridMove[]): number[] {
  let cells = start.cells;
  const slack: number[] = [];
  for (const move of forward) {
    const g: Grid = { rows: start.rows, cols: start.cols, cells };
    slack.push(countDistinctPairs(g));
    let valid: GridMove | null = null;
    if (move.type === 'tap') {
      const kind = kindAt(g, move.a);
      if (kind !== EMPTY && kind === kindAt(g, move.b) && isFreeLine(g, move.a, move.b)) {
        valid = move;
      }
    } else {
      const resolved = resolveSlide(g, move.from, move.dir, move.distance);
      if (resolved?.partner === move.partner && resolved.inBlock === move.inBlock) valid = resolved;
    }
    if (!valid)
      throw new Error('Generador: la solución de referencia no es válida (error interno)');
    cells = applyGridMove(g, valid);
  }
  if (cells.some((v) => v !== EMPTY)) {
    throw new Error('Generador: la solución de referencia no vacía el tablero (error interno)');
  }
  return slack;
}

interface Candidate {
  readonly cells: Int8Array;
  /** Solución hacia delante (sobre índices de celda). */
  readonly forward: readonly GridMove[];
  /** Pares disponibles en cada paso de la solución. */
  readonly slack: readonly number[];
  /** Holgura media, para comparar candidatos. */
  readonly score: number;
}

function buildCandidate(
  p: ResolvedGeneratorParams,
  rng: Rng,
  kinds: readonly TileKind[],
): Candidate {
  const pairs = p.tiles / 2;
  const remaining = new Map<TileKind, number>();
  kinds.forEach((kind, i) => {
    remaining.set(kind, Math.floor(pairs / kinds.length) + (i < pairs % kinds.length ? 1 : 0));
  });
  const build: Build = {
    rng,
    p,
    cells: new Int8Array(p.rows * p.cols).fill(EMPTY),
    certificate: initialMatching(p.rows, p.cols),
    remaining,
    steps: [],
  };
  for (let placed = 0; placed < pairs; placed++) {
    const needed = pairs - placed - 1;
    if (rng.next() < p.slideRatio && trySlideStep(build, needed)) continue;
    if (tryTapStep(build, needed)) continue;
    certificateStep(build, needed);
  }
  const forward = build.steps.slice().reverse();
  const slack = verifyAndMeasure({ rows: p.rows, cols: p.cols, cells: build.cells }, forward);
  return {
    cells: build.cells,
    forward,
    slack,
    score: slack.reduce((s, v) => s + v, 0) / slack.length,
  };
}

/**
 * Genera un nivel resoluble. Es determinista: la misma semilla, los mismos parámetros y la misma
 * `GENERATOR_VERSION` dan siempre el mismo tablero.
 */
export function generateLevel(
  params: GeneratorParams,
  seed: number,
  options: GenerateOptions = {},
): Level {
  const p = resolveGeneratorParams(params);
  const rng = createRng(seed);
  const pairs = p.tiles / 2;
  const kinds = rng.shuffle(p.kindPool).slice(0, p.kinds);

  // Con dificultades extremas se construyen varios candidatos y se queda el de holgura más alta
  // (fácil) o más baja (difícil); con dificultad media basta uno.
  const candidates = 1 + Math.round(4 * Math.abs(2 * p.difficulty - 1));
  let chosen: Candidate | null = null;
  for (let i = 0; i < candidates; i++) {
    const candidate = buildCandidate(p, rng, kinds);
    if (
      !chosen ||
      (p.difficulty >= 0.5 ? candidate.score < chosen.score : candidate.score > chosen.score)
    ) {
      chosen = candidate;
    }
  }
  const { cells, forward, slack } = chosen as Candidate;

  const board = boardFromKinds(
    p.rows,
    p.cols,
    Array.from(cells, (v) => (v === EMPTY ? null : v)),
  );

  if (options.verifyWithSolver) {
    const result = solve(
      board,
      options.solverMaxNodes === undefined ? {} : { maxNodes: options.solverMaxNodes },
    );
    if (result.status === 'unsolvable') {
      throw new Error('Generador: el solver dice que el nivel no tiene solución (error interno)');
    }
  }

  return {
    seed,
    generatorVersion: GENERATOR_VERSION,
    params: p,
    board,
    kinds,
    solution: forward.map((m) => toPublicMove(board, m)),
    metrics: {
      pairs,
      kinds: kinds.length,
      density: p.tiles / (p.rows * p.cols),
      slack: slack.reduce((s, v) => s + v, 0) / slack.length,
      minSlack: Math.min(...slack),
      slideSteps: forward.filter((m) => m.type === 'slide').length,
    },
  };
}
