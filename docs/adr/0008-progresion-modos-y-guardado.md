# ADR-0008: Progresión por modo, guardado versionado, menús y tutorial

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
La Fase 5 convierte el prototipo en un juego con progresión: 500–1000 niveles por modo, los tres
modos elegibles en un menú con su propio progreso, un guardado que nunca pierde avances (pilar del
GDD), selector de niveles, estadísticas y un tutorial interactivo. Había que decidir dónde vive la
curva de niveles, cómo se guarda una partida a medias para retomarla exactamente igual, cómo se
migra el progreso del prototipo y cómo se hacen los componentes de interfaz del plan (§6.4).

## Decisión

### Curva de niveles en `@mahjong/core` (`progression.ts`)
- `levelPlan(modo, nivel)` da la semilla y los parámetros del generador. **Semilla:**
  `deriveSeed('level', modo, nivel, GENERATOR_VERSION)` (GDD §9): cada modo tiene sus tableros.
- **Parámetros:** dentro de cada banda de `LEVEL_BANDS` (GDD §6) el tablero crece de forma lineal
  (filas, columnas y tipos) y la dificultad avanza hacia la de la banda siguiente; los tipos y la
  densidad varían ±1 / dentro del rango con una semilla propia del nivel (la misma en los tres
  modos). Máximo 10 filas × 7 columnas (wireframe 2.3).
- **Dientes de sierra:** cada 10 niveles uno **largo** (una fila más y tablero lleno) y cada 5 (que
  no sea múltiplo de 10) un **respiro** (30 % menos tipos y −0,2 de dificultad).
- **Nivel 2** (tutorial de deslizar) empieza al 80 % de densidad para que haya deslizamientos desde
  el primer momento (GDD D9).
- `LEVELS_PER_MODE = 1000`; la curva sigue en la banda difícil más allá. `LEVEL_CURVE_VERSION`
  marca los cambios que alteran algún tablero publicado.
- **Validación:** `pnpm levels:curve` genera y resuelve los 1000 niveles de cada modo (3000; unos
  19 s). Va en el CI junto al muestreo de 10 000 tableros por banda.

### Experto: tiempo límite
- `timeLeftMs` e `isTimeRunningOut` (último 20 % o 10 s) en `scoring.ts`. `GameSession` comprueba
  el límite cada 250 ms (`checkTimeUp`): para el reloj, el tablero queda perdido y no admite
  movimientos ni ayudas. Ventana "Se acabó el tiempo" con Reintentar y Menú. La opción "¿Un poco
  más?" (+60 s con anuncio o monedas) es de la Fase 9.

### Guardado (`apps/client/src/save/`)
- **`SaveData` v1** (`saveData.ts`): ajustes (sonido, vibración, último modo), pasos del tutorial,
  progreso por modo (`unlocked` y el mejor resultado de cada nivel ganado: estrellas, puntos,
  tiempo, victorias) y estadísticas (GDD §8.5). Se lee campo a campo con valores por defecto: un
  dato dañado no borra el resto. Un nivel ganado siempre desbloquea el siguiente aunque `unlocked`
  llegue mal. Las versiones futuras añaden su migración en `parseSaveData`.
- **Claves** (`saveStore.ts`): `save` (datos), `save.prev` (la última versión buena: si `save` no se
  puede leer, se recupera de aquí) y `game.<modo>` (partida a medias de cada modo). Se separan
  porque la partida se escribe en cada par y debe ser pequeña; el progreso solo cambia al terminar
  un tablero o un ajuste. Las escrituras van en cola, en orden, y un fallo no rompe el juego.
- **Migración del prototipo:** `prototype.v1` pasa al modo Normal (nivel, sonido, vibración y
  consejos vistos) y se borra.
- **Partida a medias = `semilla + acciones + tiempos`** (`SavedGame`): `GameSession.restore`
  repite cada acción en su tiempo de partida, así los puntos, los combos y el historial de deshacer
  salen idénticos. Se guardan aparte lo que no se deduce de las acciones: pistas usadas, barajadas
  manuales/automáticas, toques fallidos, rebotes y el tiempo jugado. Si cambian las reglas, el
  generador o la curva (versiones), o la semilla ya no coincide, la partida se descarta; el
  progreso del modo se conserva.
- **Momentos de guardado** (GDD §10): cada par, cada ayuda, al pausar, al ir a segundo plano y al
  salir al menú. Las estadísticas se suman **al terminar** un tablero (ganado, sin tiempo o
  abandonado tras jugar algo): una partida retomada no cuenta dos veces.
- **"Otro tablero"** desbloquea el nivel siguiente sin ganar el actual (nunca quedarse atascado).

