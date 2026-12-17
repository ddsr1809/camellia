import './ui/ui.css';

import {
  ACHIEVEMENTS,
  createTranslator,
  type Locale,
  type MessageKey,
  monthlyTrophy,
  resolveLocale,
  tileDesign,
} from '@mahjong/content';
import {
  comboMultiplier,
  CORE_RULES_VERSION,
  countTiles,
  DAILY_VERSION,
  dailyAvailability,
  type GameMode,
  isDailyPlayable,
  isGameMode,
  LEVEL_CURVE_VERSION,
  MAX_COMBO_LEVEL,
  monthDates,
  monthOf,
  type Move,
  parseIsoDate,
  parseMonthKey,
  shiftMonth,
  toIsoDate,
  type TrophyTier,
  weekdayOf,
} from '@mahjong/core';
import type { AnalyticsParams, DailyNotification } from '@mahjong/platform';
import { createCapacitorPlatform, isNativeApp } from '@mahjong/platform/capacitor';
import { createWebPlatform } from '@mahjong/platform/web';
import { AUTO, Game, Scale } from 'phaser';
import { AudioEngine } from './audio/engine';
import { createMusic, type MusicTrack } from './audio/music';
import { createSfx, type SfxName } from './audio/sfx';
import { formatTime, type GameSlot, GameSession } from './game/session';
import { slideTarget, tutorialSlideMove, tutorialStepFor, tutorialTapMove } from './game/tutorial';
import {
  achievementValues,
  dailyStreaksOf,
  type GameRewards,
  type GameSummary,
  markTutorial,
  modeSummary,
  monthProgress,
  recordGame,
  rewardsBetween,
  unlockAchievements,
  unlockLevel,
  winRate,
} from './save/records';
import { TileArt } from './render/tileArt';
import { drawTile, faceColorOf, type TileStyle, tileTextureSize } from './render/tileTextures';
import {
  LANGUAGE_PREFS,
  type LanguagePref,
  MOTION_PREFS,
  type Settings,
  SIZE_STEPS,
  THEME_IDS,
  TILE_SETS,
  type TutorialStep,
} from './save/saveData';
import { openSaveStore, type SaveStore } from './save/saveStore';
import { type BoardVisual, GameScene, type PairClearedInfo } from './scenes/GameScene';
import { applyThemeVariables, colors } from './theme';
import { BOARD_THEMES, TEXT_SCALE, TILE_SIZING } from './themes';
import { createHud, type ModalBadge, type ModalContent } from './ui/hud';
import { badgeArt, chestOpenArt, stampArt, trophyArt } from './ui/metaArt';
import {
  type CalendarDay,
  type CalendarModel,
  createScreens,
  type DailyCardModel,
  type LevelCell,
  pageOfLevel,
  type SettingsItem,
  type SettingsSection,
  type StatsSection,
} from './ui/screens';

function requireElement(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Falta el elemento #${id} en index.html`);
  return el;
}

/** Densidad máxima del canvas: por encima no se nota y cuesta memoria en gama baja. */
const MAX_DPR = 3;

function currentDpr(): number {
  return Math.min(Math.max(window.devicePixelRatio || 1, 1), MAX_DPR);
}

/**
 * Idioma (Ajustes → Idioma). El guardado es asíncrono y el idioma se necesita antes de dibujar
 * nada, así que se lleva una copia en `localStorage` (ADR-0010); cambiarlo vuelve a abrir el juego.
 */
const LANGUAGE_KEY = 'camellia.language';
const LANGUAGE_RELOAD_KEY = 'camellia.languageReload';

function storedLanguage(): LanguagePref {
  try {
    const value = localStorage.getItem(LANGUAGE_KEY);
    return (LANGUAGE_PREFS as readonly (string | null)[]).includes(value)
      ? (value as LanguagePref)
      : 'auto';
  } catch {
    return 'auto';
  }
}

const languagePref = storedLanguage();
const locale: Locale = languagePref === 'auto' ? resolveLocale(navigator.languages) : languagePref;
const t = createTranslator(locale);
document.documentElement.lang = locale;
document.title = t('app.title');
applyThemeVariables(document.documentElement);
const multiplierFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
const numberFormat = new Intl.NumberFormat(locale);
const percentFormat = new Intl.NumberFormat(locale, { style: 'percent' });
const dayFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
const longDayFormat = new Intl.DateTimeFormat(locale, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const fullDateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'long' });
const monthYearFormat = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
const monthFormat = new Intl.DateTimeFormat(locale, { month: 'long' });
const shortMonthFormat = new Intl.DateTimeFormat(locale, { month: 'short' });
const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
const clockFormat = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });

// Capacitor en la app nativa (Fase 8, ADR-0011) y el navegador en el resto.
const platform = isNativeApp()
  ? createCapacitorPlatform({ debugAnalytics: import.meta.env.DEV })
  : createWebPlatform({ debugAnalytics: import.meta.env.DEV });
const audio = new AudioEngine();
const sfx = createSfx(audio);
const music = createMusic(audio);
const tileArt = new TileArt();
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);

/**
 * Gama baja (plan §7, Fase 7: mínimo 30 fps): pocos núcleos o poca memoria → menos partículas y
 * sin estela. `?quality=low|high` lo fuerza para probar.
 */
function detectQuality(): 'high' | 'low' {
  const forced = query.get('quality');
  if (forced === 'low' || forced === 'high') return forced;
  const nav = navigator as Navigator & { readonly deviceMemory?: number };
  const cores = nav.hardwareConcurrency || 8;
  const memory = nav.deviceMemory ?? 8;
  return cores <= 4 || memory <= 2 ? 'low' : 'high';
}

type ModalKind = 'pause' | 'win' | 'blocked' | 'timeout' | 'reward';

/** Desde dónde se abrieron los Ajustes (para volver). */
let settingsFrom: 'menu' | 'pause' = 'menu';
/** Música que toca: la del menú en las pantallas y la del tema en el tablero. */
let musicPlace: 'menu' | 'game' = 'menu';
/** Clave de la apariencia aplicada al tablero (evita redibujar si no cambió). */
let visualKey = '';

/** Recordatorio diario (GDD §8.1): una notificación local a esta hora [AJUSTAR]. */
const REMINDER = { id: 6001, hour: 10, minute: 0 } as const;

let store: SaveStore | null = null;
let session: GameSession | null = null;
/** El tablero actual ya sumó sus estadísticas (ganado o sin tiempo). */
let sessionRecorded = false;
/** El cronómetro estaba en marcha antes de abrir la pausa. */
let resumeAfterPause = false;
/** Ventana abierta ahora mismo (para el botón atrás y las ayudas). */
let openModal: ModalKind | null = null;
/** Niveles de combo ya registrados en la analítica en este tablero (`combo_reached`, una vez cada uno). */
const combosLogged = new Set<number>();
/** Ya sonó el aviso de "queda poco tiempo" en este tablero. */
let timeWarned = false;
/** Página del selector de niveles que se vio por última vez en cada modo. */
const levelsPage: Partial<Record<GameMode, number>> = {};
/**
 * Ventanas de recompensa pendientes (trofeo nuevo, oferta del recordatorio): se muestran una tras
 * otra al llegar al calendario o al menú después de un reto diario.
 */
const pendingRewards: (() => ModalContent)[] = [];

const root = requireElement('ui');
const hud = createHud(root, t, locale, {
  onPause: () => openPause(),
  onHint: () => useHint(),
  onShuffle: () => useShuffle(false),
  onUndo: () => useUndo(),
});
// Pantallas de menú sobre papel (claras) y tablero sobre el fondo del tema (oscuro): el color de
// los iconos de las barras del sistema sigue a lo que hay detrás.
const screens = createScreens(
  root,
  t,
  locale,
  (name) => uiSound(name),
  (screen) => void platform.app.setSystemBars(screen === null ? 'dark' : 'light'),
);
hud.setLoading(t('boot.loading'));

const scene = new GameScene(
  {
    onReady: (renderer) => {
      platform.analytics.logEvent('app_open', {
        renderer,
        rules: CORE_RULES_VERSION,
        curve: LEVEL_CURVE_VERSION,
      });
      // El splash nativo se quita cuando ya se ve la primera pantalla (o si el arranque falla).
      void boot().finally(() => void platform.app.ready());
    },
    getBoardArea: () => {
      const r = hud.boardSlot.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    },
    onInteraction: () => {
      sfx.unlock();
      if (openModal === null) session?.resume();
    },
    onMove: (move) => onMove(move),
    onPairCleared: (info) => onPairCleared(info),
    onEnd: (status) => (status === 'won' ? onWin() : onBlocked()),
    onLayout: () => refreshTutorialHand(),
    feedback: (event, level) => feedback(event, level),
  },
  tileArt,
);

// El canvas trabaja en píxeles físicos (CSS × devicePixelRatio) y se muestra reducido con `zoom`,
// así las fichas se ven nítidas en pantallas de alta densidad (Phaser 4 no tiene `resolution`).
const dpr = currentDpr();
const game = new Game({
  type: AUTO,
  parent: requireElement('game'),
  // Transparente: el fondo del tema es una ilustración CSS en #game (más ligera que una textura).
  transparent: true,
  scale: {
    mode: Scale.NONE,
    width: Math.round(window.innerWidth * dpr),
    height: Math.round(window.innerHeight * dpr),
    zoom: 1 / dpr,
  },
  scene: [scene],
});

function fitCanvas(): void {
  const ratio = currentDpr();
  game.scale.setZoom(1 / ratio);
  game.scale.resize(Math.round(window.innerWidth * ratio), Math.round(window.innerHeight * ratio));
}
window.addEventListener('resize', fitCanvas);
window.visualViewport?.addEventListener('resize', fitCanvas);
// El hueco del tablero también cambia sin cambiar la ventana (escala de texto, barras del sistema).
new ResizeObserver(() => scene.relayout()).observe(hud.boardSlot);

