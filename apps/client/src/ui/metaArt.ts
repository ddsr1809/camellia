import chestClosedArt from '../../../../art-source/meta/chest_reward_closed.svg?raw';
import chestOpenArt from '../../../../art-source/meta/chest_reward_open.svg?raw';
import stampArt from '../../../../art-source/meta/stamp_daily.svg?raw';
import { type BadgeIcon, monthlyTrophy } from '@mahjong/content';

/**
 * Arte del metajuego (plan §6.6) en SVG en línea: trofeos mensuales (un diseño por mes que la
 * interfaz tiñe de bronce, plata u oro con CSS), iconos de las insignias de logros, sello del reto
 * diario y cofre de recompensa. Se leen de `art-source/meta/` (fuente única, como los iconos).
 */

type Files = Record<string, string>;

const trophyFiles = import.meta.glob<string>('../../../../art-source/meta/trophies/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const badgeFiles = import.meta.glob<string>('../../../../art-source/meta/badges/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Nombre del asset → SVG (`trophy_month_01` → `<svg…>`). */
function byAsset(files: Files): ReadonlyMap<string, string> {
  return new Map(
    Object.entries(files).map(([path, svg]) => [path.replace(/^.*\/|\.svg$/g, ''), svg]),
  );
}

const trophies = byAsset(trophyFiles);
const badges = byAsset(badgeFiles);

/** Trofeo del mes `month` (1–12), en oro; se tiñe con `data-tier` (ver `.trophy-art` en ui.css). */
export function trophyArt(month: number): string {
  return trophies.get(monthlyTrophy(month).asset) ?? '';
}

export function badgeArt(icon: BadgeIcon): string {
  return badges.get(`badge_${icon}`) ?? '';
}

export { chestClosedArt, chestOpenArt, stampArt };
