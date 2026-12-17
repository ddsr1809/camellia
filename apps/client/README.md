# @mahjong/client

Cliente del juego: **Phaser 4** dibuja el tablero y los efectos; la **capa HTML** (`#ui`, encima
del canvas) muestra el HUD, los menús y los textos (docs/adr/0001 y 0006).

| Archivo | Qué hace |
|---|---|
| `index.html` | Contenedores `#game` (canvas) y `#ui` (HTML), viewport con áreas seguras |
| `src/main.ts` | Arranque y controlador: idioma, plataforma, canvas HiDPI, pantallas, partida, ventanas, tutorial, reloj de Experto, ajustes y su aplicación (audio, texto, animaciones, tema), ciclo de vida |
| `src/theme.ts` | Paleta desde `docs/style/palette.json` (Phaser y variables CSS) |
| `src/themes.ts` | Temas del tablero (fondo, tapete, base de ficha, música) y tamaños de ficha y de texto (ADR-0010) |
| `src/scenes/GameScene.ts` | Tablero: tapete, sprites, tocar, arrastrar con vista previa y estela, pista, barajar/deshacer animados, efectos de combo y confeti |
| `src/game/session.ts` | `GameSession`: nivel o reto diario, modo, tablero, acciones, ayudas, puntos, cronómetro, tiempo límite, contadores y guardar/restaurar (sin Phaser) |
| `src/game/levels.ts` | Nivel N de cada modo (curva `levelPlan` del núcleo + diseños fáciles al principio) y reto de cada día (`dailyPlan`) |
| `src/game/tutorial.ts` | Qué paso del tutorial toca y qué par o deslizamiento se enseña |
| `src/game/layout.ts` | Tamaño y posición del tablero dentro del hueco del HUD |
| `src/game/gestures.ts` | Dirección, ajuste a la cuadrícula y alternativa por toques del arrastre |
| `src/save/` | Guardado versionado (`SaveData` v3, migraciones, copia anterior, partida a medias por modo y del reto), progreso, estadísticas, reto diario, trofeos, logros y monedas |
| `src/render/tileArt.ts` | Caras finales de las fichas: SVG de `art-source/tiles/` decodificados por set |
| `src/render/tileTextures.ts` | Ficha completa al tamaño de pantalla (base marfil/ébano, canto, cara, número de esquina) y brillo `tile_glow`; símbolo de respaldo |
| `src/render/boardMat.ts` | Tapete del tablero con borde de madera, al tamaño del tablero |
| `src/render/effects.ts` | Efectos por código: `tile_shadow`, `tile_highlight` y `fx_*` (ADR-0007 y 0010) |
| `src/audio/` | Motor de audio sintetizado (`engine.ts`), efectos (`sfx.ts`) y música generada (`music.ts`) (ADR-0010) |
| `src/assets/fonts/` | Atkinson Hyperlegible Next y Nunito (OFL, subconjunto latino) con sus licencias |
| `src/ui/` | HUD (reloj, ayudas, tutorial), ventanas (también de recompensa), pantallas de menú, niveles, estadísticas, calendario, trofeos, logros, ajustes y créditos, arte del metajuego (`metaArt.ts`) y estilos |
| `public/assets/` | Assets exportados por `pnpm assets:build` |
| `capacitor.config.json`, `android/` | App Android (Capacitor 8, target API 36): splash de Android 12+, borde a borde, notificaciones, firma y versión (ADR-0011). `applicationId` provisional |

Al abrir se muestra el menú (la primera vez, directamente el nivel 1 con el tutorial).
`?level=N` y `?mode=relaxed|normal|expert` en la URL abren un tablero directamente (pruebas con
usuarios). `?perf=1` muestra fps y tiempo de fotograma; `?quality=low|high` fuerza la calidad de
los efectos. Durante el desarrollo, `window.__mahjong` da acceso a `game`, `platform`, `locale`,
`startLevel(modo, n)`, `showMenu()`, `showCalendar('AAAA-MM')`, `playDaily('AAAA-MM-DD')`,
`session()` y `save()` desde la consola del navegador. Para
empezar de cero, borrar las claves `mahjong:*` y `camellia.language` del `localStorage`.

**Android:** `pnpm android:apk` genera `android/app/build/outputs/apk/debug/app-debug.apk` y
`pnpm android:aab` el AAB de release (requieren JDK 21 y el SDK de Android; firma y versiones en
`docs/android-release.md`). Dentro de la app, `main.ts` usa `@mahjong/platform/capacitor`
(guardado nativo, vibración, "atrás", avisos, splash y barras del sistema); en el navegador, la
plataforma web. `android/app/src/main/assets/public` lo regenera `cap sync` y los iconos de
`android/app/src/main/res/` los genera `pnpm icons`: no se editan a mano. Los plugins nativos se
declaran aquí y en `@mahjong/platform`. El proyecto de iOS se añade en la Fase 13.
