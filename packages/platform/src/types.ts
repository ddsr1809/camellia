/**
 * Contrato entre el juego y cada plataforma. El juego nunca llama a Capacitor, AdMob ni a APIs
 * del navegador directamente: usa estas interfaces (ver docs/adr/0003).
 *
 * Convenciones:
 * - `available` indica si el servicio funciona en esta plataforma. Si es `false`, los métodos no
 *   fallan: devuelven `status: 'unavailable'` o no hacen nada.
 * - Los métodos que pueden fallar devuelven un resultado con `status` en lugar de lanzar.
 */

export type PlatformId = 'web' | 'android' | 'ios' | 'desktop' | 'mock';

export interface ServiceBase {
  readonly available: boolean;
}

// ---------------------------------------------------------------------------------------------
// Guardado
// ---------------------------------------------------------------------------------------------

/** Almacenamiento clave-valor local y persistente. El formato (JSON versionado) lo decide el juego. */
export interface StorageService extends ServiceBase {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

// ---------------------------------------------------------------------------------------------
// Anuncios y consentimiento
// ---------------------------------------------------------------------------------------------

/** Ubicación lógica del anuncio (p. ej. `hint_reward`, `daily_double`, `level_end`). */
export type AdPlacement = string;

export type ConsentStatus = 'unknown' | 'required' | 'obtained' | 'not_required';

export type RewardedAdResult =
  | { status: 'rewarded' }
  | { status: 'dismissed' }
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

export type InterstitialAdResult =
  { status: 'shown' } | { status: 'unavailable' } | { status: 'error'; message: string };

/**
 * Anuncios con recompensa e intersticiales. **El juego debe guardar el estado antes de llamar a
 * `showRewarded` o `showInterstitial`** y restaurarlo después.
 */
export interface AdsService extends ServiceBase {
  initialize(): Promise<void>;
  /** Pide o actualiza el consentimiento (Google UMP en Android/iOS). */
  requestConsent(): Promise<ConsentStatus>;
  /** Abre el formulario de privacidad para cambiar el consentimiento (obligatorio en ajustes). */
  showPrivacyOptions(): Promise<void>;
  isRewardedReady(placement: AdPlacement): Promise<boolean>;
  showRewarded(placement: AdPlacement): Promise<RewardedAdResult>;
  showInterstitial(placement: AdPlacement): Promise<InterstitialAdResult>;
}

// ---------------------------------------------------------------------------------------------
// Compras dentro de la app
// ---------------------------------------------------------------------------------------------

export type ProductType = 'consumable' | 'non_consumable' | 'subscription';

export interface Product {
  id: string;
  type: ProductType;
  title: string;
  description: string;
  /** Precio ya formateado por la tienda (p. ej. "US$ 2,99"). */
  displayPrice: string;
  priceMicros?: number;
  currency?: string;
}

export interface Purchase {
  productId: string;
  transactionId: string;
  /** Milisegundos desde época Unix. */
  purchasedAt: number;
}

export type PurchaseResult =
  | { status: 'purchased'; purchase: Purchase }
  | { status: 'pending' }
  | { status: 'cancelled' }
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

export interface IapService extends ServiceBase {
  initialize(productIds: readonly string[]): Promise<void>;
  getProducts(productIds: readonly string[]): Promise<Product[]>;
  purchase(productId: string): Promise<PurchaseResult>;
  /** Restaura compras no consumibles (obligatorio en iOS, recomendado en Android). */
  restore(): Promise<Purchase[]>;
}

// ---------------------------------------------------------------------------------------------
// Analítica (eventos de docs/kpis.md §3)
// ---------------------------------------------------------------------------------------------

export type AnalyticsEventName =
  | 'app_open'
  | 'consent_done'
  | 'tutorial_step'
  | 'screen_view'
  | 'level_start'
  | 'level_resume'
  | 'level_complete'
  | 'level_blocked'
  | 'level_fail'
  | 'level_quit'
  | 'hint_used'
  | 'shuffle_used'
  | 'undo_used'
  | 'combo_reached'
  | 'daily_start'
  | 'daily_resume'
  | 'daily_complete'
  | 'daily_quit'
  | 'trophy_earned'
  | 'achievement_unlocked'
  | 'coins_earned'
  | 'notification_optin'
  | 'postcard_earned'
  | 'ad_offer'
  | 'ad_watched'
  | 'purchase'
  | 'settings_changed'
  | 'theme_changed'
  | 'backup_export'
  | 'backup_import';

/** Sin datos personales en los parámetros (docs/kpis.md). */
export type AnalyticsParams = Readonly<Record<string, string | number | boolean>>;

export interface AnalyticsService extends ServiceBase {
  logEvent(name: AnalyticsEventName, params?: AnalyticsParams): void;
  setUserProperty(name: string, value: string | null): void;
  /** Activa o desactiva la recogida (según el consentimiento). */
  setEnabled(enabled: boolean): void;
}

// ---------------------------------------------------------------------------------------------
// Cuentas (Etapa D)
// ---------------------------------------------------------------------------------------------

export type AuthProvider =
  'anonymous' | 'google' | 'apple' | 'email' | 'play_games' | 'game_center';

export interface PlayerIdentity {
  playerId: string;
  provider: AuthProvider;
  displayName?: string;
}

export type AuthResult =
  | { status: 'signed_in'; player: PlayerIdentity }
  | { status: 'cancelled' }
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

export interface AuthService extends ServiceBase {
  currentPlayer(): Promise<PlayerIdentity | null>;
  signInAnonymously(): Promise<AuthResult>;
  link(provider: Exclude<AuthProvider, 'anonymous'>): Promise<AuthResult>;
  signOut(): Promise<void>;
  /** Borrado de la cuenta desde la app (obligatorio en Apple y Google). */
  deleteAccount(): Promise<
    { status: 'deleted' } | { status: 'unavailable' } | { status: 'error'; message: string }
  >;
}

// ---------------------------------------------------------------------------------------------
// Rankings y logros nativos (Play Games / Game Center, Etapa D)
// ---------------------------------------------------------------------------------------------

export interface LeaderboardsService extends ServiceBase {
  submitScore(leaderboardId: string, score: number): Promise<void>;
  showLeaderboard(leaderboardId?: string): Promise<void>;
  unlockAchievement(achievementId: string): Promise<void>;
  showAchievements(): Promise<void>;
}

// ---------------------------------------------------------------------------------------------
// Vibración
// ---------------------------------------------------------------------------------------------

export type ImpactStyle = 'light' | 'medium' | 'heavy';
export type NotificationFeedback = 'success' | 'warning' | 'error';

/** El ajuste "vibración on/off" lo aplica el juego; la plataforma solo ejecuta. */
export interface HapticsService extends ServiceBase {
  impact(style: ImpactStyle): Promise<void>;
  notification(type: NotificationFeedback): Promise<void>;
  selection(): Promise<void>;
}

// ---------------------------------------------------------------------------------------------
// Notificaciones locales
// ---------------------------------------------------------------------------------------------

export type NotificationPermission = 'granted' | 'denied' | 'prompt' | 'unavailable';

/** Canal de notificaciones de Android 8+ (el jugador lo ve en los ajustes del sistema). */
export interface NotificationChannel {
  id: string;
  name: string;
  description?: string;
}

export interface DailyNotification {
  /** Identificador numérico estable (requisito de las notificaciones locales de Capacitor). */
  id: number;
  title: string;
  body: string;
  /** Hora local (0–23) y minuto (0–59). */
  hour: number;
  minute: number;
  /** Canal en el que se publica (Android). Sin él se usa el canal por defecto del plugin. */
  channel?: NotificationChannel;
}

export interface NotificationsService extends ServiceBase {
  checkPermission(): Promise<NotificationPermission>;
  requestPermission(): Promise<NotificationPermission>;
  scheduleDaily(
    notification: DailyNotification,
  ): Promise<{ status: 'scheduled' | 'denied' | 'unavailable' }>;
  cancel(id: number): Promise<void>;
  cancelAll(): Promise<void>;
}

// ---------------------------------------------------------------------------------------------
// Compartir
// ---------------------------------------------------------------------------------------------

export interface ShareContent {
  title?: string;
  text?: string;
  url?: string;
}

export type ShareResult = { status: 'shared' | 'copied' | 'cancelled' | 'unavailable' };

export interface ShareService extends ServiceBase {
  share(content: ShareContent): Promise<ShareResult>;
}

// ---------------------------------------------------------------------------------------------
// Ciclo de vida de la app
// ---------------------------------------------------------------------------------------------

export type Unsubscribe = () => void;

/**
 * Eventos del sistema. `onPause` es el momento de guardar (segundo plano, llamada entrante…).
 * `onBackButton`: si algún manejador devuelve `true`, la plataforma no aplica la acción por defecto.
 */
export interface LifecycleService extends ServiceBase {
  onPause(handler: () => void): Unsubscribe;
  onResume(handler: () => void): Unsubscribe;
  onBackButton(handler: () => boolean): Unsubscribe;
}

// ---------------------------------------------------------------------------------------------
// Contenedor de la app (splash, barras del sistema)
// ---------------------------------------------------------------------------------------------

/** Tono de lo que hay detrás de las barras del sistema: decide el color de sus iconos. */
export type SystemBarsBackground = 'light' | 'dark';

/**
 * Integración con el contenedor nativo. En la web no hace nada (`available: false`).
 */
export interface AppShellService extends ServiceBase {
  /**
   * El juego ya muestra su primera pantalla: oculta el splash nativo y aplica la orientación.
   * Se puede llamar más de una vez (solo la primera tiene efecto).
   */
  ready(): Promise<void>;
  /** Iconos claros sobre fondos oscuros (tablero) y oscuros sobre fondos claros (menús). */
  setSystemBars(background: SystemBarsBackground): Promise<void>;
}

// ---------------------------------------------------------------------------------------------
// Plataforma completa
// ---------------------------------------------------------------------------------------------

export interface Platform {
  readonly id: PlatformId;
  readonly storage: StorageService;
  readonly ads: AdsService;
  readonly iap: IapService;
  readonly analytics: AnalyticsService;
  readonly auth: AuthService;
  readonly leaderboards: LeaderboardsService;
  readonly haptics: HapticsService;
  readonly notifications: NotificationsService;
  readonly share: ShareService;
  readonly lifecycle: LifecycleService;
  readonly app: AppShellService;
}
