/**
 * Contenido del metajuego (GDD §8.2 y §8.3; plan maestro §6.6): trofeos mensuales y logros.
 * Solo datos: cómo se cuentan los logros lo decide el cliente a partir del guardado, y los textos
 * están en `i18n/*.json` (`trophy.<objeto>`, `achievement.<id>` y `achievementGoal.<métrica>`).
 */

/** Metal de un trofeo o de un logro. */
export type MedalTier = 'bronze' | 'silver' | 'gold';

/** Objeto del trofeo de cada mes (un diseño por mes, teñido de bronce, plata u oro). */
export interface MonthlyTrophy {
  /** 1–12. */
  readonly month: number;
  readonly object: TrophyObject;
  /** Asset SVG (`art-source/meta/trophies/`). */
  readonly asset: string;
}

export type TrophyObject =
  | 'lantern'
  | 'fan'
  | 'camellia'
  | 'kite'
  | 'teapot'
  | 'umbrella'
  | 'wind_chime'
  | 'koi'
  | 'moon'
  | 'maple'
  | 'teacup'
  | 'pine';

const TROPHY_OBJECTS: readonly TrophyObject[] = [
  'lantern', // enero: Año Nuevo Lunar
  'fan',
  'camellia', // marzo: floración de camelias
  'kite',
  'teapot',
  'umbrella', // junio: lluvias
  'wind_chime',
  'koi',
  'moon', // septiembre: luna de la cosecha
  'maple',
  'teacup',
  'pine', // diciembre: pino nevado
];

export const MONTHLY_TROPHIES: readonly MonthlyTrophy[] = TROPHY_OBJECTS.map((object, i) => ({
  month: i + 1,
  object,
  asset: `trophy_month_${String(i + 1).padStart(2, '0')}`,
}));

export function monthlyTrophy(month: number): MonthlyTrophy {
  const trophy = MONTHLY_TROPHIES[(((Math.floor(month) - 1) % 12) + 12) % 12];
  if (!trophy) throw new RangeError(`Mes no válido: ${month}`);
  return trophy;
}

/** Qué cuenta cada logro (se calcula desde el guardado). */
export type AchievementMetric =
  /** Parejas formadas. */
  | 'pairs'
  /** Parejas formadas deslizando. */
  | 'slidePairs'
  /** Tableros en los que se llegó al Combo Master. */
  | 'comboMasters'
  /** Niveles distintos completados (todos los modos). */
  | 'levels'
  /** Niveles con 3 estrellas (todos los modos). */
  | 'threeStars'
  /** Modos con algún nivel completado. */
  | 'modes'
  /** Tableros ganados en Experto. */
  | 'expertWins'
  /** Retos diarios completados (cualquier día). */
  | 'dailies'
  /** Mejor racha de retos completados el mismo día. */
  | 'streak'
  /** Meses con trofeo. */
  | 'trophies'
  /** Meses con trofeo de oro. */
  | 'goldTrophies';

/** Icono interno de la insignia (`art-source/meta/badges/badge_<icono>.svg`). */
export type BadgeIcon =
  | 'pair'
  | 'slide'
  | 'combo'
  | 'level'
  | 'star'
  | 'modes'
  | 'expert'
  | 'daily'
  | 'streak'
  | 'trophy';

export interface Achievement {
  /** Identificador estable (se guarda): no cambiarlo nunca. */
  readonly id: string;
  readonly metric: AchievementMetric;
  /** Valor de la métrica para conseguirlo. */
  readonly goal: number;
  /** Marco de la insignia y monedas de premio. */
  readonly tier: MedalTier;
  readonly icon: BadgeIcon;
}

/** Monedas por logro según su metal (GDD §7.1: 50–200). */
export const ACHIEVEMENT_REWARDS: Readonly<Record<MedalTier, number>> = {
  bronze: 50,
  silver: 100,
  gold: 200,
};

/** Logros del lanzamiento (GDD §8.3: 20–30), en el orden en que se muestran. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'first_pair', metric: 'pairs', goal: 1, tier: 'bronze', icon: 'pair' },
  { id: 'pairs_100', metric: 'pairs', goal: 100, tier: 'bronze', icon: 'pair' },
  { id: 'pairs_1000', metric: 'pairs', goal: 1000, tier: 'silver', icon: 'pair' },
  { id: 'pairs_10000', metric: 'pairs', goal: 10_000, tier: 'gold', icon: 'pair' },
  { id: 'first_slide', metric: 'slidePairs', goal: 1, tier: 'bronze', icon: 'slide' },
  { id: 'slides_100', metric: 'slidePairs', goal: 100, tier: 'silver', icon: 'slide' },
  { id: 'slides_1000', metric: 'slidePairs', goal: 1000, tier: 'gold', icon: 'slide' },
  { id: 'first_combo_master', metric: 'comboMasters', goal: 1, tier: 'bronze', icon: 'combo' },
  { id: 'combo_masters_10', metric: 'comboMasters', goal: 10, tier: 'silver', icon: 'combo' },
  { id: 'combo_masters_100', metric: 'comboMasters', goal: 100, tier: 'gold', icon: 'combo' },
  { id: 'levels_10', metric: 'levels', goal: 10, tier: 'bronze', icon: 'level' },
  { id: 'levels_50', metric: 'levels', goal: 50, tier: 'bronze', icon: 'level' },
  { id: 'levels_100', metric: 'levels', goal: 100, tier: 'silver', icon: 'level' },
  { id: 'levels_500', metric: 'levels', goal: 500, tier: 'gold', icon: 'level' },
  { id: 'three_stars_25', metric: 'threeStars', goal: 25, tier: 'silver', icon: 'star' },
  { id: 'three_stars_100', metric: 'threeStars', goal: 100, tier: 'gold', icon: 'star' },
  { id: 'all_modes', metric: 'modes', goal: 3, tier: 'bronze', icon: 'modes' },
  { id: 'expert_10', metric: 'expertWins', goal: 10, tier: 'silver', icon: 'expert' },
  { id: 'first_daily', metric: 'dailies', goal: 1, tier: 'bronze', icon: 'daily' },
  { id: 'dailies_30', metric: 'dailies', goal: 30, tier: 'silver', icon: 'daily' },
  { id: 'dailies_100', metric: 'dailies', goal: 100, tier: 'gold', icon: 'daily' },
  { id: 'streak_3', metric: 'streak', goal: 3, tier: 'bronze', icon: 'streak' },
  { id: 'streak_7', metric: 'streak', goal: 7, tier: 'silver', icon: 'streak' },
  { id: 'streak_30', metric: 'streak', goal: 30, tier: 'gold', icon: 'streak' },
  { id: 'first_trophy', metric: 'trophies', goal: 1, tier: 'bronze', icon: 'trophy' },
  { id: 'first_gold_trophy', metric: 'goldTrophies', goal: 1, tier: 'gold', icon: 'trophy' },
];

export function achievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
