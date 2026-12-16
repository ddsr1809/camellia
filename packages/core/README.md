# @mahjong/core

Lógica del juego en TypeScript puro: reglas, tablero, deslizamiento, solver, generador de niveles,
RNG con semilla y `replay(seed, moves)`. Las decisiones están en
[`docs/adr/0005-reglas-solver-y-generador.md`](../../docs/adr/0005-reglas-solver-y-generador.md).

Reglas del paquete (las hace cumplir ESLint y su `tsconfig.json`):

- **Cero dependencias**: solo imports relativos.
- **Sin DOM ni APIs de Node**: `lib` es `ES2022` y `types` está vacío.
- **Determinista e inmutable**: nada de `Math.random()` ni `Date.now()` dentro de la lógica; el
  azar y el tiempo entran como parámetros.

## Archivos

| Archivo | Contenido |
|---|---|
| `types.ts` | `Tile`, `Cell`, `Board`, `Move` (`tap` / `slide`), `MoveResult` |
| `board.ts` | Crear y consultar tableros (`boardFromKinds`, `getTile`, `countKinds`…) |
| `grid.ts` | Motor interno de reglas sobre `Int8Array` (no se exporta) |
| `rules.ts` | `canMatch`, `findMatches`, `findSlideMoves`, `previewSlide`, `applyMove`, `getBoardStatus` |
| `solver.ts` | `solve` (DFS con memorización) y `findHint` |
| `generator.ts` | `generateLevel` (construcción inversa + certificado) |
| `bands.ts` | Bandas de dificultad del GDD §6 |
| `progression.ts` | Curva de niveles: `levelPlan(modo, nivel)` (semilla por modo y parámetros con dientes de sierra) |
| `rng.ts` | `createRng` (xoshiro128\*\*), `hashString`, `deriveSeed`, `dailySeed` |
| `replay.ts` | `replay`, `replayActions` (con barajar y deshacer), `encodeBoard`/`decodeBoard`, `encodeMoves`/`encodeActions`, `GameRecord` |
| `modes.ts` | Modos Relajado, Normal y Experto: `MODE_RULES` (ayudas, combo, tiempo, estrellas) |
| `scoring.ts` | Puntos por par, combos, tiempo objetivo y límite, bono de tiempo y estrellas (`scorePair`, `finalScore`, `timeLeftMs`) |
| `shuffle.ts` | `shuffleBoard`: barajar sin dejar el tablero bloqueado (determinista) |
| `daily.ts` | Reto diario (`dailyPlan` por fecha local, días jugables), trofeos del mes, rachas y fechas `AAAA-MM-DD` |

## Uso rápido

```ts
import { applyMove, findHint, generateLevel, getBoardStatus, previewSlide } from '@mahjong/core';

const level = generateLevel({ rows: 7, cols: 6, kinds: 12, density: 0.9, difficulty: 0.4 }, seed);
let board = level.board;

// Mientras el jugador arrastra: qué se mueve y qué pareja brillaría al soltar.
const preview = previewSlide(board, { row: 2, col: 1 }, 'right', 2);

// Al soltar o al tocar la segunda ficha.
const result = applyMove(board, { type: 'slide', from: { row: 2, col: 1 }, dir: 'right', distance: 2 });
if (result.ok) board = result.board; // result.shifts y result.pair sirven para animar
else console.info(result.reason); // 'no-pair' = rebota

getBoardStatus(board); // 'playing' | 'blocked' | 'won'
findHint(board); // primer paso de una solución
```

Repetición y guardado:

```ts
import { createGameRecord, replay, replayRecord } from '@mahjong/core';

const record = createGameRecord({ seed, params }, moves); // JSON serializable
replayRecord(record).board; // mismo tablero en cliente y servidor
replay({ seed, params }, moves).status;
```

Ayudas, puntos y estrellas (Fase 4, ADR-0007):

```ts
import { finalScore, INITIAL_SCORE, replayActions, scorePair, shuffleBoard, shuffleSeed } from '@mahjong/core';

let score = INITIAL_SCORE;
score = scorePair(score, 'normal', elapsedMs, /* deslizando */ true).state; // combo incluido
finalScore(score, { mode: 'normal', timeMs, targetMs, helpers: 0 }); // { total, stars, … }

shuffleBoard(board, shuffleSeed(levelSeed, 0)); // { board, shifts, quality }
replayActions({ seed, params }, [move, { type: 'shuffle' }, { type: 'undo' }]);
```

## Validación masiva

```bash
pnpm levels:validate                 # 10 000 niveles repartidos en las 4 bandas
pnpm levels:validate --count 40000   # 10 000 por banda (GDD §9)
pnpm levels:validate --bands hard --max-nodes 500000
```

Comprueba en cada nivel las reglas del tablero, que la solución de referencia lo vacía, que el
solver lo resuelve por su cuenta y que el generador es determinista. Sale con código 1 si algo
falla. También corre en el CI.
