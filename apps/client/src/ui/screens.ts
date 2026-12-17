import backIcon from '../../../../art-source/ui/ui_icon_back.svg?raw';
import calendarIcon from '../../../../art-source/ui/ui_icon_calendar.svg?raw';
import checkIcon from '../../../../art-source/ui/ui_icon_check.svg?raw';
import coinIcon from '../../../../art-source/ui/ui_icon_coin.svg?raw';
import medalIcon from '../../../../art-source/ui/ui_icon_medal.svg?raw';
import trophyIcon from '../../../../art-source/ui/ui_icon_trophy.svg?raw';
import levelsIcon from '../../../../art-source/ui/ui_icon_levels.svg?raw';
import lockIcon from '../../../../art-source/ui/ui_icon_lock.svg?raw';
import nextIcon from '../../../../art-source/ui/ui_icon_next.svg?raw';
import playIcon from '../../../../art-source/ui/ui_icon_play.svg?raw';
import settingsIcon from '../../../../art-source/ui/ui_icon_settings.svg?raw';
import statsIcon from '../../../../art-source/ui/ui_icon_stats.svg?raw';
import starEmpty from '../../../../art-source/ui/ui_star_empty.svg?raw';
import starFull from '../../../../art-source/ui/ui_star_full.svg?raw';
import calendarBackground from '../../../../art-source/backgrounds/bg_calendar_tea.svg?url';
import menuBackground from '../../../../art-source/backgrounds/bg_menu_garden.svg?url';
import type { MedalTier, Translate } from '@mahjong/content';
import { GAME_MODES, type GameMode } from '@mahjong/core';
import { el } from './dom';
import { stampArt } from './metaArt';

/**
 * Pantallas de menú (wireframes 2.2, 2.7 y 2.8: menú, selector de niveles, estadísticas,
 * calendario del reto diario, vitrina de trofeos y logros): HTML a pantalla completa sobre el
 * tablero. Solo dibujan lo que les pasa el controlador (`main.ts`) y avisan de los toques;
 * no leen ni escriben el guardado.
 *
 * Los componentes (botones, paneles, pestañas, interruptores, barras) son CSS en `ui.css`, no
 * imágenes 9-slice: escalan con el texto del sistema y toman la paleta (ADR-0008).
 */

export type ScreenName =
  'menu' | 'levels' | 'stats' | 'calendar' | 'trophies' | 'achievements' | 'settings' | 'credits';

/** Sonidos de interfaz que piden las pantallas. */
export type UiSound = 'click' | 'page' | 'back' | 'tab' | 'toggle';

/** Opción de una elección (pestañas o lista). */
export interface SettingsOption {
  readonly value: string;
  readonly label: string;
}

/** Elemento de la pantalla de ajustes. `id` sirve para devolver el foco al redibujar. */
export type SettingsItem =
  | {
      readonly kind: 'toggle';
      readonly id: string;
      readonly label: string;
      readonly hint?: string;
      readonly checked: boolean;
      readonly onChange: (checked: boolean) => void;
    }
  | {
      readonly kind: 'slider';
      readonly id: string;
      readonly label: string;
      /** 0–100. */
      readonly value: number;
      readonly disabled?: boolean;
      readonly format: (value: number) => string;
      /** Mientras se arrastra (p. ej. aplicar el volumen al momento). */
      readonly onInput: (value: number) => void;
      /** Al soltar (guardar). */
      readonly onChange: (value: number) => void;
    }
  | {
      readonly kind: 'choice';
      readonly id: string;
      readonly label: string;
      readonly hint?: string;
      readonly options: readonly SettingsOption[];
      readonly selected: string;
      /** `segmented`: pestañas en una fila (2–3 opciones cortas); `list`: una por línea. */
      readonly layout: 'segmented' | 'list';
      readonly onChange: (value: string) => void;
    }
  | {
      readonly kind: 'preview';
      readonly id: string;
      readonly label: string;
      /** Dibuja la muestra en el canvas (ya medido: `width`/`height` en píxeles físicos). */
      readonly draw: (canvas: HTMLCanvasElement) => void;
    }
  | {
      readonly kind: 'link';
      readonly id: string;
      readonly label: string;
      readonly onClick: () => void;
    };

