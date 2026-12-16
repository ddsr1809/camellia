import type { Translate } from '@mahjong/content';

/**
 * Capa de interfaz HTML sobre el canvas (docs/adr/0001): HUD mínimo y ventanas de la Fase 3
 * (pausa, victoria, bloqueo y consejo inicial). Texto nítido, escala con la fuente del sistema, se
 * traduce y lo leen los lectores de pantalla. Los menús completos llegan en la Fase 5.
 */

export interface HudActions {
  onPause(): void;
  onRestart(): void;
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

export interface ModalContent {
  readonly title: string;
  readonly body?: string;
  /** Filas etiqueta–valor (resumen de la victoria). */
  readonly rows?: readonly (readonly [label: string, value: string])[];
  readonly toggles?: readonly ModalToggle[];
  readonly actions: readonly ModalAction[];
}

export interface Hud {
  /** Hueco entre el HUD y la barra inferior donde se dibuja el tablero. */
  readonly boardSlot: HTMLElement;
  setLevel(level: number): void;
  setTilesLeft(count: number): void;
  setTime(text: string): void;
  setLoading(text: string | null): void;
  openModal(content: ModalContent): void;
  closeModal(): void;
  isModalOpen(): boolean;
}

export function createHud(root: HTMLElement, t: Translate, actions: HudActions): Hud {
  root.innerHTML = '';

  const hud = el('div', 'hud');

  const top = el('header', 'hud-top');
  const pause = el('button', 'icon-btn');
  pause.type = 'button';
  pause.setAttribute('aria-label', t('hud.pause'));
  pause.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>';
  pause.addEventListener('click', () => actions.onPause());
  const level = el('p', 'hud-level');
  const stats = el('div', 'hud-stats');
  const tiles = el('p', 'hud-tiles');
  const time = el('p', 'hud-time');
  time.setAttribute('aria-label', t('hud.time'));
  stats.append(tiles, time);
  top.append(pause, level, stats);

  const boardSlot = el('div', 'hud-board');
  boardSlot.setAttribute('aria-hidden', 'true');

  // Barra inferior: queda reservada para pista, barajar y deshacer (Fase 4); el tablero ya se
  // calcula con ella para que no cambie de tamaño entonces.
  const bottom = el('footer', 'hud-bottom');
  const restart = el('button', 'btn btn-secondary', t('hud.restart'));
  restart.type = 'button';
  restart.addEventListener('click', () => actions.onRestart());
  bottom.append(restart);

  const loading = el('p', 'hud-loading');
  loading.setAttribute('role', 'status');
  loading.setAttribute('aria-live', 'polite');

  hud.append(top, boardSlot, bottom, loading);

  const backdrop = el('div', 'modal-backdrop');
  backdrop.hidden = true;
  const modal = el('div', 'modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'modal-title');
  backdrop.append(modal);

  root.append(hud, backdrop);

  return {
    boardSlot,
    setLevel: (n) => {
      level.textContent = t('hud.level', { level: n });
    },
    setTilesLeft: (count) => {
      tiles.textContent = t('hud.tilesLeft', { count });
    },
    setTime: (text) => {
      time.textContent = text;
    },
    setLoading: (text) => {
      loading.textContent = text ?? '';
      loading.hidden = text === null;
    },
    openModal: (content) => {
      renderModal(modal, content);
      backdrop.hidden = false;
      hud.setAttribute('aria-hidden', 'true');
      modal.querySelector<HTMLElement>('.btn-primary, .btn')?.focus();
    },
    closeModal: () => {
      backdrop.hidden = true;
      modal.innerHTML = '';
      hud.removeAttribute('aria-hidden');
    },
    isModalOpen: () => !backdrop.hidden,
  };
}

function renderModal(modal: HTMLElement, content: ModalContent): void {
  modal.innerHTML = '';
  const title = el('h2', 'modal-title', content.title);
  title.id = 'modal-title';
  modal.append(title);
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

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
