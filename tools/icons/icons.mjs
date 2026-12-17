#!/usr/bin/env node
// pnpm icons — genera los iconos y el splash de Android desde el símbolo del logo (plan §6.8).
//
//   Fuente: art-source/brand/logo_symbol.svg (a color) y logo_symbol_mono.svg (una tinta).
//   Destino: apps/client/android/app/src/main/res/
//
//   mipmap-*/ic_launcher_foreground.png   capa frontal del icono adaptativo (108 dp)
//   mipmap-*/ic_launcher_monochrome.png   capa monocroma (iconos temáticos de Android 13+)
//   drawable/ic_launcher_background.xml   capa de fondo: degradado jade vectorial
//   mipmap-anydpi-v26/ic_launcher*.xml    icono adaptativo (fondo + frente + monocromo)
//   mipmap-*/ic_launcher.png, *_round.png iconos para Android 7.x (sin iconos adaptativos)
//   drawable-*/splash_icon.png            icono del splash de Android 12+ (288 dp, sin fondo)
//   drawable/splash.xml                   splash de respaldo (color + icono)
//   drawable-*/ic_stat_camellia.png       icono pequeño de las notificaciones (24 dp, blanco)
//   values/brand_colors.xml               colores del splash y de las notificaciones
//
// Zonas seguras (guías de Android): el frente del icono adaptativo mide 108 dp y solo se ve con
// seguridad el círculo central de 66–72 dp; el icono del splash sin fondo mide 288 dp con el
// contenido dentro de un círculo de 192 dp. En el símbolo (200×200) la esquina más lejana de la
// ficha está a 96 del centro, así que se dibuja a 72/200 del lienzo en los dos casos (la ficha
// cabe en el círculo de 72 dp y en el de 192 dp).
//
// Opciones: --check (no escribe; falla si falta algún archivo o tiene otro tamaño).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RES = join(ROOT, 'apps/client/android/app/src/main/res');
const BRAND = join(ROOT, 'art-source/brand');
const palette = JSON.parse(readFileSync(join(ROOT, 'docs/style/palette.json'), 'utf8')).colors;
const check = process.argv.includes('--check');

/** Densidades de Android: carpeta → multiplicador sobre dp. */
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

/** Colores de marca (docs/style/palette.json). */
const BRAND_COLORS = {
  splash: palette.table, // fondo del splash = color del WebView mientras carga
  notification: palette.jade, // acento del icono de las notificaciones
  iconLight: '#2F8471', // degradado del fondo del icono (jade más claro en el centro…)
  iconDark: '#1D5547', // …y más oscuro en los bordes
};

// ---------------------------------------------------------------------------------------------
// Composición en SVG
// ---------------------------------------------------------------------------------------------

/** Contenido de un SVG sin la etiqueta raíz ni los comentarios (para anidarlo). */
function innerSvg(file) {
  const text = readFileSync(join(BRAND, file), 'utf8');
  const start = text.indexOf('>', text.indexOf('<svg')) + 1;
  return text
    .slice(start, text.lastIndexOf('</svg>'))
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
}

const symbol = innerSvg('logo_symbol.svg');
const symbolMono = innerSvg('logo_symbol_mono.svg');

