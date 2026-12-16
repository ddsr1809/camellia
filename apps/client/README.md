# @mahjong/client

Cliente del juego: **Phaser 4** dibuja el tablero y los efectos; la **capa HTML** (`#ui`, encima
del canvas) muestra menús y textos (docs/adr/0001).

| Archivo | Qué hace |
|---|---|
| `index.html` | Contenedores `#game` (canvas) y `#ui` (HTML), viewport con áreas seguras |
| `src/main.ts` | Arranque: idioma, tema, plataforma, Phaser y capa UI |
| `src/theme.ts` | Paleta desde `docs/style/palette.json` (Phaser y variables CSS) |
| `src/scenes/BootScene.ts` | Escena vacía de la Fase 1 |
| `src/ui/` | Capa de interfaz HTML y estilos |
| `public/assets/` | Assets exportados por `pnpm assets:build` |

Durante el desarrollo, `window.__mahjong` da acceso a `game`, `platform` y `locale` desde la
consola del navegador.

Los proyectos nativos (`android/`, `ios/`) se añaden con Capacitor en las Fases 8 y 13.
