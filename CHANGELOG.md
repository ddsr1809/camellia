# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con
[SemVer](https://semver.org/lang/es/).

## [Sin publicar]

### Añadido
- **Fase 5 — Progresión, modos y guardado**:
  - `@mahjong/core`: curva de niveles `levelPlan(modo, nivel)` con semillas por modo, crecimiento
    dentro de cada banda y dientes de sierra (respiro cada 5 niveles, nivel largo cada 10);
    1000 niveles por modo; `LEVEL_CURVE_VERSION`; `timeLeftMs` e `isTimeRunningOut` para Experto.
  - `pnpm levels:curve`: genera y resuelve los 3000 niveles de la progresión (también en el CI).
  - Menú principal con fondo propio: selector de modo (Relajado, Normal, Experto) que se recuerda,
    «Jugar · Nivel N» o «Continuar · Nivel N», barra de progreso, accesos a Niveles y
    Estadísticas, y ajustes rápidos (sonido y vibración).
  - Selector de niveles: pestañas de modo, páginas de 30 niveles, candado, estrellas, marca de
    completado, siguiente nivel resaltado y partida a medias marcada.
  - Pantalla de estadísticas: general y por modo (nivel, completados, estrellas, 3 estrellas, mejor
    tiempo, mejor puntuación, tableros sin tiempo en Experto).
  - Experto: cuenta atrás en el HUD con aviso en el último tramo y ventana «Se acabó el tiempo».
  - Guardado versionado (`SaveData` v1): ajustes, tutorial, progreso y mejor resultado de cada
    nivel por modo y estadísticas; copia de la versión anterior (`save.prev`) para recuperar datos
    dañados; partida a medias de cada modo (`semilla + acciones + tiempos`) que se retoma con los
    mismos puntos, combos y deshacer; migración del progreso del prototipo.
  - Tutorial interactivo en los niveles 1–3: par resaltado con el resto atenuado, mano animada que
    toca o arrastra, burbuja de texto y ayudas que laten; se puede saltar.
  - Assets: iconos SVG propios (atrás, siguiente, ajustes, estadísticas, niveles, jugar, candado,
    completado, reloj de arena), mano del tutorial, fondo del menú `bg_menu_garden` y sonidos de
    interfaz y del reloj de Experto.
  - Plurales ICU en el traductor y textos nuevos en es, en y pt-BR.
  - Eventos `screen_view`, `level_resume` y `level_fail`; `tutorial_step` con `status`.
  - ADR 0008.

### Cambiado
- Cada modo tiene su propio progreso y sus propios tableros: los niveles ya no coinciden con los
  del prototipo (el nivel alcanzado se conserva en Normal).
- Los consejos en ventana de los niveles 1–3 pasan a ser el tutorial interactivo.
- La pausa añade «Menú principal» y la victoria, «Menú» y «¡Nuevo récord!».
- «Otro tablero» desbloquea el nivel siguiente del modo.

### Añadido (fases anteriores)
- **Fase 4 — Ayudas, combos y puntuación**:
  - `@mahjong/core`: modos Relajado, Normal y Experto (`MODE_RULES`: pistas, barajadas, barajado
    automático, deshacer, ventana de combo, reloj y estrellas); puntuación pura (100 por par, +20 %
    deslizando, multiplicador de combo x1–x3, bono de tiempo, tiempo objetivo y límite, estrellas
    1–3); `shuffleBoard` determinista que no deja el tablero bloqueado; `GameAction` con barajar y
    deshacer, `replayActions`, `encodeActions`/`decodeActions` y `shuffleSeed` (los registros
    anteriores siguen siendo válidos).
  - Pista: brillo ámbar que late en el par y, si es un deslizamiento, flecha y celda de destino.
    Repetirla sobre el mismo tablero no gasta otra.
  - Barajar desde la barra de ayudas o la ventana de bloqueo («Barajar (n gratis)»), con las
    fichas volando a su sitio; automático y con aviso breve en Relajado.
  - Deshacer en Relajado: vuelven el par, las fichas desplazadas y los puntos.
  - Combos: barra de la ventana bajo el HUD, «Combo x2», textos «¡Bien!», «¡Genial!»,
    «¡Increíble!» y «Combo Master» con rayos, destello y lluvia de estrellas; puntos flotantes.
  - Puntos en el HUD y victoria con estrellas que caen, puntos, bono de tiempo, tiempo y mejor
    combo.
  - Sombra más grande y elevación de la ficha al arrastrar.
  - Assets: iconos propios en SVG (pausa, pista, barajar, deshacer, estrella llena y vacía);
    `tile_glow`, `tile_shadow`, `tile_highlight` y `fx_*` dibujados por código; sonidos de
    emparejar (3 variantes), combo, Combo Master, pista, barajar, deshacer y estrellas.
  - Consejo del nivel 3 (pista y barajar), `?mode=` en la URL y eventos `hint_used`,
    `shuffle_used`, `undo_used` y `combo_reached`.
  - ADR 0007.

  - Cambios: «Reiniciar» pasa de la barra inferior a la pausa; la victoria muestra puntos y mejor
    combo en lugar de parejas y deslizamientos.
- **Fase 3 — Prototipo jugable (greybox)** (`apps/client`):
  - Escena de juego con Phaser 4: tocar para seleccionar y emparejar, arrastrar con vista previa
    de la pareja, ajuste a la cuadrícula y rebote; resistencia cuando no hay sitio.
  - Alternativa por toques al arrastre: ficha seleccionada → celda vacía de su fila o columna
    (GDD D6).
  - Canvas en píxeles físicos (nítido en 2–3x) y tablero encajado en el hueco que deja el HUD;
    16:9–21:9, tablets 4:3, horizontal y áreas seguras (también las de Capacitor en Android).
  - Animaciones con tweens: reparto, selección, deslizamiento, salida del par, sacudida, rebote y
    tablero atenuado al bloquearse. Respeta «reducir movimiento».
  - HUD HTML (pausa, nivel, fichas restantes, tiempo) y ventanas de pausa (sonido y vibración),
    victoria, bloqueo y consejos de los niveles 1 y 2, en es, en y pt-BR.
  - Fichas placeholder dibujadas por código (forma distinta por familia) y sonidos placeholder
    sintetizados con Web Audio; vibración por `@mahjong/platform`.
  - `GameSession` (estado, cronómetro sin pausas, contadores para la prueba con usuarios),
    niveles con semilla fija por número y bandas del GDD, progreso mínimo en el almacenamiento.
  - Eventos `level_start`, `level_complete`, `level_blocked`, `level_quit`, `tutorial_step` y
    `settings_changed`.
  - Android con Capacitor 8.7 (`apps/client/android`), `pnpm android:apk` y job del CI bajo
    demanda que publica el APK de depuración.
  - `@mahjong/content`: catálogo del set clásico (`CLASSIC_TILES`), pares confusos y pool de tipos
    para los primeros 50 niveles.
  - Protocolo de prueba con usuarios (`docs/playtest-fase3.md`) y ADR 0006.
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
