# ADR-0009: Reto diario, trofeos mensuales, logros y monedas

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
La Fase 6 añade el metajuego que da el **hábito diario** (pilar del GDD): un reto nuevo cada día,
un calendario con sellos, un trofeo por mes, logros y un aviso diario opcional. Había que decidir
cómo se genera el tablero del día sin servidor, qué días se pueden jugar, cómo cuentan la racha y
los trofeos, dónde viven los datos, cómo se guarda una partida a medias del reto junto a las de los
modos, cómo se dibujan 36 trofeos y 20–30 insignias sin multiplicar el arte y qué pasa con las
recompensas (monedas) antes de que exista la tienda.

## Decisión

### Núcleo: `@mahjong/core` (`daily.ts`)
- **Tablero del día:** semilla `dailySeed(fecha)` = `hash("daily-AAAA-MM-DD")` con la **fecha local**
  del jugador (GDD §8.1). Mismo tablero para todos ese día, sin servidor ni conexión. Se juega en
  **Normal** (`DAILY_MODE`) para que sea comparable (GDD §4).
- **Parámetros** desde la misma semilla, en la banda media: 6–7 columnas, 14–24 tipos, densidad
  85–100 % y dificultad ~0,5 (tiempo objetivo de 1,5 a 6 minutos). **Ritmo semanal:** el lunes es
  un "respiro" (8 filas, menos tipos), de martes a viernes 8–9 filas y el fin de semana 10 filas
  con el tablero lleno. `DAILY_VERSION` marca los cambios que alteran algún tablero; una partida a
  medias de otra versión se descarta.
- **Qué días se juegan** (`dailyAvailability`): hoy y los días pasados **del mes en curso**, sin
  límite; los futuros están bloqueados y los meses anteriores, cerrados (GDD §8.1). Repetir un día
  ya sellado mejora su récord, pero no vuelve a pagar ni a sellar.
- **Trofeo del mes** (`trophyTier`, `nextTrophy`): bronce con 10 días, plata con 20 y oro con todos
  los días del mes (GDD §8.2).
- **Racha** (`dailyStreaks`): días seguidos en los que se completó el reto **de ese mismo día**. Se
  mantiene viva hasta el final del día siguiente. Jugar días pasados rellena el calendario y cuenta
  para el trofeo, pero no alarga la racha: si no, un jugador podría conseguir "racha de 30" en una
  tarde a final de mes.
- Utilidades de fechas puras (`AAAA-MM-DD` como texto, `Date.UTC` sin zonas horarias). La fecha
  local se calcula en el cliente (`todayIso`): el núcleo no lee el reloj.

### Contenido: `@mahjong/content` (`meta.ts`)
- **Trofeos:** un objeto por mes (`MONTHLY_TROPHIES`): farolillo, abanico, camelia, cometa, tetera,
  sombrilla, campanilla de viento, koi, luna de la cosecha, hoja de arce, taza de té y pino nevado.
- **Logros:** 26 (`ACHIEVEMENTS`, GDD §8.3) definidos como datos: `id` estable, métrica, objetivo,
  metal e icono. Métricas: parejas, parejas deslizando, Combo Master, niveles, niveles con 3
  estrellas, modos, victorias en Experto, retos completados, mejor racha, trofeos y trofeos de oro.
  Los textos van en i18n (`achievement.<id>` y `achievementGoal.<métrica>` con plurales ICU).

### Guardado: `SaveData` v2
- Se añaden `daily` (mejor resultado de cada día y **fecha en que se completó**, que decide la
  racha), `trophies` (mejor metal de cada mes), `achievements` (id → fecha), `wallet` (monedas,
  total ganado y último día del bono de Combo Master), `stats.daily` y los ajustes
  `dailyReminder` y `reminderOffered`.
- **Migración v1 → v2:** solo rellena valores por defecto (los campos nuevos no existían). Los
  trofeos guardados nunca bajan de lo que dicen los días completados. Los logros de ids
  desconocidos se conservan (vienen de una versión más nueva).
- **Partida a medias del reto:** clave propia `game.daily` (una sola, de cualquier fecha), aparte de
  `game.<modo>`; el reto se juega en Normal pero no pisa la partida de Normal. `SavedGame.daily`
  lleva la fecha y `curveVersion` guarda `DAILY_VERSION`. `GameSession` acepta
  `{ daily: 'AAAA-MM-DD' }` y expone `slot` (`modo` o `daily`). Un reto a medias de un mes ya
  cerrado se cuenta como abandonado al abrir.
- El reto **no cuenta como nivel del modo** (`stats.daily` en lugar de `byMode.normal`), pero sí
  en las estadísticas generales (parejas, tiempo, combos).
- `recordGame` sella el día, paga, sube el trofeo y desbloquea los logros al terminar el tablero
  (como el resto de estadísticas, ADR-0008). `rewardsBetween(antes, después)` dice qué cambió para
  enseñarlo. Al abrir el juego se desbloquean los logros que ya se cumplían con datos anteriores.

### Monedas ("hojas de té", GDD §7.1)
- Se **ganan desde esta fase**: primer nivel completado (10 + 5 por estrella), estrellas nuevas al
  mejorar un nivel (5 cada una), primer reto de cada día (50), primer Combo Master del día (20) y
  logros (50/100/200 según el metal). Se ven en el menú y en la victoria.
- Se **gastan desde la Fase 9** (pistas, barajar, +60 s y temas), junto con los anuncios y las
  compras. Ganarlas antes da sentido al cofre y a los logros, y la economía se puede ajustar con
  datos reales de la beta.

