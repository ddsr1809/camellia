#!/usr/bin/env node
// Versión de la app Android a partir de la etiqueta de Git (plan §5: versionCode en el CI).
//
//   node tools/android/version.mjs [etiqueta] [--build N]
//
// - versionName: la etiqueta sin la "v" (`v0.8.0-fase8` → `0.8.0-fase8`). Sin etiqueta, la versión
//   de package.json con `-dev`.
// - versionCode: MAJOR·1 000 000 + MINOR·10 000 + PATCH·100 + N. Crece con cada versión SemVer y
//   deja 100 huecos (N = 0–99, `--build`) para volver a subir la misma versión a Google Play, que
//   no acepta dos AAB con el mismo versionCode.
//
// Escribe `versionCode=…` y `versionName=…` (formato de $GITHUB_OUTPUT). Si no recibe etiqueta usa
// GITHUB_REF_NAME cuando el CI construye una etiqueta `v*`.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function androidVersion(tag, build = 0) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(tag);
  if (!match) throw new Error(`"${tag}" no es una versión SemVer (vMAJOR.MINOR.PATCH[-sufijo])`);
  const [major, minor, patch] = match.slice(1, 4).map(Number);
  if (minor > 99 || patch > 99) throw new Error('MINOR y PATCH deben ser menores que 100');
  if (!Number.isInteger(build) || build < 0 || build > 99) {
    throw new Error('--build debe estar entre 0 y 99');
  }
  const versionCode = major * 1_000_000 + minor * 10_000 + patch * 100 + build;
  if (versionCode < 1 || versionCode > 2_100_000_000) {
    throw new Error(`versionCode fuera de rango: ${versionCode}`);
  }
  return { versionCode, versionName: tag.replace(/^v/, '') };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const buildIndex = args.indexOf('--build');
  const build = buildIndex === -1 ? 0 : Number(args.splice(buildIndex, 2)[1]);
  const fromCi = process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : undefined;
  let tag = args[0] || fromCi;
  if (!tag) {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'apps/client/package.json'), 'utf8'));
    tag = `${pkg.version}-dev`;
  }
  try {
    const { versionCode, versionName } = androidVersion(tag, build);
    console.log(`versionCode=${versionCode}`);
    console.log(`versionName=${versionName}`);
  } catch (error) {
    console.error(`ERROR  ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  }
}
