#!/usr/bin/env node
// Verifica el contraste WCAG de los pares de color definidos en docs/style/palette.json.
// Uso: node tools/check-contrast.mjs   (sale con código 1 si algún par no cumple su mínimo)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const palette = JSON.parse(readFileSync(join(root, 'docs/style/palette.json'), 'utf8'));

const toLinear = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const resolve = (name) => {
  const hex = palette.colors[name];
  if (!hex) throw new Error(`Color desconocido en palette.json: ${name}`);
  return hex;
};

let failures = 0;
for (const { fg, bg, min, label } of palette.checks) {
  const r = ratio(resolve(fg), resolve(bg));
  const ok = r >= min;
  if (!ok) failures++;
  console.log(
    `${ok ? 'OK  ' : 'FAIL'} ${r.toFixed(2)}:1 (mín ${min}:1)  ${label ?? `${fg} sobre ${bg}`}`,
  );
}
process.exit(failures ? 1 : 0);
