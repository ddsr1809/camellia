#!/usr/bin/env node
// pnpm art:tiles — genera las caras de las fichas en SVG (plan maestro §6.2, guía de estilo §5).
//
//   art-source/tiles/classic/tile_<diseño>.svg         42 caras del set clásico
//   art-source/tiles/high-contrast/tile_hc_<diseño>.svg 42 caras de alto contraste
//
// Las caras se dibujan con primitivas (círculos, cañas, trazos de pincel) en una retícula lógica de
// 80×100 dp (proporción 4:5). No llevan fondo ni base: la base (marfil u oscura), el canto, la
// sombra, el fondo de color del alto contraste y el número de esquina los pone el cliente por
// código (`apps/client/src/render/tileTextures.ts`). Los caracteres (萬, 東, 中…) son trazos
// propios, no texto: así no dependen de las fuentes del dispositivo ni hay texto dentro de la
// imagen.
//
// El color `#FBF7EC` (marfil, `tileFace`) es especial: el cliente lo sustituye por el color de la
// cara de la base elegida (huecos de los círculos, nudos de las cañas…).
//
// Los SVG generados se versionan: este script es su fuente y se vuelve a ejecutar al cambiar un
// diseño. Opciones: --check (falla si los archivos no coinciden con el generador).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const palette = JSON.parse(readFileSync(join(ROOT, 'docs/style/palette.json'), 'utf8')).colors;

const C = {
  red: palette.symbolRed,
  green: palette.symbolGreen,
  blue: palette.symbolBlue,
  black: palette.symbolBlack,
  gold: palette.gold,
  goldDark: palette.goldDark,
  face: palette.tileFace,
  white: '#FFFFFF',
};

const W = 80;
const H = 100;

// ---------------------------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------------------------

const n = (v) => Number(v.toFixed(2));

function svg(title, body) {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<title>${title}</title>${body}</svg>\n`
  );
}

/**
 * Trazos de pincel: cada trazo es una lista de puntos [x, y] en una caja unitaria (0–1). Se
 * escalan a `box` y se dibujan con extremos y uniones redondeados.
 */
function strokes(list, box, color, width) {
  const d = list
    .map((pts) =>
      pts
        .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${n(box.x + x * box.w)} ${n(box.y + y * box.h)}`)
        .join(''),
    )
    .join('');
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

