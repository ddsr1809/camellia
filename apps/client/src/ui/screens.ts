import backIcon from '../../../../art-source/ui/ui_icon_back.svg?raw';
import checkIcon from '../../../../art-source/ui/ui_icon_check.svg?raw';
import levelsIcon from '../../../../art-source/ui/ui_icon_levels.svg?raw';
import lockIcon from '../../../../art-source/ui/ui_icon_lock.svg?raw';
import nextIcon from '../../../../art-source/ui/ui_icon_next.svg?raw';
import playIcon from '../../../../art-source/ui/ui_icon_play.svg?raw';
import settingsIcon from '../../../../art-source/ui/ui_icon_settings.svg?raw';
import statsIcon from '../../../../art-source/ui/ui_icon_stats.svg?raw';
import starEmpty from '../../../../art-source/ui/ui_star_empty.svg?raw';
import starFull from '../../../../art-source/ui/ui_star_full.svg?raw';
import menuBackground from '../../../../art-source/backgrounds/bg_menu_garden.svg?url';
import type { Translate } from '@mahjong/content';
import { GAME_MODES, type GameMode } from '@mahjong/core';
import { el } from './dom';

/**
 * Pantallas de menú (wireframes 2.2, selector de niveles y estadísticas): HTML a pantalla completa
 * sobre el tablero. Solo dibujan lo que les pasa el controlador (`main.ts`) y avisan de los toques;
 * no leen ni escriben el guardado.
 *
 * Los componentes (botones, paneles, pestañas, interruptores, barras) son CSS en `ui.css`, no
 * imágenes 9-slice: escalan con el texto del sistema y toman la paleta (ADR-0008).
 */

export type ScreenName = 'menu' | 'levels' | 'stats';

/** Sonidos de interfaz que piden las pantallas. */
export type UiSound = 'click' | 'page';

export interface MenuModel {
  readonly mode: GameMode;
  /** Texto del botón principal ("Jugar · Nivel 37" o "Continuar · Nivel 37"). */
  readonly playLabel: string;
  readonly progress: {
    readonly completed: number;
    readonly total: number;
    readonly stars: number;
  };
  readonly onPlay: () => void;
  readonly onMode: (mode: GameMode) => void;
  readonly onLevels: () => void;
  readonly onStats: () => void;
  readonly onSettings: () => void;
}

/** Estado de una casilla del selector de niveles. */
export interface LevelCell {
  readonly state: 'locked' | 'open' | 'won';
  /** Estrellas del mejor resultado (solo si se ganó). */
  readonly stars: number;
  /** El siguiente nivel por jugar del modo. */
  readonly current: boolean;
  /** Tiene una partida a medias guardada. */
  readonly inProgress: boolean;
}

export interface LevelsModel {
  readonly mode: GameMode;
  /** Página inicial (empieza en 1). */
  readonly page: number;
  readonly total: number;
  readonly cell: (level: number) => LevelCell;
  readonly onPick: (level: number) => void;
  readonly onMode: (mode: GameMode) => void;
  readonly onPage: (page: number) => void;
  readonly onBack: () => void;
}

export interface StatsSection {
  readonly title: string;
  readonly rows: readonly (readonly [label: string, value: string])[];
}

export interface StatsModel {
  readonly sections: readonly StatsSection[];
  readonly onBack: () => void;
}

export interface Screens {
  showMenu(model: MenuModel): void;
  showLevels(model: LevelsModel): void;
  showStats(model: StatsModel): void;
  hide(): void;
  current(): ScreenName | null;
}

/** Niveles por página del selector: 5 columnas × 6 filas caben en un teléfono sin desplazar. */
export const LEVELS_PER_PAGE = 30;

export function pageOfLevel(level: number): number {
  return Math.floor((Math.max(1, level) - 1) / LEVELS_PER_PAGE) + 1;
}

