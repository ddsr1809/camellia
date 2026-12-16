import hintIcon from '../../../../art-source/ui/ui_icon_hint.svg?raw';
import pauseIcon from '../../../../art-source/ui/ui_icon_pause.svg?raw';
import shuffleIcon from '../../../../art-source/ui/ui_icon_shuffle.svg?raw';
import undoIcon from '../../../../art-source/ui/ui_icon_undo.svg?raw';
import starEmpty from '../../../../art-source/ui/ui_star_empty.svg?raw';
import starFull from '../../../../art-source/ui/ui_star_full.svg?raw';
import timerIcon from '../../../../art-source/ui/ui_icon_timer.svg?raw';
import handImage from '../../../../art-source/ui/ui_tutorial_hand.svg?raw';
import type { MedalTier, Translate } from '@mahjong/content';
import { el } from './dom';

/**
 * Capa de interfaz HTML sobre el canvas (docs/adr/0001): HUD con nivel, puntos, combo y reloj,
 * barra de ayudas (deshacer, barajar y pista; GDD §3.6) y ventanas (pausa, victoria con estrellas,
 * bloqueo, sin tiempo y ajustes) y el tutorial (burbuja, mano y ayudas resaltadas). Texto nítido,
 * escala con la fuente del sistema, se traduce y lo leen los lectores de pantalla. Los menús a
 * pantalla completa están en `screens.ts`.
 *
 * Los iconos son los SVG de `art-source/ui/` (fuente única; `pnpm assets:build` los exporta a PNG
 * para otros usos) insertados en línea para que tomen el color del texto.
 */

export interface HudActions {
  onPause(): void;
  onHint(): void;
  onShuffle(): void;
  onUndo(): void;
}

export interface ModalAction {
  readonly label: string;
  readonly kind?: 'primary' | 'secondary';
  readonly onClick: () => void;
}