/** Trazo con curvas (comandos SVG en coordenadas unitarias). */
function curve(d, box, color, width) {
  const scaled = d.replace(
    /(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)/g,
    (_, x, y) => `${n(box.x + Number(x) * box.w)},${n(box.y + Number(y) * box.h)}`,
  );
  return `<path d="${scaled}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// ---------------------------------------------------------------------------------------------
// Glifos (trazos propios inspirados en la caligrafía; caja unitaria)
// ---------------------------------------------------------------------------------------------

const NUMERALS = {
  1: [
    [
      [0.06, 0.54],
      [0.94, 0.46],
    ],
  ],
  2: [
    [
      [0.22, 0.26],
      [0.78, 0.23],
    ],
    [
      [0.04, 0.76],
      [0.96, 0.72],
    ],
  ],
  3: [
    [
      [0.2, 0.14],
      [0.8, 0.12],
    ],
    [
      [0.28, 0.48],
      [0.72, 0.47],
    ],
    [
      [0.04, 0.84],
      [0.96, 0.8],
    ],
  ],
  4: [
    [
      [0.12, 0.14],
      [0.12, 0.92],
    ],
    [
      [0.12, 0.14],
      [0.88, 0.14],
      [0.88, 0.92],
    ],
    [
      [0.12, 0.86],
      [0.88, 0.86],
    ],
    [
      [0.4, 0.14],
      [0.38, 0.52],
      [0.22, 0.64],
    ],
    [
      [0.6, 0.14],
      [0.6, 0.58],
      [0.76, 0.62],
    ],
  ],
  5: [
    [
      [0.14, 0.1],
      [0.86, 0.1],
    ],
    [
      [0.46, 0.1],
      [0.36, 0.88],
    ],
    [
      [0.2, 0.46],
      [0.72, 0.46],
      [0.66, 0.88],
    ],
    [
      [0.04, 0.9],
      [0.96, 0.88],
    ],
  ],
  6: [
    [
      [0.46, 0.02],
      [0.54, 0.2],
    ],
    [
      [0.06, 0.34],
      [0.94, 0.32],
    ],
    [
      [0.36, 0.52],
      [0.14, 0.92],
    ],
    [
      [0.62, 0.52],
      [0.88, 0.88],
    ],
  ],
  7: [
    [
      [0.04, 0.48],
      [0.96, 0.36],
    ],
    [
      [0.4, 0.04],
      [0.4, 0.78],
      [0.5, 0.92],
      [0.9, 0.92],
      [0.92, 0.76],
    ],
  ],
  8: [
    [
      [0.4, 0.1],
      [0.34, 0.5],
      [0.06, 0.9],
    ],
    [
      [0.58, 0.12],
      [0.66, 0.5],
      [0.96, 0.86],
    ],
  ],
  9: [
    [
      [0.36, 0.02],
      [0.36, 0.42],
      [0.06, 0.94],
    ],
    [
      [0.1, 0.3],
      [0.66, 0.28],
      [0.64, 0.8],
      [0.72, 0.92],
      [0.94, 0.9],
      [0.94, 0.72],
    ],
  ],
};

/** 萬 ("diez mil"), simplificado. */
const WAN = [
  [
    [0.04, 0.13],
    [0.96, 0.13],
  ],
  [
    [0.32, 0.01],
    [0.3, 0.26],
  ],
  [
    [0.68, 0.01],
    [0.7, 0.26],
  ],
  [
    [0.22, 0.32],
    [0.78, 0.32],
    [0.78, 0.58],
    [0.22, 0.58],
    [0.22, 0.32],
  ],
  [
    [0.22, 0.45],
    [0.78, 0.45],
  ],
  [
    [0.5, 0.32],
    [0.5, 0.74],
  ],
  [
    [0.12, 0.68],
    [0.1, 0.99],
  ],
  [
    [0.12, 0.68],
    [0.88, 0.68],
    [0.88, 0.93],
    [0.76, 0.99],
  ],
  [
    [0.52, 0.74],
    [0.32, 0.9],
    [0.68, 0.88],
  ],
  [
    [0.6, 0.8],
    [0.7, 0.92],
  ],
];

const WIND_GLYPHS = {
  // 東
  east: [
    [
      [0.08, 0.16],
      [0.92, 0.16],
    ],
    [
      [0.5, 0.0],
      [0.5, 1.0],
    ],
    [
      [0.2, 0.28],
      [0.8, 0.28],
      [0.8, 0.62],
      [0.2, 0.62],
      [0.2, 0.28],
    ],
    [
      [0.2, 0.45],
      [0.8, 0.45],
    ],
    [
      [0.44, 0.68],
      [0.08, 0.96],
    ],
    [
      [0.56, 0.68],
      [0.94, 0.96],
    ],
  ],
  // 南
  south: [
    [
      [0.1, 0.13],
      [0.9, 0.13],
    ],
    [
      [0.5, 0.0],
      [0.5, 0.27],
    ],
    [
      [0.12, 0.29],
      [0.12, 1.0],
    ],
    [
      [0.12, 0.29],
      [0.88, 0.29],
      [0.88, 0.93],
      [0.74, 1.0],
    ],
    [
      [0.36, 0.38],
      [0.42, 0.48],
    ],
    [
      [0.64, 0.38],
      [0.58, 0.48],
    ],
    [
      [0.26, 0.56],
      [0.74, 0.56],
    ],
    [
      [0.28, 0.73],
      [0.72, 0.73],
    ],
    [
      [0.5, 0.56],
      [0.5, 0.97],
    ],
  ],
  // 西
  west: [
    [
      [0.04, 0.08],
      [0.96, 0.08],
    ],
    [
      [0.12, 0.34],
      [0.12, 0.98],
    ],
    [
      [0.12, 0.34],
      [0.88, 0.34],
      [0.88, 0.98],
    ],
    [
      [0.12, 0.92],
      [0.88, 0.92],
    ],
    [
      [0.4, 0.08],
      [0.38, 0.56],
      [0.22, 0.68],
    ],
    [
      [0.6, 0.08],
      [0.6, 0.62],
      [0.76, 0.64],
    ],
  ],
  // 北
  north: [
    [
      [0.36, 0.04],
      [0.36, 0.94],
    ],
    [
      [0.08, 0.36],
      [0.36, 0.34],
    ],
    [
      [0.04, 0.8],
      [0.36, 0.66],
    ],
    [
      [0.64, 0.04],
      [0.64, 0.84],
      [0.72, 0.96],
      [0.96, 0.96],
    ],
    [
      [0.64, 0.44],
      [0.92, 0.28],
    ],
  ],
};

/** 中 */
const ZHONG = [
  [
    [0.16, 0.3],
    [0.84, 0.3],
    [0.84, 0.66],
    [0.16, 0.66],
    [0.16, 0.3],
  ],
  [
    [0.5, 0.02],
    [0.5, 0.98],
  ],
];

/** Cifras de trazo grueso para el alto contraste (caja unitaria, curvas). */
const DIGITS = {
  1: 'M0.22,0.24 L0.56,0.05 L0.56,0.95',
  2: 'M0.12,0.28 C0.12,0.02 0.88,0.02 0.86,0.3 C0.84,0.52 0.4,0.66 0.12,0.95 L0.9,0.95',
  3: 'M0.14,0.15 C0.32,0.0 0.86,0.03 0.82,0.27 C0.8,0.42 0.62,0.47 0.42,0.47 C0.68,0.47 0.92,0.56 0.88,0.74 C0.84,0.99 0.3,1.0 0.1,0.84',
  4: 'M0.68,0.95 L0.68,0.05 L0.06,0.68 L0.94,0.68',
  5: 'M0.84,0.05 L0.22,0.05 L0.16,0.45 C0.36,0.33 0.88,0.34 0.88,0.66 C0.88,0.99 0.32,1.0 0.1,0.84',
  6: 'M0.78,0.1 C0.5,-0.02 0.12,0.16 0.12,0.62 C0.12,0.9 0.36,0.97 0.52,0.97 C0.74,0.97 0.88,0.82 0.88,0.64 C0.88,0.44 0.72,0.35 0.52,0.35 C0.34,0.35 0.18,0.44 0.14,0.58',
  7: 'M0.1,0.05 L0.9,0.05 L0.38,0.95',
  8: 'M0.5,0.47 C0.18,0.47 0.18,0.05 0.5,0.05 C0.82,0.05 0.82,0.47 0.5,0.47 C0.12,0.47 0.1,0.96 0.5,0.96 C0.9,0.96 0.88,0.47 0.5,0.47 Z',
  9: 'M0.22,0.9 C0.5,1.02 0.88,0.84 0.88,0.38 C0.88,0.1 0.64,0.03 0.48,0.03 C0.26,0.03 0.12,0.18 0.12,0.36 C0.12,0.56 0.28,0.65 0.48,0.65 C0.66,0.65 0.82,0.56 0.86,0.42',
};

function digit(value, box, color, width) {
  let out = curve(DIGITS[value], box, color, width);
  // 6 y 9 llevan una raya debajo para no confundirlos (guía de estilo §5).
  if (value === 6 || value === 9) {
    const y = box.y + box.h + width * 0.9;
    out += `<path d="M${n(box.x + box.w * 0.2)} ${n(y)}L${n(box.x + box.w * 0.8)} ${n(y)}" stroke="${color}" stroke-width="${n(width * 0.7)}" stroke-linecap="round"/>`;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------------------------

/** Círculo de los "círculos": anillo, aro fino y centro. */
function dot(cx, cy, r, color) {
  return (
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.86)}" fill="${C.face}" stroke="${color}" stroke-width="${n(r * 0.28)}"/>` +
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.56)}" fill="none" stroke="${color}" stroke-width="${n(r * 0.09)}"/>` +
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.3)}" fill="${color}"/>`
  );
}

