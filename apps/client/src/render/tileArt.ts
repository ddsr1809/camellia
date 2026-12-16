import { CLASSIC_TILES } from '@mahjong/content';
import type { TileSet } from '../save/saveData';

/**
 * Caras finales de las fichas (Fase 7, plan §6.2): los 42 SVG del set clásico y los 42 de alto
 * contraste de `art-source/tiles/`, generados por `pnpm art:tiles`. Se empaquetan con el código
 * (unos 2 kB comprimidos cada uno) y se convierten en imágenes al elegir un set: el navegador las
 * dibuja como vectores al tamaño exacto de la ficha en pantalla, así se ven nítidas en cualquier
 * densidad sin atlas de varias resoluciones (ADR-0010).
 *
 * El marfil `#FBF7EC` de los SVG es el color de la cara: se sustituye por el de la base elegida
 * (la base oscura del tema noche tiene una cara más apagada).
 */

type Files = Record<string, string>;

const classicFiles = import.meta.glob<string>('../../../../art-source/tiles/classic/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const contrastFiles = import.meta.glob<string>('../../../../art-source/tiles/high-contrast/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function byAsset(files: Files, prefix: string): ReadonlyMap<string, string> {
  return new Map(
    Object.entries(files).map(([path, svg]) => [
      path.replace(/^.*\/|\.svg$/g, '').replace(prefix, 'tile_'),
      svg,
    ]),
  );
}

const SOURCES: Readonly<Record<TileSet, ReadonlyMap<string, string>>> = {
  classic: byAsset(classicFiles, 'tile_'),
  contrast: byAsset(contrastFiles, 'tile_hc_'),
};

/** Color de la cara en los SVG (paleta `tileFace`). */
const FACE_TOKEN = /#FBF7EC/gi;

/** Tamaño intrínseco con el que se decodifica cada cara (×4 de la retícula de 80×100). */
const DECODE_SCALE = 4;

/** Diseño en SVG de un asset (`tile_dots_06`) del set. */
export function tileSvg(set: TileSet, asset: string): string | undefined {
  return SOURCES[set].get(asset);
}

export class TileArt {
  private readonly images = new Map<string, HTMLImageElement>();
  private readonly loading = new Map<string, Promise<void>>();

  private static key(set: TileSet, faceColor: string, asset: string): string {
    return `${set}|${faceColor}|${asset}`;
  }

  /** Imagen lista de una cara, o `null` si aún no está decodificada. */
  face(set: TileSet, faceColor: string, asset: string): HTMLImageElement | null {
    return this.images.get(TileArt.key(set, faceColor, asset)) ?? null;
  }

  /** ¿Están listas las 42 caras del set con ese color de cara? */
  isReady(set: TileSet, faceColor: string): boolean {
    return CLASSIC_TILES.every((t) => this.images.has(TileArt.key(set, faceColor, t.asset)));
  }

  /** Decodifica las 42 caras de un set. Las que fallen se dibujan con el símbolo de respaldo. */
  prepare(set: TileSet, faceColor: string): Promise<void> {
    const batch = `${set}|${faceColor}`;
    const pending = this.loading.get(batch);
    if (pending) return pending;
    const jobs = CLASSIC_TILES.map(async ({ asset }) => {
      const key = TileArt.key(set, faceColor, asset);
      if (this.images.has(key)) return;
      const svg = tileSvg(set, asset);
      if (!svg) return;
      const sized = svg
        .replace(FACE_TOKEN, faceColor)
        .replace(
          /width="80" height="100"/,
          `width="${80 * DECODE_SCALE}" height="${100 * DECODE_SCALE}"`,
        );
      const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`;
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      try {
        await img.decode();
        this.images.set(key, img);
      } catch {
        console.warn(`[fichas] no se pudo decodificar ${asset} (${set})`);
      }
    });
    const done = Promise.all(jobs).then(() => undefined);
    this.loading.set(batch, done);
    return done;
  }
}