scene.setQuality(detectQuality());
applyMotion('system');
reducedMotionQuery.addEventListener('change', () =>
  applyMotion(store?.data.settings.motion ?? 'system'),
);
// La fuente del número de esquina llega después del primer dibujo: se redibujan las fichas.
void document.fonts?.ready.then(() => scene.refreshArt());
if (query.has('perf')) startPerfOverlay();

setInterval(() => tickClock(), 250);
// Red de seguridad: si el motor no llega a arrancar, el splash nativo no se queda para siempre.
setTimeout(() => void platform.app.ready(), 8000);

function requireStore(): SaveStore {
  if (!store) throw new Error('El guardado aún no está listo');
  return store;
}

// ---------------------------------------------------------------------------------------------
// Arranque y pantallas
// ---------------------------------------------------------------------------------------------

async function boot(): Promise<void> {
  const s = await openSaveStore(platform.storage);
  store = s;
  syncLanguage(s.data.settings.language);
  const artReady = applySettings(s.data.settings);
  // Las caras finales tardan unos milisegundos: se esperan un poco para no ver el respaldo.
  await Promise.race([artReady, new Promise((resolve) => setTimeout(resolve, 1200))]);
  hud.setLoading(null);
  const today = todayIso();
  // Logros que ya se cumplían (p. ej. con datos de antes de la Fase 6) se dan al abrir el juego.
  const before = s.data;
  void s.update((d) => unlockAchievements(d, today));
  const unlocked = rewardsBetween(before, s.data);
  announceRewards(unlocked, 'boot');
  if (unlocked.achievements.length > 0) pendingRewards.push(() => achievementsReward(unlocked));
  // Un reto a medias de un mes que ya terminó no se puede seguir: cuenta como abandonado.
  const savedDaily = s.savedDaily();
  if (savedDaily !== null && !isDailyPlayable(savedDaily, today)) abandonGame('daily');
  void refreshReminder();
  // `?mode=` y `?level=N` abren un tablero directamente (pruebas con usuarios, depuración).
  const modeFromUrl = query.get('mode');
  const levelFromUrl = Number.parseInt(query.get('level') ?? '', 10);
  if (isGameMode(modeFromUrl) || (Number.isInteger(levelFromUrl) && levelFromUrl >= 1)) {
    const mode = isGameMode(modeFromUrl) ? modeFromUrl : s.data.settings.mode;
    const level =
      Number.isInteger(levelFromUrl) && levelFromUrl >= 1
        ? levelFromUrl
        : s.data.progress[mode].unlocked;
    startLevel(mode, level);
    return;
  }
  // Primera sesión (wireframes, flujo 1): directamente al nivel 1 con el tutorial.
  if (s.firstRun) {
    startLevel(s.data.settings.mode, 1);
    return;
  }
  showMenu();
}

/** Muestra una pantalla de menú: el tablero se deja de dibujar y el HUD se oculta. */
function leaveGame(): void {
  setMusicPlace('menu');
  hideModal();
  clearTutorial();
  session?.pause();
  saveCurrentGame();
  hud.clearCombo();
  hud.setVisible(false);
  scene.setInputEnabled(false);
  if (!game.isPaused) game.pause();
}

function enterGame(): void {
  screens.hide();
  setMusicPlace('game');
  hud.setVisible(true);
  if (game.isPaused) game.resume();
  scene.setInputEnabled(openModal === null);
  scene.relayout();
}

function showMenu(): void {
  const s = requireStore();
  leaveGame();
  const mode = s.data.settings.mode;
  const summary = modeSummary(s.data.progress[mode]);
  const saved = savedLevel(mode);
  const coins = s.data.wallet.coins;
  screens.showMenu({
    mode,
    playLabel:
      saved === null
        ? t('menu.play', { level: numberFormat.format(summary.nextLevel) })
        : t('menu.continue', { level: numberFormat.format(saved) }),
    progress: { completed: summary.completed, total: summary.total, stars: summary.stars },
    coins: { value: numberFormat.format(coins), label: t('coins.amount', { count: coins }) },
    daily: dailyCard(),
    onPlay: () => playMode(mode),
    onMode: (next) => {
      selectMode(next);
      showMenu();
    },
    onLevels: () => showLevels(mode),
    onStats: () => showStats(),
    onTrophies: () => showTrophies(),
    onAchievements: () => showAchievements(),
    onSettings: () => openSettings('menu'),
  });
  platform.analytics.logEvent('screen_view', { screen: 'menu', mode });
  showPendingRewards(500);
}

/** Tarjeta del reto de hoy para el menú (wireframe 2.2). */
function dailyCard(): DailyCardModel {
  const s = requireStore();
  const today = todayIso();
  const status = s.data.daily[today] ? 'done' : savedDailyDate() === today ? 'progress' : 'new';
  const streak = dailyStreaksOf(s.data, today).current;
  return {
    date: dayFormat.format(localDate(today)),
    status,
    streak: t('menu.streak', { count: streak }),
    action: t(
      status === 'done'
        ? 'daily.calendar'
        : status === 'progress'
          ? 'menu.dailyContinue'
          : 'menu.dailyPlay',
    ),
    onAction: () => (status === 'done' ? showCalendar() : playDaily(today)),
    onCalendar: () => showCalendar(),
  };
}

/** La partida en memoria, si es la de ese hueco y se puede seguir. */
function liveIn(slot: GameSlot): GameSession | null {
  const live = session;
  return live && live.slot === slot && isResumable(live) ? live : null;
}

/** Nivel de la partida a medias del modo (en memoria o guardada), o `null`. */
function savedLevel(mode: GameMode): number | null {
  const live = liveIn(mode);
  if (live) return live.levelNumber;
  return requireStore().savedLevels()[mode] ?? null;
}

/** Fecha del reto diario a medias (en memoria o guardado), o `null`. */
function savedDailyDate(): string | null {
  const live = liveIn('daily');
  if (live) return live.daily;
  return requireStore().savedDaily();
}

function isResumable(s: GameSession): boolean {
  return !sessionRecorded && s.status !== 'won' && !s.timedOut && s.hasProgress;
}

function selectMode(mode: GameMode): void {
  const s = requireStore();
  if (s.data.settings.mode === mode) return;
  void s.update((d) => ({ ...d, settings: { ...d.settings, mode } }));
  platform.analytics.logEvent('settings_changed', { setting: 'mode', value: mode });
}

/** "Jugar"/"Continuar" del menú: la partida a medias del modo o el siguiente nivel. */
function playMode(mode: GameMode): void {
  if (liveIn(mode)) {
    enterGame();
    return;
  }
  if (requireStore().savedLevels()[mode] !== undefined) {
    void resumeSaved(mode);
    return;
  }
  startLevel(mode, requireStore().data.progress[mode].unlocked);
}

function showLevels(mode: GameMode): void {
  const s = requireStore();
  leaveGame();
  const progress = s.data.progress[mode];
  const summary = modeSummary(progress);
  const inProgress = savedLevel(mode);
  const cell = (level: number): LevelCell => {
    const record = progress.levels[String(level)];
    return {
      state: record ? 'won' : level <= progress.unlocked ? 'open' : 'locked',
      stars: record?.stars ?? 0,
      current: level === progress.unlocked,
      inProgress: level === inProgress,
    };
  };
  screens.showLevels({
    mode,
    page: levelsPage[mode] ?? pageOfLevel(inProgress ?? progress.unlocked),
    total: summary.total,
    cell,
    onPick: (level) => {
      if (level === inProgress) playMode(mode);
      else startLevel(mode, level);
    },
    onMode: (next) => {
      selectMode(next);
      showLevels(next);
    },
    onPage: (page) => {
      levelsPage[mode] = page;
    },
    onBack: () => showMenu(),
  });
  platform.analytics.logEvent('screen_view', { screen: 'levels', mode });
}

function showStats(): void {
  const s = requireStore();
  leaveGame();
  const { stats, progress } = s.data;
  let games = 0;
  let wins = 0;
  for (const mode of Object.values(stats.byMode)) {
    games += mode.games;
    wins += mode.wins;
  }
  const none = t('common.none');
  const general: StatsSection = {
    title: t('stats.general'),
    rows: [
      [t('stats.games'), numberFormat.format(games)],
      [t('stats.wins'), numberFormat.format(wins)],
      [t('stats.winRate'), games > 0 ? percentFormat.format(winRate(s.data)) : none],
      [t('stats.playTime'), formatDuration(stats.playTimeMs)],
      [t('stats.pairs'), numberFormat.format(stats.pairs)],
      [t('stats.slidePairs'), numberFormat.format(stats.slidePairs)],
      [
        t('stats.bestCombo'),
        stats.bestCombo > 0
          ? `x${multiplierFormat.format(comboMultiplier(stats.bestCombo))}`
          : none,
      ],
      [t('stats.comboMasters'), numberFormat.format(stats.comboMasters)],
      [t('stats.helpers'), numberFormat.format(stats.hints + stats.shuffles)],
      [t('stats.trophies'), numberFormat.format(Object.keys(s.data.trophies).length)],
      [
        t('stats.achievements'),
        t('achievements.count', {
          done: numberFormat.format(unlockedAchievements(s.data.achievements)),
          total: numberFormat.format(ACHIEVEMENTS.length),
        }),
      ],
      [t('stats.coins'), numberFormat.format(s.data.wallet.earned)],
    ],
  };
  const today = todayIso();
  const streaks = dailyStreaksOf(s.data, today);
  const month = monthProgress(s.data, monthOf(today));
  const d = stats.daily;
  const daily: StatsSection = {
    title: t('stats.daily'),
    rows: [
      [t('stats.dailyCompleted'), numberFormat.format(Object.keys(s.data.daily).length)],
      [t('stats.dailyStreak'), t('stats.days', { count: streaks.current })],
      [t('stats.dailyBestStreak'), t('stats.days', { count: streaks.best })],
      [
        t('stats.dailyMonth'),
        `${t('calendar.progress', {
          completed: numberFormat.format(month.completed),
          days: numberFormat.format(month.days),
        })} (${percentFormat.format(month.completed / month.days)})`,
      ],
      [t('stats.bestTime'), d.bestTimeMs === null ? none : formatTime(d.bestTimeMs)],
      [t('stats.bestScore'), d.bestScore > 0 ? numberFormat.format(d.bestScore) : none],
    ],
  };
  const perMode = (['relaxed', 'normal', 'expert'] as const).map((mode): StatsSection => {
    const summary = modeSummary(progress[mode]);
    const m = stats.byMode[mode];
    const rows: [string, string][] = [
      [t('stats.level'), numberFormat.format(summary.nextLevel)],
      [t('stats.completed'), t('stats.levelsCompleted', { count: summary.completed })],
      [t('stats.stars'), numberFormat.format(summary.stars)],
      [t('stats.threeStars'), numberFormat.format(summary.threeStars)],
      [t('stats.bestTime'), m.bestTimeMs === null ? none : formatTime(m.bestTimeMs)],
      [t('stats.bestScore'), m.bestScore > 0 ? numberFormat.format(m.bestScore) : none],
    ];
    if (mode === 'expert') rows.push([t('stats.timeouts'), numberFormat.format(m.timeouts)]);
    return { title: t(`mode.${mode}`), rows };
  });
  screens.showStats({ sections: [general, daily, ...perMode], onBack: () => showMenu() });
  platform.analytics.logEvent('screen_view', { screen: 'stats' });
}

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 60) return t('stats.minutes', { minutes: numberFormat.format(minutes) });
  return t('stats.hours', {
    hours: numberFormat.format(Math.floor(minutes / 60)),
    minutes: minutes % 60,
  });
}