/** Medallón grande del 1 de círculos: anillo, corona de pétalos (motivo camelia) y centro. */
function medallion(cx, cy) {
  let out = `<circle cx="${cx}" cy="${cy}" r="27" fill="${C.face}" stroke="${C.blue}" stroke-width="4.5"/>`;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 360;
    out += `<ellipse cx="${cx}" cy="${cy - 15}" rx="4.2" ry="7" fill="${C.red}" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  out += `<circle cx="${cx}" cy="${cy}" r="8.5" fill="${C.green}"/>`;
  out += `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${C.face}"/>`;
  return out;
}

/** Caña de bambú con dos nudos y un brillo, girada `angle` grados sobre su centro. */
function stalk(cx, cy, len, color, angle = 0) {
  const top = cy - len / 2;
  const nodes = [cy - len / 6, cy + len / 6];
  let out = `<rect x="${n(cx - 4)}" y="${n(top)}" width="8" height="${n(len)}" rx="4" fill="${color}"/>`;
  for (const y of nodes) {
    out += `<rect x="${n(cx - 5.2)}" y="${n(y - 1.5)}" width="10.4" height="3" rx="1.5" fill="${color}"/>`;
    out += `<path d="M${n(cx - 3.4)} ${n(y)}L${n(cx + 3.4)} ${n(y)}" stroke="${C.face}" stroke-width="1.2" stroke-linecap="round"/>`;
  }
  out += `<path d="M${n(cx - 1.3)} ${n(top + 3.5)}L${n(cx - 1.3)} ${n(nodes[0] - 3)}M${n(cx - 1.3)} ${n(nodes[0] + 3)}L${n(cx - 1.3)} ${n(nodes[1] - 3)}M${n(cx - 1.3)} ${n(nodes[1] + 3)}L${n(cx - 1.3)} ${n(top + len - 3.5)}" stroke="${C.face}" stroke-opacity="0.4" stroke-width="1.2" stroke-linecap="round"/>`;
  return angle ? `<g transform="rotate(${angle} ${n(cx)} ${n(cy)})">${out}</g>` : out;
}

