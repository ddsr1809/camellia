#!/usr/bin/env node
// pnpm assets:check — valida los assets (plan maestro §6.10):
//   1. nombres (minúsculas, snake_case, prefijo de tipo, sufijos @2x/@3x y .9),
//   2. extensiones permitidas,
//   3. tamaño máximo de imágenes (ningún atlas > 2048 px) y peso por archivo,
//   4. presupuesto total de apps/client/public/assets,
//   5. que cada atlas tenga su JSON,
//   6. que cada archivo esté registrado en docs/ASSET_LICENSES.md.
// Funciona sin `git lfs pull`: con punteros LFS usa el tamaño declarado y omite las dimensiones.
// Sale con código 1 si hay algún error.
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  LICENSES_FILE,
  MAX_FILE_BYTES,
  MAX_IMAGE_SIDE,
  NAME_PREFIXES,
  OUTPUT_DIR,
  OUTPUT_EXTENSIONS,
  ROOT,
  SOURCE_DIR,
  SOURCE_EXTENSIONS,
  TOTAL_OUTPUT_BUDGET_BYTES,
  UNPREFIXED_OUTPUT_DIRS,
} from './config.mjs';
import {
  extOf,
  formatBytes,
  isLicensed,
  lfsPointerSize,
  readImageSize,
  readLicensePatterns,
  rel,
  ruleFor,
  walk,
} from './lib.mjs';

const errors = [];
const warnings = [];
const error = (file, msg) => errors.push(`${file}: ${msg}`);

const SNAKE = '[a-z0-9]+(?:_[a-z0-9]+)*';
const SUFFIXES = '(?:\\.9)?(?:@[23]x)?';
const prefixedName = new RegExp(`^(?:${NAME_PREFIXES.join('|')})_${SNAKE}${SUFFIXES}\\.[a-z0-9]+$`);
const plainName = new RegExp(`^${SNAKE}${SUFFIXES}\\.[a-z0-9]+$`);

const licensesAbs = join(ROOT, LICENSES_FILE);
const patterns = existsSync(licensesAbs) ? readLicensePatterns(licensesAbs) : [];
if (!existsSync(licensesAbs)) errors.push(`${LICENSES_FILE}: no existe`);

function checkCommon(abs, { allowedExt, requirePrefix }) {
  const path = rel(abs);
  const name = path.slice(path.lastIndexOf('/') + 1);
  const ext = extOf(name);
  if (!allowedExt.includes(ext))
    error(path, `extensión .${ext} no permitida (${allowedExt.join(', ')})`);
  const nameRe = requirePrefix ? prefixedName : plainName;
  if (!nameRe.test(name)) {
    error(
      path,
      requirePrefix
        ? `nombre no válido: minúsculas, snake_case y prefijo (${NAME_PREFIXES.join('_, ')}_)`
        : 'nombre no válido: minúsculas y snake_case',
    );
  }
  if (!isLicensed(patterns, path)) error(path, `no está registrado en ${LICENSES_FILE}`);
}

// --- Fuentes -------------------------------------------------------------------------------
const sources = walk(join(ROOT, SOURCE_DIR));
for (const abs of sources) checkCommon(abs, { allowedExt: SOURCE_EXTENSIONS, requirePrefix: true });

// --- Exportados ----------------------------------------------------------------------------
const outputRoot = join(ROOT, OUTPUT_DIR);
const outputs = walk(outputRoot);
let totalBytes = 0;
let pointers = 0;

for (const abs of outputs) {
  const path = rel(abs);
  const inOutput = path.slice(OUTPUT_DIR.length + 1);
  const topDir = inOutput.includes('/') ? inOutput.slice(0, inOutput.indexOf('/')) : '';
  checkCommon(abs, {
    allowedExt: OUTPUT_EXTENSIONS,
    requirePrefix: !UNPREFIXED_OUTPUT_DIRS.includes(topDir),
  });

  const pointerSize = lfsPointerSize(abs);
  const bytes = pointerSize ?? statSync(abs).size;
  if (pointerSize !== null) pointers++;
  totalBytes += bytes;

  const maxBytes = ruleFor(MAX_FILE_BYTES, inOutput)?.bytes ?? Infinity;
  if (bytes > maxBytes) error(path, `pesa ${formatBytes(bytes)} (máximo ${formatBytes(maxBytes)})`);

  const ext = extOf(abs);
  if (['png', 'webp', 'jpg'].includes(ext) && pointerSize === null) {
    const size = readImageSize(abs);
    const maxSide = ruleFor(MAX_IMAGE_SIDE, inOutput)?.px ?? Infinity;
    if (!size) warnings.push(`${path}: no se pudo leer el tamaño de la imagen`);
    else if (size.width > maxSide || size.height > maxSide) {
      error(path, `${size.width}×${size.height} px supera el máximo de ${maxSide} px por lado`);
    }
  }

  if (topDir === 'atlases' && ext !== 'json') {
    const jsonAbs = abs.replace(/\.[^.]+$/, '.json');
    if (!existsSync(jsonAbs)) error(path, 'atlas sin su archivo .json');
  }
}

if (totalBytes > TOTAL_OUTPUT_BUDGET_BYTES) {
  errors.push(
    `${OUTPUT_DIR}: ${formatBytes(totalBytes)} supera el presupuesto de ${formatBytes(TOTAL_OUTPUT_BUDGET_BYTES)}`,
  );
}

// --- Informe -------------------------------------------------------------------------------
for (const w of warnings) console.warn(`AVISO  ${w}`);
for (const e of errors) console.error(`ERROR  ${e}`);
console.log(
  `\nassets:check — ${sources.length} fuentes, ${outputs.length} exportados ` +
    `(${formatBytes(totalBytes)} de ${formatBytes(TOTAL_OUTPUT_BUDGET_BYTES)})` +
    (pointers ? `, ${pointers} punteros LFS sin descargar` : '') +
    `, ${patterns.length} patrones de licencia. ` +
    (errors.length ? `${errors.length} error(es).` : 'Todo correcto.'),
);
process.exit(errors.length ? 1 : 0);
