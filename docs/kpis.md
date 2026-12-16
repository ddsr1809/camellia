# KPIs y medición

> Estado: **v0.1 (Fase 0)**. Los objetivos son **iniciales** para tener una referencia; se recalibran con los datos de la beta cerrada (Fase 10) y del lanzamiento escalonado (Fase 11).
> Herramientas previstas: Firebase Analytics + Crashlytics (o Sentry) + Remote Config (Fase 9).

## 1. KPIs principales

| KPI | Definición | Objetivo inicial | Alarma |
|---|---|---|---|
| **Retención D1** | % de instalaciones que abren el juego al día siguiente | ≥ 40 % | < 30 % |
| **Retención D7** | % que juega el día 7 | ≥ 15 % | < 10 % |
| **Retención D30** | % que juega el día 30 | ≥ 6 % | < 4 % |
| **Niveles por sesión** | Media de tableros completados por sesión (incluye reto diario) | 2–4 | < 1,5 |
| **Duración de sesión** | Mediana en minutos | 6–12 min | < 3 min |
| **Sesiones por día (DAU)** | Media de sesiones por usuario activo | ≥ 2 | < 1,3 |
| **Abandono por nivel** | % de jugadores que empiezan el nivel N y no vuelven a jugar | Sin picos > 2× la media de los 10 niveles vecinos | Pico en un nivel concreto |
| **Uso de pistas** | Pistas por nivel completado, por modo | Relajado libre; Normal 0,3–1,0 | Normal > 1,5 (demasiado difícil) |
| **Uso de barajar** | Barajados por nivel | < 0,3 en Normal | > 0,6 |
| **Reto diario** | % de DAU que completa el reto del día | ≥ 35 % | < 20 % |
| **ARPDAU** | Ingresos (anuncios + compras) / DAU | Medir; referencia a fijar tras 2 semanas | — |
| **% pagadores** | Usuarios con ≥ 1 compra / usuarios activos del mes | ≥ 1 % | < 0,3 % |
| **Anuncios con recompensa por DAU** | Vistas completas / DAU | 1–3 | > 5 (economía demasiado ajustada) |
| **Estabilidad** | Usuarios sin cierres inesperados | ≥ 99,5 % | < 99 % |
| **Valoración en tienda** | Media de los últimos 90 días | ≥ 4,5 | < 4,2 |

## 2. Embudo de la primera sesión (FTUE)
`app_open` → `consent_done` → `tutorial_step(1)` → `tutorial_step(2)` → `tutorial_step(3)` → `level_complete(1..3)` → `daily_start` → `level_start(4)`.
Objetivo: ≥ 85 % completa el tutorial; ≥ 70 % llega al nivel 4.

## 3. Eventos de analítica

| Evento | Parámetros | KPI que alimenta |
|---|---|---|
| `screen_view` | `screen` (menu/levels/stats/calendar/trophies/achievements), `mode` | Uso de los menús |
| `level_start` / `level_resume` | `mode`, `level`, `seed`, `band`, `beat` (normal/breather/long), `rows`, `cols`, `kinds`, `target_s` | Niveles por sesión, abandono, partidas retomadas |
| `level_complete` | `mode`, `level`, `time_s`, `stars`, `score`, `hints`, `shuffles`, `max_combo`, `slides`, `taps` | Dificultad, estrellas |
| `level_blocked` | `mode`, `level`, `tiles_left`, `action` (shuffle/restart/quit) | Curva de dificultad |
| `level_fail` | `mode`, `level`, `tiles_left` (solo Experto, sin tiempo) | Dificultad de Experto |
| `level_quit` | `mode`, `level`, `tiles_left`, `time_s` | Abandono |
| `hint_used` | `mode`, `level`, `source` (free/coins/ad) | Uso de pistas |
| `shuffle_used` | `mode`, `level`, `source` (auto/free/coins/ad), `quality` | Uso de barajar |
| `undo_used` | `mode`, `level` (solo Relajado) | Uso de deshacer |
| `combo_reached` | `level_of_combo` (2–5, una vez por nivel de combo y tablero), `mode` | Diversión, logros |
| `daily_start` / `daily_resume` | `daily` (fecha), `seed`, `daily_version`, `rows`, `cols`, `kinds`, `target_s` | Reto diario |
| `daily_complete` | `daily`, `on_time` (el reto de hoy), `first` (primera vez ese día), `time_s`, `stars`, `score`, ayudas | Reto diario, rachas |
| `daily_quit` | `daily`, `tiles_left`, `time_s` | Abandono del reto |
| `trophy_earned` | `month`, `tier` | Metajuego |
| `achievement_unlocked` | `id`, `tier` | Metajuego |
| `coins_earned` | `amount`, `source` (modal/toast/boot) | Economía |
| `notification_optin` | `enabled`, `requested`, `source` (offer/settings) | Retención (recordatorio) |
| `postcard_earned` | `event_id`, `index` | Eventos |
| `ad_offer` / `ad_watched` | `placement`, `type` (rewarded/interstitial) | Monetización |
| `purchase` | `product_id`, `price`, `currency` | Monetización |
| `tutorial_step` | `step` (tap/slide/helpers), `status` (shown/done/skipped), `mode` | FTUE |
| `settings_changed` | `key`, `value` (también el modo elegido en el menú) | Accesibilidad (qué se usa), modos |
| `theme_changed` | `tile_set`, `background` | Temas |
| `backup_export` / `backup_import` | `ok` | Diferenciador frente al original |

Reglas: sin datos personales en los parámetros; `seed` permite reproducir tableros problemáticos; los eventos se envían en lote y funcionan sin conexión.

## 4. Revisión
- **Semanal** (desde la Fase 11): retención por cohorte, abandono por nivel (top 10), uso de ayudas por modo, ingresos, cierres.
- **Antes de cada actualización:** comparar la cohorte de la versión nueva con la anterior.
- Las decisiones de ajuste (dificultad, frecuencia de anuncios, recompensas) se aplican por **Remote Config** y se anotan en `docs/adr/` o en el changelog.