/** Pájaro del 1 de bambúes, posado en una caña. */
function bird() {
  return (
    stalk(42, 82, 64, C.green, 82) +
    `<path d="M27 63L7 80L13 83L30 68Z" fill="${C.blue}"/>` +
    `<path d="M31 66L15 89L21 89L34 70Z" fill="${C.green}"/>` +
    `<ellipse cx="39" cy="56" rx="18" ry="13" fill="${C.green}" transform="rotate(-24 39 56)"/>` +
    `<path d="M45 45Q60 56 47 70Q41 60 45 45Z" fill="${C.red}"/>` +
    `<path d="M23 56Q36 44 49 57Q38 66 23 56Z" fill="${C.blue}"/>` +
    `<path d="M29 56Q36 52 43 57M31 60Q37 57 42 60" fill="none" stroke="${C.face}" stroke-width="1.4" stroke-linecap="round"/>` +
    `<circle cx="53" cy="36" r="10" fill="${C.green}"/>` +
    `<path d="M48 28Q50 16 59 20Q55 24 55 29Z" fill="${C.red}"/>` +
    `<circle cx="56" cy="34" r="2.8" fill="${C.face}"/>` +
    `<circle cx="56.7" cy="34" r="1.4" fill="${C.black}"/>` +
    `<path d="M62 36L72 39.5L62 42Z" fill="${C.goldDark}"/>` +
    `<path d="M40 69L39 77M46 68L46 76" stroke="${C.black}" stroke-width="1.8" stroke-linecap="round"/>`
  );
}

/** Flor de cinco pétalos (ciruelo, camelia). */
function blossom(cx, cy, r, color) {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const a = ((i / 5) * 360 - 90) * (Math.PI / 180);
    out += `<circle cx="${n(cx + Math.cos(a) * r * 0.55)}" cy="${n(cy + Math.sin(a) * r * 0.55)}" r="${n(r * 0.47)}" fill="${color}"/>`;
  }
  out += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r * 0.28)}" fill="${C.face}"/>`;
  for (let i = 0; i < 5; i++) {
    const a = ((i / 5) * 360 - 54) * (Math.PI / 180);
    out += `<circle cx="${n(cx + Math.cos(a) * r * 0.16)}" cy="${n(cy + Math.sin(a) * r * 0.16)}" r="${n(r * 0.06)}" fill="${C.goldDark}"/>`;
  }
  return out;
}

/** Hoja lanceolada que sale de (x, y) con el ángulo y largo dados. */
function leaf(x, y, angle, len, color) {
  const w = len * 0.2;
  return `<path d="M0 0C${n(len * 0.25)} ${n(-w)} ${n(len * 0.7)} ${n(-w)} ${n(len)} 0C${n(len * 0.7)} ${n(w)} ${n(len * 0.25)} ${n(w)} 0 0Z" fill="${color}" transform="translate(${n(x)} ${n(y)}) rotate(${angle})"/>`;
}

/** Flecha de dirección (vientos); `dir`: east, south, west, north. */
function pointer(dir, size, color) {
  const pos = {
    east: [W - 5, 50, 0],
    south: [40, H - 5, 90],
    west: [5, 50, 180],
    north: [40, 5, 270],
  }[dir];
  const [x, y, a] = pos;
  return `<path d="M0 0L${-size} ${n(-size * 0.75)}L${-size} ${n(size * 0.75)}Z" fill="${color}" transform="translate(${x} ${y}) rotate(${a})"/>`;
}

function bigArrow(dir, color) {
  const a = { east: 0, south: 90, west: 180, north: 270 }[dir];
  return `<path d="M-24 -7L4 -7L4 -19L26 0L4 19L4 7L-24 7Z" fill="${color}" stroke="${color}" stroke-width="2" stroke-linejoin="round" transform="translate(40 40) rotate(${a})"/>`;
}

function maple(color, scale = 1, cx = 40, cy = 48) {
  const pts = [
    [40, 14],
    [46, 30],
    [58, 22],
    [56, 38],
    [72, 36],
    [62, 48],
    [68, 54],
    [52, 58],
    [54, 70],
    [42, 62],
    [40, 76],
    [38, 62],
    [26, 70],
    [28, 58],
    [12, 54],
    [18, 48],
    [8, 36],
    [24, 38],
    [22, 22],
    [34, 30],
  ];
  const d = pts
    .map(([x, y], i) => `${i ? 'L' : 'M'}${n(cx + (x - 40) * scale)} ${n(cy + (y - 48) * scale)}`)
    .join('');
  return `<path d="${d}Z" fill="${color}" stroke="${color}" stroke-width="1.5" stroke-linejoin="round"/>`;
}

function sun(color, rayColor, r = 15, cx = 40, cy = 50) {
  let rays = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rays += `M${n(cx + Math.cos(a) * (r + 6))} ${n(cy + Math.sin(a) * (r + 6))}L${n(cx + Math.cos(a) * (r + 15))} ${n(cy + Math.sin(a) * (r + 15))}`;
  }
  return (
    `<path d="${rays}" stroke="${rayColor}" stroke-width="4.2" stroke-linecap="round"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`
  );
}

