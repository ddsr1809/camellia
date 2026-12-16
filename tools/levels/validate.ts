/**
 * Validación masiva de niveles (GDD §9, plan maestro §4.3).
 *
 * Genera niveles y comprueba que todos se resuelven. Por defecto muestrea tableros al azar en cada
 * banda de dificultad; con `--curve` valida los niveles reales de la progresión (1…N de cada modo):
 *   1. reglas del tablero (tipos en número par, fichas esperadas, no empieza bloqueado);
 *   2. la solución de referencia del generador vacía el tablero;
 *   3. el solver, de forma independiente, encuentra una solución (y esta también vacía el tablero);
 *   4. el generador es determinista (misma semilla → mismo tablero).
 *
 * Uso:  pnpm levels:validate [--count 10000] [--bands intro,easy,medium,hard]
 *                            [--max-nodes 200000] [--prefix validate]
 *       pnpm levels:validate --curve [--to 1000] [--modes relaxed,normal,expert]
 * Sale con código 1 si algún nivel falla.
 */
import { performance } from 'node:perf_hooks';
import { exit } from 'node:process';
import { parseArgs } from 'node:util';
import {
  countTiles,
  DEFAULT_SOLVER_MAX_NODES,
  deriveSeed,
  encodeBoard,
  GAME_MODES,
  type GameMode,
  generateLevel,
  type GeneratorParams,
  getBoardStatus,
  hasEvenKinds,
  isGameMode,
  LEVEL_BAND_IDS,
  type LevelBand,
  levelPlan,
  LEVELS_PER_MODE,
  replay,
  sampleBandParams,
  solve,
} from '../../packages/core/src/index';
import { EARLY_KIND_POOL } from '../../packages/content/src/tiles';

const { values } = parseArgs({
  options: {
    count: { type: 'string', default: '10000' },
    bands: { type: 'string', default: LEVEL_BAND_IDS.join(',') },
    'max-nodes': { type: 'string', default: String(DEFAULT_SOLVER_MAX_NODES) },
    prefix: { type: 'string', default: 'validate' },
    curve: { type: 'boolean', default: false },
    to: { type: 'string', default: String(LEVELS_PER_MODE) },
    modes: { type: 'string', default: GAME_MODES.join(',') },
  },
});

const total = Number(values.count);
const maxNodes = Number(values['max-nodes']);
const bands = values.bands.split(',').map((b) => b.trim()) as LevelBand[];
for (const band of bands) {
  if (!LEVEL_BAND_IDS.includes(band)) {
    console.error(`Banda desconocida: ${band}. Opciones: ${LEVEL_BAND_IDS.join(', ')}`);
    exit(2);
  }
}
if (!Number.isInteger(total) || total < 1 || !Number.isInteger(maxNodes) || maxNodes < 1) {
  console.error('--count y --max-nodes deben ser enteros positivos');
  exit(2);
}
const curveTo = Number(values.to);
const modes = values.modes.split(',').map((m) => m.trim());
if (values.curve) {
  if (!Number.isInteger(curveTo) || curveTo < 1) {
    console.error('--to debe ser un entero positivo');
    exit(2);
  }
  for (const mode of modes) {
    if (!isGameMode(mode)) {
      console.error(`Modo desconocido: ${mode}. Opciones: ${GAME_MODES.join(', ')}`);
      exit(2);
    }
  }
}

/** Un tablero que validar: etiqueta para el informe, semilla y parámetros. */
interface Case {
  readonly id: string;
  readonly seed: number;
  readonly params: GeneratorParams;
}

/** Grupos del informe: bandas (muestreo al azar) o modos (niveles reales con `--curve`). */
const groups: { readonly name: string; readonly cases: () => Iterable<Case> }[] = values.curve
  ? (modes as GameMode[]).map((mode) => ({
      name: mode,
      *cases() {
        for (let n = 1; n <= curveTo; n++) {
          const plan = levelPlan(mode, n, { earlyKindPool: EARLY_KIND_POOL });
          yield { id: `${mode} nivel ${n}`, seed: plan.seed, params: plan.params };
        }
      },
    }))
  : bands.map((band) => ({
      name: band,
      *cases() {
        const perBand = Math.ceil(total / bands.length);
        for (let i = 0; i < perBand; i++) {
          const seed = deriveSeed(values.prefix, band, i);
          yield { id: `${band} #${i}`, seed, params: sampleBandParams(band, seed) };
        }
      },
    }));