// ---------------------------------------------------------------------------------------------
// Reto diario, trofeos y logros (GDD §8.1–8.3; wireframes 2.7 y 2.8)
// ---------------------------------------------------------------------------------------------

/** Fecha local de hoy (`AAAA-MM-DD`): el reto cambia a medianoche del jugador (GDD §8.1). */
function todayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** `Date` local a mediodía de una fecha `AAAA-MM-DD` (solo para formatearla). */
function localDate(iso: string): Date {
  const parts = parseIsoDate(iso);
  return parts ? new Date(parts.year, parts.month - 1, parts.day, 12) : new Date();
}

function monthDate(month: string): Date {
  const parsed = parseMonthKey(month);
  return parsed ? new Date(parsed.year, parsed.month - 1, 1, 12) : new Date();
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Primer día de la semana del idioma: 1 = lunes … 7 = domingo. */
function firstDayOfWeek(): number {
  type WeekInfoLocale = Intl.Locale & {
    getWeekInfo?: () => { firstDay: number };
    weekInfo?: { firstDay: number };
  };
  try {
    const info = new Intl.Locale(locale) as WeekInfoLocale;
    const first = info.getWeekInfo?.().firstDay ?? info.weekInfo?.firstDay;
    if (first && first >= 1 && first <= 7) return first;
  } catch {
    // Navegadores sin `Intl.Locale`: se usa la costumbre de cada idioma.
  }
  return locale === 'es' ? 1 : 7;
}

function tierName(tier: TrophyTier): string {
  return t(`tier.${tier}`);
}

function trophyObjectName(month: string): string {
  const parsed = parseMonthKey(month);
  return t(`trophy.${monthlyTrophy(parsed?.month ?? 1).object}` as MessageKey);
}

function unlockedAchievements(unlocked: Readonly<Record<string, string>>): number {
  return ACHIEVEMENTS.filter((a) => unlocked[a.id] !== undefined).length;
}

/** Mes más antiguo que se puede ver en el calendario y la vitrina. */
function firstMonth(): string {
  const s = requireStore();
  let first = monthOf(todayIso());
  const created = s.data.createdAt.slice(0, 7);
  if (parseMonthKey(created) && created < first) first = created;
  for (const date of Object.keys(s.data.daily)) {
    const month = monthOf(date);
    if (month < first) first = month;
  }
  return first;
}

/** Juega (o retoma) el reto del día `date`, si se puede jugar hoy (GDD §8.1). */
function playDaily(date: string): void {
  const s = requireStore();
  if (!isDailyPlayable(date, todayIso())) return;
  const live = liveIn('daily');
  if (live && live.daily === date) {
    enterGame();
    return;
  }
  if (!live && s.savedDaily() === date) {
    void resumeSaved('daily');
    return;
  }
  abandonGame('daily');
  begin(new GameSession({ daily: date }), false);
}

interface CalendarOptions {
  /** Día que acaba de recibir su sello (se anima). */
  readonly stamp?: string | null;
}

/** Calendario del reto diario (wireframe 2.7). */
function showCalendar(month = monthOf(todayIso()), options: CalendarOptions = {}): void {
  const s = requireStore();
  leaveGame();
  const today = todayIso();
  const parsed = parseMonthKey(month);
  if (!parsed) return;
  const first = firstDayOfWeek();
  const inProgress = savedDailyDate();
  const dates = monthDates(parsed.year, parsed.month);
  const days: CalendarDay[] = dates.map((date, i) => {
    const availability = dailyAvailability(date, today);
    const done = s.data.daily[date] !== undefined;
    const label = capitalize(longDayFormat.format(localDate(date)));
    const key: MessageKey = done
      ? 'calendar.dayDone'
      : date === inProgress
        ? 'calendar.dayProgress'
        : availability === 'today'
          ? 'calendar.dayToday'
          : availability === 'future'
            ? 'calendar.dayFuture'
            : availability === 'closed'
              ? 'calendar.dayClosed'
              : 'calendar.dayOpen';
    return {
      date,
      day: i + 1,
      availability,
      done,
      inProgress: date === inProgress,
      label: t(key, { date: label }),
    };
  });
  const progress = monthProgress(s.data, month);
  const object = trophyObjectName(month);
  const monthName = capitalize(monthYearFormat.format(monthDate(month)));
  const streaks = dailyStreaksOf(s.data, today);
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    // El 1 de enero de 2024 fue lunes.
    weekdayFormat.format(new Date(2024, 0, 1 + ((first - 1 + i) % 7), 12)),
  );
  const firstDate = dates[0] ?? today;
  screens.showCalendar({
    month: monthName,
    canPrev: month > firstMonth(),
    canNext: month < monthOf(today),
    onMonth: (delta) => showCalendar(shiftMonth(month, delta)),
    trophy: {
      art: trophyArt(parsed.month),
      tier: progress.tier,
      title: progress.tier ? `${object} · ${capitalize(tierName(progress.tier))}` : object,
      completed: progress.completed,
      days: progress.days,
      progress: t('calendar.progress', {
        completed: numberFormat.format(progress.completed),
        days: numberFormat.format(progress.days),
      }),
      next: progress.next
        ? t('calendar.next', { missing: progress.next.missing, tier: tierName(progress.next.tier) })
        : t('calendar.gold'),
    },
    streak: `${t('menu.streak', { count: streaks.current })} · ${t('calendar.bestStreak', { count: streaks.best })}`,
    weekdays,
    offset: (weekdayOf(firstDate) + 1 - first + 7) % 7,
    days,
    selected: options.stamp ?? (monthOf(today) === month ? today : null),
    stamp: options.stamp ?? null,
    detail: (date) => calendarDetail(date),
    onBack: () => showMenu(),
  });
  platform.analytics.logEvent('screen_view', { screen: 'calendar', month });
  if (options.stamp) setTimeout(() => feedback('stamp'), 250);
  showPendingRewards(options.stamp ? 1300 : 400);
}

/** Texto y botón del día elegido en el calendario. */
function calendarDetail(date: string): ReturnType<CalendarModel['detail']> {
  const s = requireStore();
  const today = todayIso();
  const availability = dailyAvailability(date, today);
  if (availability === 'future') return { text: t('calendar.future') };
  const record = s.data.daily[date];
  const label = capitalize(longDayFormat.format(localDate(date)));
  if (availability === 'closed') {
    return {
      text: record
        ? `${label}. ${t('calendar.result', { score: numberFormat.format(record.score), time: formatTime(record.timeMs) })}`
        : t('calendar.closed'),
    };
  }
  const short = dayFormat.format(localDate(date));
  const actionKey: MessageKey =
    savedDailyDate() === date ? 'calendar.continue' : record ? 'calendar.replay' : 'calendar.play';
  return {
    text: record
      ? `${label}. ${t('calendar.result', { score: numberFormat.format(record.score), time: formatTime(record.timeMs) })}`
      : label,
    action: {
      label: t(actionKey, { date: short }),
      kind: record && actionKey === 'calendar.replay' ? 'secondary' : 'reward',
      onClick: () => playDaily(date),
    },
  };
}

/** Vitrina de trofeos por año (wireframe 2.8). */
function showTrophies(year = Number(todayIso().slice(0, 4))): void {
  const s = requireStore();
  leaveGame();
  const today = todayIso();
  const firstYear = Number(firstMonth().slice(0, 4));
  const currentYear = Number(today.slice(0, 4));
  let won = 0;
  const months = Array.from({ length: 12 }, (_, i) => {
    const month = `${String(year).padStart(4, '0')}-${String(i + 1).padStart(2, '0')}`;
    const progress = monthProgress(s.data, month);
    const tier = progress.tier;
    if (tier) won++;
    const name = capitalize(monthFormat.format(monthDate(month)));
    const object = trophyObjectName(month);
    const status = tier
      ? t('trophies.won', { month: name, object, tier: tierName(tier) })
      : t('trophies.none', { month: name });
    const count = t('trophies.detail', {
      month: name,
      completed: numberFormat.format(progress.completed),
      days: numberFormat.format(progress.days),
    });
    return {
      label: capitalize(shortMonthFormat.format(monthDate(month))).replace(/\.$/, ''),
      art: trophyArt(i + 1),
      tier,
      current: month === monthOf(today),
      aria: status,
      detail: tier ? `${status}. ${count}` : count,
    };
  });
  screens.showTrophies({
    year: String(year),
    canPrev: year > firstYear,
    canNext: year < currentYear,
    onYear: (delta) => showTrophies(year + delta),
    summary: t('trophies.count', { count: won }),
    rule: t('trophies.rule'),
    months,
    onBack: () => showMenu(),
  });
  platform.analytics.logEvent('screen_view', { screen: 'trophies', year });
}

