import palette from '../../../docs/style/palette.json';

/**
 * Paleta del juego. La fuente única es `docs/style/palette.json` (contraste comprobado con
 * `pnpm contrast`); aquí solo se expone a Phaser y a la capa HTML.
 */
export type ColorName = keyof typeof palette.colors;
export const colors: Readonly<Record<ColorName, string>> = palette.colors;

/** Color en formato numérico (0xRRGGBB) para Phaser. */
export function colorNumber(name: ColorName): number {
  return Number.parseInt(colors[name].slice(1), 16);
}

/** Publica la paleta como variables CSS (`--color-jade`, `--color-paper`…). */
export function applyThemeVariables(root: HTMLElement): void {
  for (const [name, hex] of Object.entries(colors)) {
    const cssName = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    root.style.setProperty(`--color-${cssName}`, hex);
  }
}