### Interfaz
- **Menú:** tarjeta "Reto de hoy" arriba (fecha, racha, insignia "Nuevo" si está pendiente; jugar,
  continuar o ver el calendario si ya se hizo), monedas en la barra superior y cuatro accesos:
  Niveles, Trofeos, Logros y Estadísticas. El menú se desplaza si no cabe.
- **Calendario** (wireframe 2.7): trofeo del mes con su progreso y lo que falta para el siguiente
  metal, cuadrícula del mes con el primer día de la semana del idioma (`Intl.Locale` →
  `weekInfo`), hoy resaltado, sellos, días futuros bloqueados, partida a medias marcada, racha
  actual y mejor racha. Al tocar un día se ve su resultado y el botón para jugar, continuar o
  repetirlo. Se navega por los meses desde el primero con datos.
- **Vitrina de trofeos** (wireframe 2.8): por año, 12 casillas con el trofeo en su metal o la
  silueta gris; al tocar se cuentan los días completados.
- **Logros:** lista con insignia, descripción, fecha o progreso.
- **Flujo del reto** (wireframes, flujo 2): victoria con el **sello** animado, monedas y logros →
  "Ver calendario" con el sello cayendo en su día → ventana **"¡Nuevo trofeo!"** si sube de metal
  → oferta del recordatorio la primera vez. Si se vuelve al menú, las ventanas pendientes salen
  allí. En el reto no hay "Otro tablero".
- **Recordatorio diario:** notificación local opcional a las 10:00 (`REMINDER`), **desactivada por
  defecto**; se ofrece una sola vez tras completar el primer reto y se cambia en Ajustes. Solo
  aparece donde la plataforma tiene notificaciones locales: en la web no; en Android llega con el
  plugin de la Fase 8 (la interfaz `NotificationsService` ya existe). Se vuelve a programar al
  abrir para que el texto siga el idioma.

### Assets
- **Trofeos:** 12 SVG en oro (`trophy_month_01`…`12`); el metal se cambia con CSS sobre las clases
  `metal`, `metal-line`, `metal-light` y `metal-light-line` (bronce, plata y silueta gris). Es la
  opción "12 diseños × tinte" del plan §6.6: 12 archivos en lugar de 36.
- **Insignias:** marco CSS del metal (círculo con borde y brillo interior) + 10 iconos internos
  (`badge_*`), la "plantilla de marco + icono" del plan.
- **Sello** (`stamp_daily`): camelia en tinta roja. La animación de estampar (caída, golpe y
  asiento) es CSS en lugar de una hoja de sprites de 6–8 frames: pesa menos, es nítida a cualquier
  escala y respeta "reducir animaciones".
- **`fx_shine`:** brillo que barre el trofeo nuevo, en CSS (como los demás efectos, ADR-0007).
- Cofre de recompensa cerrado y abierto (`chest_reward_*`), fondo del calendario, la vitrina y los
  logros (`bg_calendar_tea`), iconos de calendario, trofeo, logro, campana y moneda.
- Colores de los metales en la paleta (`gold/silver/bronze` con sus variantes oscura y clara, y
  `locked`) con su contraste comprobado.
- Sonidos placeholder `sfx_daily_stamp`, `sfx_reward`, `sfx_trophy` y `sfx_achievement`.
- `pnpm assets:build` exporta también `art-source/meta/` a PNG @2x/@3x.

## Alternativas consideradas
- **Reto con servidor:** permitiría cambiar el tablero o detectar trampas, pero rompe "sin conexión"
  y no hace falta hasta los rankings (Etapa D), que reproducirán la partida con la misma semilla.
- **Fecha UTC para el reto:** el mismo instante para todos, pero el reto cambiaría a media tarde en
  América; el GDD pide la fecha local.
- **Racha por días jugados (cualquier fecha):** más generosa, pero trivial de inflar a final de mes.
- **Guardar el reto a medias en `game.normal`:** obligaría a elegir entre el reto y el nivel de
  Normal; con una clave propia se pueden tener los dos a medias.
- **36 imágenes de trofeos o una hoja de sprites para el sello:** más peso y trabajo de arte sin
  ganar nada frente a tintar con CSS y animar con CSS.
- **Monedas solo desde la Fase 9:** el cofre y los premios de los logros quedarían vacíos; ganarlas
  ya permite medir la economía en la beta antes de poner precios.

## Consecuencias
- `@mahjong/core` exporta `dailyPlan`, `DAILY_VERSION`, `DAILY_MODE`, `dailyAvailability`,
  `isDailyPlayable`, `trophyTier`, `nextTrophy`, `trophyGoal`, `compareTiers`, `dailyStreaks` y
  utilidades de fechas (`toIsoDate`, `parseIsoDate`, `addDays`, `daysBetween`, `daysInMonth`,
  `weekdayOf`, `monthOf`, `monthDates`, `shiftMonth`…).
- `@mahjong/content` exporta `MONTHLY_TROPHIES`, `ACHIEVEMENTS` y `ACHIEVEMENT_REWARDS`.
- Nuevos eventos de analítica: `daily_start`, `daily_resume`, `daily_complete` (`on_time`,
  `first`), `daily_quit`, `trophy_earned`, `achievement_unlocked`, `coins_earned` y
  `notification_optin`; `screen_view` con `calendar`, `trophies` y `achievements`.
- Cambiar un tablero del reto exige subir `DAILY_VERSION`; cambiar el id de un logro lo haría
  perder a quien ya lo tiene (no se cambian nunca).
- Pendiente para otras fases: programar la notificación nativa (plugin de notificaciones locales,
  Fase 8), gastar monedas (Fase 9), rankings del reto (Fase 15) y sellos y trofeos de temporada
  (Fase 12).
