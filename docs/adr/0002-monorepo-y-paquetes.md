# ADR-0002: Monorepo pnpm y paquetes internos

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
El mismo código se usará en varias apps (cliente, servidor en la Etapa D, escritorio en la
Etapa E). La lógica del juego debe poder probarse y reutilizarse sin arrastrar el motor gráfico.

## Decisión
Monorepo con **pnpm workspaces**:

| Paquete | Rol | Puede depender de |
|---|---|---|
| `@mahjong/core` | Reglas, tablero, solver, generador, RNG, puntuación | **Nada** (solo imports relativos) |
| `@mahjong/content` | Textos i18n y, más adelante, niveles, eventos, trofeos, temas | `core` |
| `@mahjong/protocol` | Tipos cliente-servidor (Etapa D) | `core` |
| `@mahjong/platform` | Interfaces de plataforma e implementaciones (ADR-0003) | — |
| `@mahjong/client` (`apps/client`) | Juego Phaser + UI HTML | todos los anteriores |

- Los paquetes internos **exportan el TypeScript fuente** (`"exports": "./src/index.ts"`), sin
  paso de compilación: Vite y Vitest los transforman directamente. Si un consumidor necesita
  JavaScript compilado (p. ej. el servidor), se añade un build a ese paquete en ese momento.
- Configuración compartida en la raíz: `tsconfig.base.json` (estricto, con
  `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`), `eslint.config.js`,
  `.prettierrc.json` y `vitest.config.ts`.
- **Pureza de `core`** garantizada por dos vías: ESLint prohíbe imports no relativos y su
  `tsconfig.json` no incluye DOM ni tipos de Node.
- Los plugins nativos (`@capacitor/*`, etc.) solo se pueden importar en `@mahjong/platform`
  (regla de ESLint).
- Solo existen las ramas `development` y `main` (plan maestro §5).

## Alternativas consideradas
- Un solo paquete con carpetas: más simple, pero no impide que `core` importe Phaser o el DOM.
- Nx o Turborepo: útiles con muchos paquetes y caché remota; hoy no compensan su complejidad. Se
  pueden añadir después sin cambiar la estructura.
- Compilar cada paquete con `tsc -b`: más lento de iterar y sin beneficio mientras todo lo consuma
  Vite.

## Consecuencias
- Cada paquete se comprueba con `tsc --noEmit` (`pnpm typecheck` recorre todos).
- Añadir un paquete = carpeta en `packages/` con `package.json`, `tsconfig.json` y `src/index.ts`.
