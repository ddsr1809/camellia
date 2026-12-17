import { App } from '@capacitor/app';
import type { PluginListenerHandle } from '@capacitor/core';
import type { LifecycleService, Unsubscribe } from '../types';

/** Convierte el `Promise<PluginListenerHandle>` de Capacitor en una función para dejar de escuchar. */
function toUnsubscribe(handle: Promise<PluginListenerHandle>): Unsubscribe {
  let removed = false;
  return () => {
    if (removed) return;
    removed = true;
    void handle.then((h) => h.remove()).catch(() => undefined);
  };
}

/**
 * Ciclo de vida con `@capacitor/app`:
 * - `onPause`/`onResume`: eventos `pause` y `resume` de la actividad (llamada entrante, otra app,
 *   pantalla bloqueada…). Es el momento de guardar.
 * - `onBackButton`: botón o gesto "atrás" del sistema. Se pregunta a los manejadores del más
 *   reciente al más antiguo; si ninguno lo consume, la app pasa a segundo plano (como hace Android
 *   12+ en la pantalla principal), sin cerrarse ni perder la partida.
 */
export function createCapacitorLifecycle(): LifecycleService {
  const backHandlers = new Set<() => boolean>();
  let backListener: Promise<PluginListenerHandle> | null = null;

  const listenBack = (): void => {
    backListener ??= App.addListener('backButton', () => {
      const handled = [...backHandlers].reverse().some((handler) => handler());
      if (!handled) void App.minimizeApp().catch(() => undefined);
    });
  };

  return {
    available: true,
    onPause: (handler) => toUnsubscribe(App.addListener('pause', handler)),
    onResume: (handler) => toUnsubscribe(App.addListener('resume', handler)),
    onBackButton(handler) {
      backHandlers.add(handler);
      listenBack();
      return () => {
        backHandlers.delete(handler);
      };
    },
  };
}