/** Lista de logros con su progreso (GDD §8.3). */
function showAchievements(): void {
  const s = requireStore();
  leaveGame();
  const values = achievementValues(s.data, todayIso());
  const items = ACHIEVEMENTS.map((a) => {
    const date = s.data.achievements[a.id];
    const value = Math.min(values[a.metric], a.goal);
    return {
      title: t(`achievement.${a.id}` as MessageKey),
      description: t(`achievementGoal.${a.metric}` as MessageKey, { count: a.goal }),
      tier: a.tier,
      art: badgeArt(a.icon),
      done: date !== undefined,
      status:
        date !== undefined
          ? t('achievements.unlocked', { date: fullDateFormat.format(localDate(date)) })
          : t('achievements.progress', {
              value: numberFormat.format(value),
              goal: numberFormat.format(a.goal),
            }),
      progress: a.goal > 0 ? value / a.goal : 0,
    };
  });
  screens.showAchievements({
    summary: t('achievements.count', {
      done: numberFormat.format(unlockedAchievements(s.data.achievements)),
      total: numberFormat.format(ACHIEVEMENTS.length),
    }),
    items,
    onBack: () => showMenu(),
  });
  platform.analytics.logEvent('screen_view', { screen: 'achievements' });
}

/** Insignias de los logros nuevos para una ventana. */
function badgesFor(rewards: GameRewards): ModalContent['badges'] {
  if (rewards.achievements.length === 0) return undefined;
  const items: ModalBadge[] = rewards.achievements.map((a) => ({
    title: t(`achievement.${a.id}` as MessageKey),
    tier: a.tier,
    svg: badgeArt(a.icon),
  }));
  return { heading: t('achievements.new', { count: items.length }), items };
}

/**
 * Analítica de lo ganado y, si no hay una ventana que lo enseñe (abandono, arranque), un aviso
 * breve con los logros nuevos.
 */
function announceRewards(rewards: GameRewards, where: 'modal' | 'toast' | 'boot'): void {
  // `modal` y `boot`: lo enseña una ventana; `toast`: un aviso breve (abandono).
  for (const a of rewards.achievements) {
    platform.analytics.logEvent('achievement_unlocked', { id: a.id, tier: a.tier });
  }
  if (rewards.trophy) {
    platform.analytics.logEvent('trophy_earned', {
      month: rewards.trophy.month,
      tier: rewards.trophy.tier,
    });
  }
  if (rewards.coins > 0) {
    platform.analytics.logEvent('coins_earned', { amount: rewards.coins, source: where });
  }
  if (where !== 'toast' || rewards.achievements.length === 0) return;
  const [first] = rewards.achievements;
  hud.toast(
    t('achievements.toast', {
      count: rewards.achievements.length,
      title: first ? t(`achievement.${first.id}` as MessageKey) : '',
    }),
  );
  feedback('achievement');
}

/** Muestra la siguiente ventana de recompensa pendiente tras `delayMs`. */
function showPendingRewards(delayMs: number): void {
  if (pendingRewards.length === 0) return;
  const screen = screens.current();
  setTimeout(() => {
    if (openModal !== null || screens.current() !== screen) return;
    const next = pendingRewards.shift();
    if (!next) return;
    const content = next();
    if (content.art?.kind === 'trophy') feedback('trophy');
    else feedback('open');
    showModal('reward', content);
  }, delayMs);
}

/** Cierra una ventana de recompensa y enseña la siguiente. */
function closeReward(): void {
  feedback('close');
  hideModal();
  showPendingRewards(250);
}

/** Logros conseguidos fuera de una partida (al abrir el juego con datos anteriores). */
function achievementsReward(rewards: GameRewards): ModalContent {
  return {
    title: t('achievements.new', { count: rewards.achievements.length }),
    art: { kind: 'chest', svg: chestOpenArt, label: t('win.coins') },
    rows: [[t('win.coins'), `+${numberFormat.format(rewards.coins)}`]],
    badges: badgesFor(rewards),
    actions: [{ label: t('pause.resume'), kind: 'primary', onClick: () => closeReward() }],
  };
}

function trophyReward(trophy: NonNullable<GameRewards['trophy']>): () => ModalContent {
  return () => {
    const parsed = parseMonthKey(trophy.month);
    // En mitad de la frase, el mes va como lo escribe el idioma ("diciembre de 2026").
    const monthName = monthYearFormat.format(monthDate(trophy.month));
    const object = trophyObjectName(trophy.month);
    const body = t('trophy.body', { object, tier: tierName(trophy.tier), month: monthName });
    return {
      title: t('trophy.new'),
      art: { kind: 'trophy', svg: trophyArt(parsed?.month ?? 1), tier: trophy.tier, label: body },
      body,
      actions: [{ label: t('pause.resume'), kind: 'primary', onClick: () => closeReward() }],
    };
  };
}

// ---------------------------------------------------------------------------------------------
// Recordatorio diario (notificación local; GDD §8.1)
// ---------------------------------------------------------------------------------------------

function reminderTime(): string {
  return clockFormat.format(new Date(2024, 0, 1, REMINDER.hour, REMINDER.minute));
}

/** El aviso diario en el idioma actual, en su propio canal de Android ("Reto diario"). */
function reminderNotification(): DailyNotification {
  return {
    id: REMINDER.id,
    title: t('notification.dailyTitle'),
    body: t('notification.dailyBody'),
    hour: REMINDER.hour,
    minute: REMINDER.minute,
    channel: {
      id: 'daily_reminder',
      name: t('notification.channelName'),
      description: t('notification.channelDescription'),
    },
  };
}

/** Vuelve a programar el aviso al abrir (textos en el idioma actual) si está activado. */
async function refreshReminder(): Promise<void> {
  const s = requireStore();
  if (!s.data.settings.dailyReminder || !platform.notifications.available) return;
  try {
    await platform.notifications.scheduleDaily(reminderNotification());
  } catch (error) {
    console.warn('[recordatorio] no se pudo programar', error);
  }
}

/** Activa o desactiva el aviso diario. Devuelve si quedó como se pidió. */
async function setReminder(on: boolean, source: 'settings' | 'offer'): Promise<boolean> {
  const s = requireStore();
  const notifications = platform.notifications;
  let ok = true;
  try {
    if (on) {
      const permission = await notifications.requestPermission();
      const result =
        permission === 'granted'
          ? await notifications.scheduleDaily(reminderNotification())
          : { status: 'denied' as const };
      ok = result.status === 'scheduled';
    } else {
      await notifications.cancel(REMINDER.id);
    }
  } catch (error) {
    console.warn('[recordatorio] error', error);
    ok = !on;
  }
  const enabled = on && ok;
  void s.update((d) => ({
    ...d,
    settings: { ...d.settings, dailyReminder: enabled, reminderOffered: true },
  }));
  platform.analytics.logEvent('notification_optin', { enabled, requested: on, source });
  if (on) hud.toast(ok ? t('reminder.on', { time: reminderTime() }) : t('reminder.denied'));
  return ok;
}

/** Oferta del recordatorio tras el primer reto completado (una sola vez; GDD §8.1). */
function reminderOffer(): ModalContent {
  void requireStore().update((d) => ({
    ...d,
    settings: { ...d.settings, reminderOffered: true },
  }));
  return {
    title: t('reminder.title'),
    body: t('reminder.body', { time: reminderTime() }),
    actions: [
      {
        label: t('reminder.yes'),
        kind: 'primary',
        onClick: () => {
          closeReward();
          void setReminder(true, 'offer');
        },
      },
      {
        label: t('reminder.no'),
        onClick: () => {
          platform.analytics.logEvent('notification_optin', {
            enabled: false,
            requested: false,
            source: 'offer',
          });
          closeReward();
        },
      },
    ],
  };
}

/** Abre la pantalla de Ajustes (desde el menú o desde la pausa). */
function openSettings(from: 'menu' | 'pause'): void {
  settingsFrom = from;
  leaveGame();
  feedback('open');
  renderSettings();
  platform.analytics.logEvent('screen_view', { screen: 'settings' });
}

function closeSettings(): void {
  if (settingsFrom === 'pause' && session?.isPlayable) {
    enterGame();
    openPause();
    return;
  }
  showMenu();
}

/** Cambia un ajuste: lo guarda, lo aplica y lo registra (`settings_changed`, `theme_changed`). */
function changeSetting<K extends keyof Settings>(key: K, value: Settings[K], redraw = true): void {
  const s = requireStore();
  if (s.data.settings[key] === value) return;
  void s.update((d) => ({ ...d, settings: { ...d.settings, [key]: value } }));
  const logged = typeof value === 'number' || typeof value === 'boolean' ? value : String(value);
  platform.analytics.logEvent(
    key === 'theme' || key === 'tileSet' ? 'theme_changed' : 'settings_changed',
    {
      setting: key,
      value: logged,
    },
  );
  if (key === 'language') {
    // El idioma se aplica al volver a abrir (los textos y formatos se crean al arrancar).
    syncLanguage(value as LanguagePref, true);
    if (screens.current() === 'settings') renderSettings();
    return;
  }
  void applySettings(s.data.settings);
  if (redraw && screens.current() === 'settings') renderSettings();
}