function snowflake(color, len = 32, width = 4, cx = 40, cy = 50) {
  let d = '';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const ex = cx + Math.cos(a) * len;
    const ey = cy + Math.sin(a) * len;
    d += `M${cx} ${cy}L${n(ex)} ${n(ey)}`;
    const bx = cx + Math.cos(a) * len * 0.58;
    const by = cy + Math.sin(a) * len * 0.58;
    for (const s of [-1, 1]) {
      const b = a + s * (Math.PI / 4);
      d += `M${n(bx)} ${n(by)}L${n(bx + Math.cos(b) * len * 0.3)} ${n(by + Math.sin(b) * len * 0.3)}`;
    }
  }
  return `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="${n(width * 1.3)}" fill="${color}"/>`;
}

function chrysanthemum(cx, cy, outer, fill, line) {
  let out = '';
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 360;
    out += `<ellipse cx="${cx}" cy="${n(cy - outer * 0.6)}" rx="${n(outer * 0.13)}" ry="${n(outer * 0.42)}" fill="${fill}" stroke="${line}" stroke-width="1.2" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 360 + 18;
    out += `<ellipse cx="${cx}" cy="${n(cy - outer * 0.32)}" rx="${n(outer * 0.11)}" ry="${n(outer * 0.25)}" fill="${fill}" stroke="${line}" stroke-width="1" transform="rotate(${a} ${cx} ${cy})"/>`;
  }
  return out + `<circle cx="${cx}" cy="${cy}" r="${n(outer * 0.17)}" fill="${C.red}"/>`;
}

function orchid(cx, cy, color, lip) {
  let out = '';
  for (const a of [-90, 30, 150]) {
    out += `<ellipse cx="${cx}" cy="${cy - 12}" rx="6" ry="13" fill="${color}" transform="rotate(${a + 90} ${cx} ${cy}) rotate(0)"/>`;
  }
  for (const a of [-30, 210]) {
    out += `<ellipse cx="${cx}" cy="${cy - 9}" rx="4.5" ry="9" fill="${color}" fill-opacity="0.75" transform="rotate(${a + 90} ${cx} ${cy})"/>`;
  }
  out += `<ellipse cx="${cx}" cy="${cy + 7}" rx="5.5" ry="6.5" fill="${lip}"/>`;
  out += `<circle cx="${cx}" cy="${cy - 1}" r="2.6" fill="${C.goldDark}"/>`;
  return out;
}

function seedling(color, soil) {
  return (
    `<path d="M12 86Q40 74 68 86" fill="none" stroke="${soil}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M40 80Q41 62 40 46" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M40 58C29 42 16 46 12 50C20 60 33 63 40 58Z" fill="${color}"/>` +
    `<path d="M40 50C49 30 66 30 71 35C64 49 51 55 40 50Z" fill="${color}"/>` +
    `<circle cx="40" cy="42" r="4.5" fill="${C.red}"/>`
  );
}

// ---------------------------------------------------------------------------------------------
// Set clásico
// ---------------------------------------------------------------------------------------------

const DOT_LAYOUTS = {
  2: [
    [40, 31, 13, 'blue'],
    [40, 73, 13, 'green'],
  ],
  3: [
    [23, 27, 11.5, 'blue'],
    [40, 52, 11.5, 'red'],
    [57, 77, 11.5, 'green'],
  ],
  4: [
    [26, 33, 12, 'blue'],
    [54, 33, 12, 'green'],
    [26, 71, 12, 'green'],
    [54, 71, 12, 'blue'],
  ],
  5: [
    [24, 29, 10.5, 'blue'],
    [56, 29, 10.5, 'green'],
    [40, 52, 10.5, 'red'],
    [24, 75, 10.5, 'green'],
    [56, 75, 10.5, 'blue'],
  ],
  6: [
    [27, 24, 10.5, 'green'],
    [53, 24, 10.5, 'green'],
    [27, 52, 10.5, 'red'],
    [53, 52, 10.5, 'red'],
    [27, 80, 10.5, 'red'],
    [53, 80, 10.5, 'red'],
  ],
  7: [
    [30, 17, 8, 'green'],
    [46, 27, 8, 'green'],
    [62, 37, 8, 'green'],
    [29, 62, 10, 'red'],
    [51, 62, 10, 'red'],
    [29, 84, 10, 'red'],
    [51, 84, 10, 'red'],
  ],
  8: [
    [28, 20, 9.5, 'blue'],
    [52, 20, 9.5, 'blue'],
    [28, 42, 9.5, 'blue'],
    [52, 42, 9.5, 'blue'],
    [28, 64, 9.5, 'blue'],
    [52, 64, 9.5, 'blue'],
    [28, 86, 9.5, 'blue'],
    [52, 86, 9.5, 'blue'],
  ],
  9: [
    [20, 26, 9.5, 'blue'],
    [40, 26, 9.5, 'blue'],
    [60, 26, 9.5, 'blue'],
    [20, 52, 9.5, 'red'],
    [40, 52, 9.5, 'red'],
    [60, 52, 9.5, 'red'],
    [20, 78, 9.5, 'green'],
    [40, 78, 9.5, 'green'],
    [60, 78, 9.5, 'green'],
  ],
};

