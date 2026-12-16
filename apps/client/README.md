# @mahjong/client

Cliente del juego: **Phaser 4** dibuja el tablero y los efectos; la **capa HTML** (`#ui`, encima
del canvas) muestra el HUD, los menús y los textos (docs/adr/0001 y 0006).

| Archivo | Qué hace |
|---|---|
| `index.html` | Contenedores `#game` (canvas) y `#ui` (HTML), viewport con áreas seguras |
| `src/main.ts` | Arranque y controlador: idioma, plataforma, canvas HiDPI, pantallas, partida, ventanas, tutorial, reloj de Experto, ciclo de vida |
| `src/theme.ts` | Paleta desde `docs/style/palette.json` (Phaser y variables CSS) |
| `src/scenes/GameScene.ts` | Tablero: sprites, tocar, arrastrar con vista previa, pista, barajar/deshacer animados, efectos de combo |
| `src/game/session.ts` | `GameSession`: nivel o reto diario, modo, tablero, acciones, ayudas, puntos, cronómetro, tiempo límite, contadores y guardar/restaurar (sin Phaser) |
| `src/game/levels.ts` | Nivel N de cada modo (curva `levelPlan` del núcleo + diseños fáciles al principio) y reto de cada día (`dailyPlan`) |
| `src/game/tutorial.ts` | Qué paso del tutorial toca y qué par o deslizamiento se enseña |
| `src/game/layout.ts` | Tamaño y posición del tablero dentro del hueco del HUD |
| `src/game/gestures.ts` | Dirección, ajuste a la cuadrícula y alternativa por toques del arrastre |
| `src/save/` | Guardado versionado (`SaveData` v2, migraciones, copia anterior, partida a medias por modo y del reto), progreso, estadísticas, reto diario, trofeos, logros y monedas |
| `src/render/placeholderTiles.ts` | Fichas y brillo (`tile_glow`) placeholder dibujados por código |
| `src/render/effects.ts` | Efectos placeholder por código: `tile_shadow`, `tile_highlight` y `fx_*` (ADR-0007) |
| `src/audio/placeholderSfx.ts` | Sonidos placeholder sintetizados con Web Audio |
| `src/ui/` | HUD (reloj, ayudas, tutorial), ventanas (también de recompensa), pantallas de menú, niveles, estadísticas, calendario, trofeos y logros, arte del metajuego (`metaArt.ts`) y estilos |
| `public/assets/` | Assets exportados por `pnpm assets:build` |
| `capacitor.config.json`, `android/` | App Android (Capacitor 8). `applicationId` provisional |

Al abrir se muestra el menú (la primera vez, directamente el nivel 1 con el tutorial).
`?level=N` y `?mode=relaxed|normal|expert` en la URL abren un tablero directamente (pruebas con
usuarios). Durante el desarrollo, `window.__mahjong` da acceso a `game`, `platform`, `locale`,
`startLevel(modo, n)`, `showMenu()`, `showCalendar('AAAA-MM')`, `playDaily('AAAA-MM-DD')`,
`session()` y `save()` desde la consola del navegador. Para
empezar de cero, borrar las claves `mahjong:*` del `localStorage`.

**Android:** `pnpm android:apk` genera `android/app/build/outputs/apk/debug/app-debug.apk` (requiere
JDK 21 y el SDK de Android). `android/app/src/main/assets/public` lo regenera `cap sync`; no se
edita a mano. El proyecto de iOS se añade en la Fase 13.