/** Pantalla de Ajustes (Fase 7): sonido, apariencia, accesibilidad, idioma y avisos. */
function renderSettings(): void {
  const s = requireStore();
  const st = s.data.settings;
  const volume = (value: number): string =>
    t('settings.volume', { value: numberFormat.format(value) });
  const sizes = SIZE_STEPS.map((value) => ({ value, label: t(`size.${value}`) }));

  const sound: SettingsItem[] = [
    {
      kind: 'toggle',
      id: 'music',
      label: t('settings.music'),
      checked: st.music,
      onChange: (on) => changeSetting('music', on),
    },
    {
      kind: 'slider',
      id: 'musicVolume',
      label: t('settings.musicVolume'),
      value: st.musicVolume,
      disabled: !st.music,
      format: volume,
      onInput: (v) => music.setVolume(v / 100),
      onChange: (v) => changeSetting('musicVolume', v, false),
    },
    {
      kind: 'toggle',
      id: 'sound',
      label: t('settings.sound'),
      checked: st.sound,
      onChange: (on) => changeSetting('sound', on),
    },
    {
      kind: 'slider',
      id: 'soundVolume',
      label: t('settings.soundVolume'),
      value: st.soundVolume,
      disabled: !st.sound,
      format: volume,
      onInput: (v) => sfx.setVolume(v / 100),
      onChange: (v) => {
        changeSetting('soundVolume', v, false);
        feedback('slider');
      },
    },
    {
      kind: 'toggle',
      id: 'vibration',
      label: t('settings.vibration'),
      checked: st.vibration,
      onChange: (on) => changeSetting('vibration', on),
    },
  ];

  const appearance: SettingsItem[] = [
    {
      kind: 'choice',
      id: 'theme',
      label: t('settings.theme'),
      hint: t('settings.themeHint'),
      layout: 'segmented',
      options: THEME_IDS.map((value) => ({ value, label: t(`theme.${value}`) })),
      selected: st.theme,
      onChange: (v) => changeSetting('theme', v as Settings['theme']),
    },
    {
      kind: 'choice',
      id: 'tileSet',
      label: t('settings.tileSet'),
      hint: t('settings.tileSetHint'),
      layout: 'segmented',
      options: TILE_SETS.map((value) => ({ value, label: t(`tileSet.${value}`) })),
      selected: st.tileSet,
      onChange: (v) => changeSetting('tileSet', v as Settings['tileSet']),
    },
    ...(st.tileSet === 'classic'
      ? [
          {
            kind: 'toggle',
            id: 'cornerNumbers',
            label: t('settings.cornerNumbers'),
            hint: t('settings.cornerNumbersHint'),
            checked: st.cornerNumbers,
            onChange: (on: boolean) => changeSetting('cornerNumbers', on),
          } satisfies SettingsItem,
        ]
      : []),
    { kind: 'preview', id: 'preview', label: t('settings.preview'), draw: drawPreview },
  ];

  const accessibility: SettingsItem[] = [
    {
      kind: 'choice',
      id: 'tileSize',
      label: t('settings.tileSize'),
      hint: t('settings.tileSizeHint'),
      layout: 'segmented',
      options: sizes,
      selected: st.tileSize,
      onChange: (v) => changeSetting('tileSize', v as Settings['tileSize']),
    },
    {
      kind: 'choice',
      id: 'textSize',
      label: t('settings.textSize'),
      hint: t('settings.textSizeHint'),
      layout: 'segmented',
      options: sizes,
      selected: st.textSize,
      onChange: (v) => changeSetting('textSize', v as Settings['textSize']),
    },
    {
      kind: 'choice',
      id: 'motion',
      label: t('settings.motion'),
      hint: t('settings.motionHint'),
      layout: 'list',
      options: MOTION_PREFS.map((value) => ({ value, label: t(`motion.${value}`) })),
      selected: st.motion,
      onChange: (v) => changeSetting('motion', v as Settings['motion']),
    },
  ];

  const general: SettingsItem[] = [
    {
      kind: 'choice',
      id: 'language',
      label: t('settings.language'),
      hint: t('settings.languageHint'),
      layout: 'list',
      options: LANGUAGE_PREFS.map((value) => ({ value, label: t(`language.${value}`) })),
      selected: st.language,
      onChange: (v) => changeSetting('language', v as LanguagePref),
    },
    // El recordatorio solo donde hay notificaciones locales (no en la web; Android en la Fase 8).
    ...(platform.notifications.available
      ? [
          {
            kind: 'toggle',
            id: 'reminder',
            label: t('settings.reminder'),
            hint: t('settings.reminderHint', { time: reminderTime() }),
            checked: st.dailyReminder,
            onChange: (on: boolean) => {
              void setReminder(on, 'settings').then(() => {
                if (screens.current() === 'settings') renderSettings();
              });
            },
          } satisfies SettingsItem,
        ]
      : []),
    { kind: 'link', id: 'credits', label: t('settings.credits'), onClick: () => showCredits() },
  ];

  const sections: SettingsSection[] = [
    { title: t('settings.section.sound'), items: sound },
    { title: t('settings.section.appearance'), items: appearance },
    { title: t('settings.section.accessibility'), items: accessibility },
    { title: t('settings.section.general'), items: general },
  ];
  screens.showSettings({ sections, onBack: () => closeSettings() });
}

/** Muestra de fichas con el estilo elegido (pares que se confunden y un dragón). */
function drawPreview(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const settings = requireStore().data.settings;
  const style = tileStyle(settings);
  const theme = BOARD_THEMES[settings.theme];
  const kinds = [5, 8, 9, 22, 31];
  ctx.fillStyle = colors[theme.mat.felt];
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, canvas.height * 0.12);
  ctx.fill();
  const tileH = canvas.height * 0.78;
  const tileW = Math.min(tileH * 0.8, (canvas.width * 0.9) / kinds.length / 1.12);
  const size = tileTextureSize(Math.round(tileW), Math.round(tileW / 0.8));
  const step = canvas.width / kinds.length;
  const draw = (): void => {
    kinds.forEach((kind, i) => {
      const design = tileDesign(kind);
      const face = design ? tileArt.face(style.set, faceColorOf(style), design.asset) : null;
      const tile = drawTile(design, size, style, face);
      ctx.drawImage(tile, step * i + (step - size.width) / 2, (canvas.height - size.height) / 2);
    });
  };
  draw();
  // Si el set aún no estaba decodificado, se vuelve a dibujar en cuanto lo esté.
  if (!tileArt.isReady(style.set, faceColorOf(style))) {
    void tileArt.prepare(style.set, faceColorOf(style)).then(() => {
      if (canvas.isConnected) draw();
    });
  }
}

/** Créditos y licencias (OFL exige acompañar las fuentes de su aviso). */
function showCredits(): void {
  screens.showCredits({
    sections: [
      { title: t('credits.game'), lines: [t('credits.gameLine')] },
      { title: t('credits.art'), lines: [t('credits.artLine')] },
      { title: t('credits.fonts'), lines: [t('credits.fontAtkinson'), t('credits.fontNunito')] },
      { title: t('credits.tech'), lines: [t('credits.techLine')] },
    ],
    onBack: () => renderSettings(),
  });
  platform.analytics.logEvent('screen_view', { screen: 'credits' });
}

/** Ajustes rápidos de la pausa: música, efectos y vibración. */
function settingsToggles(s: SaveStore): NonNullable<ModalContent['toggles']> {
  return [
    {
      label: t('settings.music'),
      checked: s.data.settings.music,
      onChange: (on) => {
        feedback('toggle');
        changeSetting('music', on);
      },
    },
    {
      label: t('settings.sound'),
      checked: s.data.settings.sound,
      onChange: (on) => {
        changeSetting('sound', on);
        feedback('toggle');
      },
    },
    {
      label: t('settings.vibration'),
      checked: s.data.settings.vibration,
      onChange: (on) => {
        feedback('toggle');
        changeSetting('vibration', on);
      },
    },
  ];
}

// ---------------------------------------------------------------------------------------------
// Aplicar ajustes: audio, texto, animaciones y apariencia del tablero
// ---------------------------------------------------------------------------------------------

function tileStyle(settings: Settings): TileStyle {
  return {
    base: BOARD_THEMES[settings.theme].base,
    set: settings.tileSet,
    cornerNumbers: settings.cornerNumbers,
    windLetters: t('tile.windLetters').split(' '),
    symbolScale: TILE_SIZING[settings.tileSize].symbolScale,
  };
}

/** Aplica todos los ajustes; devuelve cuándo están listas las caras de las fichas del set. */
function applySettings(settings: Settings): Promise<void> {
  sfx.setEnabled(settings.sound);
  sfx.setVolume(settings.soundVolume / 100);
  music.setVolume(settings.musicVolume / 100);
  music.setEnabled(settings.music);
  document.documentElement.style.fontSize = `${Math.round(TEXT_SCALE[settings.textSize] * 100)}%`;
  applyMotion(settings.motion);

  const theme = BOARD_THEMES[settings.theme];
  const gameLayer = requireElement('game');
  gameLayer.style.setProperty('--game-bg', `url("${theme.background}")`);
  gameLayer.style.setProperty('--game-backdrop', colors[theme.backdrop]);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', colors[theme.backdrop]);
  setMusicPlace(musicPlace);

  const style = tileStyle(settings);
  const visual: BoardVisual = { theme, style, sizing: TILE_SIZING[settings.tileSize] };
  const key = JSON.stringify([theme.id, style, settings.tileSize]);
  if (key !== visualKey) {
    visualKey = key;
    scene.setVisual(visual);
  }
  const faceColor = faceColorOf(style);
  const ready = tileArt.prepare(style.set, faceColor);
  if (!tileArt.isReady(style.set, faceColor)) void ready.then(() => scene.refreshArt());
  return ready;
}

/** Animaciones reducidas: ajuste propio o, en "como el sistema", `prefers-reduced-motion`. */
function applyMotion(pref: Settings['motion']): void {
  const reduced = pref === 'reduced' || (pref === 'system' && reducedMotionQuery.matches);
  document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
  scene.setReducedMotion(reduced);
}