/** [x, y, largo, color, ángulo] */
const BAMBOO_LAYOUTS = {
  2: [
    [40, 31, 34, 'blue'],
    [40, 73, 34, 'green'],
  ],
  3: [
    [40, 30, 32, 'blue'],
    [27, 72, 32, 'green'],
    [53, 72, 32, 'green'],
  ],
  4: [
    [27, 31, 32, 'blue'],
    [53, 31, 32, 'green'],
    [27, 72, 32, 'green'],
    [53, 72, 32, 'blue'],
  ],
  5: [
    [22, 30, 30, 'green'],
    [58, 30, 30, 'blue'],
    [40, 52, 30, 'red'],
    [22, 74, 30, 'blue'],
    [58, 74, 30, 'green'],
  ],
  6: [
    [22, 31, 32, 'green'],
    [40, 31, 32, 'green'],
    [58, 31, 32, 'green'],
    [22, 72, 32, 'blue'],
    [40, 72, 32, 'blue'],
    [58, 72, 32, 'blue'],
  ],
  7: [
    [40, 20, 22, 'red'],
    [22, 50, 22, 'green'],
    [40, 50, 22, 'green'],
    [58, 50, 22, 'green'],
    [22, 80, 22, 'blue'],
    [40, 80, 22, 'blue'],
    [58, 80, 22, 'blue'],
  ],
  // Forma de "M" arriba y de "W" abajo: muy distinta del 7.
  8: [
    [14, 31, 32, 'green'],
    [31, 31, 32, 'green', -22],
    [49, 31, 32, 'green', 22],
    [66, 31, 32, 'green'],
    [14, 72, 32, 'blue'],
    [31, 72, 32, 'blue', 22],
    [49, 72, 32, 'blue', -22],
    [66, 72, 32, 'blue'],
  ],
  9: [
    [22, 22, 22, 'red'],
    [40, 22, 22, 'blue'],
    [58, 22, 22, 'green'],
    [22, 51, 22, 'red'],
    [40, 51, 22, 'blue'],
    [58, 51, 22, 'green'],
    [22, 80, 22, 'red'],
    [40, 80, 22, 'blue'],
    [58, 80, 22, 'green'],
  ],
};

const CLASSIC = {};

for (let r = 1; r <= 9; r++) {
  const id = String(r).padStart(2, '0');
  CLASSIC[`dots_${id}`] = {
    title: `Círculos ${r}`,
    body:
      r === 1
        ? medallion(40, 52)
        : DOT_LAYOUTS[r].map(([x, y, rad, col]) => dot(x, y, rad, C[col])).join(''),
  };
  CLASSIC[`bamboo_${id}`] = {
    title: `Bambúes ${r}`,
    body:
      r === 1
        ? bird()
        : BAMBOO_LAYOUTS[r].map(([x, y, len, col, a]) => stalk(x, y, len, C[col], a)).join(''),
  };
  CLASSIC[`char_${id}`] = {
    title: `Caracteres ${r}`,
    body:
      strokes(NUMERALS[r], { x: 18, y: 8, w: 44, h: 34 }, C.black, 5) +
      strokes(WAN, { x: 15, y: 50, w: 50, h: 42 }, C.red, 4.6),
  };
}

const WINDS = ['east', 'south', 'west', 'north'];
const WIND_NAMES = { east: 'Este', south: 'Sur', west: 'Oeste', north: 'Norte' };
for (const w of WINDS) {
  CLASSIC[`wind_${w}`] = {
    title: `Viento ${WIND_NAMES[w]}`,
    body:
      strokes(WIND_GLYPHS[w], { x: 16, y: 20, w: 48, h: 60 }, C.black, 5.2) + pointer(w, 7, C.blue),
  };
}

CLASSIC.dragon_red = {
  title: 'Dragón rojo',
  body: strokes(ZHONG, { x: 14, y: 12, w: 52, h: 78 }, C.red, 7.5),
};
CLASSIC.dragon_green = {
  title: 'Dragón verde',
  body:
    `<path d="M40 10C68 34 68 68 40 92C12 68 12 34 40 10Z" fill="${C.green}"/>` +
    `<path d="M40 20L40 84M40 38L54 28M40 54L26 44M40 70L54 60M40 46L28 36" fill="none" stroke="${C.face}" stroke-width="3" stroke-linecap="round"/>`,
};
CLASSIC.dragon_white = {
  title: 'Dragón blanco',
  body:
    `<rect x="11" y="12" width="58" height="76" rx="6" fill="none" stroke="${C.blue}" stroke-width="5"/>` +
    `<rect x="21" y="24" width="38" height="52" rx="3" fill="none" stroke="${C.blue}" stroke-width="2.6"/>` +
    [
      [21, 24],
      [59, 24],
      [21, 76],
      [59, 76],
    ]
      .map(
        ([x, y]) => `<rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" fill="${C.blue}"/>`,
      )
      .join(''),
};

