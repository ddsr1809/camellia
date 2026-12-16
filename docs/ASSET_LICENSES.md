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
| `apps/client/android/app/src/main/res/**` | Ionic (plantilla de Capacitor) | https://github.com/ionic-team/capacitor | MIT | No | 2026-12-16 | Iconos y splash por defecto del APK de depuración. Se sustituyen con `pnpm icons` en la Fase 8 |
| `ui_icon_*` | ddsr1809 | `art-source/ui/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Iconos de pausa, pista, barajar y deshacer (Fase 4); atrás, siguiente, ajustes, estadísticas, niveles, jugar, candado, completado y reloj de arena (Fase 5). Trazo 2,5 a 24 dp, extremos redondeados (guía de estilo §4) |
| `ui_tutorial_*` | ddsr1809 | `art-source/ui/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Mano del tutorial (Fase 5). La punta del dedo está en (24, 6) de 64×64 |
| `bg_menu_*` | ddsr1809 | `art-source/backgrounds/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Fondo del menú "té y jardín de camelias" (Fase 5). Vectorial: el cliente lo usa tal cual con `background-size: cover`; centro tranquilo para los botones |
| `ui_star_*` | ddsr1809 | `art-source/ui/` (dibujado a mano en SVG) | Propia | No | 2026-12-16 | Estrella llena y vacía de la pantalla de victoria (Fase 4) |