function setMusicPlace(place: 'menu' | 'game'): void {
  musicPlace = place;
  const track: MusicTrack =
    place === 'menu' ? 'menu' : BOARD_THEMES[store?.data.settings.theme ?? 'garden'].music;
  music.play(track);
}

/**
 * Mantiene la copia del idioma en `localStorage`. Si el guardado dice otro idioma del que se usó
 * al arrancar (otro dispositivo, copia borrada…), se vuelve a abrir una sola vez.
 */
function syncLanguage(pref: LanguagePref, changed = false): void {
  const target: Locale = pref === 'auto' ? resolveLocale(navigator.languages) : pref;
  try {
    localStorage.setItem(LANGUAGE_KEY, pref);
    // Ya se está usando ese idioma: no hace falta volver a abrir.
    if (target === locale) {
      sessionStorage.removeItem(LANGUAGE_RELOAD_KEY);
      return;
    }
    // Al arrancar solo se reintenta una vez (nunca en bucle); al cambiarlo en Ajustes, siempre.
    if (!changed && sessionStorage.getItem(LANGUAGE_RELOAD_KEY)) return;
    sessionStorage.setItem(LANGUAGE_RELOAD_KEY, '1');
  } catch {
    // Sin almacenamiento del navegador el idioma solo se aplica con "Automático".
    return;
  }
  saveCurrentGame();
  void requireStore()
    .flush()
    .finally(() => location.reload());
}

/** `?perf=1`: fotogramas por segundo y tiempo de fotograma en una esquina (Fase 7, rendimiento). */
function startPerfOverlay(): void {
  const box = document.createElement('div');
  box.className = 'perf-overlay';
  box.setAttribute('aria-hidden', 'true');
  document.body.append(box);
  setInterval(() => {
    const fps = game.loop.actualFps;
    box.textContent = `${fps.toFixed(0)} fps · ${(1000 / Math.max(1, fps)).toFixed(1)} ms · ${scene.qualityLabel}`;
  }, 500);
}

// ---------------------------------------------------------------------------------------------
// Partida
// ---------------------------------------------------------------------------------------------

function showModal(kind: ModalKind, content: ModalContent): void {
  openModal = kind;
  scene.setInputEnabled(false);
  hud.setComboPaused(true);
  hud.openModal(content);
  refreshHelpers();
}

function hideModal(): void {
  openModal = null;
  hud.closeModal();
  hud.setComboPaused(false);
  scene.setInputEnabled(screens.current() === null);
  refreshHelpers();
}

/** Empieza (o reinicia) el nivel `level` del modo `mode`. */
function startLevel(mode: GameMode, level: number): void {
  abandonGame(mode);
  begin(new GameSession(level, mode), false);
}

/**
 * Retoma la partida a medias guardada del modo (o del reto diario); si ya no se puede, empieza su
 * siguiente nivel (o el mismo reto desde el principio).
 */
async function resumeSaved(slot: GameSlot): Promise<void> {
  const s = requireStore();
  const saved = await s.loadGame(slot);
  const restored = saved ? GameSession.restore(saved) : null;
  if (!restored) {
    await s.clearGame(slot);
    if (slot !== 'daily') {
      startLevel(slot, s.data.progress[slot].unlocked);
    } else if (saved?.daily && isDailyPlayable(saved.daily, todayIso())) {
      begin(new GameSession({ daily: saved.daily }), false);
    } else {
      showCalendar();
    }
    return;
  }
  // La partida en memoria de otro modo sigue guardada; no se abandona.
  begin(restored, true);
  if (restored.timedOut) {
    onTimeUp();
  } else if (restored.status === 'blocked') {
    setTimeout(() => session === restored && onBlocked(), 600);
  }
}

function begin(next: GameSession, resumed: boolean): void {
  hideModal();
  clearTutorial();
  session = next;
  sessionRecorded = false;
  timeWarned = false;
  combosLogged.clear();
  // Primero se muestra el HUD: la escena mide el hueco del tablero para repartir las fichas.
  enterGame();
  scene.setSession(next);
  if (next.daily === null) hud.setLevel(next.levelNumber);
  else hud.setTitle(t('hud.daily', { date: dayFormat.format(localDate(next.daily)) }));
  hud.setScore(next.score.points);
  hud.clearCombo();
  hud.setTilesLeft(countTiles(next.board));
  hud.setClock(
    next.timeLimitMs !== null ? 'countdown' : next.rules.showTimer ? 'elapsed' : 'hidden',
  );
  tickClock();
  refreshHelpers();
  const params = next.level.params;
  const event =
    next.daily === null
      ? resumed
        ? 'level_resume'
        : 'level_start'
      : resumed
        ? 'daily_resume'
        : 'daily_start';
  platform.analytics.logEvent(event, {
    ...gameParams(next),
    ...(next.daily === null ? {} : { daily_version: DAILY_VERSION }),
    band: next.band,
    beat: next.beat,
    seed: next.spec.seed,
    rows: params.rows,
    cols: params.cols,
    kinds: params.kinds,
    target_s: Math.round(next.targetMs / 1000),
  });
  startTutorial(next);
}

/**
 * Cierra la partida a medias del modo (o del reto diario) antes de empezar otra: suma sus
 * estadísticas como abandonada y borra su guardado. Las partidas de los otros huecos se conservan.
 */
function abandonGame(slot: GameSlot): void {
  const s = requireStore();
  const live = session;
  if (live && live.slot === slot) {
    if (isResumable(live)) {
      logQuit(live, 'abandon');
      announceRewards(record(live, 'abandoned'), 'toast');
    }
    void s.clearGame(slot);
    return;
  }
  const saved = slot === 'daily' ? s.savedDaily() !== null : s.savedLevels()[slot] !== undefined;
  if (!saved) return;
  // Partida guardada de una sesión anterior: se reconstruye para contar lo que se jugó.
  void s.loadGame(slot).then((game) => {
    const old = game ? GameSession.restore(game) : null;
    if (old && old.hasProgress) announceRewards(record(old, 'abandoned'), 'toast');
  });
  void s.clearGame(slot);
}

/** Parámetros de analítica que identifican el tablero: nivel y modo, o fecha del reto. */
function gameParams(s: GameSession): AnalyticsParams {
  return s.daily === null
    ? { level: s.levelNumber, mode: s.mode }
    : { daily: s.daily, mode: s.mode };
}

/**
 * Suma el tablero a las estadísticas (y al progreso, el reto diario, los trofeos, los logros y las
 * monedas si toca). Devuelve lo que se ganó para enseñarlo.
 */
function record(s: GameSession, outcome: GameSummary['outcome']): GameRewards {
  const result = outcome === 'won' ? s.result() : null;
  const c = s.counters;
  const store = requireStore();
  const before = store.data;
  void store.update((d) =>
    recordGame(d, {
      mode: s.mode,
      level: s.levelNumber,
      ...(s.daily === null ? {} : { daily: s.daily }),
      today: todayIso(),
      outcome,
      timeMs: s.elapsedMs(),
      pairs: c.pairs,
      slidePairs: c.slidePairs,
      hints: c.hints,
      shuffles: c.manualShuffles,
      undos: c.undos,
      bestCombo: s.score.bestCombo,
      ...(result ? { result: { stars: result.stars, score: result.total } } : {}),
    }),
  );
  return rewardsBetween(before, store.data);
}

/** Guarda la partida en curso (cada par, ayuda, pausa y al salir; GDD §10). */
function saveCurrentGame(): void {
  const s = session;
  if (!s || !store || !isResumable(s)) return;
  void store.saveGame(s.snapshot());
}

function restartLevel(): void {
  const s = session;
  if (!s) return;
  if (s.daily === null) {
    startLevel(s.mode, s.levelNumber);
  } else if (isDailyPlayable(s.daily, todayIso())) {
    abandonGame('daily');
    begin(new GameSession({ daily: s.daily }), false);
  } else {
    // El mes del reto terminó mientras se jugaba: ya no se puede empezar de nuevo.
    abandonGame('daily');
    showCalendar();
  }
}

/** "Otro tablero": desbloquea el siguiente sin ganar para no quedarse atascado (no en el reto). */
function skipLevel(): void {
  const s = session;
  if (!s || s.daily !== null) return;
  const next = s.levelNumber + 1;
  void requireStore().update((d) => unlockLevel(d, s.mode, next));
  startLevel(s.mode, next);
}

function logQuit(s: GameSession, reason: string): void {
  platform.analytics.logEvent(s.daily === null ? 'level_quit' : 'daily_quit', {
    ...gameParams(s),
    reason,
    pairs: s.counters.pairs,
    tiles_left: countTiles(s.board),
    time_s: Math.round(s.elapsedMs() / 1000),
  });
}

/** Activa o desactiva la barra de ayudas según el modo, lo que queda y lo que está abierto. */
function refreshHelpers(): void {
  const s = session;
  const free = !!s && openModal === null;
  const playing = free && s.isPlayable;
  hud.setHelpers({
    undo: { visible: !!s?.rules.undo, enabled: free && s.canUndo(), count: null },
    shuffle: {
      visible: true,
      enabled: playing && s.canShuffle(),
      count: s?.shufflesLeft ?? null,
    },
    hint: { visible: true, enabled: playing && s.canHint(), count: s?.hintsLeft ?? null },
  });
}

/** Reloj del HUD; en Experto, cuenta atrás con aviso y fin del tablero al llegar a 0. */
function tickClock(): void {
  const s = session;
  if (!s) return;
  const left = s.timeLeftMs();
  if (left === null) {
    hud.setTime(formatTime(s.elapsedMs()));
    return;
  }
  const warning = s.isTimeRunningOut();
  hud.setTime(formatTime(Math.ceil(left / 1000) * 1000), warning);
  if (warning && !timeWarned && s.isRunning) {
    timeWarned = true;
    feedback('timeLow');
    hud.toast(t('hud.timeLow'));
  }
  if (s.checkTimeUp()) onTimeUp();
}

