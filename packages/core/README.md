# @mahjong/core

Lógica del juego en TypeScript puro: reglas, tablero, deslizamiento, solver, generador de niveles,
RNG con semilla, puntuación y `replay(seed, moves)`.

Reglas del paquete (las hace cumplir ESLint y su `tsconfig.json`):

- **Cero dependencias**: solo imports relativos.
- **Sin DOM ni APIs de Node**: `lib` es `ES2022` y `types` está vacío.
- **Determinista e inmutable**: nada de `Math.random()` ni `Date.now()` dentro de la lógica; el
  azar y el tiempo entran como parámetros.

El contenido real llega en la **Fase 2** (núcleo de la lógica).
