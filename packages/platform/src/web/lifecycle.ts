import type { LifecycleService, Unsubscribe } from '../types';

/**
 * Pausa y reanudación con `visibilitychange` y `pagehide` (el único evento fiable al cerrar una
 * pestaña en móviles). El botón "atrás" se emula con `Escape` en escritorio.
 */
export function createWebLifecycle(): LifecycleService {
  const subscribe = <K extends keyof WindowEventMap | keyof DocumentEventMap>(
    target: Window | Document,
    type: K,
    listener: (event: Event) => void,
  ): Unsubscribe => {
    target.addEventListener(type, listener);
    return () => target.removeEventListener(type, listener);
  };

  return {
    available: true,
    onPause(handler) {
      const offVisibility = subscribe(document, 'visibilitychange', () => {
        if (document.visibilityState === 'hidden') handler();
      });
      const offHide = subscribe(window, 'pagehide', () => handler());
      return () => {
        offVisibility();
        offHide();
      };
    },
    onResume(handler) {
      return subscribe(document, 'visibilitychange', () => {
        if (document.visibilityState === 'visible') handler();
      });
    },
    onBackButton(handler) {
      return subscribe(window, 'keydown', (event) => {
        if (event instanceof KeyboardEvent && event.key === 'Escape' && handler()) {
          event.preventDefault();
        }
      });
    },
  };
}
