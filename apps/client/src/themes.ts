import gardenBackground from '../../../art-source/backgrounds/bg_game_garden.svg?url';
import nightBackground from '../../../art-source/backgrounds/bg_game_night.svg?url';
import teaBackground from '../../../art-source/backgrounds/bg_game_tea.svg?url';
import type { MusicTrack } from './audio/music';
import type { MatColors } from './render/boardMat';
import type { TileBaseId } from './render/tileTextures';
import type { SizeStep, ThemeId } from './save/saveData';
import type { ColorName } from './theme';

/**
 * Temas del tablero (Fase 7, plan §4.2 "temas como datos" y §6.3): fondo, tapete, base de ficha y
 * música de cada uno. El set de caras (clásico o alto contraste) se elige aparte, así cualquier
 * tema se combina con cualquier set (N bases × M sets, plan §6.2).
 */
export interface BoardTheme {
  readonly id: ThemeId;
  /** Ilustración de fondo (SVG, `background-size: cover`). */
  readonly background: string;
  /** Color de fondo mientras carga la ilustración (y `theme-color` del navegador). */
  readonly backdrop: ColorName;
  readonly mat: MatColors;
  readonly base: TileBaseId;
  readonly music: MusicTrack;
}

export const BOARD_THEMES: Readonly<Record<ThemeId, BoardTheme>> = {
  garden: {
    id: 'garden',
    background: gardenBackground,
    backdrop: 'bgGarden',
    mat: { felt: 'table', rim: 'wood' },
    base: 'ivory',
    music: 'garden',
  },
  tea: {
    id: 'tea',
    background: teaBackground,
    backdrop: 'bgTea',
    mat: { felt: 'matTea', rim: 'matTeaRim' },
    base: 'ivory',
    music: 'tea',
  },
  night: {
    id: 'night',
    background: nightBackground,
    backdrop: 'bgNight',
    mat: { felt: 'nightTable', rim: 'matNightRim' },
    base: 'ebony',
    music: 'night',
  },
};

/**
 * Tamaño de ficha (accesibilidad, GDD §12). En el teléfono el ancho del tablero manda (6–7
 * columnas), así que las fichas crecen quitando hueco entre ellas y margen del tapete, y el
 * símbolo ocupa más parte de la cara. En tablet además se permite una ficha más grande.
 */
export interface TileSizing {
  /** Hueco entre fichas (fracción del ancho de ficha). */
  readonly gapRatio: number;
  /** Margen del tapete alrededor de las fichas (fracción del ancho de ficha). */
  readonly matRatio: number;
  /** Ancho máximo de ficha en dp (tablets). */
  readonly maxTileDp: number;
  /** Escala del símbolo dentro de la cara. */
  readonly symbolScale: number;
}

export const TILE_SIZING: Readonly<Record<SizeStep, TileSizing>> = {
  normal: { gapRatio: 0.06, matRatio: 0.22, maxTileDp: 120, symbolScale: 1 },
  large: { gapRatio: 0.035, matRatio: 0.12, maxTileDp: 140, symbolScale: 1.08 },
  max: { gapRatio: 0.02, matRatio: 0.06, maxTileDp: 160, symbolScale: 1.14 },
};

/** Escala del texto de la interfaz (se suma a la del sistema). */
export const TEXT_SCALE: Readonly<Record<SizeStep, number>> = {
  normal: 1,
  large: 1.15,
  max: 1.3,
};
