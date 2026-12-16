// Configuración del pipeline de assets (plan maestro §6.1 y §6.10). Cambiar aquí, no en los scripts.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SOURCE_DIR = 'art-source';
export const OUTPUT_DIR = 'apps/client/public/assets';
export const LICENSES_FILE = 'docs/ASSET_LICENSES.md';

/** Densidades de exportación: el SVG se dibuja a 1x (dp) y se multiplica. */
export const DENSITIES = [2, 3];

/** Prefijos válidos del nombre de un asset (`tile_bamboo_03`, `sfx_match_01`…). */
export const NAME_PREFIXES = [
  'tile',
  'ui',
  'bg',
  'fx',
  'sfx',
  'mus',
  'trophy',
  'badge',
  'stamp',
  'chest',
  'postcard',
  'logo',
  'mascot',
  'avatar',
  'frame',
  'emote',
  'rank',
  'cup',
];

/** Carpetas (relativas a OUTPUT_DIR) cuyos nombres no llevan prefijo de tipo, solo snake_case. */
export const UNPREFIXED_OUTPUT_DIRS = ['atlases', 'fonts'];

export const SOURCE_EXTENSIONS = [
  'svg',
  'kra',
  'psd',
  'afdesign',
  'afphoto',
  'fig',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'wav',
  'flac',
  'aif',
  'aiff',
  'mp3',
  'rpp',
  'aup3',
];
export const OUTPUT_EXTENSIONS = ['png', 'webp', 'jpg', 'json', 'm4a', 'ogg', 'woff2'];

/** Archivos que no son assets y se ignoran en las comprobaciones. */
export const IGNORED_FILES = ['.gitkeep', 'README.md', '.DS_Store', 'Thumbs.db'];

/** Lado máximo en píxeles por carpeta de salida (la primera coincidencia gana). */
export const MAX_IMAGE_SIDE = [
  { dir: 'atlases', px: 2048 }, // gama baja: ningún atlas por encima de 2048×2048
  { dir: 'bg', px: 3200 }, // fondos 1440×3200 y tablets 2048×2732
  { dir: '', px: 1024 }, // sprites sueltos
];

/** Peso máximo por archivo según la carpeta de salida. */
export const MAX_FILE_BYTES = [
  { dir: 'audio', bytes: 5 * 1024 * 1024 },
  { dir: 'atlases', bytes: 4 * 1024 * 1024 },
  { dir: 'bg', bytes: 1.5 * 1024 * 1024 },
  { dir: 'fonts', bytes: 512 * 1024 },
  { dir: '', bytes: 512 * 1024 },
];

/**
 * Presupuesto total de `public/assets`. El objetivo es una descarga inicial ≤ 60 MB; se dejan
 * ~15 MB para el motor, el código y el contenedor nativo.
 */
export const TOTAL_OUTPUT_BUDGET_BYTES = 45 * 1024 * 1024;

/** Exportación raster (fondos y postales). */
export const WEBP_QUALITY = 85;

/** Audio (ffmpeg). Ajustar por oído en la Fase 7. */
export const AUDIO = {
  sfx: { channels: 1, bitrate: '96k', loudnorm: 'loudnorm=I=-16:TP=-1.5:LRA=11' },
  music: { channels: 2, bitrate: '160k', loudnorm: 'loudnorm=I=-16:TP=-1.5:LRA=11' },
  sampleRate: 44100,
};