/** Lienzo de `size` unidades (dp) dibujado a `px` píxeles. */
const canvas = (size, px, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${size} ${size}">${body}</svg>`;

/** El símbolo de 200×200 colocado en un cuadrado de lado `side` con esquina en (x, y). */
const place = (content, x, y, side, viewBox = '0 0 200 200') =>
  `<svg x="${x}" y="${y}" width="${side}" height="${side}" viewBox="${viewBox}">${content}</svg>`;

const gradient = (id, cx, cy, r) =>
  `<defs><radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">` +
  `<stop offset="0" stop-color="${BRAND_COLORS.iconLight}"/>` +
  `<stop offset="1" stop-color="${BRAND_COLORS.iconDark}"/></radialGradient></defs>`;

/** Escala del símbolo respecto al lienzo del icono adaptativo y del splash (ver cabecera). */
const SYMBOL_RATIO = 72 / 108;

const ASSETS = [
  {
    // Frente del icono adaptativo: 108 dp, símbolo en los 72 dp centrales.
    dir: 'mipmap',
    name: 'ic_launcher_foreground',
    dp: 108,
    svg: (px) => canvas(108, px, place(symbol, 18, 18, 108 * SYMBOL_RATIO)),
  },
  {
    dir: 'mipmap',
    name: 'ic_launcher_monochrome',
    dp: 108,
    svg: (px) => canvas(108, px, place(symbolMono, 18, 18, 108 * SYMBOL_RATIO)),
  },
  {
    // Android 7.x: cuadrado redondeado con el fondo jade y el símbolo más grande.
    dir: 'mipmap',
    name: 'ic_launcher',
    dp: 48,
    svg: (px) =>
      canvas(
        48,
        px,
        gradient('bg', 24, 20, 34) +
          '<rect x="1" y="1" width="46" height="46" rx="9" fill="url(#bg)"/>' +
          place(symbol, 2, 2, 44),
      ),
  },
  {
    dir: 'mipmap',
    name: 'ic_launcher_round',
    dp: 48,
    svg: (px) =>
      canvas(
        48,
        px,
        gradient('bg', 24, 20, 30) +
          '<circle cx="24" cy="24" r="23" fill="url(#bg)"/>' +
          place(symbol, 4, 4, 40),
      ),
  },
  {
    // Splash de Android 12+ sin fondo de icono: 288 dp con el contenido en el círculo de 192 dp.
    dir: 'drawable',
    name: 'splash_icon',
    dp: 288,
    svg: (px) => canvas(288, px, place(symbol, 48, 48, 288 * SYMBOL_RATIO)),
  },
  {
    // Notificaciones: silueta blanca (Android solo usa la transparencia). Se recorta a la ficha.
    dir: 'drawable',
    name: 'ic_stat_camellia',
    dp: 24,
    svg: (px) => canvas(24, px, place(symbolMono, 1, 1, 22, '34 18 132 164')),
  },
];

// ---------------------------------------------------------------------------------------------
// Recursos XML
// ---------------------------------------------------------------------------------------------

const XML_HEADER =
  '<?xml version="1.0" encoding="utf-8"?>\n<!-- Generado por `pnpm icons` (tools/icons/icons.mjs). No editar a mano. -->\n';

const adaptiveIcon = `${XML_HEADER}<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;

const XML_FILES = {
  'mipmap-anydpi-v26/ic_launcher.xml': adaptiveIcon,
  'mipmap-anydpi-v26/ic_launcher_round.xml': adaptiveIcon,
  'drawable/ic_launcher_background.xml': `${XML_HEADER}<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path android:pathData="M0,0h108v108h-108z">
        <aapt:attr name="android:fillColor">
            <gradient
                android:type="radial"
                android:centerX="54"
                android:centerY="46"
                android:gradientRadius="76"
                android:startColor="${BRAND_COLORS.iconLight}"
                android:endColor="${BRAND_COLORS.iconDark}" />
        </aapt:attr>
    </path>
</vector>
`,
  'drawable/splash.xml': `${XML_HEADER}<!-- Respaldo si el splash de Android 12+ falla (SplashScreen.androidSplashResourceName). -->
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splash_background" />
    <item
        android:width="192dp"
        android:height="192dp"
        android:drawable="@drawable/splash_icon"
        android:gravity="center" />
</layer-list>
`,
  'values/brand_colors.xml': `${XML_HEADER}<resources>
    <color name="splash_background">${BRAND_COLORS.splash}</color>
    <color name="notification_accent">${BRAND_COLORS.notification}</color>
</resources>
`,
};

// ---------------------------------------------------------------------------------------------
// Escritura o comprobación
// ---------------------------------------------------------------------------------------------

const sharp = (await import('sharp')).default;
const problems = [];
let written = 0;

for (const asset of ASSETS) {
  for (const [density, scale] of Object.entries(DENSITIES)) {
    const px = Math.round(asset.dp * scale);
    const file = join(RES, `${asset.dir}-${density}`, `${asset.name}.png`);
    const label = file.slice(ROOT.length + 1);
    if (check) {
      if (!existsSync(file)) {
        problems.push(`falta ${label}`);
        continue;
      }
      const meta = await sharp(file).metadata();
      if (meta.width !== px || meta.height !== px) {
        problems.push(`${label} mide ${meta.width}×${meta.height}, se esperaba ${px}×${px}`);
      }
      continue;
    }
    mkdirSync(dirname(file), { recursive: true });
    await sharp(Buffer.from(asset.svg(px)))
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toFile(file);
    written++;
  }
}

for (const [path, content] of Object.entries(XML_FILES)) {
  const file = join(RES, path);
  const label = file.slice(ROOT.length + 1);
  if (check) {
    if (!existsSync(file) || readFileSync(file, 'utf8') !== content) {
      problems.push(`${label} no coincide con el generador`);
    }
    continue;
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
  written++;
}

if (check) {
  if (problems.length > 0) {
    for (const p of problems) console.error(`ERROR  ${p}`);
    console.error('Ejecuta `pnpm icons` y versiona el resultado.');
    process.exit(1);
  }
  console.log('icons --check: iconos y splash de Android al día.');
} else {
  console.log(`icons: ${written} archivos escritos en ${RES.slice(ROOT.length + 1)}/`);
}