export interface ModalToggle {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

/** Ilustración grande sobre el título: sello del reto, trofeo nuevo o cofre de recompensa. */
export interface ModalArt {
  readonly kind: 'stamp' | 'trophy' | 'chest';
  /** SVG en línea. */
  readonly svg: string;
  /** Metal del trofeo (tiñe el SVG). */
  readonly tier?: MedalTier;
  /** Texto para lectores de pantalla. */
  readonly label: string;
}

/** Insignia de un logro recién conseguido. */
export interface ModalBadge {
  readonly title: string;
  readonly tier: MedalTier;
  readonly svg: string;
}

export interface ModalContent {
  readonly title: string;
  readonly art?: ModalArt;
  readonly body?: string;
  /** Estrellas ganadas (1–3) y su texto para lectores de pantalla. */
  readonly stars?: { readonly count: number; readonly label: string };
  /** Filas etiqueta–valor (resumen de la victoria). */
  readonly rows?: readonly (readonly [label: string, value: string])[];
  /** Logros nuevos, con su encabezado. */
  readonly badges?: { readonly heading: string; readonly items: readonly ModalBadge[] } | undefined;
  readonly toggles?: readonly ModalToggle[];
  readonly actions: readonly ModalAction[];
}

/** Estado de un botón de ayuda. `count`: lo que queda (`null` = ilimitado, sin insignia). */
export interface HelperButtonState {
  readonly visible: boolean;
  readonly enabled: boolean;
  readonly count: number | null;
}

export interface HelpersState {
  readonly undo: HelperButtonState;
  readonly shuffle: HelperButtonState;
  readonly hint: HelperButtonState;
}

/** Burbuja del tutorial (wireframe 2.12). */
export interface CoachContent {
  readonly text: string;
  /** Arriba o abajo del tablero, para no tapar las fichas que señala. */
  readonly place: 'top' | 'bottom';
  readonly action?: { readonly label: string; readonly onClick: () => void };
}

/** Mano del tutorial: toca dos puntos o arrastra de uno a otro (coordenadas CSS). */
export interface HandGesture {
  readonly kind: 'tap' | 'drag';
  readonly from: { readonly x: number; readonly y: number };
  readonly to: { readonly x: number; readonly y: number };
}

export type HelperName = 'undo' | 'shuffle' | 'hint';

export interface Hud {
  /** Hueco entre el HUD y la barra inferior donde se dibuja el tablero. */
  readonly boardSlot: HTMLElement;
  /** Oculta el HUD mientras se ven las pantallas de menú. */
  setVisible(visible: boolean): void;
  setLevel(level: number): void;
  /** Título del HUD cuando no es un nivel (p. ej. "Reto · 16 dic"). */
  setTitle(text: string): void;
  setScore(points: number): void;
  setTilesLeft(count: number): void;
  setTime(text: string, warning?: boolean): void;
  /** Reloj: oculto (Relajado), cronómetro (Normal) o cuenta atrás (Experto). */
  setClock(kind: 'hidden' | 'elapsed' | 'countdown'): void;
  /** Arranca la barra del combo: `remainingMs` de `windowMs`. Con nivel ≥ 2 muestra el multiplicador. */
  setCombo(level: number, multiplier: number, remainingMs: number, windowMs: number): void;
  clearCombo(): void;
  /** Congela la barra del combo mientras hay una ventana abierta (el combo no corre en pausa). */
  setComboPaused(paused: boolean): void;
  setHelpers(state: HelpersState): void;
  /** Texto flotante (p. ej. "+150") en coordenadas CSS de la pantalla. */
  floatText(x: number, y: number, text: string): void;
  /** Texto grande de combo ("¡Genial!", "Combo Master") sobre el tablero. */
  showComboText(text: string, master: boolean): void;
  /**
   * Aviso breve (p. ej. barajado automático o un logro); también lo anuncian los lectores de
   * pantalla. Se ve encima del juego y de las pantallas de menú.
   */
  toast(text: string): void;
  /** Burbuja del tutorial; `null` la quita. */
  coach(content: CoachContent | null): void;
  /** Mano animada del tutorial; `null` la quita. */
  hand(gesture: HandGesture | null): void;
  /** Resalta botones de ayuda (tutorial del nivel 3). */
  highlightHelpers(names: readonly HelperName[]): void;
  setLoading(text: string | null): void;
  openModal(content: ModalContent): void;
  closeModal(): void;
  isModalOpen(): boolean;
}

export function createHud(
  root: HTMLElement,
  t: Translate,
  locale: string,
  actions: HudActions,
): Hud {
  root.innerHTML = '';
  const numbers = new Intl.NumberFormat(locale);
  const multipliers = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

  const hud = el('div', 'hud');

  const top = el('header', 'hud-top');
  const pause = el('button', 'icon-btn');
  pause.type = 'button';
  pause.setAttribute('aria-label', t('hud.pause'));
  pause.innerHTML = pauseIcon;
  pause.addEventListener('click', () => actions.onPause());
  const titles = el('div', 'hud-titles');
  const level = el('p', 'hud-level');
  const score = el('p', 'hud-score');
  titles.append(level, score);
  const stats = el('div', 'hud-stats');
  const tiles = el('p', 'hud-tiles');
  const time = el('p', 'hud-time');
  const timeIcon = el('span', 'hud-time-icon');
  timeIcon.setAttribute('aria-hidden', 'true');
  timeIcon.innerHTML = timerIcon;
  const timeText = el('span', 'hud-time-text');
  time.append(timeIcon, timeText);
  time.setAttribute('aria-label', t('hud.time'));
  stats.append(tiles, time);
  top.append(pause, titles, stats);

  // Barra de la ventana del combo (GDD §5.2); ocupa siempre su sitio para que el tablero no salte.
  const combo = el('div', 'hud-combo');
  combo.setAttribute('aria-hidden', 'true');
  const comboLabel = el('span', 'hud-combo-label');
  const comboBar = el('span', 'hud-combo-bar');
  const comboFill = el('span', 'hud-combo-fill');
  comboBar.append(comboFill);
  combo.append(comboLabel, comboBar);
  // Al vaciarse la barra se acabó la ventana: el siguiente par empieza otra racha.
  comboFill.addEventListener('animationend', () => {
    combo.classList.remove('is-active');
    comboLabel.textContent = '';
  });

  const boardSlot = el('div', 'hud-board');
  boardSlot.setAttribute('aria-hidden', 'true');

  // Ayudas (wireframe 2.3): deshacer · barajar · pista, con el contador en una insignia.
  const bottom = el('footer', 'hud-bottom');
  const undo = helperButton(t('hud.undo'), undoIcon, () => actions.onUndo());
  const shuffle = helperButton(t('hud.shuffle'), shuffleIcon, () => actions.onShuffle());
  const hint = helperButton(t('hud.hint'), hintIcon, () => actions.onHint());
  bottom.append(undo.button, shuffle.button, hint.button);

  const effects = el('div', 'hud-effects');
  effects.setAttribute('aria-hidden', 'true');
  const status = el('p', 'hud-toast');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  const loading = el('p', 'hud-loading');
  loading.setAttribute('role', 'status');
  loading.setAttribute('aria-live', 'polite');

  // Tutorial: burbuja con el texto (la leen los lectores de pantalla) y mano que señala fichas.
  const coach = el('div', 'coach');
  coach.hidden = true;
  coach.setAttribute('role', 'status');
  coach.setAttribute('aria-live', 'polite');
  const coachText = el('p', 'coach-text');
  coach.append(coachText);
  const hand = el('div', 'coach-hand');
  hand.setAttribute('aria-hidden', 'true');
  hand.innerHTML = handImage;
  hand.hidden = true;

  hud.append(top, combo, boardSlot, bottom, effects, coach, hand, loading);

  const backdrop = el('div', 'modal-backdrop');
  backdrop.hidden = true;
  const modal = el('div', 'modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'modal-title');
  backdrop.append(modal);

  // El aviso va fuera del HUD para que también se vea sobre los menús (el HUD se oculta allí).
  root.append(hud, status, backdrop);

  /** Con una ventana abierta, todo lo demás de la capa HTML queda fuera de los lectores. */
  const setBackgroundHidden = (hidden: boolean): void => {
    for (const child of root.children) {
      if (child === backdrop) continue;
      if (hidden) child.setAttribute('aria-hidden', 'true');
      else child.removeAttribute('aria-hidden');
    }
  };

  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  /** La burbuja del tutorial se apoya en el borde del hueco del tablero, que puede cambiar. */
  const placeCoach = (): void => {
    if (coach.hidden && !coachText.textContent) return;
    const r = boardSlot.getBoundingClientRect();
    coach.style.setProperty('--slot-top', `${r.top}px`);
    coach.style.setProperty('--slot-bottom', `${window.innerHeight - r.bottom}px`);
  };
  new ResizeObserver(placeCoach).observe(boardSlot);

  const renderHelper = (
    view: ReturnType<typeof helperButton>,
    label: string,
    state: HelperButtonState,
  ): void => {
    view.button.hidden = !state.visible;
    view.button.disabled = !state.enabled;
    view.badge.hidden = state.count === null;
    view.badge.textContent = state.count === null ? '' : String(state.count);
    view.button.setAttribute(
      'aria-label',
      state.count === null ? label : t('hud.helperCount', { label, count: state.count }),
    );
  };

  return {
    boardSlot,
    setVisible: (visible) => {
      hud.hidden = !visible;
    },
    setTitle: (text) => {
      level.textContent = text;
    },
    setLevel: (n) => {
      level.textContent = t('hud.level', { level: n });
    },
    setScore: (points) => {
      score.textContent = t('hud.score', { points: numbers.format(points) });
    },
    setTilesLeft: (count) => {
      tiles.textContent = t('hud.tilesLeft', { count });
    },
    setTime: (text, warning = false) => {
      timeText.textContent = text;
      time.classList.toggle('is-warning', warning);
    },
    setClock: (kind) => {
      time.hidden = kind === 'hidden';
      time.classList.toggle('is-countdown', kind === 'countdown');
      time.classList.remove('is-warning');
      time.setAttribute('aria-label', t(kind === 'countdown' ? 'hud.timeLeft' : 'hud.time'));
    },
    setCombo: (lvl, multiplier, remainingMs, windowMs) => {
      combo.classList.add('is-active');
      comboLabel.textContent =
        lvl >= 2 ? t('hud.combo', { multiplier: multipliers.format(multiplier) }) : '';
      // Se reinicia la animación: la barra se vacía en lo que queda de ventana.
      comboFill.style.animation = 'none';
      void comboFill.offsetWidth;
      comboFill.style.setProperty('--combo-ms', `${Math.max(0, remainingMs)}ms`);
      comboFill.style.setProperty('--combo-start', String(Math.min(1, remainingMs / windowMs)));
      comboFill.style.animation = '';
    },
    clearCombo: () => {
      combo.classList.remove('is-active');
      comboLabel.textContent = '';
    },
    setComboPaused: (paused) => {
      combo.classList.toggle('is-paused', paused);
    },
    setHelpers: (state) => {
      renderHelper(undo, t('hud.undo'), state.undo);
      renderHelper(shuffle, t('hud.shuffle'), state.shuffle);
      renderHelper(hint, t('hud.hint'), state.hint);
    },
    floatText: (x, y, text) => {
      const node = el('span', 'float-text', text);
      node.style.left = `${x}px`;
      node.style.top = `${y}px`;
      node.addEventListener('animationend', () => node.remove());
      effects.append(node);
    },
    showComboText: (text, master) => {
      for (const old of effects.querySelectorAll('.combo-text')) old.remove();
      const node = el('span', master ? 'combo-text is-master' : 'combo-text', text);
      const r = boardSlot.getBoundingClientRect();
      node.style.left = `${r.left + r.width / 2}px`;
      node.style.top = `${r.top + r.height * 0.35}px`;
      node.addEventListener('animationend', () => node.remove());
      effects.append(node);
    },
    toast: (text) => {
      status.textContent = text;
      status.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => status.classList.remove('is-visible'), 2600);
    },
    coach: (content) => {
      coach.querySelector('.coach-actions')?.remove();
      if (!content) {
        coach.hidden = true;
        coachText.textContent = '';
        return;
      }
      coachText.textContent = content.text;
      coach.dataset.place = content.place;
      placeCoach();
      if (content.action) {
        const { label, onClick } = content.action;
        const actions = el('div', 'coach-actions');
        const button = el('button', 'btn btn-secondary btn-small', label);
        button.type = 'button';
        button.addEventListener('click', () => onClick());
        actions.append(button);
        coach.append(actions);
      }
      coach.hidden = false;
    },
    hand: (gesture) => {
      if (!gesture) {
        hand.hidden = true;
        return;
      }
      hand.dataset.kind = gesture.kind;
      hand.style.setProperty('--ax', `${gesture.from.x}px`);
      hand.style.setProperty('--ay', `${gesture.from.y}px`);
      hand.style.setProperty('--bx', `${gesture.to.x}px`);
      hand.style.setProperty('--by', `${gesture.to.y}px`);
      // Reinicia la animación con las posiciones nuevas.
      hand.hidden = true;
      void hand.offsetWidth;
      hand.hidden = false;
    },
    highlightHelpers: (names) => {
      undo.button.classList.toggle('is-highlighted', names.includes('undo'));
      shuffle.button.classList.toggle('is-highlighted', names.includes('shuffle'));
      hint.button.classList.toggle('is-highlighted', names.includes('hint'));
    },
    setLoading: (text) => {
      loading.textContent = text ?? '';
      loading.hidden = text === null;
    },
    openModal: (content) => {
      renderModal(modal, content);
      backdrop.hidden = false;
      setBackgroundHidden(true);
      modal.querySelector<HTMLElement>('.btn-primary, .btn')?.focus();
    },
    closeModal: () => {
      backdrop.hidden = true;
      modal.innerHTML = '';
      setBackgroundHidden(false);
    },
    isModalOpen: () => !backdrop.hidden,
  };
}

function helperButton(
  label: string,
  icon: string,
  onClick: () => void,
): { button: HTMLButtonElement; badge: HTMLElement } {
  const button = el('button', 'helper-btn');
  button.type = 'button';
  const iconBox = el('span', 'helper-icon');
  iconBox.innerHTML = icon;
  const badge = el('span', 'helper-badge');
  badge.setAttribute('aria-hidden', 'true');
  badge.hidden = true;
  const text = el('span', 'helper-label', label);
  text.setAttribute('aria-hidden', 'true');
  iconBox.append(badge);
  button.append(iconBox, text);
  button.addEventListener('click', onClick);
  return { button, badge };
}

function renderModal(modal: HTMLElement, content: ModalContent): void {
  modal.innerHTML = '';
  if (content.art) {
    const art = el('div', `modal-art is-${content.art.kind}`);
    art.setAttribute('role', 'img');
    art.setAttribute('aria-label', content.art.label);
    const inner = el('span', content.art.kind === 'trophy' ? 'trophy-art' : 'modal-art-svg');
    if (content.art.tier) inner.dataset.tier = content.art.tier;
    inner.innerHTML = content.art.svg;
    art.append(inner);
    modal.append(art);
  }

  const title = el('h2', 'modal-title', content.title);
  title.id = 'modal-title';
  modal.append(title);

  if (content.stars) {
    // Las estrellas caen una a una (wireframe 2.5); el texto lo leen los lectores de pantalla.
    const row = el('div', 'modal-stars');
    row.setAttribute('role', 'img');
    row.setAttribute('aria-label', content.stars.label);
    for (let i = 1; i <= 3; i++) {
      const star = el('span', i <= content.stars.count ? 'star is-earned' : 'star');
      star.style.setProperty('--star-index', String(i - 1));
      star.innerHTML = i <= content.stars.count ? starFull : starEmpty;
      row.append(star);
    }
    modal.append(row);
  }

  if (content.body) modal.append(el('p', 'modal-body', content.body));

  if (content.rows?.length) {
    const list = el('dl', 'modal-rows');
    for (const [label, value] of content.rows) {
      const row = el('div', 'modal-row');
      row.append(el('dt', '', label), el('dd', '', value));
      list.append(row);
    }
    modal.append(list);
  }

  if (content.badges?.items.length) {
    const box = el('section', 'modal-badges');
    if (content.badges.heading !== content.title) {
      box.append(el('h3', 'modal-badges-heading', content.badges.heading));
    }
    const list = el('ul', 'modal-badge-list');
    for (const item of content.badges.items) {
      const entry = el('li', 'modal-badge');
      const badge = el('span', 'badge badge-small');
      badge.dataset.tier = item.tier;
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = item.svg;
      entry.append(badge, el('span', '', item.title));
      list.append(entry);
    }
    box.append(list);
    modal.append(box);
  }

  if (content.toggles?.length) {
    const group = el('div', 'modal-toggles');
    for (const toggle of content.toggles) group.append(toggleButton(toggle));
    modal.append(group);
  }

  const buttons = el('div', 'modal-actions');
  for (const action of content.actions) {
    const button = el('button', `btn btn-${action.kind ?? 'secondary'}`, action.label);
    button.type = 'button';
    button.addEventListener('click', () => action.onClick());
    buttons.append(button);
  }
  modal.append(buttons);
}

function toggleButton(toggle: ModalToggle): HTMLButtonElement {
  let checked = toggle.checked;
  const button = el('button', 'toggle');
  button.type = 'button';
  button.setAttribute('role', 'switch');
  const label = el('span', 'toggle-label', toggle.label);
  const track = el('span', 'toggle-track');
  track.setAttribute('aria-hidden', 'true');
  button.append(label, track);
  const render = (): void => button.setAttribute('aria-checked', String(checked));
  render();
  button.addEventListener('click', () => {
    checked = !checked;
    render();
    toggle.onChange(checked);
  });
  return button;
}