CLASSIC.flower_plum = {
  title: 'Flor: ciruelo',
  body:
    `<path d="M10 90Q28 72 34 54Q40 36 64 20" fill="none" stroke="${C.goldDark}" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="M30 62Q22 56 18 46" fill="none" stroke="${C.goldDark}" stroke-width="2.6" stroke-linecap="round"/>` +
    blossom(44, 46, 19, C.red) +
    blossom(22, 74, 10, C.red) +
    `<circle cx="64" cy="22" r="4.5" fill="${C.red}"/><circle cx="18" cy="45" r="3.6" fill="${C.red}"/>`,
};
CLASSIC.flower_orchid = {
  title: 'Flor: orquídea',
  body:
    `<path d="M14 94Q28 56 66 38" fill="none" stroke="${C.green}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M22 94Q42 68 72 74" fill="none" stroke="${C.green}" stroke-width="3.4" stroke-linecap="round"/>` +
    `<path d="M30 94Q32 80 18 66" fill="none" stroke="${C.green}" stroke-width="3" stroke-linecap="round"/>` +
    orchid(44, 38, C.blue, C.red),
};
CLASSIC.flower_chrysanthemum = {
  title: 'Flor: crisantemo',
  body:
    `<path d="M40 60L40 94" stroke="${C.green}" stroke-width="3.6" stroke-linecap="round"/>` +
    leaf(40, 82, -35, 20, C.green) +
    leaf(40, 76, 210, 18, C.green) +
    chrysanthemum(40, 42, 30, C.gold, C.goldDark),
};
CLASSIC.flower_bamboo = {
  title: 'Flor: bambú',
  body:
    stalk(30, 64, 54, C.green, 14) +
    leaf(36, 40, -28, 30, C.green) +
    leaf(36, 40, 8, 30, C.green) +
    leaf(36, 40, 40, 26, C.green) +
    leaf(30, 56, 150, 24, C.green) +
    leaf(30, 56, 188, 22, C.green),
};

CLASSIC.season_spring = { title: 'Estación: primavera', body: seedling(C.green, C.goldDark) };
CLASSIC.season_summer = { title: 'Estación: verano', body: sun(C.red, C.goldDark) };
CLASSIC.season_autumn = {
  title: 'Estación: otoño',
  body:
    `<path d="M40 60L42 92" stroke="${C.goldDark}" stroke-width="3.4" stroke-linecap="round"/>` +
    maple(C.red),
};
CLASSIC.season_winter = { title: 'Estación: invierno', body: snowflake(C.blue) };

// ---------------------------------------------------------------------------------------------
// Alto contraste: símbolo simplificado arriba + cifra grande (el fondo de color lo pone el cliente)
// ---------------------------------------------------------------------------------------------

const HC = {};
const DIGIT_BOX = { x: 21, y: 40, w: 38, h: 45 };

for (let r = 1; r <= 9; r++) {
  const id = String(r).padStart(2, '0');
  HC[`dots_${id}`] = {
    title: `Círculos ${r} (alto contraste)`,
    body:
      `<circle cx="40" cy="16" r="9" fill="none" stroke="${C.blue}" stroke-width="4.5"/><circle cx="40" cy="16" r="3.4" fill="${C.blue}"/>` +
      digit(r, DIGIT_BOX, C.blue, 9),
  };
  HC[`bamboo_${id}`] = {
    title: `Bambúes ${r} (alto contraste)`,
    body:
      `<rect x="35" y="4" width="10" height="24" rx="5" fill="${C.green}"/>` +
      `<rect x="33" y="14" width="14" height="4" rx="2" fill="${C.green}"/>` +
      digit(r, DIGIT_BOX, C.green, 9),
  };
  HC[`char_${id}`] = {
    title: `Caracteres ${r} (alto contraste)`,
    body: strokes(WAN, { x: 27, y: 4, w: 26, h: 24 }, C.red, 3.6) + digit(r, DIGIT_BOX, C.red, 9),
  };
}
for (const w of WINDS) {
  HC[`wind_${w}`] = {
    title: `Viento ${WIND_NAMES[w]} (alto contraste)`,
    body:
      bigArrow(w, C.black) + strokes(WIND_GLYPHS[w], { x: 28, y: 70, w: 24, h: 24 }, C.black, 3.6),
  };
}
HC.dragon_red = {
  title: 'Dragón rojo (alto contraste)',
  body:
    `<circle cx="40" cy="50" r="31" fill="${C.red}"/>` +
    strokes(ZHONG, { x: 22, y: 24, w: 36, h: 52 }, C.white, 7),
};
HC.dragon_green = {
  title: 'Dragón verde (alto contraste)',
  body:
    `<path d="M40 6C72 32 72 70 40 96C8 70 8 32 40 6Z" fill="${C.green}"/>` +
    `<path d="M40 18L40 86" stroke="${C.white}" stroke-width="5" stroke-linecap="round"/>`,
};
HC.dragon_white = {
  title: 'Dragón blanco (alto contraste)',
  body: `<rect x="12" y="12" width="56" height="76" rx="6" fill="none" stroke="${C.blue}" stroke-width="9"/>`,
};

