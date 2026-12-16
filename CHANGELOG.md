# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con
[SemVer](https://semver.org/lang/es/).

## [Sin publicar]

### Añadido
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

### Cambiado
- «Reiniciar» pasa de la barra inferior a la pausa; la barra inferior es para las ayudas.
- La ventana de victoria muestra puntos y mejor combo en lugar de parejas y deslizamientos.

### Añadido (fases anteriores)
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