### Interfaz
- **Pantallas HTML** (`ui/screens.ts`) sobre el canvas: menú principal (modo, Jugar/Continuar,
  progreso, Niveles, Estadísticas, Ajustes), selector de niveles (pestañas de modo, páginas de
  30 niveles en 5 × 6, candado, estrellas, marca de completado, el siguiente nivel resaltado y la
  partida a medias marcada) y estadísticas (general y por modo). En los menús el bucle de Phaser
  se pausa y el HUD se oculta.
- **Componentes en CSS, no imágenes 9-slice:** botones (normal, presionado, desactivado), panel,
  pestañas (`radiogroup` accesible), interruptores, barra de progreso y casilla de nivel. La UI es
  HTML (ADR-0001): con CSS escalan con el texto del sistema, toman la paleta y no pesan. Los 9-slice
  del plan §6.4 quedan para lo que se dibuje en Phaser (marco del tablero, Fase 7).
- **Primera sesión** (wireframes, flujo 1): sin datos guardados se entra directo al nivel 1.
- **Tutorial interactivo** (niveles 1–3, una vez, en cualquier modo): nivel 1, un par de fichas
  vecinas resaltado, el resto del tablero atenuado y bloqueado, mano animada y burbuja de texto;
  nivel 2, la mano arrastra un deslizamiento real (se recalcula tras cada par); nivel 3, las
  ayudas laten con un anillo dorado. Se puede saltar. Sustituye a las ventanas de consejo.
- **Botón atrás:** cierra la ventana superior; en niveles/estadísticas vuelve al menú; en el menú
  decide el sistema (la confirmación de salir llega con la integración nativa, Fase 8).
- `?mode=` y `?level=` siguen abriendo un tablero directamente para pruebas.

### Assets de la fase
- Iconos propios en SVG: atrás, siguiente, ajustes, estadísticas, niveles, jugar, candado,
  completado y reloj de arena; mano del tutorial (`ui_tutorial_hand`); fondo del menú
  `bg_menu_garden` (vectorial, centro tranquilo y detalle en los bordes; se usa tal cual con
  `cover`, sin exportar a WebP).
- Sonidos de interfaz sintetizados (clic, abrir, cerrar, interruptor, página) y del reloj de
  Experto (aviso y tiempo agotado), con su nombre `sfx_*` definitivo en `SFX_ASSETS`.
- Traductor con plurales ICU (`{count, plural, one {…} other {…}}`) con `Intl.PluralRules`.

## Alternativas consideradas
- **Guardar el tablero (snapshot) en lugar de repetir las acciones:** más rápido de cargar, pero
  no recupera el historial de deshacer ni los combos, y no sirve al servidor de la Etapa D. Repetir
  unas decenas de acciones tarda milisegundos.
- **Un solo `SaveData` con la partida dentro:** reescribiría todo el progreso (hasta miles de niveles)
  en cada par.
- **Sumar estadísticas en cada par:** al retomar una partida guardada contaría pares dos veces o
  haría falta otra marca de "ya contado".
- **Parámetros al azar por nivel (como el prototipo):** saltos bruscos de tamaño entre niveles
  vecinos; la curva lineal con dientes de sierra es más predecible y fácil de ajustar.
- **Progreso compartido entre modos:** el GDD pide progreso propio por modo (D5); compartirlo
  obligaría a elegir la dificultad del tablero por modo y no por nivel.
- **Validación con zod:** el núcleo no tiene dependencias y el cliente valida pocos campos; un
  validador a mano evita añadir una dependencia.
- **Imágenes 9-slice para los componentes:** más peso, peor nitidez con escalas de texto grandes.

## Consecuencias
- Los tableros de cada nivel cambian respecto al prototipo (nuevas semillas por modo). El progreso
  del prototipo se conserva como "nivel alcanzado" en Normal.
- `@mahjong/core` exporta `levelPlan`, `levelSeed`, `levelBeat`, `bandForLevel`, `bandProgress`,
  `LEVELS_PER_MODE`, `LEVEL_CURVE_VERSION`, `timeLeftMs` e `isTimeRunningOut`.
- Nuevos eventos de analítica: `screen_view`, `level_resume`; `level_fail` (sin tiempo);
  `tutorial_step` lleva `status` (`shown`, `done`, `skipped`); `level_start` lleva `beat` y `seed`.
- Cualquier cambio en la curva que altere un tablero publicado exige subir `LEVEL_CURVE_VERSION`.
- Pendiente para otras fases: exportar/importar copia de seguridad (Ajustes, Fase 7), "¿Un poco
  más?" (Fase 9), confirmación al salir (Fase 8) y los datos del reto diario y trofeos (Fase 6).
