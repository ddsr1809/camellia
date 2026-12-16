# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con
[SemVer](https://semver.org/lang/es/).

## [Sin publicar]

### Añadido
- **Fase 2 — Núcleo de la lógica** (`@mahjong/core`):
  - Modelo `Tile`, `Board`, `Move` (tocar y deslizar) y reglas `canMatch`, `findMatches`,
    `findSlideMoves`, `getSlideRange`, `previewSlide` y `applyMove` (inmutable, con fichas
    desplazadas y par quitado para animar).
  - Detección de victoria y bloqueo (`getBoardStatus`).
  - Solver DFS con memorización y presupuesto de nodos; pistas con `findHint`.
  - Generador de niveles resolvibles por construcción inversa (toques y deslizamientos) con
    certificado de terminación, control de dificultad y métrica de holgura; bandas del GDD §6.
  - RNG xoshiro128\*\* con semilla, `hashString`, `deriveSeed` y `dailySeed`.
  - `replay(seed, moves)`, codificación compacta de tableros y movimientos y `GameRecord`.
  - Pruebas de Vitest y `pnpm levels:validate` (10 000 niveles por defecto), también en el CI.
  - ADR 0005 (reglas, solver y generador).
- **Fase 1 — Base técnica**: monorepo pnpm (`core`, `content`, `protocol`, `platform`,
  `apps/client`), TypeScript estricto, ESLint, Prettier, Vitest y Vite.
- Cliente con Phaser 4, escena vacía y capa de interfaz HTML con textos en es, en y pt-BR.
- `@mahjong/platform`: interfaces de guardado, anuncios, compras, analítica, cuentas, rankings,
  vibración, notificaciones, compartir y ciclo de vida, con implementaciones `web` y `mock`.
- CI en GitHub Actions (formato, lint, tipos, pruebas, assets, contraste y build web).
- Pipeline de assets v1: Git LFS, estructura de `art-source/`, `docs/ASSET_LICENSES.md`,
  `pnpm assets:build` y `pnpm assets:check`.
- ADR 0001–0004 (stack, monorepo, capa de plataforma y assets).

## [0.0.1-fase0]

### Añadido
- Fase 0 — Investigación y diseño: GDD, wireframes, guía de estilo, paleta, nombre provisional y
  KPIs.
