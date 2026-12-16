/**
 * Puntuación, combos y estrellas (GDD §5). Funciones puras: el tiempo entra como parámetro
 * (milisegundos de partida sin contar pausas), así el cliente y, en la Etapa D, el servidor
 * calculan exactamente los mismos puntos a partir de `acciones + tiempos`.
 */
import { type GameMode, MODE_RULES } from './modes';

/** Puntos base por par (GDD §5.1). */
export const BASE_PAIR_POINTS = 100;

/** Bono por formar el par deslizando: +20 % (GDD §5.1) [AJUSTAR]. */
export const SLIDE_BONUS = 1.2;

/** Multiplicador por nivel de combo 1–5: x1 → x1,5 → x2 → x2,5 → x3 (GDD §5.2). */
export const COMBO_MULTIPLIERS: readonly number[] = [1, 1.5, 2, 2.5, 3];

/** Nivel de combo máximo; al alcanzarlo se celebra el "Combo Master". */
export const MAX_COMBO_LEVEL = COMBO_MULTIPLIERS.length;

/** Puntos por cada segundo por debajo del tiempo objetivo (GDD §5.1). */
export const TIME_BONUS_PER_SECOND = 10;

/** Segundos por par del tiempo objetivo: de 3 s (fácil) a 6 s (difícil) (GDD §5.3) [AJUSTAR]. */
export const TARGET_SECONDS_PER_PAIR: readonly [easy: number, hard: number] = [3, 6];

// ---------------------------------------------------------------------------------------------
// Combos
// ---------------------------------------------------------------------------------------------

export interface ComboState {
  /** 0 = sin combo; 1 = primer par de la racha; hasta `MAX_COMBO_LEVEL`. */
  readonly level: number;
  /** Momento del último par (ms de partida); `null` si aún no hay ninguno. */
  readonly lastPairAtMs: number | null;
}

export const INITIAL_COMBO: ComboState = { level: 0, lastPairAtMs: null };

/**
 * Combo tras un par en `atMs`: sube un nivel si llega dentro de la ventana desde el anterior
 * (tope `MAX_COMBO_LEVEL`) y vuelve a 1 si no.
 */
export function nextCombo(state: ComboState, atMs: number, windowMs: number): ComboState {
  const inWindow = state.lastPairAtMs !== null && atMs - state.lastPairAtMs <= windowMs;
  return {
    level: inWindow ? Math.min(state.level + 1, MAX_COMBO_LEVEL) : 1,
    lastPairAtMs: atMs,
  };
}

/** Tiempo que le queda a la ventana del combo en `atMs` (0 si ya se cerró o no hay combo). */
export function comboRemainingMs(state: ComboState, atMs: number, windowMs: number): number {
  if (state.lastPairAtMs === null) return 0;
  return Math.max(0, windowMs - (atMs - state.lastPairAtMs));
}

export function comboMultiplier(level: number): number {
  if (level <= 1) return 1;
  return COMBO_MULTIPLIERS[Math.min(level, MAX_COMBO_LEVEL) - 1] ?? 1;
}

/** Puntos de un par según el nivel de combo y si se formó deslizando. */
export function pairPoints(comboLevel: number, slide: boolean): number {
  return Math.round(BASE_PAIR_POINTS * (slide ? SLIDE_BONUS : 1) * comboMultiplier(comboLevel));
}

// ---------------------------------------------------------------------------------------------
// Marcador de la partida
// ---------------------------------------------------------------------------------------------

export interface ScoreState {
  /** Suma de los puntos de los pares (sin el bono de tiempo). */
  readonly points: number;
  readonly combo: ComboState;
  /** Mayor nivel de combo alcanzado en la partida. */
  readonly bestCombo: number;
}

export const INITIAL_SCORE: ScoreState = { points: 0, combo: INITIAL_COMBO, bestCombo: 0 };

/** Lo que ganó un par. */
export interface PairScore {
  readonly points: number;
  readonly comboLevel: number;
  readonly multiplier: number;
  readonly slide: boolean;
}

