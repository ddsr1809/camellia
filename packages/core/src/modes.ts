/**
 * Modos de juego (GDD §4) y sus reglas de ayudas, combos, tiempo y estrellas (GDD §3.6 y §5).
 * Los valores son de partida [AJUSTAR tras la beta]. El modo se elige en el menú y cada uno tiene
 * su propia progresión de niveles (`progression.ts`; GDD §4); aquí vive lo que necesitan la partida
 * y el cálculo de puntos (también el del servidor en la Etapa D).
 */

export type GameMode = 'relaxed' | 'normal' | 'expert';

export const GAME_MODES: readonly GameMode[] = ['relaxed', 'normal', 'expert'];

/** Modo por defecto (y el del reto diario, GDD §4). */
export const DEFAULT_GAME_MODE: GameMode = 'normal';

/** Cómo se ganan las estrellas en cada modo (GDD §5.3). */
export type StarRule =
  /** Por ayudas usadas (pistas y barajar manual). */
  | 'helpers'
  /** Por tiempo usado frente al tiempo objetivo. */
  | 'time'
  /** Por tiempo restante frente al tiempo límite. */
  | 'time-left';

export interface ModeRules {
  /** Pistas incluidas por nivel; `null` = ilimitadas. */
  readonly hints: number | null;
  /** Barajadas manuales incluidas por nivel; `null` = ilimitadas. */
  readonly shuffles: number | null;
  /** Al quedarse sin parejas se baraja solo, gratis y sin ventana (GDD §3.5). */
  readonly autoShuffle: boolean;
  /** Deshacer el último par, sin límite (GDD §3.6). */
  readonly undo: boolean;
  /** Ventana del combo: tiempo máximo entre dos pares para subir de nivel (GDD §5.2). */
  readonly comboWindowMs: number;
  /** Bono de tiempo al terminar (GDD §5.1). */
  readonly timeBonus: boolean;
  /** El reloj se ve en el HUD (en Relajado no hay reloj visible). */
  readonly showTimer: boolean;
  /**
   * Tiempo límite como múltiplo del tiempo objetivo; `null` = sin límite. Al agotarse se pierde el
   * tablero (GDD §3.5). La ventana "¿Un poco más?" (+60 s con anuncio o monedas) llega en la Fase 9.
   */
  readonly timeLimitFactor: number | null;
  readonly stars: StarRule;
}

export const MODE_RULES: Readonly<Record<GameMode, ModeRules>> = {
  relaxed: {
    hints: null,
    shuffles: null,
    autoShuffle: true,
    undo: true,
    comboWindowMs: 4000,
    timeBonus: false,
    showTimer: false,
    timeLimitFactor: null,
    stars: 'helpers',
  },
  normal: {
    hints: 3,
    shuffles: 1,
    autoShuffle: false,
    undo: false,
    comboWindowMs: 4000,
    timeBonus: true,
    showTimer: true,
    timeLimitFactor: null,
    stars: 'time',
  },
  expert: {
    hints: 1,
    shuffles: 0,
    autoShuffle: false,
    undo: false,
    comboWindowMs: 3000,
    timeBonus: true,
    showTimer: true,
    // Con el doble del objetivo, "≥ 50 % de tiempo restante" equivale a terminar en el objetivo.
    timeLimitFactor: 2,
    stars: 'time-left',
  },
};

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === 'string' && (GAME_MODES as readonly string[]).includes(value);
}
