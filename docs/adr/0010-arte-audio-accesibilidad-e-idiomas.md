# ADR-0010: Arte final, audio, accesibilidad, temas e idiomas

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
La Fase 7 convierte el prototipo en una beta "con apariencia de producto final": 42 fichas
clásicas y 42 de alto contraste, 2 bases de ficha, 3 fondos de juego, marco del tablero, efectos,
35–40 sonidos, 4 piezas de música, fuentes, ajustes de accesibilidad, tema e idioma. Restricciones:

- Descarga inicial ≤ 60 MB, 60 fps en gama media y ≥ 30 fps en gama baja, arranque ≤ 3 s.
- Todo el arte y el audio con licencia clara para uso comercial (`docs/ASSET_LICENSES.md`).
- Los parches de cada fase se aplican con `git am`: los binarios en Git LFS (ADR-0004) no viajan en
  un parche (solo sus punteros), así que conviene que las fuentes sean texto.
- Público mayor: legibilidad por encima de todo, nada que se distinga solo por color, texto que
  crece con el sistema, objetivos táctiles de 48 dp, animaciones que se pueden reducir.

## Decisión

### Fichas: SVG generados y dibujados al tamaño de la ficha (sin atlas)
- Las **84 caras** son SVG en `art-source/tiles/` generados por `tools/art/tiles.mjs`
  (`pnpm art:tiles`; `pnpm art:check` en el CI comprueba que están al día). Son primitivas y trazos
  propios en una retícula de 80×100: círculos, cañas, un pájaro, flores, y los caracteres
  (萬, 東, 南, 西, 北, 中, 一…九) como **trazos de pincel**, no texto, para no depender de fuentes
  CJK del dispositivo ni meter texto en las imágenes.
- Pares confusos resueltos por forma: 6 círculos (2×3) frente a 9 (3×3), 7 (diagonal + cuadrado)
  frente a 8 (2×4), 7 bambúes (1 + 3 + 3) frente a 8 ("M" sobre "W"); vientos con una flecha
  en el borde que apunta a su punto cardinal; dragones con siluetas distintas (中 rojo, hoja verde,
  marco azul).
- **Alto contraste:** fondo de color sólido por familia (`hc*` en la paleta, contraste ≥ 4,5:1
  comprobado con `pnpm contrast`), símbolo simplificado y cifra grande; 6 y 9 subrayados; vientos
  con flecha grande.
- El cliente empaqueta los SVG (`import.meta.glob` + `?raw`, ~2 kB comprimidos cada uno), los
  decodifica como imágenes al elegir un set (`TileArt`) y los **dibuja al tamaño exacto de la
  ficha** en un canvas junto con la base, el canto, la sombra y el número de esquina
  (`tileTextures.ts`). Se ven nítidos en cualquier densidad sin exportar PNG @2x/@3x ni empaquetar
  atlas, y no ocupan LFS. `pnpm assets:build` deja de exportar `tiles/`.
- **Bases** (marfil y ébano) y **marco del tablero** por código desde la paleta: se adaptan a
  cualquier tamaño como un 9-slice, sin imágenes. **Número de esquina** por código con Nunito; en
  los vientos es la letra del punto cardinal en el idioma del jugador (E/S/O/N, E/S/W/N, L/S/O/N).
- Los **efectos** nuevos (`fx_trail`, `fx_confetti` con 6 formas) siguen el criterio de ADR-0007:
  texturas blancas dibujadas por código y teñidas.

### Temas como datos
- `themes.ts`: cada tema une fondo (SVG `bg_game_*`, CSS `cover` detrás del canvas transparente de
  Phaser), tapete (fieltro y borde), base de ficha y música. Jardín y Casa de té usan la base
  marfil; Noche, la base ébano. El set de caras se elige aparte (N bases × M sets, plan §6.2).

### Audio sintetizado
- Todos los efectos (37 con variantes) y las 4 piezas de música se **sintetizan en tiempo real**
  con Web Audio (`audio/engine.ts`): madera filtrada para las fichas, campanillas FM, cuerda pulsada
  tipo koto (Karplus-Strong precalculado a 22 kHz), acordes suaves, tambor grave y soplos de ruido,
  con compresor y reverberación corta generada.
- La música (`audio/music.ts`) es una **partitura generada desde una semilla fija** por pieza
  (pentatónicas, 4 secciones de 8 compases, 1,7–2,2 minutos, sin cortes al repetir) que se programa
  con 0,3 s de antelación. Menú: `mus_menu_tea`; juego: una por tema.