/** Suma un par al marcador. `atMs`: tiempo de partida en el que se formó. */
export function scorePair(
  state: ScoreState,
  mode: GameMode,
  atMs: number,
  slide: boolean,
): { readonly state: ScoreState; readonly pair: PairScore } {
  const combo = nextCombo(state.combo, atMs, MODE_RULES[mode].comboWindowMs);
  const points = pairPoints(combo.level, slide);
  return {
    state: {
      points: state.points + points,
      combo,
      bestCombo: Math.max(state.bestCombo, combo.level),
    },
    pair: { points, comboLevel: combo.level, multiplier: comboMultiplier(combo.level), slide },
  };
}

// ---------------------------------------------------------------------------------------------
// Tiempo y estrellas
// ---------------------------------------------------------------------------------------------

/**
 * Tiempo objetivo de un tablero (GDD §5.3): entre 3 y 6 s por par según la dificultad del
 * generador, redondeado hacia arriba a múltiplos de 5 s.
 */
export function targetTimeMs(pairs: number, difficulty: number): number {
  const d = Math.min(1, Math.max(0, difficulty));
  const [easy, hard] = TARGET_SECONDS_PER_PAIR;
  const seconds = Math.max(0, pairs) * (easy + (hard - easy) * d);
  return Math.ceil(seconds / 5) * 5 * 1000;
}

/** Tiempo límite del modo (solo Experto); `null` si no hay límite. */
export function timeLimitMs(mode: GameMode, targetMs: number): number | null {
  const factor = MODE_RULES[mode].timeLimitFactor;
  return factor === null ? null : Math.round(targetMs * factor);
}

/**
 * Tiempo que queda en Experto (ms, nunca negativo); `null` si el modo no tiene límite. Cuando
 * llega a 0 se acaba la partida (GDD §3.5).
 */
export function timeLeftMs(limitMs: number | null, usedMs: number): number | null {
  return limitMs === null ? null : Math.max(0, limitMs - Math.max(0, usedMs));
}

/** A partir de esta fracción de tiempo restante el reloj de Experto avisa (color y sonido). */
export const TIME_WARNING_FRACTION = 0.2;

/** ¿Hay que avisar de que se acaba el tiempo? (≤ 20 % del límite o ≤ 10 s). */
export function isTimeRunningOut(limitMs: number | null, usedMs: number): boolean {
  const left = timeLeftMs(limitMs, usedMs);
  if (left === null || limitMs === null || left <= 0) return false;
  return left <= Math.max(limitMs * TIME_WARNING_FRACTION, 10_000);
}

/** Bono de tiempo (GDD §5.1): 10 puntos por segundo completo por debajo del objetivo. */
export function timeBonus(mode: GameMode, targetMs: number, usedMs: number): number {
  if (!MODE_RULES[mode].timeBonus) return 0;
  return Math.floor(Math.max(0, targetMs - usedMs) / 1000) * TIME_BONUS_PER_SECOND;
}

export type Stars = 1 | 2 | 3;

export interface StarsInput {
  readonly mode: GameMode;
  /** Tiempo usado (ms, sin pausas). */
  readonly timeMs: number;
  readonly targetMs: number;
  /** Ayudas que cuentan para las estrellas de Relajado: pistas + barajadas manuales. */
  readonly helpers: number;
}

/** Estrellas de un nivel completado (GDD §5.3). */
export function starsFor(input: StarsInput): Stars {
  switch (MODE_RULES[input.mode].stars) {
    case 'helpers':
      return input.helpers === 0 ? 3 : input.helpers <= 2 ? 2 : 1;
    case 'time':
      return input.timeMs <= input.targetMs ? 3 : input.timeMs <= input.targetMs * 1.5 ? 2 : 1;
    case 'time-left': {
      const limit = timeLimitMs(input.mode, input.targetMs) ?? input.targetMs;
      const left = limit > 0 ? (limit - input.timeMs) / limit : 0;
      return left >= 0.5 ? 3 : left >= 0.2 ? 2 : 1;
    }
  }
}

/** Resultado final de un nivel ganado. */
export interface FinalScore {
  /** Puntos de los pares. */
  readonly pairs: number;
  readonly timeBonus: number;
  readonly total: number;
  readonly stars: Stars;
  readonly bestCombo: number;
}

export function finalScore(state: ScoreState, input: StarsInput): FinalScore {
  const bonus = timeBonus(input.mode, input.targetMs, input.timeMs);
  return {
    pairs: state.points,
    timeBonus: bonus,
    total: state.points + bonus,
    stars: starsFor(input),
    bestCombo: state.bestCombo,
  };
}
