import type {
  AdsService,
  AppShellService,
  AnalyticsService,
  AuthService,
  HapticsService,
  IapService,
  LeaderboardsService,
  LifecycleService,
  NotificationsService,
  ShareService,
} from './types';

/**
 * Implementaciones "no disponible": cumplen la interfaz sin hacer nada. Sirven para servicios
 * que una plataforma no tiene (p. ej. anuncios en la web hasta la Fase 18).
 */

const noop = (): void => undefined;
const resolved = (): Promise<void> => Promise.resolve();

export const unavailableAds: AdsService = {
  available: false,
  initialize: resolved,
  requestConsent: () => Promise.resolve('not_required'),
  showPrivacyOptions: resolved,
  isRewardedReady: () => Promise.resolve(false),
  showRewarded: () => Promise.resolve({ status: 'unavailable' }),
  showInterstitial: () => Promise.resolve({ status: 'unavailable' }),
};

export const unavailableIap: IapService = {
  available: false,
  initialize: resolved,
  getProducts: () => Promise.resolve([]),
  purchase: () => Promise.resolve({ status: 'unavailable' }),
  restore: () => Promise.resolve([]),
};

export const unavailableAnalytics: AnalyticsService = {
  available: false,
  logEvent: noop,
  setUserProperty: noop,
  setEnabled: noop,
};

export const unavailableAuth: AuthService = {
  available: false,
  currentPlayer: () => Promise.resolve(null),
  signInAnonymously: () => Promise.resolve({ status: 'unavailable' }),
  link: () => Promise.resolve({ status: 'unavailable' }),
  signOut: resolved,
  deleteAccount: () => Promise.resolve({ status: 'unavailable' }),
};

export const unavailableLeaderboards: LeaderboardsService = {
  available: false,
  submitScore: resolved,
  showLeaderboard: resolved,
  unlockAchievement: resolved,
  showAchievements: resolved,
};

export const unavailableHaptics: HapticsService = {
  available: false,
  impact: resolved,
  notification: resolved,
  selection: resolved,
};

export const unavailableNotifications: NotificationsService = {
  available: false,
  checkPermission: () => Promise.resolve('unavailable'),
  requestPermission: () => Promise.resolve('unavailable'),
  scheduleDaily: () => Promise.resolve({ status: 'unavailable' }),
  cancel: resolved,
  cancelAll: resolved,
};

export const unavailableShare: ShareService = {
  available: false,
  share: () => Promise.resolve({ status: 'unavailable' }),
};

export const unavailableLifecycle: LifecycleService = {
  available: false,
  onPause: () => noop,
  onResume: () => noop,
  onBackButton: () => noop,
};

export const unavailableAppShell: AppShellService = {
  available: false,
  ready: resolved,
  setSystemBars: resolved,
};
