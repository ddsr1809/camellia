import { Capacitor } from '@capacitor/core';
import {
  unavailableAds,
  unavailableAuth,
  unavailableIap,
  unavailableLeaderboards,
} from '../unavailable';
import type { Platform } from '../types';
import { createWebAnalytics } from '../web/analytics';
import { type CapacitorAppShellOptions, createCapacitorAppShell } from './appShell';
import { createCapacitorHaptics } from './haptics';
import { createCapacitorLifecycle } from './lifecycle';
import { createCapacitorNotifications } from './notifications';
import { createCapacitorShare } from './share';
import { type CapacitorStorageOptions, createCapacitorStorage } from './storage';

/** `true` dentro de la app nativa (Android o iOS); `false` en el navegador. */
export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export interface CapacitorPlatformOptions
  extends CapacitorStorageOptions, CapacitorAppShellOptions {
  /** Imprime los eventos de analítica en la consola (Firebase llega en la Fase 9). */
  debugAnalytics?: boolean;
}

/**
 * Plataforma nativa con Capacitor (Fase 8, ADR-0011). Anuncios, compras y analítica real llegan
 * en la Fase 9; cuentas y rankings, en la Etapa D. iOS usa los mismos plugins (Fase 13).
 */
export function createCapacitorPlatform(options: CapacitorPlatformOptions = {}): Platform {
  return {
    id: Capacitor.getPlatform() === 'ios' ? 'ios' : 'android',
    storage: createCapacitorStorage(options),
    ads: unavailableAds,
    iap: unavailableIap,
    analytics: createWebAnalytics({ debug: options.debugAnalytics ?? false }),
    auth: unavailableAuth,
    leaderboards: unavailableLeaderboards,
    haptics: createCapacitorHaptics(),
    notifications: createCapacitorNotifications(),
    share: createCapacitorShare(),
    lifecycle: createCapacitorLifecycle(),
    app: createCapacitorAppShell(options),
  };
}

export {
  createCapacitorAppShell,
  createCapacitorHaptics,
  createCapacitorLifecycle,
  createCapacitorNotifications,
  createCapacitorShare,
  createCapacitorStorage,
};
export { hideInternalKeys, migrateLegacyStorage, MIGRATION_KEY } from './storage';
export type { KeyValueBackend, LegacyStorage } from './storage';
