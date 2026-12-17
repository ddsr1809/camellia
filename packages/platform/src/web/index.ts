import {
  unavailableAds,
  unavailableAppShell,
  unavailableAuth,
  unavailableIap,
  unavailableLeaderboards,
  unavailableNotifications,
} from '../unavailable';
import type { Platform } from '../types';
import { createWebAnalytics } from './analytics';
import { createWebHaptics } from './haptics';
import { createWebLifecycle } from './lifecycle';
import { createWebShare } from './share';
import { createWebStorage } from './storage';

export interface WebPlatformOptions {
  /** Prefijo de las claves en `localStorage`. */
  storageNamespace?: string;
  /** Imprime los eventos de analítica en la consola. */
  debugAnalytics?: boolean;
}

/**
 * Plataforma del navegador. Anuncios, compras, cuentas y rankings no están disponibles en la web
 * hasta la Etapa E (portales con su propio SDK); las notificaciones locales, tampoco.
 */
export function createWebPlatform(options: WebPlatformOptions = {}): Platform {
  return {
    id: 'web',
    storage: createWebStorage(options.storageNamespace),
    ads: unavailableAds,
    iap: unavailableIap,
    analytics: createWebAnalytics({ debug: options.debugAnalytics ?? false }),
    auth: unavailableAuth,
    leaderboards: unavailableLeaderboards,
    haptics: createWebHaptics(),
    notifications: unavailableNotifications,
    share: createWebShare(),
    lifecycle: createWebLifecycle(),
    app: unavailableAppShell,
  };
}

export {
  createWebAnalytics,
  createWebHaptics,
  createWebLifecycle,
  createWebShare,
  createWebStorage,
};
