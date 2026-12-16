# @mahjong/client

Cliente del juego: **Phaser 4** dibuja el tablero y los efectos; la **capa HTML** (`#ui`, encima
del canvas) muestra el HUD, los menús y los textos (docs/adr/0001 y 0006).

| Archivo | Qué hace |
|---|---|
| `index.html` | Contenedores `#game` (canvas) y `#ui` (HTML), viewport con áreas seguras |
| `src/main.ts` | Arranque y controlador: idioma, plataforma, canvas HiDPI, partida, ventanas, ciclo de vida |
| `src/theme.ts` | Paleta desde `docs/style/palette.json` (Phaser y variables CSS) |
| `src/scenes/GameScene.ts` | Tablero: sprites, tocar, arrastrar con vista previa, pista, barajar/deshacer animados, efectos de combo |
| `src/game/session.ts` | `GameSession`: modo, tablero, acciones, ayudas, puntos, cronómetro y contadores (sin Phaser) |
| `src/game/levels.ts` | Semilla y parámetros de cada nivel (bandas del GDD §6) |
| `src/game/layout.ts` | Tamaño y posición del tablero dentro del hueco del HUD |
| `src/game/gestures.ts` | Dirección, ajuste a la cuadrícula y alternativa por toques del arrastre |
| `src/game/progress.ts` | Progreso mínimo del prototipo (lo sustituye el guardado de la Fase 5) |
| `src/render/placeholderTiles.ts` | Fichas y brillo (`tile_glow`) placeholder dibujados por código |
| `src/render/effects.ts` | Efectos placeholder por código: `tile_shadow`, `tile_highlight` y `fx_*` (ADR-0007) |
| `src/audio/placeholderSfx.ts` | Sonidos placeholder sintetizados con Web Audio |
| `src/ui/` | HUD, ventanas y estilos |
| `public/assets/` | Assets exportados por `pnpm assets:build` |
| `capacitor.config.json`, `android/` | App Android (Capacitor 8). `applicationId` provisional |

`?level=N` en la URL abre un nivel concreto (pruebas con usuarios) y `?mode=relaxed|normal|expert`
elige el modo (por defecto Normal; el menú de modos llega en la Fase 5). Durante el desarrollo,
`window.__mahjong` da acceso a `game`, `platform`, `locale`, `mode`, `startLevel(n)` y `session()`
desde la consola del navegador.

**Android:** `pnpm android:apk` genera `android/app/build/outputs/apk/debug/app-debug.apk` (requiere
JDK 21 y el SDK de Android). `android/app/src/main/assets/public` lo regenera `cap sync`; no se
edita a mano. El proyecto de iOS se añade en la Fase 13.
