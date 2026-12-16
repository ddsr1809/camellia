import type { AnalyticsService } from '../types';

export interface WebAnalyticsOptions {
  /** Muestra los eventos en la consola (útil en desarrollo). */
  debug?: boolean;
}

/**
 * Analítica de la web en Fase 1: no envía nada a ningún servidor. Con `debug` imprime los eventos
 * para comprobar que el juego los emite. Firebase Analytics llega en la Fase 9.
 */
export function createWebAnalytics({ debug = false }: WebAnalyticsOptions = {}): AnalyticsService {
  let enabled = true;
  return {
    available: debug,
    logEvent(name, params) {
      if (enabled && debug) console.info('[analytics]', name, params ?? {});
    },
    setUserProperty(name, value) {
      if (enabled && debug) console.info('[analytics] user property', name, value);
    },
    setEnabled(value) {
      enabled = value;
    },
  };
}
