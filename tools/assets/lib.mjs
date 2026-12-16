// Utilidades compartidas por build.mjs y check.mjs. Sin dependencias externas.
import { readdirSync, readFileSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { IGNORED_FILES, ROOT } from './config.mjs';

/** Ruta relativa a la raíz del repositorio, siempre con `/`. */
export const rel = (abs) => relative(ROOT, abs).split(sep).join('/');

/** Lista recursiva de archivos (rutas absolutas), sin los ignorados. */
export function walk(dirAbs) {
  let entries;
  try {
    entries = readdirSync(dirAbs, { withFileTypes: true });
  } catch {
    return [];
  }
  const files = [];
  for (const entry of entries) {
    const abs = join(dirAbs, entry.name);
    if (entry.isDirectory()) files.push(...walk(abs));
    else if (entry.isFile() && !IGNORED_FILES.includes(entry.name)) files.push(abs);
  }
  return files.sort();
}

/** Extensión en minúsculas, sin el punto. */
export const extOf = (name) =>
  name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : '';

/**
 * Nombre del asset: sin extensión ni sufijos de densidad (`@2x`) o 9-slice (`.9`).
 * `ui_panel_main.9@3x.png` → `ui_panel_main`.
 */
export function assetKey(fileName) {
  return fileName
    .replace(/\.[^.]+$/, '')
    .replace(/@\dx$/, '')
    .replace(/\.9$/, '');
}

/** Convierte un patrón con `*` y `**` en expresión regular. */
export function globToRegExp(pattern) {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*') {
      if (pattern[i + 1] === '*') {
        re += '.*';
        i++;
        if (pattern[i + 1] === '/') i++;
      } else {
        re += '[^/]*';
      }
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${re}$`);
}

/** Patrones de la primera columna de la tabla de docs/ASSET_LICENSES.md. */
export function readLicensePatterns(fileAbs) {
  const text = readFileSync(fileAbs, 'utf8');
  const patterns = [];
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('|')) continue;
    const firstCell = line.split('|')[1] ?? '';
    if (/^\s*:?-{3,}/.test(firstCell)) continue; // separador de la tabla
    for (const match of firstCell.matchAll(/`([^`]+)`/g)) {
      const pattern = match[1].trim();
      patterns.push({ pattern, isPath: pattern.includes('/'), re: globToRegExp(pattern) });
    }
  }
  return patterns;
}

/** ¿Algún patrón de licencias cubre este archivo? */
export function isLicensed(patterns, relPath) {
  const name = relPath.slice(relPath.lastIndexOf('/') + 1);
  const key = assetKey(name);
  return patterns.some(({ isPath, re }) => (isPath ? re.test(relPath) : re.test(key)));
}

const LFS_HEADER = 'version https://git-lfs.github.com/spec/v1';

/**
 * Si el archivo es un puntero de Git LFS (clon sin `git lfs pull`), devuelve el tamaño real
 * declarado en el puntero; si no, `null`.
 */
export function lfsPointerSize(fileAbs) {
  if (statSync(fileAbs).size > 512) return null;
  const text = readFileSync(fileAbs, 'utf8');
  if (!text.startsWith(LFS_HEADER)) return null;
  const size = /^size (\d+)$/m.exec(text);
  return size ? Number(size[1]) : 0;
}

/** Lee los primeros `n` bytes de un archivo. */
function head(fileAbs, n) {
  const fd = openSync(fileAbs, 'r');
  try {
    const buf = Buffer.alloc(n);
    const read = readSync(fd, buf, 0, n, 0);
    return buf.subarray(0, read);
  } finally {
    closeSync(fd);
  }
}

/** Tamaño en píxeles de un PNG, JPEG o WebP leyendo solo la cabecera. `null` si no se reconoce. */
export function readImageSize(fileAbs) {
  const ext = extOf(fileAbs);
  if (ext === 'png') {
    const b = head(fileAbs, 24);
    if (b.length < 24 || b.toString('ascii', 12, 16) !== 'IHDR') return null;
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  }
  if (ext === 'webp') {
    const b = head(fileAbs, 30);
    if (
      b.length < 30 ||
      b.toString('ascii', 0, 4) !== 'RIFF' ||
      b.toString('ascii', 8, 12) !== 'WEBP'
    )
      return null;
    const chunk = b.toString('ascii', 12, 16);
    if (chunk === 'VP8 ')
      return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (chunk === 'VP8L') {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X')
      return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    return null;
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    const b = readFileSync(fileAbs);
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      const length = b.readUInt16BE(i + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isSof) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
      i += 2 + length;
    }
    return null;
  }
  return null;
}

/** Primera regla cuya carpeta coincide con el inicio de la ruta (relativa a OUTPUT_DIR). */
export const ruleFor = (rules, outputRelPath) =>
  rules.find(
    ({ dir }) => dir === '' || outputRelPath === dir || outputRelPath.startsWith(`${dir}/`),
  );

export const formatBytes = (n) =>
  n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${(n / 1024).toFixed(0)} kB`;