function onMove(move: Move): void {
  const s = session;
  if (!s) return;
  hud.setTilesLeft(countTiles(s.board));
  const pair = s.lastPairScore;
  if (pair) {
    hud.setCombo(pair.comboLevel, pair.multiplier, s.comboRemainingMs(), s.rules.comboWindowMs);
  }
  refreshHelpers();
  saveCurrentGame();
  tutorialOnMove(move);
}

const COMBO_TEXT: Readonly<Record<number, MessageKey>> = {
  2: 'combo.good',
  3: 'combo.great',
  4: 'combo.amazing',
  5: 'combo.master',
};

function onPairCleared(info: PairClearedInfo): void {
  const s = session;
  if (!s) return;
  hud.setScore(s.score.points);
  tutorialOnPairCleared();
  if (!info.score) return;
  hud.floatText(info.x, info.y, `+${numberFormat.format(info.score.points)}`);
  const combo = Math.min(info.score.comboLevel, MAX_COMBO_LEVEL);
  const key = COMBO_TEXT[combo];
  if (key) hud.showComboText(t(key), info.master);
  if (combo >= 2 && !combosLogged.has(combo)) {
    combosLogged.add(combo);
    platform.analytics.logEvent('combo_reached', {
      ...gameParams(s),
      level_of_combo: combo,
    });
  }
}

function onWin(): void {
  const s = session;
  if (!s || sessionRecorded) return;
  const store = requireStore();
  feedback('win');
  clearTutorial();
  hud.clearCombo();
  const result = s.result();
  const daily = s.daily;
  const previous =
    daily === null
      ? store.data.progress[s.mode].levels[String(s.levelNumber)]
      : store.data.daily[daily];
  const { pairs, slidePairs, invalidTaps, bounces, hints, manualShuffles, autoShuffles, undos } =
    s.counters;
  const time = s.elapsedMs();
  const today = todayIso();
  platform.analytics.logEvent(daily === null ? 'level_complete' : 'daily_complete', {
    ...gameParams(s),
    ...(daily === null ? {} : { on_time: daily === today, first: !previous }),
    time_s: Math.round(time / 1000),
    target_s: Math.round(s.targetMs / 1000),
    score: result.total,
    time_bonus: result.timeBonus,
    stars: result.stars,
    max_combo: result.bestCombo,
    pairs,
    slides: slidePairs,
    taps: pairs - slidePairs,
    invalid_taps: invalidTaps,
    bounces,
    hints,
    shuffles: manualShuffles,
    auto_shuffles: autoShuffles,
    undos,
  });
  sessionRecorded = true;
  const rewards = record(s, 'won');
  void store.clearGame(s.slot);
  announceRewards(rewards, 'modal');

  const rows: [string, string][] = [[t('win.score'), numberFormat.format(result.total)]];
  if (result.timeBonus > 0) {
    rows.push([t('win.timeBonus'), `+${numberFormat.format(result.timeBonus)}`]);
  }
  if (s.rules.showTimer) rows.push([t('win.time'), formatTime(time)]);
  rows.push([t('win.bestCombo'), `x${multiplierFormat.format(comboMultiplier(result.bestCombo))}`]);
  if (rewards.coins > 0) rows.push([t('win.coins'), `+${numberFormat.format(rewards.coins)}`]);
  const isRecord = !!previous && result.total > previous.score;
  scene.celebrateWin();
  const common = {
    stars: { count: result.stars, label: t('win.stars', { count: result.stars }) },
    ...(isRecord ? { body: t('win.record') } : {}),
    rows,
    badges: badgesFor(rewards),
  };
  if (daily === null) {
    showModal('win', {
      title: t('win.title'),
      ...common,
      actions: [
        {
          label: t('win.next'),
          kind: 'primary',
          onClick: () => startLevel(s.mode, s.levelNumber + 1),
        },
        { label: t('win.retry'), onClick: () => startLevel(s.mode, s.levelNumber) },
        { label: t('win.menu'), onClick: () => showMenu() },
      ],
    });
  } else {
    // Reto diario (wireframes, flujo 2): sello → calendario → trofeo (si sube de metal) →
    // oferta del recordatorio (la primera vez).
    const stamp = rewards.stamp;
    if (rewards.trophy) pendingRewards.push(trophyReward(rewards.trophy));
    const s2 = store.data.settings;
    if (stamp && platform.notifications.available && !s2.reminderOffered && !s2.dailyReminder) {
      pendingRewards.push(() => reminderOffer());
    }
    const dayLabel = dayFormat.format(localDate(daily));
    showModal('win', {
      title: t('daily.win'),
      ...(stamp
        ? { art: { kind: 'stamp', svg: stampArt, label: t('daily.stamp', { date: dayLabel }) } }
        : {}),
      ...common,
      actions: [
        {
          label: t('daily.calendar'),
          kind: 'primary',
          onClick: () => showCalendar(monthOf(daily), { stamp }),
        },
        { label: t('win.menu'), onClick: () => showMenu() },
      ],
    });
    if (stamp) setTimeout(() => feedback('stamp'), 200);
  }
  // Un "ding" por estrella, al ritmo en que caen (ver .star en ui.css).
  for (let i = 1; i <= result.stars; i++) {
    setTimeout(() => sfx.play('star', { level: i }), 350 + (i - 1) * 280);
  }
  const after = 350 + result.stars * 280 + 150;
  if (rewards.coins > 0) setTimeout(() => feedback('reward'), after);
  if (rewards.achievements.length > 0) setTimeout(() => feedback('achievement'), after + 350);
  if (isRecord) setTimeout(() => feedback('newRecord'), after + 150);
}

function onBlocked(): void {
  const s = session;
  if (!s || s.status !== 'blocked') return;
  platform.analytics.logEvent('level_blocked', {
    ...gameParams(s),
    tiles_left: countTiles(s.board),
    time_s: Math.round(s.elapsedMs() / 1000),
  });
  hud.clearCombo();
  // Relajado: se baraja solo, gratis y sin ventana; solo un aviso suave (GDD §3.5).
  if (s.canShuffle(true)) {
    hud.toast(t('shuffle.auto'));
    shuffleNow(true);
    return;
  }
  feedback('blocked');
  showBlockedModal(s.canShuffle() ? 'shuffle' : 'no-shuffles');
}

function showBlockedModal(reason: 'shuffle' | 'no-shuffles' | 'stuck'): void {
  const s = session;
  if (!s) return;
  const restart = { label: t('blocked.restart'), onClick: () => restartLevel() };
  // En el reto diario no hay "otro tablero": se ofrece volver al menú.
  const skip =
    s.daily === null
      ? { label: t('blocked.skip'), onClick: () => skipLevel() }
      : { label: t('win.menu'), onClick: () => showMenu() };
  if (reason === 'shuffle') {
    showModal('blocked', {
      title: t('blocked.title'),
      body: t('blocked.body'),
      actions: [
        {
          label: t('blocked.shuffle', { count: s.shufflesLeft ?? 1 }),
          kind: 'primary',
          onClick: () => useShuffle(true),
        },
        restart,
        skip,
      ],
    });
    return;
  }
  // Las ayudas extra con monedas o anuncio llegan en la Fase 9.
  showModal('blocked', {
    title: t('blocked.title'),
    body: t(reason === 'stuck' ? 'blocked.bodyStuck' : 'blocked.bodyNoShuffles'),
    actions: [{ ...restart, kind: 'primary' }, skip],
  });
}

/** Experto: se acabó el tiempo (GDD §3.5). "¿Un poco más?" con anuncio o monedas: Fase 9. */
function onTimeUp(): void {
  const s = session;
  if (!s || sessionRecorded) return;
  clearTutorial();
  scene.showTimeUp();
  hud.clearCombo();
  hud.setTime(formatTime(0), true);
  feedback('timeUp');
  platform.analytics.logEvent('level_fail', {
    ...gameParams(s),
    tiles_left: countTiles(s.board),
    pairs: s.counters.pairs,
  });
  sessionRecorded = true;
  const rewards = record(s, 'timeout');
  void requireStore().clearGame(s.slot);
  announceRewards(rewards, 'modal');
  showModal('timeout', {
    title: t('timeout.title'),
    body: t('timeout.body'),
    badges: badgesFor(rewards),
    actions: [
      { label: t('timeout.retry'), kind: 'primary', onClick: () => restartLevel() },
      { label: t('win.menu'), onClick: () => showMenu() },
    ],
  });
}

// ---------------------------------------------------------------------------------------------
// Ayudas (GDD §3.6)
// ---------------------------------------------------------------------------------------------

function useHint(): void {
  const s = session;
  if (!s || openModal !== null || !s.isPlayable) return;
  const used = s.counters.hints;
  const move = s.hint();
  if (!move) return;
  scene.showHint(move);
  feedback('hint');
  if (s.counters.hints > used) {
    platform.analytics.logEvent('hint_used', {
      ...gameParams(s),
      source: 'free',
      left: s.hintsLeft ?? -1,
      kind: move.type,
    });
    saveCurrentGame();
  }
  tutorialOnHelper();
  refreshHelpers();
}

/** Barajar a petición del jugador (barra de ayudas o ventana de bloqueo). */
function useShuffle(fromBlockedModal: boolean): void {
  const s = session;
  if (!s || !s.canShuffle()) return;
  if (fromBlockedModal) hideModal();
  else if (openModal !== null || !s.isPlayable) return;
  tutorialOnHelper();
  shuffleNow(false);
}

