#!/usr/bin/env node
// pnpm size — tamaño de la build web (`apps/client/dist`) frente al presupuesto (plan §6.1 y
// Fase 7: descarga inicial ≤ 60 MB). Ejecutar después de `pnpm build`.
//
// - Código y motor (`dist/bundle`, `index.html`…): ≤ 15 MB. Phaser ocupa ~1,5 MB.
// - Assets (`dist/assets`, copiados de `public/assets`): ≤ 45 MB (lo vigila también `assets:check`).
// - Total: ≤ 60 MB. El contenedor nativo (Capacitor) añade unos pocos MB al APK/AAB: se mide en la
//   Fase 8 con el AAB real.
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT } from './assets/config.mjs';

const DIST = join(ROOT, 'apps/client/dist');
const MB = 1024 * 1024;
const BUDGET = { code: 15 * MB, assets: 45 * MB, total: 60 * MB };

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

let files;
try {
  files = walk(DIST);
} catch {
  console.error('size — no existe apps/client/dist: ejecuta `pnpm build` antes.');
  process.exit(1);
}

let code = 0;
let assets = 0;
const largest = [];
for (const file of files) {
  const bytes = statSync(file).size;
  const rel = relative(DIST, file);
  if (rel.startsWith('assets')) assets += bytes;
  else code += bytes;
  largest.push([rel, bytes]);
}
largest.sort((a, b) => b[1] - a[1]);

const fmt = (bytes) => `${(bytes / MB).toFixed(2)} MB`;
const rows = [
  ['Código y motor', code, BUDGET.code],
  ['Assets', assets, BUDGET.assets],
  ['Total', code + assets, BUDGET.total],
];
let failed = false;
console.log('size — build web (apps/client/dist)\n');
for (const [label, bytes, budget] of rows) {
  const ok = bytes <= budget;
  failed ||= !ok;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${label.padEnd(16)} ${fmt(bytes).padStart(10)} / ${fmt(budget)}`,
  );
}
console.log('\nArchivos más grandes:');
for (const [rel, bytes] of largest.slice(0, 8)) {
  console.log(`  ${fmt(bytes).padStart(10)}  ${rel}`);
}
if (failed) {
  console.error('\nSe supera el presupuesto de tamaño (plan §6.1).');
  process.exit(1);
}
