# Changelog

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/); versiones con
[SemVer](https://semver.org/lang/es/).

## [Sin publicar]

### Añadido
- **Fase 8 — Integración nativa Android** (ADR-0011):
  - `@mahjong/platform/capacitor` con `createCapacitorPlatform()` e `isNativeApp()`; el juego la usa
    dentro de la app y la plataforma web en el navegador.
  - **Guardado nativo** con `@capacitor/preferences`. El primer arranque copia el progreso del
    `localStorage` de los APK anteriores sin pisar nada (el original se conserva). Copia de
    seguridad de Android y transferencia a un teléfono nuevo limitadas al guardado.
  - Vibración nativa (`@capacitor/haptics`), hoja de compartir del sistema (`@capacitor/share`).
  - Ciclo de vida con `@capacitor/app`: pausa y guardado al ir a segundo plano; "atrás" en el menú
    deja la app en segundo plano sin cerrarla. Atrás predictivo activado.
  - Recordatorio diario con `@capacitor/local-notifications` en su propio canal ("Reto diario",
    traducido), como alarma inexacta y sin el permiso de alarmas exactas.
  - Splash de Android 12+ con el símbolo del logo sobre el color del tapete; el juego lo quita al
    mostrar la primera pantalla.
  - Pantalla de borde a borde (`SystemBars` de Capacitor 8) con iconos de las barras oscuros en los
    menús y claros en el tablero; orientación vertical en teléfonos (`@capacitor/screen-orientation`),
    libre en tablets.
  - Servicio nuevo `app` (`AppShellService`: `ready()` y `setSystemBars()`) y canal opcional en
    `DailyNotification`.
  - **Logo final** (`art-source/brand/`): símbolo, versión de una tinta y logos horizontal y
    vertical, claros y oscuros.
  - `pnpm icons` / `pnpm icons:check` (`tools/icons/icons.mjs`): icono adaptativo con capa
    monocroma, iconos de Android 7, icono del splash e icono de notificación desde el logo.
  - Firma de release con la clave de subida de Play App Signing (variables de entorno o
    `keystore.properties`, nunca en Git) y versión desde la etiqueta (`tools/android/version.mjs`).
  - `pnpm android:aab` y job del CI «AAB de release (Android)» en cada etiqueta `v*`, con
    comprobación de la firma. `docs/android-release.md` con la guía de la clave y los secretos.

### Cambiado (Fase 8)
- El job del APK de depuración se elige con la opción `debug` de «Run workflow».
- Los iconos y el splash de la plantilla de Capacitor se sustituyen por los de la marca.

### Añadido (Fase 7)
- **Fase 7 — Arte final, audio, accesibilidad e idiomas** (ADR-0010):
  - **Fichas finales:** 42 caras del set clásico y 42 de alto contraste en SVG
    (`art-source/tiles/`), generadas por `pnpm art:tiles` (`tools/art/tiles.mjs`); `pnpm art:check`
    en el CI. Caracteres como trazos de pincel propios, pares confusos resueltos por la disposición,
    vientos con flecha hacia su punto cardinal y dragones con siluetas distintas. Alto contraste con
    fondo de color por familia y cifras grandes (6 y 9 subrayados).
  - El cliente dibuja cada cara al tamaño exacto de la ficha sobre la base (marfil o ébano) con
    canto, brillo, sombra y número de esquina opcional (letra del punto cardinal en los vientos, en
    el idioma del jugador). Si una cara aún no está lista se ve el símbolo de respaldo y se
    redibuja sola.
  - **Temas del tablero** (Jardín, Casa de té, Noche): fondos `bg_game_*`, tapete con borde de
    madera dibujado al tamaño del tablero, base de ficha y música de cada uno.
  - **Efectos:** estela al arrastrar (`fx_trail`) y confeti de victoria (`fx_confetti`, 6 formas).
  - **Audio final sintetizado:** 37 efectos (con variantes) y 4 piezas de música propias
    (`mus_menu_tea`, `mus_game_calm_01–03`) generadas desde semillas fijas: madera, campanillas FM,
    koto (Karplus-Strong), acordes y reverberación. Volúmenes separados de música y efectos; el
    audio se suspende en segundo plano. Sonidos nuevos: deslizar, repartir, nuevo récord, volver,
    pestaña y deslizador.
  - **Fuentes** Atkinson Hyperlegible Next y Nunito (SIL OFL 1.1, subconjunto latino, 58 kB).
  - **Pantalla de Ajustes:** música y efectos (con volumen), vibración, tema, set de fichas, número
    de esquina, vista previa de las fichas, tamaño de las fichas, tamaño del texto, animaciones
    (como el sistema, reducidas o completas), idioma (automático, español, inglés o portugués),
    recordatorio diario y créditos y licencias. La pausa tiene acceso a Ajustes.
  - Guardado `SaveData` v3 con migración desde v2 (solo valores por defecto).
  - Rendimiento: calidad de efectos según el dispositivo (`?quality=low|high`), indicador de fps
    (`?perf=1`) y `pnpm size` (también en el CI) para el presupuesto de descarga.
  - Paleta v2: bases, fondos de alto contraste, tapetes y fondos de tema, con sus comprobaciones de
    contraste.
  - `docs/testers.md`: plan para reclutar 15–25 testers para la prueba cerrada de la Fase 10.
  - Guía de estilo v1.0 (sección 10, arte final) y ADR 0010.
  - Eventos `theme_changed` (tema y set de fichas) y `settings_changed` para todos los ajustes.

### Cambiado (Fase 7)
- El canvas del tablero es transparente: el fondo del tema es una ilustración CSS.
- "Sonido" pasa a llamarse "Efectos de sonido"; Ajustes deja de ser una ventana y pasa a ser una
  pantalla.
- Las animaciones reducidas las decide el ajuste (por defecto, las del sistema).
- Todos los botones tienen al menos 48 dp de alto (también los pequeños).
- `pnpm assets:build` ya no exporta las caras de las fichas a PNG (se usan los SVG).

### Añadido (Fase 6)
- **Fase 6 — Reto diario, trofeos y metajuego** (ADR-0009):
  - `@mahjong/core`: `dailyPlan(fecha)` con la semilla `hash("daily-AAAA-MM-DD")` de la fecha local,
    banda media y ritmo semanal (lunes más corto, fin de semana con 10 filas), `DAILY_VERSION`;
    días jugables (hoy y los pasados del mes en curso), trofeos del mes (bronce 10 días, plata 20,
    oro todos), rachas (solo retos completados el mismo día) y utilidades de fechas.
  - `@mahjong/content`: 12 trofeos mensuales y 26 logros como datos, con premios de 50/100/200.
  - Tarjeta "Reto de hoy" en el menú (fecha, racha, insignia "Nuevo", jugar/continuar o ver el
    calendario), monedas en la barra superior y accesos a Trofeos y Logros.
  - Calendario del reto: trofeo del mes y lo que falta para el siguiente metal, sellos, hoy
    resaltado, días futuros bloqueados y meses cerrados, partida a medias, racha y mejor racha,
    navegación entre meses y botón para jugar, continuar o repetir cada día.
  - Victoria del reto con el sello animado, monedas y logros nuevos → calendario con el sello
    cayendo en su día → "¡Nuevo trofeo!" con brillo → oferta del recordatorio la primera vez.
  - Vitrina de trofeos por año (metal o silueta gris; al tocar, los días completados) y pantalla de
    logros con su progreso.
  - Monedas ("hojas de té"): niveles nuevos y estrellas nuevas, reto diario, primer Combo Master
    del día y logros. Se gastan desde la Fase 9.
  - Recordatorio diario opcional (notificación local a las 10:00, desactivado por defecto), en
    Ajustes donde la plataforma tiene notificaciones locales.
  - Estadísticas del reto diario (completados, racha actual y mejor, días del mes, mejor tiempo y
    puntuación), trofeos, logros y monedas ganadas.
  - Guardado `SaveData` v2 (reto diario, trofeos, logros, monedas y ajustes del recordatorio) con
    migración desde v1; reto a medias en su propia clave `game.daily`; los logros que ya se
    cumplían se dan al abrir el juego.
  - Assets: 12 trofeos SVG teñidos por CSS, 10 iconos de insignias con marco CSS, sello del reto,
    cofre de recompensa, fondo `bg_calendar_tea`, iconos de calendario, trofeo, logro, campana y
    moneda; colores de los metales en la paleta; sonidos del sello, recompensa, trofeo y logro;
    `pnpm assets:build` exporta `art-source/meta/`.
  - Eventos `daily_start`, `daily_resume`, `daily_complete`, `daily_quit`, `trophy_earned`,
    `achievement_unlocked`, `coins_earned` y `notification_optin`.

### Cambiado (Fase 6)
- El aviso breve (toast) se ve también sobre los menús.
- La victoria muestra las monedas ganadas y los logros nuevos; la pausa y el bloqueo del reto no
  ofrecen "Otro tablero".

### Añadido (Fase 5)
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

### Cambiado (Fase 5)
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