function shuffleNow(auto: boolean): void {
  const s = session;
  if (!s) return;
  const result = s.shuffle(auto);
  if (!result) return;
  const duration = scene.transitionToBoard('shuffle');
  feedback('shuffle');
  hud.clearCombo();
  platform.analytics.logEvent('shuffle_used', {
    ...gameParams(s),
    source: auto ? 'auto' : 'free',
    quality: result.quality,
    left: s.shufflesLeft ?? -1,
  });
  saveCurrentGame();
  refreshHelpers();
  if (s.status === 'blocked') {
    // Solo pasa con muy pocas fichas mal repartidas: no se insiste para no entrar en un bucle.
    setTimeout(() => {
      if (session !== s) return;
      feedback('blocked');
      showBlockedModal(auto || !s.canShuffle() ? 'stuck' : 'shuffle');
    }, duration + 100);
  } else {
    setTimeout(() => session === s && refreshTutorialGuide(), duration + 50);
  }
}

function useUndo(): void {
  const s = session;
  if (!s || openModal !== null || !s.undo()) return;
  scene.transitionToBoard('undo');
  feedback('undo');
  hud.setScore(s.score.points);
  hud.setTilesLeft(countTiles(s.board));
  hud.clearCombo();
  platform.analytics.logEvent('undo_used', gameParams(s));
  saveCurrentGame();
  refreshHelpers();
}

// ---------------------------------------------------------------------------------------------
// Tutorial interactivo (GDD §6, wireframe 2.12)
// ---------------------------------------------------------------------------------------------

interface TutorialState {
  readonly step: TutorialStep;
  readonly session: GameSession;
  /** `guide`: enseñando el gesto; `done`: mensaje final que se quita con el siguiente par. */
  phase: 'guide' | 'done';
  timer?: ReturnType<typeof setTimeout>;
}

let tutorial: TutorialState | null = null;

function startTutorial(s: GameSession): void {
  const step = tutorialStepFor(s.levelNumber, requireStore().data.tutorial);
  if (!step) return;
  const state: TutorialState = { step, session: s, phase: 'guide' };
  tutorial = state;
  platform.analytics.logEvent('tutorial_step', { step, status: 'shown', mode: s.mode });
  // Se espera al reparto de fichas para señalar las celdas.
  state.timer = setTimeout(() => {
    if (tutorial === state) refreshTutorialGuide();
  }, 650);
}

/** Dibuja (o vuelve a dibujar) la guía del paso actual sobre el tablero actual. */
function refreshTutorialGuide(): void {
  const state = tutorial;
  const s = session;
  if (!state || !s || state.session !== s || state.phase !== 'guide' || !s.isPlayable) return;
  if (state.step === 'helpers') {
    hud.highlightHelpers(['hint', 'shuffle']);
    hud.coach({
      text: t('tutorial.helpers'),
      place: 'top',
      action: { label: t('tutorial.ok'), onClick: () => completeTutorial('done') },
    });
    return;
  }
  const move = state.step === 'tap' ? tutorialTapMove(s.board) : tutorialSlideMove(s.board);
  const skip = { label: t('tutorial.skip'), onClick: () => completeTutorial('skipped') };
  if (!move) {
    // Deslizar: aún no hay ningún deslizamiento que forme pareja; se explica y se espera.
    scene.setFocus(null);
    hud.hand(null);
    hud.coach({ text: t(`tutorial.${state.step}`), place: 'top', action: skip });
    return;
  }
  const cells = move.type === 'tap' ? [move.a, move.b] : [move.from, slideTarget(move)];
  const topHalf = cells.every((c) => c.row < s.board.rows / 2);
  if (move.type === 'tap') scene.setFocus(cells);
  scene.showHint(move);
  hud.coach({ text: t(`tutorial.${state.step}`), place: topHalf ? 'bottom' : 'top', action: skip });
  refreshTutorialHand();
}

function refreshTutorialHand(): void {
  const state = tutorial;
  const s = session;
  if (!state || !s || state.phase !== 'guide' || state.step === 'helpers') {
    hud.hand(null);
    return;
  }
  const move = state.step === 'tap' ? tutorialTapMove(s.board) : tutorialSlideMove(s.board);
  if (!move) {
    hud.hand(null);
    return;
  }
  const from = scene.cellPosition(move.type === 'tap' ? move.a : move.from);
  const to = scene.cellPosition(move.type === 'tap' ? move.b : slideTarget(move));
  if (!from || !to) return;
  hud.hand({ kind: move.type === 'tap' ? 'tap' : 'drag', from, to });
}

function tutorialOnMove(move: Move): void {
  const state = tutorial;
  if (!state) return;
  if (state.phase === 'done') {
    clearTutorial();
    return;
  }
  hud.hand(null);
  scene.setFocus(null);
  if (state.step === 'tap' || (state.step === 'slide' && move.type === 'slide')) {
    completeTutorial('done');
  }
}

/** Tras la animación del par, la guía de deslizar se recalcula sobre el tablero nuevo. */
function tutorialOnPairCleared(): void {
  if (tutorial?.phase === 'guide' && tutorial.step === 'slide') refreshTutorialGuide();
}

function tutorialOnHelper(): void {
  if (tutorial?.step === 'helpers' && tutorial.phase === 'guide') completeTutorial('done');
}

function completeTutorial(status: 'done' | 'skipped'): void {
  const state = tutorial;
  if (!state || state.phase === 'done') return;
  state.phase = 'done';
  clearTimeout(state.timer);
  void requireStore().update((d) => markTutorial(d, state.step));
  platform.analytics.logEvent('tutorial_step', {
    step: state.step,
    status,
    mode: state.session.mode,
  });
  scene.setFocus(null);
  if (status === 'skipped') scene.clearHint();
  hud.hand(null);
  hud.highlightHelpers([]);
  const message =
    status === 'done' && state.step === 'tap'
      ? t('tutorial.tapDone')
      : status === 'done' && state.step === 'slide'
        ? t('tutorial.slideDone')
        : null;
  if (!message) {
    clearTutorial();
    return;
  }
  hud.coach({ text: message, place: 'top' });
  state.timer = setTimeout(() => {
    if (tutorial === state) clearTutorial();
  }, 4000);
}

function clearTutorial(): void {
  if (tutorial) clearTimeout(tutorial.timer);
  tutorial = null;
  scene.setFocus(null);
  hud.coach(null);
  hud.hand(null);
  hud.highlightHelpers([]);
}

// ---------------------------------------------------------------------------------------------
// Pausa
// ---------------------------------------------------------------------------------------------

function openPause(): void {
  const s = session;
  if (!s || openModal || !s.isPlayable || screens.current() !== null) return;
  resumeAfterPause = s.isRunning;
  s.pause();
  saveCurrentGame();
  feedback('open');
  showModal('pause', {
    title: t('pause.title'),
    toggles: settingsToggles(requireStore()),
    actions: [
      { label: t('pause.resume'), kind: 'primary', onClick: () => closePause() },
      { label: t('settings.title'), onClick: () => openSettings('pause') },
      { label: t('pause.restart'), onClick: () => restartLevel() },
      ...(s.daily === null ? [{ label: t('pause.skip'), onClick: () => skipLevel() }] : []),
      { label: t('pause.menu'), onClick: () => showMenu() },
    ],
  });
}

function closePause(): void {
  feedback('close');
  hideModal();
  if (resumeAfterPause) session?.resume();
}

// ---------------------------------------------------------------------------------------------
// Sonido y vibración
// ---------------------------------------------------------------------------------------------

const HAPTICS: Partial<Record<SfxName, () => Promise<void>>> = {
  select: () => platform.haptics.selection(),
  match: () => platform.haptics.impact('medium'),
  invalid: () => platform.haptics.impact('light'),
  bounce: () => platform.haptics.impact('light'),
  win: () => platform.haptics.notification('success'),
  // Patrón corto en el Combo Master (GDD §11).
  comboMaster: () => platform.haptics.notification('success'),
  shuffle: () => platform.haptics.impact('light'),
  timeLow: () => platform.haptics.notification('warning'),
  timeUp: () => platform.haptics.notification('error'),
};

function feedback(event: SfxName, level?: number): void {
  sfx.play(event, level === undefined ? undefined : { level });
  if (store?.data.settings.vibration) void HAPTICS[event]?.();
}

function uiSound(name: 'click' | 'page' | 'back' | 'tab' | 'toggle'): void {
  // El primer toque en el menú también desbloquea el audio del navegador.
  sfx.unlock();
  feedback(name);
}

// ---------------------------------------------------------------------------------------------
// Ciclo de vida
// ---------------------------------------------------------------------------------------------

platform.lifecycle.onPause(() => {
  // Segundo plano, llamada entrante…: se para el reloj y se muestra la pausa al volver.
  if (screens.current() === null) openPause();
  session?.pause();
  saveCurrentGame();
  void store?.flush();
  // El audio se detiene en segundo plano (batería) y vuelve al regresar.
  audio.suspend();
});

platform.lifecycle.onResume(() => audio.unlock());

platform.lifecycle.onBackButton(() => {
  const screen = screens.current();
  if (openModal === 'pause') {
    closePause();
    return true;
  }
  if (screen === 'settings') {
    closeSettings();
    return true;
  }
  if (screen === 'credits') {
    renderSettings();
    return true;
  }
  if (openModal === 'win' || openModal === 'timeout') {
    showMenu();
    return true;
  }
  if (openModal === 'blocked') return true;
  if (openModal === 'reward') {
    closeReward();
    return true;
  }
  if (
    screen === 'levels' ||
    screen === 'stats' ||
    screen === 'calendar' ||
    screen === 'trophies' ||
    screen === 'achievements'
  ) {
    showMenu();
    return true;
  }
  // En el menú no se consume: la plataforma decide (en Android, la app pasa a segundo plano sin
  // cerrarse; en la web, nada).
  if (screen === 'menu' || !store) return false;
  openPause();
  return true;
});

if (import.meta.env.DEV) {
  // Acceso rápido desde la consola del navegador durante el desarrollo.
  Object.assign(window, {
    __mahjong: {
      game,
      platform,
      locale,
      startLevel,
      showMenu,
      showCalendar,
      playDaily,
      session: () => session,
      save: () => store?.data,
    },
  });
}