export interface SettingsSection {
  readonly title: string;
  readonly items: readonly SettingsItem[];
}

export interface SettingsModel {
  readonly sections: readonly SettingsSection[];
  readonly onBack: () => void;
}

/** Créditos y licencias (fuentes OFL, arte y audio propios). */
export interface CreditsModel {
  readonly sections: readonly { readonly title: string; readonly lines: readonly string[] }[];
  readonly onBack: () => void;
}

export interface MenuModel {
  readonly mode: GameMode;
  /** Texto del botón principal ("Jugar · Nivel 37" o "Continuar · Nivel 37"). */
  readonly playLabel: string;
  readonly progress: {
    readonly completed: number;
    readonly total: number;
    readonly stars: number;
  };
  /** Monedas: cantidad ya formateada y texto para lectores de pantalla. */
  readonly coins: { readonly value: string; readonly label: string };
  readonly daily: DailyCardModel;
  readonly onPlay: () => void;
  readonly onMode: (mode: GameMode) => void;
  readonly onLevels: () => void;
  readonly onStats: () => void;
  readonly onTrophies: () => void;
  readonly onAchievements: () => void;
  readonly onSettings: () => void;
}

/** Tarjeta "Reto de hoy" del menú (wireframe 2.2). */
export interface DailyCardModel {
  /** Fecha de hoy ("16 dic"). */
  readonly date: string;
  readonly status: 'new' | 'progress' | 'done';
  /** Racha ("Racha de 3 días"). */
  readonly streak: string;
  /** Texto del botón (jugar, continuar o ver el calendario). */
  readonly action: string;
  readonly onAction: () => void;
  readonly onCalendar: () => void;
}

/** Una casilla del calendario. */
export interface CalendarDay {
  readonly date: string;
  readonly day: number;
  /** Hoy, día pasado del mes en curso, futuro o de un mes cerrado (GDD §8.1). */
  readonly availability: 'today' | 'open' | 'future' | 'closed';
  /** Tiene sello (reto completado). */
  readonly done: boolean;
  readonly inProgress: boolean;
  /** Texto para lectores de pantalla. */
  readonly label: string;
}

export interface CalendarModel {
  /** Mes que se ve ("diciembre de 2026"). */
  readonly month: string;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly onMonth: (delta: number) => void;
  readonly trophy: {
    readonly art: string;
    readonly tier: MedalTier | null;
    /** Objeto y metal ("Pino nevado de plata"). */
    readonly title: string;
    readonly completed: number;
    readonly days: number;
    readonly progress: string;
    /** Lo que falta para el siguiente metal. */
    readonly next: string;
  };
  readonly streak: string;
  /** Iniciales de los días de la semana, en el orden en que se muestran. */
  readonly weekdays: readonly string[];
  /** Huecos antes del día 1. */
  readonly offset: number;
  readonly days: readonly CalendarDay[];
  /** Día elegido al abrir. */
  readonly selected: string | null;
  /** Día que acaba de recibir su sello: se anima. */
  readonly stamp: string | null;
  /** Texto y acción del día elegido. */
  readonly detail: (date: string) => {
    readonly text: string;
    readonly action?: {
      readonly label: string;
      /** `reward` para jugar (dorado); `secondary` para repetir un día ya sellado. */
      readonly kind: 'reward' | 'secondary';
      readonly onClick: () => void;
    };
  };
  readonly onBack: () => void;
}

/** Un mes de la vitrina de trofeos (wireframe 2.8). */
export interface TrophyCell {
  /** Mes abreviado ("dic"). */
  readonly label: string;
  readonly art: string;
  readonly tier: MedalTier | null;
  readonly current: boolean;
  readonly aria: string;
  /** Lo que se cuenta al tocarlo. */
  readonly detail: string;
}