interface BandStats {
  levels: number;
  failures: number;
  unknown: number;
  genMs: number;
  genMaxMs: number;
  solveMs: number;
  solveMaxMs: number;
  nodes: number;
  maxNodes: number;
  pairs: number;
  slack: number;
  minSlack: number;
  slideSteps: number;
}

const failures: string[] = [];
const stats = new Map<string, BandStats>();
const started = performance.now();
let validated = 0;

for (const group of groups) {
  const s: BandStats = {
    levels: 0,
    failures: 0,
    unknown: 0,
    genMs: 0,
    genMaxMs: 0,
    solveMs: 0,
    solveMaxMs: 0,
    nodes: 0,
    maxNodes: 0,
    pairs: 0,
    slack: 0,
    minSlack: Infinity,
    slideSteps: 0,
  };
  stats.set(group.name, s);

  for (const { id, seed, params } of group.cases()) {
    const fail = (why: string): void => {
      s.failures++;
      failures.push(`[${id} seed=${seed} ${JSON.stringify(params)}] ${why}`);
    };
    const i = s.levels;
    s.levels++;
    validated++;

    let level;
    const t0 = performance.now();
    try {
      level = generateLevel(params, seed);
    } catch (error) {
      fail(`el generador lanzó un error: ${String(error)}`);
      continue;
    }
    const genMs = performance.now() - t0;
    s.genMs += genMs;
    s.genMaxMs = Math.max(s.genMaxMs, genMs);
    s.pairs += level.metrics.pairs;
    s.slack += level.metrics.slack;
    s.minSlack = Math.min(s.minSlack, level.metrics.minSlack);
    s.slideSteps += level.metrics.slideSteps;

    const { board } = level;
    if (!hasEvenKinds(board)) fail('algún tipo aparece un número impar de veces');
    if (countTiles(board) !== level.params.tiles) fail('número de fichas inesperado');
    if (getBoardStatus(board) !== 'playing') fail('el tablero empieza bloqueado');

    const reference = replay(board, level.solution);
    if (reference.error || reference.status !== 'won') {
      fail(`la solución de referencia no vacía el tablero (${JSON.stringify(reference.error)})`);
    }

    if (i % 50 === 0 && encodeBoard(generateLevel(params, seed).board) !== encodeBoard(board)) {
      fail('el generador no es determinista');
    }

    const t1 = performance.now();
    const result = solve(board, { maxNodes });
    const solveMs = performance.now() - t1;
    s.solveMs += solveMs;
    s.solveMaxMs = Math.max(s.solveMaxMs, solveMs);
    s.nodes += result.nodes;
    s.maxNodes = Math.max(s.maxNodes, result.nodes);
    if (result.status === 'unsolvable') {
      fail('el solver dice que no tiene solución');
    } else if (result.status === 'unknown') {
      // La solución de referencia ya prueba que se resuelve: es un aviso sobre el solver.
      s.unknown++;
    } else {
      const check = replay(board, result.moves);
      if (check.error || check.status !== 'won') fail('la solución del solver no vacía el tablero');
    }
  }
}

const avg = (sum: number, n: number): string => (n ? (sum / n).toFixed(2) : '-');
console.info(
  `\nValidación de niveles${values.curve ? ' de la curva' : ''} (${validated} niveles, solver ≤ ${maxNodes} nodos)\n`,
);
// eslint-disable-next-line no-console -- la tabla es la salida del script
console.table(
  Object.fromEntries(
    [...stats].map(([name, s]) => [
      name,
      {
        niveles: s.levels,
        fallos: s.failures,
        'solver sin decidir': s.unknown,
        'pares (media)': avg(s.pairs, s.levels),
        'holgura (media)': avg(s.slack, s.levels),
        'holgura mín.': s.minSlack === Infinity ? '-' : s.minSlack,
        'pasos deslizando (media)': avg(s.slideSteps, s.levels),
        'generar ms (media/máx)': `${avg(s.genMs, s.levels)} / ${s.genMaxMs.toFixed(1)}`,
        'resolver ms (media/máx)': `${avg(s.solveMs, s.levels)} / ${s.solveMaxMs.toFixed(1)}`,
        'nodos (media/máx)': `${avg(s.nodes, s.levels)} / ${s.maxNodes}`,
      },
    ]),
  ),
);
console.info(`Tiempo total: ${((performance.now() - started) / 1000).toFixed(1)} s`);

if (failures.length > 0) {
  console.error(`\n${failures.length} fallos:`);
  for (const line of failures.slice(0, 50)) console.error(`  ${line}`);
  if (failures.length > 50) console.error(`  … y ${failures.length - 50} más`);
  exit(1);
}
console.info('Todos los niveles se resuelven.');