const SMALL_DIGIT = { x: 32, y: 70, w: 16, h: 22 };
const HC_FLOWERS = {
  plum: ['Flor: ciruelo', blossom(40, 36, 26, C.red), C.red],
  orchid: [
    'Flor: orquídea',
    orchid(40, 40, C.blue, C.blue).replace(/fill-opacity="0.75"/g, ''),
    C.blue,
  ],
  chrysanthemum: [
    'Flor: crisantemo',
    chrysanthemum(40, 36, 28, C.goldDark, C.goldDark),
    C.goldDark,
  ],
  bamboo: [
    'Flor: bambú',
    leaf(40, 46, -60, 34, C.green) +
      leaf(40, 46, -120, 34, C.green) +
      leaf(40, 46, -90, 36, C.green),
    C.green,
  ],
};
['plum', 'orchid', 'chrysanthemum', 'bamboo'].forEach((name, i) => {
  const [title, art, color] = HC_FLOWERS[name];
  HC[`flower_${name}`] = {
    title: `${title} (alto contraste)`,
    body: art + digit(i + 1, SMALL_DIGIT, color, 5.5),
  };
});
const HC_SEASONS = {
  spring: ['Estación: primavera', seedling(C.green, C.green), C.green],
  summer: ['Estación: verano', sun(C.goldDark, C.goldDark, 13, 40, 36), C.goldDark],
  autumn: ['Estación: otoño', maple(C.red, 0.85, 40, 38), C.red],
  winter: ['Estación: invierno', snowflake(C.blue, 26, 5, 40, 36), C.blue],
};
['spring', 'summer', 'autumn', 'winter'].forEach((name, i) => {
  const [title, art, color] = HC_SEASONS[name];
  // La primavera ocupa toda la altura: se reduce para dejar sitio a la cifra.
  const body = name === 'spring' ? `<g transform="translate(8 -10) scale(0.8)">${art}</g>` : art;
  HC[`season_${name}`] = {
    title: `${title} (alto contraste)`,
    body: body + digit(i + 1, SMALL_DIGIT, color, 5.5),
  };
});

// ---------------------------------------------------------------------------------------------
// Escritura
// ---------------------------------------------------------------------------------------------

const ORDER = [
  ...Array.from({ length: 9 }, (_, i) => `dots_${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 9 }, (_, i) => `bamboo_${String(i + 1).padStart(2, '0')}`),
  ...Array.from({ length: 9 }, (_, i) => `char_${String(i + 1).padStart(2, '0')}`),
  ...WINDS.map((w) => `wind_${w}`),
  'dragon_red',
  'dragon_green',
  'dragon_white',
  'flower_plum',
  'flower_orchid',
  'flower_chrysanthemum',
  'flower_bamboo',
  'season_spring',
  'season_summer',
  'season_autumn',
  'season_winter',
];

const check = process.argv.includes('--check');
let stale = 0;
for (const [set, dir, prefix] of [
  [CLASSIC, 'art-source/tiles/classic', 'tile_'],
  [HC, 'art-source/tiles/high-contrast', 'tile_hc_'],
]) {
  mkdirSync(join(ROOT, dir), { recursive: true });
  for (const id of ORDER) {
    const design = set[id];
    if (!design) throw new Error(`Falta el diseño ${prefix}${id}`);
    const file = join(ROOT, dir, `${prefix}${id}.svg`);
    const content = svg(design.title, design.body);
    if (check) {
      let current = '';
      try {
        current = readFileSync(file, 'utf8');
      } catch {
        // no existe
      }
      if (current !== content) {
        stale++;
        console.error(`✗ ${dir}/${prefix}${id}.svg no coincide con el generador`);
      }
    } else {
      writeFileSync(file, content);
    }
  }
}
if (check && stale > 0) {
  console.error(`\n${stale} cara(s) desactualizadas: ejecuta \`pnpm art:tiles\`.`);
  process.exit(1);
}
console.log(
  check
    ? 'art:tiles — las 84 caras están al día.'
    : `art:tiles — ${ORDER.length * 2} caras escritas.`,
);