export interface TrophiesModel {
  readonly year: string;
  readonly canPrev: boolean;
  readonly canNext: boolean;
  readonly onYear: (delta: number) => void;
  readonly summary: string;
  readonly rule: string;
  readonly months: readonly TrophyCell[];
  readonly onBack: () => void;
}

export interface AchievementItem {
  readonly title: string;
  readonly description: string;
  readonly tier: MedalTier;
  readonly art: string;
  readonly done: boolean;
  /** Fecha en que se consiguió o progreso ("37 de 100"). */
  readonly status: string;
  /** 0–1. */
  readonly progress: number;
}

export interface AchievementsModel {
  readonly summary: string;
  readonly items: readonly AchievementItem[];
  readonly onBack: () => void;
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
  showCalendar(model: CalendarModel): void;
  showTrophies(model: TrophiesModel): void;
  showAchievements(model: AchievementsModel): void;
  /** Ajustes. Si ya están abiertos, se redibujan conservando el desplazamiento y el foco. */
  showSettings(model: SettingsModel): void;
  showCredits(model: CreditsModel): void;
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
  /** Se llama al mostrar una pantalla (su nombre) o al ocultarlas (`null`). */
  onChange: (screen: ScreenName | null) => void = () => undefined,
): Screens {
  const numbers = new Intl.NumberFormat(locale);
  const layer = el('div', 'screen');
  layer.hidden = true;
  layer.style.setProperty('--menu-bg', `url("${menuBackground}")`);
  layer.style.setProperty('--calendar-bg', `url("${calendarBackground}")`);
  root.append(layer);
  let current: ScreenName | null = null;

  const show = (name: ScreenName, content: HTMLElement): void => {
    layer.replaceChildren(content);
    layer.hidden = false;
    layer.dataset.screen = name;
    current = name;
    onChange(name);
    content.querySelector<HTMLElement>('[data-autofocus]')?.focus({ preventScroll: true });
  };

  const modeLabel = (mode: GameMode): string => t(`mode.${mode}`);

  /**
   * Pestañas accesibles (un `radiogroup`): flechas para cambiar. `vertical` las pone una por línea
   * (opciones largas, como los idiomas).
   */
  const segmented = (
    options: readonly SettingsOption[],
    selected: string,
    label: string,
    onChange: (value: string) => void,
    vertical = false,
  ): HTMLElement => {
    const group = el('div', vertical ? 'segmented is-vertical' : 'segmented');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', label);
    if (!vertical) group.style.setProperty('--segments', String(options.length));
    options.forEach((option, index) => {
      const button = el('button', 'segmented-option', option.label);
      button.type = 'button';
      button.setAttribute('role', 'radio');
      button.setAttribute('aria-checked', String(option.value === selected));
      button.tabIndex = option.value === selected ? 0 : -1;
      button.addEventListener('click', () => {
        if (option.value === selected) return;
        sound('tab');
        onChange(option.value);
      });
      button.addEventListener('keydown', (event) => {
        const forward = vertical ? 'ArrowDown' : 'ArrowRight';
        const backward = vertical ? 'ArrowUp' : 'ArrowLeft';
        const step = event.key === forward ? 1 : event.key === backward ? -1 : 0;
        if (!step) return;
        event.preventDefault();
        const next = options[(index + step + options.length) % options.length];
        if (next) onChange(next.value);
      });
      group.append(button);
    });
    return group;
  };

  /** Selector de modo de juego. */
  const modeSwitch = (selected: GameMode, onChange: (mode: GameMode) => void): HTMLElement =>
    segmented(
      GAME_MODES.map((mode) => ({ value: mode, label: modeLabel(mode) })),
      selected,
      t('mode.label'),
      (value) => onChange(value as GameMode),
    );

  /** Un elemento de Ajustes. */
  const settingsItem = (item: SettingsItem): HTMLElement => {
    const row = el('div', `setting is-${item.kind}`);
    row.dataset.settingId = item.id;
    switch (item.kind) {
      case 'toggle': {
        let checked = item.checked;
        const button = el('button', 'toggle');
        button.type = 'button';
        button.setAttribute('role', 'switch');
        const text = el('span', 'toggle-text');
        text.append(el('span', 'toggle-label', item.label));
        if (item.hint) text.append(el('span', 'setting-hint', item.hint));
        const track = el('span', 'toggle-track');
        track.setAttribute('aria-hidden', 'true');
        button.append(text, track);
        const render = (): void => button.setAttribute('aria-checked', String(checked));
        render();
        button.addEventListener('click', () => {
          checked = !checked;
          render();
          sound('toggle');
          item.onChange(checked);
        });
        row.append(button);
        break;
      }
      case 'slider': {
        const id = `setting-${item.id}`;
        const head = el('div', 'setting-head');
        const label = el('label', 'setting-label', item.label);
        label.htmlFor = id;
        const value = el('span', 'setting-value', item.format(item.value));
        value.setAttribute('aria-hidden', 'true');
        head.append(label, value);
        const input = el('input', 'slider');
        input.type = 'range';
        input.id = id;
        input.min = '0';
        input.max = '100';
        input.step = '5';
        input.value = String(item.value);
        input.disabled = item.disabled ?? false;
        input.setAttribute('aria-valuetext', item.format(item.value));
        const update = (): number => {
          const v = Number(input.value);
          value.textContent = item.format(v);
          input.setAttribute('aria-valuetext', item.format(v));
          input.style.setProperty('--fill', String(v / 100));
          return v;
        };
        update();
        input.addEventListener('input', () => item.onInput(update()));
        input.addEventListener('change', () => item.onChange(update()));
        row.append(head, input);
        break;
      }
      case 'choice': {
        const head = el('p', 'setting-label', item.label);
        row.append(head);
        if (item.hint) row.append(el('p', 'setting-hint', item.hint));
        row.append(
          segmented(item.options, item.selected, item.label, item.onChange, item.layout === 'list'),
        );
        break;
      }
      case 'preview': {
        row.append(el('p', 'setting-label', item.label));
        const canvas = el('canvas', 'setting-preview');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', item.label);
        row.append(canvas);
        // Se dibuja cuando ya tiene tamaño en pantalla.
        requestAnimationFrame(() => {
          const rect = canvas.getBoundingClientRect();
          const dpr = Math.min(3, window.devicePixelRatio || 1);
          canvas.width = Math.max(1, Math.round(rect.width * dpr));
          canvas.height = Math.max(1, Math.round(rect.height * dpr));
          item.draw(canvas);
        });
        break;
      }
      case 'link': {
        const button = el('button', 'btn btn-secondary setting-link', item.label);
        button.type = 'button';
        button.addEventListener('click', () => {
          sound('click');
          item.onClick();
        });
        row.append(button);
        break;
      }
    }
    return row;
  };

  const header = (title: string, onBack: () => void): HTMLElement => {
    const bar = el('header', 'screen-header');
    const back = iconButton(t('common.back'), backIcon, () => {
      sound('back');
      onBack();
    });
    back.dataset.autofocus = '';
    bar.append(back, el('h1', 'screen-title', title));
    return bar;
  };

  /** Tarjeta del reto de hoy (wireframe 2.2): se ve primero; con insignia si está pendiente. */
  const dailyCard = (daily: DailyCardModel): HTMLElement => {
    const card = el('section', `panel daily-card is-${daily.status}`);
    card.setAttribute('aria-labelledby', 'daily-card-title');
    const head = el('div', 'daily-head');
    const mark = el('span', daily.status === 'done' ? 'daily-mark is-stamp' : 'daily-mark');
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = daily.status === 'done' ? stampArt : calendarIcon;
    const text = el('div', 'daily-text');
    const title = el('h2', 'daily-title', t('menu.daily'));
    title.id = 'daily-card-title';
    if (daily.status === 'new') title.append(' ', el('span', 'pill', t('menu.dailyNew')));
    text.append(title, el('p', 'daily-date', `${daily.date} · ${daily.streak}`));
    const calendar = iconButton(t('menu.calendar'), calendarIcon, () => {
      sound('click');
      daily.onCalendar();
    });
    head.append(mark, text, calendar);
    const action = el(
      'button',
      daily.status === 'done' ? 'btn btn-secondary' : 'btn btn-reward btn-large',
      daily.action,
    );
    action.type = 'button';
    if (daily.status !== 'done') action.dataset.autofocus = '';
    action.addEventListener('click', () => {
      sound('click');
      daily.onAction();
    });
    card.append(head, action);
    return card;
  };

  /** Barra "‹ título ›" para cambiar de mes o de año. */
  const stepper = (
    label: string,
    prev: { readonly label: string; readonly enabled: boolean },
    next: { readonly label: string; readonly enabled: boolean },
    onStep: (delta: number) => void,
  ): HTMLElement => {
    const bar = el('div', 'pager');
    const before = iconButton(prev.label, backIcon, () => {
      sound('page');
      onStep(-1);
    });
    before.disabled = !prev.enabled;
    const after = iconButton(next.label, nextIcon, () => {
      sound('page');
      onStep(1);
    });
    after.disabled = !next.enabled;
    const title = el('h2', 'pager-label', label);
    title.setAttribute('aria-live', 'polite');
    bar.append(before, title, after);
    return bar;
  };

  return {
    showCalendar(model) {
      const page = el('div', 'calendar');
      const body = el('div', 'screen-scroll');

      const monthBar = stepper(
        model.month,
        { label: t('calendar.prevMonth'), enabled: model.canPrev },
        { label: t('calendar.nextMonth'), enabled: model.canNext },
        model.onMonth,
      );

      // Trofeo del mes y progreso hacia el siguiente metal (wireframe 2.7).
      const { trophy } = model;
      const goal = el('section', 'panel calendar-trophy');
      const art = el('span', 'trophy-art');
      art.dataset.tier = trophy.tier ?? 'none';
      art.setAttribute('aria-hidden', 'true');
      art.innerHTML = trophy.art;
      const info = el('div', 'calendar-trophy-info');
      const bar = el('div', 'progress');
      bar.setAttribute('role', 'progressbar');
      bar.setAttribute('aria-valuemin', '0');
      bar.setAttribute('aria-valuemax', String(trophy.days));
      bar.setAttribute('aria-valuenow', String(trophy.completed));
      bar.setAttribute('aria-label', trophy.progress);
      const fill = el('span', 'progress-fill');
      fill.style.setProperty('--progress', String(trophy.completed / Math.max(1, trophy.days)));
      bar.append(fill);
      info.append(
        el('p', 'calendar-trophy-title', trophy.title),
        bar,
        el('p', 'calendar-trophy-text', `${trophy.progress} · ${trophy.next}`),
      );
      goal.append(art, info);

      // Cuadrícula del mes.
      // Cada día lleva su fecha completa en `aria-label`: las iniciales son solo visuales.
      const grid = el('div', 'calendar-grid');
      const head = el('div', 'calendar-weekdays');
      head.setAttribute('aria-hidden', 'true');
      for (const name of model.weekdays) head.append(el('span', 'calendar-weekday', name));
      const daysBox = el('div', 'calendar-days');
      daysBox.setAttribute('role', 'group');
      daysBox.setAttribute('aria-label', model.month);
      const footerText = el('p', 'calendar-detail');
      footerText.setAttribute('aria-live', 'polite');
      const footerAction = el('div', 'calendar-action');
      const buttons = new Map<string, HTMLButtonElement>();

      const select = (date: string, focus: boolean): void => {
        for (const [d, button] of buttons) {
          button.setAttribute('aria-pressed', String(d === date));
          button.tabIndex = d === date ? 0 : -1;
        }
        if (focus) buttons.get(date)?.focus();
        const detail = model.detail(date);
        footerText.textContent = detail.text;
        footerAction.replaceChildren();
        const action = detail.action;
        if (action) {
          const button = el('button', `btn btn-${action.kind} btn-large`, action.label);
          button.type = 'button';
          button.addEventListener('click', () => {
            sound('click');
            action.onClick();
          });
          footerAction.append(button);
        }
      };

      for (let i = 0; i < model.offset; i++) {
        const blank = el('span', 'calendar-blank');
        blank.setAttribute('aria-hidden', 'true');
        daysBox.append(blank);
      }
      model.days.forEach((day, index) => {
        const classes = ['day', `is-${day.availability}`];
        if (day.done) classes.push('is-done');
        if (day.inProgress) classes.push('is-progress');
        if (day.date === model.stamp) classes.push('is-stamping');
        const button = el('button', classes.join(' '));
        button.type = 'button';
        button.setAttribute('aria-label', day.label);
        button.disabled = day.availability === 'future';
        button.append(el('span', 'day-number', String(day.day)));
        if (day.done) {
          const stamp = el('span', 'day-stamp');
          stamp.setAttribute('aria-hidden', 'true');
          stamp.innerHTML = stampArt;
          button.append(stamp);
        }
        button.addEventListener('click', () => {
          sound('click');
          select(day.date, false);
        });
        // Flechas para moverse por los días (los días futuros se saltan).
        button.addEventListener('keydown', (event) => {
          const step: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -7,
            ArrowDown: 7,
          };
          const delta = step[event.key];
          if (delta === undefined) return;
          event.preventDefault();
          const target = model.days[index + delta];
          if (target && target.availability !== 'future') select(target.date, true);
        });
        buttons.set(day.date, button);
        daysBox.append(button);
      });
      grid.append(head, daysBox);

      const footer = el('section', 'panel calendar-footer');
      footer.append(footerText, footerAction);

      body.append(goal, grid, el('p', 'calendar-streak', model.streak), footer);
      page.append(header(t('calendar.title'), model.onBack), monthBar, body);
      show('calendar', page);
      const first = model.selected ?? model.days.find((d) => d.availability !== 'future')?.date;
      if (first) select(first, false);
      else footerText.textContent = model.detail(model.days[0]?.date ?? '').text;
    },

    showTrophies(model) {
      const page = el('div', 'trophies');
      const body = el('div', 'screen-scroll');
      const yearBar = stepper(
        model.year,
        { label: t('trophies.prevYear'), enabled: model.canPrev },
        { label: t('trophies.nextYear'), enabled: model.canNext },
        model.onYear,
      );
      const detail = el('p', 'trophies-detail', t('trophies.hint'));
      detail.setAttribute('aria-live', 'polite');
      const grid = el('ol', 'trophy-grid');
      for (const month of model.months) {
        const item = el('li', '');
        const classes = ['trophy-cell'];
        if (month.current) classes.push('is-current');
        const button = el('button', classes.join(' '));
        button.type = 'button';
        button.setAttribute('aria-label', month.aria);
        const art = el('span', 'trophy-art');
        art.dataset.tier = month.tier ?? 'none';
        art.setAttribute('aria-hidden', 'true');
        art.innerHTML = month.art;
        button.append(art, el('span', 'trophy-month', month.label));
        button.addEventListener('click', () => {
          sound('click');
          detail.textContent = month.detail;
        });
        item.append(button);
        grid.append(item);
      }
      const panel = el('section', 'panel trophies-panel');
      panel.append(el('p', 'trophies-summary', model.summary), grid, detail);
      body.append(panel, el('p', 'trophies-rule', model.rule));
      page.append(header(t('trophies.title'), model.onBack), yearBar, body);
      show('trophies', page);
    },

    showAchievements(model) {
      const page = el('div', 'achievements');
      const body = el('ol', 'screen-scroll achievement-list');
      for (const item of model.items) {
        const row = el('li', `panel achievement${item.done ? ' is-done' : ''}`);
        const badge = el('span', 'badge');
        badge.dataset.tier = item.done ? item.tier : 'none';
        badge.setAttribute('aria-hidden', 'true');
        badge.innerHTML = item.art;
        const text = el('div', 'achievement-text');
        text.append(
          el('h2', 'achievement-title', item.title),
          el('p', 'achievement-desc', item.description),
        );
        if (!item.done) {
          const bar = el('div', 'progress progress-small');
          bar.setAttribute('aria-hidden', 'true');
          const fill = el('span', 'progress-fill');
          fill.style.setProperty('--progress', String(item.progress));
          bar.append(fill);
          text.append(bar);
        }
        text.append(el('p', 'achievement-status', item.status));
        row.append(badge, text);
        body.append(row);
      }
      page.append(
        header(t('achievements.title'), model.onBack),
        el('p', 'achievements-summary', model.summary),
        body,
      );
      show('achievements', page);
    },

    showMenu(model) {
      const page = el('div', 'menu');
      const top = el('div', 'menu-top');
      const coins = el('p', 'coins');
      coins.setAttribute('aria-label', model.coins.label);
      const coinBox = el('span', 'coins-icon');
      coinBox.setAttribute('aria-hidden', 'true');
      coinBox.innerHTML = coinIcon;
      const coinValue = el('span', 'coins-value', model.coins.value);
      coinValue.setAttribute('aria-hidden', 'true');
      coins.append(coinBox, coinValue);
      top.append(
        iconButton(t('menu.settings'), settingsIcon, () => {
          sound('click');
          model.onSettings();
        }),
        coins,
      );

      const brand = el('div', 'menu-brand');
      brand.append(
        el('h1', 'menu-title', t('app.title')),
        el('p', 'menu-tagline', t('app.tagline')),
      );

      const card = el('section', 'panel menu-card');
      const play = el('button', 'btn btn-primary btn-large');
      play.type = 'button';
      if (model.daily.status === 'done') play.dataset.autofocus = '';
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
        tileButton(t('menu.trophies'), trophyIcon, () => {
          sound('click');
          model.onTrophies();
        }),
        tileButton(t('menu.achievements'), medalIcon, () => {
          sound('click');
          model.onAchievements();
        }),
        tileButton(t('menu.stats'), statsIcon, () => {
          sound('click');
          model.onStats();
        }),
      );

      page.append(top, brand, dailyCard(model.daily), card, links);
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

    showSettings(model) {
      // Al redibujar (cambió un ajuste) se conserva dónde estaba el jugador.
      const previous = current === 'settings' ? layer.querySelector('.screen-scroll') : null;
      const scrollTop = previous?.scrollTop ?? 0;
      const focused = document.activeElement?.closest<HTMLElement>('[data-setting-id]');
      const focusId = previous && focused ? focused.dataset.settingId : undefined;
      const focusIndex = focused
        ? [...focused.querySelectorAll('button, input')].indexOf(document.activeElement as Element)
        : -1;

      const page = el('div', 'settings');
      const body = el('div', 'screen-scroll');
      for (const section of model.sections) {
        const panel = el('section', 'panel settings-section');
        panel.append(el('h2', 'settings-heading', section.title));
        for (const item of section.items) panel.append(settingsItem(item));
        body.append(panel);
      }
      const head = header(t('settings.title'), model.onBack);
      page.append(head, body);
      show('settings', page);
      if (previous) {
        body.scrollTop = scrollTop;
        if (focusId) {
          const row = body.querySelector<HTMLElement>(`[data-setting-id="${focusId}"]`);
          const controls = row ? [...row.querySelectorAll<HTMLElement>('button, input')] : [];
          (controls[focusIndex] ?? controls[0])?.focus({ preventScroll: true });
        }
      }
    },

    showCredits(model) {
      const page = el('div', 'credits');
      const body = el('div', 'screen-scroll');
      for (const section of model.sections) {
        const panel = el('section', 'panel credits-section');
        panel.append(el('h2', 'settings-heading', section.title));
        for (const line of section.lines) panel.append(el('p', 'credits-line', line));
        body.append(panel);
      }
      page.append(header(t('credits.title'), model.onBack), body);
      show('credits', page);
    },

    hide() {
      layer.hidden = true;
      layer.replaceChildren();
      delete layer.dataset.screen;
      current = null;
      onChange(null);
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
