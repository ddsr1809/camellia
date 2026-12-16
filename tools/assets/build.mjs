#!/usr/bin/env node
// pnpm assets:build — exporta art-source/ a apps/client/public/assets/ (plan maestro §6.10).
//
// Exporta:
//   - SVG de ui/ y meta/ → PNG @2x y @3x                    (sharp; para tiendas y material)
//   - PNG/JPG de backgrounds/ y postcards/ → WebP @2x y @3x (sharp)
//   - WAV/FLAC/AIFF de audio/   → M4A/AAC normalizado      (ffmpeg del sistema)
// Las caras de las fichas (tiles/) NO se exportan: el cliente dibuja los SVG al tamaño exacto de
// la ficha (ADR-0010), así que no hacen falta PNG @2x/@3x ni atlas. Los efectos también se dibujan
// por código (ADR-0007).
//
// Opciones: --force (reexporta aunque el resultado esté al día), --dry-run (solo lista).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { AUDIO, DENSITIES, OUTPUT_DIR, ROOT, SOURCE_DIR, WEBP_QUALITY } from './config.mjs';
import { extOf, rel, walk } from './lib.mjs';

const args = new Set(process.argv.slice(2));
const force = args.has('--force');
const dryRun = args.has('--dry-run');

const src = (dir) => join(ROOT, SOURCE_DIR, dir);
const out = (dir) => join(ROOT, OUTPUT_DIR, dir);
const stem = (file) => basename(file).replace(/\.[^.]+$/, '');

/** ¿Hay que (re)generar `target` a partir de `source`? */
function isStale(source, target) {
  if (force) return true;
  try {
    return statSync(target).mtimeMs < statSync(source).mtimeMs;
  } catch {
    return true;
  }
}

const jobs = [];

// --- Imágenes vectoriales --------------------------------------------------------------------
for (const [from, to] of [
  ['ui', 'ui'],
  ['meta', 'meta'], // trofeos, insignias, sello y cofre (Fase 6)
]) {
  for (const file of walk(src(from)).filter((f) => extOf(f) === 'svg')) {
    for (const d of DENSITIES) {
      jobs.push({
        kind: 'svg',
        source: file,
        target: join(out(to), `${stem(file)}@${d}x.png`),
        scale: d,
      });
    }
  }
}

// --- Imágenes raster (exportadas desde Krita/Photoshop a PNG o JPG) ---------------------------
// La fuente se dibuja a 3x; @2x se obtiene reduciendo a 2/3.
for (const from of ['backgrounds', 'postcards']) {
  for (const file of walk(src(from)).filter((f) => ['png', 'jpg', 'jpeg'].includes(extOf(f)))) {
    for (const d of DENSITIES) {
      jobs.push({
        kind: 'raster',
        source: file,
        target: join(out('bg'), `${stem(file)}@${d}x.webp`),
        scale: d / 3,
      });
    }
  }
}

// --- Audio -----------------------------------------------------------------------------------
for (const [from, profile] of [
  ['audio/sfx', AUDIO.sfx],
  ['audio/music', AUDIO.music],
]) {
  for (const file of walk(src(from)).filter((f) =>
    ['wav', 'flac', 'aif', 'aiff'].includes(extOf(f)),
  )) {
    jobs.push({
      kind: 'audio',
      source: file,
      target: join(out('audio'), `${stem(file)}.m4a`),
      profile,
    });
  }
}

const pending = jobs.filter((j) => isStale(j.source, j.target));
console.log(
  `assets:build — ${jobs.length} salidas, ${pending.length} por generar${dryRun ? ' (simulación)' : ''}.`,
);
if (dryRun) {
  for (const j of pending) console.log(`  ${rel(j.source)} → ${rel(j.target)}`);
  process.exit(0);
}

let sharp;
if (pending.some((j) => j.kind !== 'audio')) sharp = (await import('sharp')).default;

const hasFfmpeg = () => spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
if (pending.some((j) => j.kind === 'audio') && !hasFfmpeg()) {
  console.error(
    'ERROR  Hay audio por convertir y no se encontró ffmpeg en el PATH. Instálalo (p. ej. `sudo apt install ffmpeg`).',
  );
  process.exit(1);
}

let failures = 0;
for (const job of pending) {
  mkdirSync(dirname(job.target), { recursive: true });
  try {
    if (job.kind === 'svg') {
      // density 72 = 1 px por unidad del SVG; se multiplica por la densidad de destino.
      await sharp(readFileSync(job.source), { density: 72 * job.scale })
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toFile(job.target);
    } else if (job.kind === 'raster') {
      const image = sharp(job.source);
      const { width } = await image.metadata();
      await image
        .resize({ width: Math.round(width * job.scale), withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY, effort: 5 })
        .toFile(job.target);
    } else {
      const { channels, bitrate, loudnorm } = job.profile;
      const trim =
        'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse';
      const filters = job.profile === AUDIO.sfx ? `${trim},${loudnorm}` : loudnorm;
      const result = spawnSync(
        'ffmpeg',
        [
          '-y',
          '-loglevel',
          'error',
          '-i',
          job.source,
          '-af',
          filters,
          '-ac',
          String(channels),
          '-ar',
          String(AUDIO.sampleRate),
          '-c:a',
          'aac',
          '-b:a',
          bitrate,
          '-movflags',
          '+faststart',
          job.target,
        ],
        { encoding: 'utf8' },
      );
      if (result.status !== 0)
        throw new Error(result.stderr || `ffmpeg terminó con código ${result.status}`);
    }
    console.log(`  OK    ${rel(job.target)}`);
  } catch (err) {
    failures++;
    console.error(
      `  ERROR ${rel(job.source)}: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

console.log('Atlas: pendiente (se añade en la Fase 4, con los primeros sprites finales).');
console.log('Siguiente paso: pnpm assets:check');
process.exit(failures ? 1 : 0);
