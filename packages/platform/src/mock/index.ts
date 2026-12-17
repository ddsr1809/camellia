import { createMemoryStorage } from '../memory-storage';
import type {
  AuthResult,
  ConsentStatus,
  InterstitialAdResult,
  NotificationPermission,
  Platform,
  PlayerIdentity,
  Product,
  Purchase,
  PurchaseResult,
  RewardedAdResult,
  ShareResult,
  Unsubscribe,
} from '../types';

/** Una llamada registrada: `service.method` y sus argumentos. */
export interface MockCall {
  service: keyof Omit<Platform, 'id'>;
  method: string;
  args: unknown[];
}

/** Resultados configurables. Se pueden cambiar en cualquier momento a través de `mock.options`. */
export interface MockPlatformOptions {
  storage?: Record<string, string>;
  consent?: ConsentStatus;
  rewardedReady?: boolean;
  rewardedResult?: RewardedAdResult;
  interstitialResult?: InterstitialAdResult;
  products?: Product[];
  purchaseResult?: PurchaseResult;
  restoredPurchases?: Purchase[];
  player?: PlayerIdentity | null;
  authResult?: AuthResult;
  notificationPermission?: NotificationPermission;
  shareResult?: ShareResult;
}

export interface MockPlatform extends Platform {
  readonly id: 'mock';
  /** Todas las llamadas en orden (excepto las de `storage`, que se inspecciona directamente). */
  readonly calls: MockCall[];
  readonly options: MockPlatformOptions;
  /** Llamadas filtradas por servicio y, opcionalmente, método. */
  callsTo(service: MockCall['service'], method?: string): MockCall[];
  /** Simula eventos del sistema. */
  emitPause(): void;
  emitResume(): void;
  /** Devuelve `true` si algún manejador consumió el botón "atrás". */
  emitBackButton(): boolean;
}

/** Plataforma falsa en memoria para pruebas y para desarrollar sin dispositivo. */
export function createMockPlatform(initial: MockPlatformOptions = {}): MockPlatform {
  const options: MockPlatformOptions = { ...initial };
  const calls: MockCall[] = [];
  const record = (service: MockCall['service'], method: string, args: unknown[]): void => {
    calls.push({ service, method, args });
  };

  /** Registra la llamada y devuelve el resultado (se evalúa en cada llamada: `options` puede cambiar). */
  const answer = <T>(service: MockCall['service'], method: string, args: unknown[], result: T) => {
    record(service, method, args);
    return Promise.resolve(result);
  };

  const pauseHandlers = new Set<() => void>();
  const resumeHandlers = new Set<() => void>();
  const backHandlers = new Set<() => boolean>();
  const addTo = <T>(set: Set<T>, handler: T): Unsubscribe => {
    set.add(handler);
    return () => set.delete(handler);
  };

  return {
    id: 'mock',
    calls,
    options,
    callsTo: (service, method) =>
      calls.filter((c) => c.service === service && (method === undefined || c.method === method)),
    emitPause: () => pauseHandlers.forEach((h) => h()),
    emitResume: () => resumeHandlers.forEach((h) => h()),
    emitBackButton: () => [...backHandlers].reverse().some((h) => h()),

    storage: createMemoryStorage(options.storage),

    ads: {
      available: true,
      initialize: () => answer('ads', 'initialize', [], undefined),
      requestConsent: () => answer('ads', 'requestConsent', [], options.consent ?? 'not_required'),
      showPrivacyOptions: () => answer('ads', 'showPrivacyOptions', [], undefined),
      isRewardedReady: (placement) =>
        answer('ads', 'isRewardedReady', [placement], options.rewardedReady ?? true),
      showRewarded: (placement) =>
        answer(
          'ads',
          'showRewarded',
          [placement],
          options.rewardedResult ?? { status: 'rewarded' },
        ),
      showInterstitial: (placement) =>
        answer(
          'ads',
          'showInterstitial',
          [placement],
          options.interstitialResult ?? { status: 'shown' },
        ),
    },

    iap: {
      available: true,
      initialize: (ids) => answer('iap', 'initialize', [ids], undefined),
      getProducts: (ids) =>
        answer(
          'iap',
          'getProducts',
          [ids],
          (options.products ?? []).filter((p) => ids.includes(p.id)),
        ),
      purchase: (id) =>
        answer<PurchaseResult>(
          'iap',
          'purchase',
          [id],
          options.purchaseResult ?? {
            status: 'purchased',
            purchase: { productId: id, transactionId: `mock-${calls.length + 1}`, purchasedAt: 0 },
          },
        ),
      restore: () => answer('iap', 'restore', [], options.restoredPurchases ?? []),
    },

    analytics: {
      available: true,
      logEvent: (name, params) => record('analytics', 'logEvent', [name, params]),
      setUserProperty: (name, value) => record('analytics', 'setUserProperty', [name, value]),
      setEnabled: (enabled) => record('analytics', 'setEnabled', [enabled]),
    },

    auth: {
      available: true,
      currentPlayer: () => answer('auth', 'currentPlayer', [], options.player ?? null),
      signInAnonymously: () =>
        answer<AuthResult>(
          'auth',
          'signInAnonymously',
          [],
          options.authResult ?? {
            status: 'signed_in',
            player: { playerId: 'mock-player', provider: 'anonymous' },
          },
        ),
      link: (provider) =>
        answer<AuthResult>(
          'auth',
          'link',
          [provider],
          options.authResult ?? { status: 'cancelled' },
        ),
      signOut: () => answer('auth', 'signOut', [], undefined),
      deleteAccount: () => answer('auth', 'deleteAccount', [], { status: 'deleted' } as const),
    },

    leaderboards: {
      available: true,
      submitScore: (id, score) => answer('leaderboards', 'submitScore', [id, score], undefined),
      showLeaderboard: (id) => answer('leaderboards', 'showLeaderboard', [id], undefined),
      unlockAchievement: (id) => answer('leaderboards', 'unlockAchievement', [id], undefined),
      showAchievements: () => answer('leaderboards', 'showAchievements', [], undefined),
    },

    haptics: {
      available: true,
      impact: (style) => answer('haptics', 'impact', [style], undefined),
      notification: (type) => answer('haptics', 'notification', [type], undefined),
      selection: () => answer('haptics', 'selection', [], undefined),
    },

    notifications: {
      available: true,
      checkPermission: () =>
        answer('notifications', 'checkPermission', [], options.notificationPermission ?? 'granted'),
      requestPermission: () =>
        answer(
          'notifications',
          'requestPermission',
          [],
          options.notificationPermission ?? 'granted',
        ),
      scheduleDaily: (n) => {
        const granted = (options.notificationPermission ?? 'granted') === 'granted';
        return answer('notifications', 'scheduleDaily', [n], {
          status: granted ? ('scheduled' as const) : ('denied' as const),
        });
      },
      cancel: (id) => answer('notifications', 'cancel', [id], undefined),
      cancelAll: () => answer('notifications', 'cancelAll', [], undefined),
    },

    share: {
      available: true,
      share: (content) =>
        answer('share', 'share', [content], options.shareResult ?? { status: 'shared' as const }),
    },

    lifecycle: {
      available: true,
      onPause: (h) => addTo(pauseHandlers, h),
      onResume: (h) => addTo(resumeHandlers, h),
      onBackButton: (h) => addTo(backHandlers, h),
    },

    app: {
      available: true,
      ready: () => answer('app', 'ready', [], undefined),
      setSystemBars: (background) => answer('app', 'setSystemBars', [background], undefined),
    },
  };
}
