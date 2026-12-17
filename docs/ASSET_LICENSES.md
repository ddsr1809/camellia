# Registro de licencias de assets

Una fila por asset o paquete de assets (plan maestro §6.10). `pnpm assets:check` exige que cada
archivo de `art-source/` y de `apps/client/public/assets/` esté cubierto por alguna fila; el CI
falla si no.

**Cómo se compara la primera columna** (el texto entre comillas invertidas):

- Si contiene `/`, es una ruta desde la raíz del repositorio: `` `art-source/audio/sfx/kenney_ui/*` ``.
- Si no, se compara con el **nombre del asset**: el nombre del archivo sin extensión ni sufijos
  `@2x`/`@3x`/`.9`. Así una fila `` `tile_bamboo_*` `` cubre la fuente SVG y todas sus exportaciones.
- `*` = cualquier texto sin `/`; `**` = cualquier texto, incluidas carpetas.

**Licencias aceptadas**: propia (trabajo de ddsr1809 o encargo con cesión de derechos), CC0,
SIL OFL (fuentes) y licencias comerciales que permitan uso en apps y juegos. Si la licencia pide
atribución, marcarlo y añadir el crédito en la pantalla de créditos.

**Arte generado con IA**: indicar la herramienta y sus términos de uso comercial en «Notas»;
retocarlo a mano y no usarlo para el logo ni la marca.

| Archivo o patrón | Autor | Fuente / URL | Licencia | Atribución | Fecha | Notas |
|---|---|---|---|---|---|---|
| `logo_*` | ddsr1809 | `art-source/brand/` (dibujado a mano en SVG) | Propia | No | 2026-12-17 | Logo final (Fase 8): símbolo (ficha con camelia y hojas de té), símbolo de una tinta y logos horizontal y vertical, claros y oscuros. El texto es Nunito ExtraBold (SIL OFL 1.1) convertido a trazos. Sin IA |
| `apps/client/android/app/src/main/res/**` | ddsr1809 | Generados con `pnpm icons` (`tools/icons/icons.mjs`) desde `art-source/brand/logo_symbol*.svg` | Propia | No | 2026-12-17 | Icono adaptativo (frente, fondo y monocromo), iconos de Android 7, splash de Android 12+ e icono de notificación (Fase 8). Sustituyen a los de la plantilla de Capacitor |
| `ui_icon_*` | ddsr1809 | `art-source/ui/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Iconos de pausa, pista, barajar y deshacer (Fase 4); atrás, siguiente, ajustes, estadísticas, niveles, jugar, candado, completado y reloj de arena (Fase 5); calendario, trofeo, logro (medalla), campana y moneda "hoja de té" (Fase 6). Trazo 2,5 a 24 dp, extremos redondeados (guía de estilo §4) |
| `ui_tutorial_*` | ddsr1809 | `art-source/ui/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Mano del tutorial (Fase 5). La punta del dedo está en (24, 6) de 64×64 |
| `bg_menu_*` | ddsr1809 | `art-source/backgrounds/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Fondo del menú "té y jardín de camelias" (Fase 5). Vectorial: el cliente lo usa tal cual con `background-size: cover`; centro tranquilo para los botones |
| `ui_star_*` | ddsr1809 | `art-source/ui/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Estrella llena y vacía de la pantalla de victoria (Fase 4) |
| `bg_calendar_*` | ddsr1809 | `art-source/backgrounds/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Fondo del calendario, la vitrina de trofeos y los logros (Fase 6): papel de arroz, bambú, camelias y mesa de té; centro limpio. Vectorial, se usa tal cual con `cover` |
| `trophy_month_*` | ddsr1809 | `art-source/meta/trophies/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | 12 trofeos mensuales (Fase 6): farolillo, abanico, camelia, cometa, tetera, sombrilla, campanilla, koi, luna, arce, taza y pino. En oro; el bronce, la plata y la silueta gris se aplican con CSS |
| `badge_*` | ddsr1809 | `art-source/meta/badges/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Iconos internos de las insignias de logros (Fase 6); el marco del metal es CSS |
| `stamp_*` | ddsr1809 | `art-source/meta/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Sello del reto diario: camelia en tinta roja (Fase 6). Animación de estampar por CSS |
| `chest_*` | ddsr1809 | `art-source/meta/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Cofre de recompensa cerrado y abierto (Fase 6) |
| `tile_*` | ddsr1809 | `art-source/tiles/classic/` y `art-source/tiles/high-contrast/`, generados con `pnpm art:tiles` (`tools/art/tiles.mjs`) | Propia | No | 2026-12-16 | 42 caras del set clásico y 42 de alto contraste (Fase 7). Primitivas y trazos de pincel propios (萬, 東, 南, 西, 北, 中 son trazos, no texto de una fuente). Sin IA. La base, el canto, la sombra y el número de esquina los dibuja el cliente por código |
| `bg_game_*` | ddsr1809 | `art-source/backgrounds/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Fondos de juego "Jardín", "Casa de té" y "Noche" (Fase 7). Centro liso detrás del tablero, detalle en los bordes. Vectoriales, se usan con `cover` |
| `apps/client/src/assets/fonts/atkinson_hyperlegible_next_*` | The Atkinson Hyperlegible Next Project Authors (Braille Institute) | https://github.com/googlefonts/atkinson-hyperlegible-next (vía `@fontsource/atkinson-hyperlegible-next` 5.3.1, subconjunto latino, pesos 400 y 700) | SIL OFL 1.1 | Sí (aviso de licencia) | 2026-12-16 | Texto de la interfaz (guía de estilo §3). Licencia en `OFL-AtkinsonHyperlegibleNext.txt` junto a las fuentes; crédito en Ajustes → Créditos |
| `apps/client/src/assets/fonts/nunito_*` | The Nunito Project Authors (Vernon Adams y otros) | https://github.com/googlefonts/nunito (vía `@fontsource/nunito` 5.3.1, subconjunto latino, pesos 700 y 800) | SIL OFL 1.1 | Sí (aviso de licencia) | 2026-12-16 | Títulos, números y número de esquina de las fichas. Licencia en `OFL-Nunito.txt`; crédito en Ajustes → Créditos |
| `sfx_*`, `mus_*` | ddsr1809 | Sintetizados en tiempo real por el cliente (`apps/client/src/audio/`): no hay archivos | Propia | No | 2026-12-16 | 37 efectos (con variantes) y 4 piezas de música generadas desde semillas fijas (Fase 7, ADR-0010). Si se sustituyen por grabaciones o encargos, cada archivo necesita su fila |
