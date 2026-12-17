# art-source

Archivos **fuente editables** de arte y audio (plan maestro §6.10). Lo que usa el juego se genera
con `pnpm assets:build` en `apps/client/public/assets/`; nunca se edita a mano.

Los binarios (`.kra`, `.psd`, `.png`, `.wav`…) van en **Git LFS** (ver `.gitattributes` y
`docs/adr/0004-assets-y-git-lfs.md`). Antes de añadir el primero, en cada máquina:

```bash
git lfs install
```

| Carpeta | Contenido | Formato fuente | Se exporta a |
|---|---|---|---|
| `tiles/classic/` | 42 caras del set clásico (las genera `pnpm art:tiles`) | SVG | El cliente usa el SVG (ADR-0010) |
| `tiles/high-contrast/` | 42 caras de alto contraste (`pnpm art:tiles`) | SVG | El cliente usa el SVG (ADR-0010) |
| `ui/` | Iconos y componentes de interfaz | SVG (o `.fig` como referencia) | `assets/ui/*.png` @2x/@3x |
| `meta/` | Metajuego: trofeos mensuales (`trophies/`), iconos de insignias (`badges/`), sello del reto y cofre | SVG | `assets/meta/*.png` @2x/@3x |
| `backgrounds/` | Fondos (menú, calendario y los 3 de juego: `bg_game_*`) | SVG, o `.kra`/`.psd` + PNG exportado | SVG: se usa tal cual; PNG: `assets/bg/*.webp` |
| `brand/` | Logo final: símbolo a color (`logo_symbol`) y de una tinta (`logo_symbol_mono`), logos horizontal y vertical, claros y oscuros | SVG (texto convertido a trazos) | Iconos y splash de Android con `pnpm icons` (Fase 8) |
| `postcards/` | Postales de eventos | `.kra`/`.psd` + PNG exportado | `assets/bg/*.webp` |
| `audio/sfx/` | Efectos grabados o encargados (los de lanzamiento se sintetizan, ADR-0010) | WAV 44,1 kHz | `assets/audio/*.m4a` (mono) |
| `audio/music/` | Música grabada o encargada (la de lanzamiento se sintetiza, ADR-0010) | WAV estéreo | `assets/audio/*.m4a` (estéreo) |

## Caras de las fichas

Los SVG de `tiles/` **no se editan a mano**: se generan con `pnpm art:tiles` desde
`tools/art/tiles.mjs` (primitivas y trazos en una retícula de 80×100). Para cambiar un diseño se
cambia el generador y se vuelve a ejecutar; `pnpm art:check` (también en el CI) falla si los SVG
no coinciden con el generador. El marfil `#FBF7EC` es el color de la cara: el cliente lo cambia por
el de la base elegida.

## Convenciones

- **Nombres**: minúsculas, `snake_case` y prefijo por tipo: `tile_bamboo_03`, `tile_dragon_red`,
  `ui_btn_primary`, `ui_icon_hint`, `bg_garden_day`, `fx_spark`, `sfx_match_01`,
  `mus_game_calm_02`, `trophy_month_01`, `badge_streak`, `stamp_daily`, `postcard_xmas_04`. Sufijo `.9` para imágenes 9-slice
  (`ui_panel_main.9.svg`). `pnpm assets:check` lo comprueba.
- **SVG a tamaño lógico (1x)**: el `width`/`height` del SVG es el tamaño en dp. La exportación lo
  multiplica por 2 y 3. Ejemplo: cara de ficha 80×100 → 160×200 @2x y 240×300 @3x.
- **Raster**: los archivos `.kra`/`.psd` se guardan junto a un PNG exportado con el mismo nombre
  (`bg_garden_day.kra` + `bg_garden_day.png`); el script convierte el PNG.
- **Trofeos**: un SVG por mes, dibujado en oro. Las piezas de metal llevan las clases `metal`,
  `metal-line`, `metal-light` y `metal-light-line`; la interfaz las tiñe de bronce, plata o gris
  (sin trofeo) con CSS, así no hacen falta 36 archivos (plan §6.6).
- **Licencias**: todo archivo nuevo necesita su fila en `docs/ASSET_LICENSES.md` antes del commit;
  si no, `pnpm assets:check` (y el CI) fallan.

## Logo e iconos de la app

`brand/logo_symbol.svg` es la fuente única del icono y del splash: `pnpm icons`
(`tools/icons/icons.mjs`) genera desde él (y desde `logo_symbol_mono.svg`) todos los recursos de
Android en `apps/client/android/app/src/main/res/`; `pnpm icons:check` (también en el CI) falla si
falta alguno o tiene otro tamaño. La ficha ocupa x 36–164, y 20–180 de la retícula de 200×200: no
moverla sin revisar las zonas seguras del script. Los logos horizontal y vertical llevan una copia
del símbolo y el texto ya convertido a trazos (Nunito ExtraBold): si cambia el símbolo, se
actualizan a mano.