export function createScreens(
  root: HTMLElement,
  t: Translate,
  locale: string,
  sound: (name: UiSound) => void,
): Screens {
  const numbers = new Intl.NumberFormat(locale);
  const layer = el('div', 'screen');
  layer.hidden = true;
  layer.style.setProperty('--menu-bg', `url("${menuBackground}")`);
  root.append(layer);
  let current: ScreenName | null = null;

  const show = (name: ScreenName, content: HTMLElement): void => {
    layer.replaceChildren(content);
    layer.hidden = false;
    layer.dataset.screen = name;
    current = name;
    content.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  };

  const modeLabel = (mode: GameMode): string => t(`mode.${mode}`);

  /** Selector de modo (pestañas accesibles: un `radiogroup`). */
  const modeSwitch = (selected: GameMode, onChange: (mode: GameMode) => void): HTMLElement => {
    const group = el('div', 'segmented');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', t('mode.label'));
    for (const mode of GAME_MODES) {
      const button = el('button', 'segmented-option', modeLabel(mode));
      button.type = 'button';
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(mode === selected));
      button.tabIndex = mode === selected ? 0 : -1;
      button.addEventListener('click', () => {
        if (mode === selected) return;
        sound('click');
        onChange(mode);
      });
      button.addEventListener('keydown', (event) => {
        const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const index = (GAME_MODES.indexOf(mode) + step + GAME_MODES.length) % GAME_MODES.length;
        onChange(GAME_MODES[index] as GameMode);
      });
      group.append(button);
    }
    return group;
  };

  const header = (title: string, onBack: () => void): HTMLElement => {
    const bar = el('header', 'screen-header');
    const back = iconButton(t('common.back'), backIcon, () => {
      sound('click');
      onBack();
    });
    back.dataset.autofocus = '';
    bar.append(back, el('h1', 'screen-title', title));
    return bar;
  };

  return {
    showMenu(model) {
      const page = el('div', 'menu');
      const top = el('div', 'menu-top');
      top.append(
        iconButton(t('menu.settings'), settingsIcon, () => {
          sound('click');
          model.onSettings();
        }),
      );

      const brand = el('div', 'menu-brand');
      brand.append(
        el('h1', 'menu-title', t('app.title')),
        el('p', 'menu-tagline', t('app.tagline')),
      );

      const card = el('section', 'panel menu-card');
      const play = el('button', 'btn btn-primary btn-large');
      play.type = 'button';
      play.dataset.autofocus = '';
      const playIconBox = el('span', 'btn-icon');
      playIconBox.innerHTML = playIcon;
      play.append(playIconBox, el('span', '', model.playLabel));
      play.addEventListener('click', () => {
        sound('click');
        model.onPlay();
      });
      const info = el('p', 'menu-mode-info', t(`mode.${model.mode}Info`));
      const { completed, total, stars } = model.progress;
      const progress = el('div', 'progress');
      progress.setAttribute('role', 'progressbar');
      progress.setAttribute('aria-valuemin', '0');
      progress.setAttribute('aria-valuemax', String(total));
      progress.setAttribute('aria-valuenow', String(completed));
      const progressText = t('menu.progress', {
        completed: numbers.format(completed),
        total: numbers.format(total),
        stars: numbers.format(stars),
      });
      progress.setAttribute('aria-label', progressText);
      const fill = el('span', 'progress-fill');
      fill.style.setProperty('--progress', String(total > 0 ? completed / total : 0));
      progress.append(fill);
      card.append(
        modeSwitch(model.mode, model.onMode),
        info,
        play,
        progress,
        el('p', 'menu-progress', progressText),
      );

      const links = el('nav', 'menu-links');
      links.append(
        tileButton(t('menu.levels'), levelsIcon, () => {
          sound('click');
          model.onLevels();
        }),
        tileButton(t('menu.stats'), statsIcon, () => {
          sound('click');
          model.onStats();
        }),
      );

      page.append(top, brand, card, links);
      show('menu', page);
    },

    showLevels(model) {
      const pages = Math.max(1, Math.ceil(model.total / LEVELS_PER_PAGE));
      let pageNumber = Math.min(Math.max(1, model.page), pages);

      const page = el('div', 'levels');
      const grid = el('ol', 'level-grid');
      const pager = el('div', 'pager');
      const prev = iconButton(t('levels.prev'), backIcon, () => go(pageNumber - 1));
      const next = iconButton(t('levels.next'), nextIcon, () => go(pageNumber + 1));
      const label = el('p', 'pager-label');
      label.setAttribute('aria-live', 'polite');
      pager.append(prev, label, next);

      const render = (): void => {
        grid.replaceChildren();
        const first = (pageNumber - 1) * LEVELS_PER_PAGE + 1;
        const last = Math.min(model.total, first + LEVELS_PER_PAGE - 1);
        for (let level = first; level <= last; level++) {
          grid.append(levelCell(level, model.cell(level)));
        }
        label.textContent = t('levels.page', { page: pageNumber, pages });
        prev.disabled = pageNumber <= 1;
        next.disabled = pageNumber >= pages;
      };

      const go = (to: number): void => {
        const clamped = Math.min(Math.max(1, to), pages);
        if (clamped === pageNumber) return;
        pageNumber = clamped;
        sound('page');
        model.onPage(pageNumber);
        render();
      };

      const levelCell = (level: number, cell: LevelCell): HTMLElement => {
        const item = el('li', '');
        const classes = ['level', `is-${cell.state}`];
        if (cell.current) classes.push('is-current');
        if (cell.inProgress) classes.push('is-progress');
        const button = el('button', classes.join(' '));
        button.type = 'button';
        button.disabled = cell.state === 'locked';
        const number = el('span', 'level-number', numbers.format(level));
        if (cell.state === 'locked') {
          const lock = el('span', 'level-lock');
          lock.innerHTML = lockIcon;
          button.append(lock);
          button.setAttribute('aria-label', t('levels.locked', { level }));
        } else {
          button.append(number);
          if (cell.state === 'won') {
            const stars = el('span', 'level-stars');
            for (let i = 1; i <= 3; i++) {
              const star = el('span', i <= cell.stars ? 'level-star is-earned' : 'level-star');
              star.innerHTML = i <= cell.stars ? starFull : starEmpty;
              stars.append(star);
            }
            const check = el('span', 'level-check');
            check.innerHTML = checkIcon;
            button.append(stars, check);
          }
          const key = cell.inProgress
            ? 'levels.inProgress'
            : cell.state === 'won'
              ? 'levels.won'
              : cell.current
                ? 'levels.current'
                : 'levels.open';
          button.setAttribute('aria-label', t(key, { level, count: cell.stars }));
          if (cell.current) button.dataset.autofocus = '';
          button.addEventListener('click', () => {
            sound('click');
            model.onPick(level);
          });
        }
        item.append(button);
        return item;
      };

      render();
      const head = header(t('levels.title', { mode: modeLabel(model.mode) }), model.onBack);
      page.append(head, modeSwitch(model.mode, model.onMode), grid, pager);
      show('levels', page);
    },

    showStats(model) {
      const page = el('div', 'stats');
      const body = el('div', 'screen-scroll');
      for (const section of model.sections) {
        const panel = el('section', 'panel stats-section');
        panel.append(el('h2', 'stats-heading', section.title));
        const list = el('dl', 'stats-rows');
        for (const [label, value] of section.rows) {
          const row = el('div', 'stats-row');
          row.append(el('dt', '', label), el('dd', '', value));
          list.append(row);
        }
        panel.append(list);
        body.append(panel);
      }
      page.append(header(t('stats.title'), model.onBack), body);
      show('stats', page);
    },

    hide() {
      layer.hidden = true;
      layer.replaceChildren();
      delete layer.dataset.screen;
      current = null;
    },

    current: () => current,
  };
}

function iconButton(label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const button = el('button', 'icon-btn');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.innerHTML = icon;
  button.addEventListener('click', onClick);
  return button;
}

/** Botón grande con icono y texto (barra de accesos del menú). */
function tileButton(label: string, icon: string, onClick: () => void): HTMLButtonElement {
  const button = el('button', 'tile-btn');
  button.type = 'button';
  const iconBox = el('span', 'tile-btn-icon');
  iconBox.innerHTML = icon;
  button.append(iconBox, el('span', 'tile-btn-label', label));
  button.addEventListener('click', onClick);
  return button;
}
