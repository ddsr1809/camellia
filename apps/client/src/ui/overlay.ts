import type { Translate } from '@mahjong/content';

export interface Overlay {
  setStatus(text: string): void;
  setDetail(text: string): void;
}

/**
 * Capa de interfaz HTML sobre el canvas (docs/adr/0001): texto nítido, escala con la fuente del
 * sistema, se traduce y la leen los lectores de pantalla. En la Fase 1 solo muestra el estado del
 * arranque; los menús reales llegan en la Fase 5.
 */
export function createOverlay(root: HTMLElement, t: Translate): Overlay {
  root.innerHTML = '';

  const panel = element('main', 'boot-panel');
  const title = element('h1', 'boot-title', t('app.title'));
  const tagline = element('p', 'boot-tagline', t('app.tagline'));
  const status = element('p', 'boot-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const detail = element('p', 'boot-detail');

  panel.append(title, tagline, status, detail);
  root.append(panel);

  return {
    setStatus: (text) => {
      status.textContent = text;
    },
    setDetail: (text) => {
      detail.textContent = text;
    },
  };
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}