- 0 bytes de descarga, sin licencias de terceros y fácil de ajustar. Los nombres de asset
  (`sfx_*`, `mus_*`) se mantienen: si más adelante se encarga música o se graban efectos, se
  cambia la receta por la reproducción del `.m4a` (el pipeline de ffmpeg de ADR-0004 sigue ahí).
- Volúmenes separados (efectos y música) y el audio se suspende en segundo plano.

### Fuentes
- Atkinson Hyperlegible Next (400, 700) y Nunito (700, 800), SIL OFL 1.1, **solo el subconjunto
  latino** (es, en, pt-BR): 58 kB en total. Van en `apps/client/src/assets/fonts/` y las empaqueta
  Vite con el CSS (no en `public/assets/`, que está en LFS: son pocos kB y así viajan en el parche).
  La licencia OFL va junto a los archivos y el crédito en Ajustes → Créditos. Para idiomas CJK
  (más adelante) se añadirá Noto Sans CJK como descarga aparte.

### Ajustes, accesibilidad e idioma (`SaveData` v3)
- Nuevos ajustes con migración v2 → v3 (solo valores por defecto): música y volúmenes (0–100),
  idioma (`auto`, `es`, `en`, `pt-BR`), tema, set de fichas, número de esquina, tamaño de ficha,
  tamaño de texto y animaciones (`system`, `reduced`, `full`).
- **Pantalla de Ajustes** completa (sonido y vibración, apariencia con vista previa de las fichas,
  accesibilidad, idioma y avisos, créditos). La pausa conserva los interruptores rápidos (música,
  efectos, vibración) y un botón a Ajustes.
- **Tamaño de ficha:** en el teléfono manda el ancho (6–7 columnas), así que "Grande" y "Muy
  grande" quitan hueco entre fichas y margen del tapete y agrandan el símbolo; en tablet además
  sube el ancho máximo de ficha (120 → 140/160 dp).
- **Tamaño de texto:** multiplica el `font-size` de `<html>` (1 / 1,15 / 1,3); se suma a la escala
  del sistema porque todo va en `rem`.
- **Animaciones:** `data-motion` en `<html>` sustituye a la media query: "como el sistema" sigue
  `prefers-reduced-motion`; "reducidas" o "completas" lo fuerzan.
- **Idioma:** el guardado es asíncrono y los textos se crean al arrancar, así que se guarda una
  copia en `localStorage` (`camellia.language`) que se lee antes de dibujar nada; cambiar de idioma
  guarda la partida y vuelve a abrir el juego (una sola vez; nunca en bucle).
- Objetivos táctiles: todos los botones ≥ 48 dp (también los pequeños), deslizadores con botón de
  32 dp en una zona de 48 dp.

### Rendimiento
- Gama baja (≤ 4 núcleos o ≤ 2 GB): menos partículas, sin estela, menos confeti (`?quality=` lo
  fuerza). `?perf=1` muestra fps y tiempo de fotograma para medir en dispositivos reales.
- Las caras se decodifican una vez por set y las texturas se cachean por tamaño; el arranque espera
  como mucho 1,2 s a las caras antes de mostrar el tablero (si no, se ve el respaldo y se redibuja).
- `pnpm size` (también en el CI) comprueba la build web: hoy ~1,9 MB de código y motor, 0 MB de
  assets binarios, muy por debajo de los 60 MB.

## Alternativas consideradas
- **PNG @2x/@3x en atlas** (plan §6.1): más peso, nitidez fija por densidad y binarios en LFS que no
  viajan en los parches. Queda como opción si algún set futuro es ilustración raster.
- **Música y efectos en archivos** (encargo o bibliotecas): mejor calidad "de estudio", pero coste,
  licencias y varios MB. Se puede hacer después sin tocar el resto del juego.
- **Cambiar de idioma sin reiniciar:** exigiría reconstruir todos los formatos y pantallas en
  caliente; reabrir es simple, rápido y no pierde nada.
- **Texto en los SVG con una fuente CJK:** más fácil de dibujar, pero depende de las fuentes del
  sistema (o de una fuente CJK de varios MB) y mete texto en las imágenes.

## Consecuencias
- Cambiar un diseño de ficha es editar `tools/art/tiles.mjs` y regenerar; el CI avisa si alguien
  edita un SVG a mano.
- El sonido depende de Web Audio: si el dispositivo no lo tiene, el juego funciona en silencio.
- En la Fase 8, comprobar en Android: rasterizado de SVG en el WebView, `textZoom` del sistema,
  audio al volver de segundo plano y fps en gama baja con `?perf=1`.
- La legibilidad de las fichas se valida con testers mayores en la Fase 10 (`docs/testers.md`).
