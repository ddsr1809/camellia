import './ui/ui.css';

import { createTranslator, type MessageKey, resolveLocale } from '@mahjong/content';
import {
  comboMultiplier,
  CORE_RULES_VERSION,
  countTiles,
  type GameMode,
  isGameMode,
  LEVEL_CURVE_VERSION,
  MAX_COMBO_LEVEL,
  type Move,
} from '@mahjong/core';
import { createWebPlatform } from '@mahjong/platform/web';
import { AUTO, Game, Scale } from 'phaser';
import { createPlaceholderSfx, type SfxName } from './audio/placeholderSfx';
import { formatTime, GameSession } from './game/session';
import { slideTarget, tutorialSlideMove, tutorialStepFor, tutorialTapMove } from './game/tutorial';
import {
  type GameSummary,
  markTutorial,
  modeSummary,
  recordGame,
  unlockLevel,
  winRate,
} from './save/records';
import type { TutorialStep } from './save/saveData';
import { openSaveStore, type SaveStore } from './save/saveStore';
import { GameScene, type PairClearedInfo } from './scenes/GameScene';
import { applyThemeVariables, colors } from './theme';
import { createHud, type ModalContent } from './ui/hud';
import { createScreens, type LevelCell, pageOfLevel, type StatsSection } from './ui/screens';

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

const locale = resolveLocale(navigator.languages);
const t = createTranslator(locale);
document.documentElement.lang = locale;
document.title = t('app.title');
applyThemeVariables(document.documentElement);
const multiplierFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
const numberFormat = new Intl.NumberFormat(locale);
const percentFormat = new Intl.NumberFormat(locale, { style: 'percent' });

// Fase 8: aquí se elegirá la plataforma (Capacitor en Android/iOS, web en el navegador).
const platform = createWebPlatform({ debugAnalytics: import.meta.env.DEV });
const sfx = createPlaceholderSfx();
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);

type ModalKind = 'pause' | 'win' | 'blocked' | 'timeout' | 'settings';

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

const root = requireElement('ui');
const hud = createHud(root, t, locale, {
  onPause: () => openPause(),
  onHint: () => useHint(),
  onShuffle: () => useShuffle(false),
  onUndo: () => useUndo(),
});
const screens = createScreens(root, t, locale, (name) => uiSound(name));
hud.setLoading(t('boot.loading'));

const scene = new GameScene({
  onReady: (renderer) => {
    platform.analytics.logEvent('app_open', {
      renderer,
      rules: CORE_RULES_VERSION,
      curve: LEVEL_CURVE_VERSION,
    });
    void boot();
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
});

// El canvas trabaja en píxeles físicos (CSS × devicePixelRatio) y se muestra reducido con `zoom`,
// así las fichas se ven nítidas en pantallas de alta densidad (Phaser 4 no tiene `resolution`).
const dpr = currentDpr();
const game = new Game({
  type: AUTO,
  parent: requireElement('game'),
  backgroundColor: colors.table,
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

scene.setReducedMotion(reducedMotionQuery.matches);
reducedMotionQuery.addEventListener('change', (e) => scene.setReducedMotion(e.matches));

setInterval(() => tickClock(), 250);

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
  sfx.setEnabled(s.data.settings.sound);
  hud.setLoading(null);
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
  screens.showMenu({
    mode,
    playLabel:
      saved === null
        ? t('menu.play', { level: numberFormat.format(summary.nextLevel) })
        : t('menu.continue', { level: numberFormat.format(saved) }),
    progress: { completed: summary.completed, total: summary.total, stars: summary.stars },
    onPlay: () => playMode(mode),
    onMode: (next) => {
      selectMode(next);
      showMenu();
    },
    onLevels: () => showLevels(mode),
    onStats: () => showStats(),
    onSettings: () => openSettings(),
  });
  platform.analytics.logEvent('screen_view', { screen: 'menu', mode });
}

/** Nivel de la partida a medias del modo (en memoria o guardada), o `null`. */
function savedLevel(mode: GameMode): number | null {
  const live = session;
  if (live && live.mode === mode && isResumable(live)) return live.levelNumber;
  return requireStore().savedLevels()[mode] ?? null;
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
  const live = session;
  if (live && live.mode === mode && isResumable(live)) {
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
  screens.showStats({ sections: [general, ...perMode], onBack: () => showMenu() });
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

function openSettings(): void {
  const s = requireStore();
  feedback('open');
  showModal('settings', {
    title: t('settings.title'),
    toggles: settingsToggles(s),
    actions: [{ label: t('common.close'), kind: 'primary', onClick: () => closeSettings() }],
  });
}

function closeSettings(): void {
  feedback('close');
  hideModal();
}

function settingsToggles(s: SaveStore): NonNullable<ModalContent['toggles']> {
  return [
    {
      label: t('settings.sound'),
      checked: s.data.settings.sound,
      onChange: (on) => {
        sfx.setEnabled(on);
        feedback('toggle');
        platform.analytics.logEvent('settings_changed', { setting: 'sound', value: on });
        void s.update((d) => ({ ...d, settings: { ...d.settings, sound: on } }));
      },
    },
    {
      label: t('settings.vibration'),
      checked: s.data.settings.vibration,
      onChange: (on) => {
        feedback('toggle');
        platform.analytics.logEvent('settings_changed', { setting: 'vibration', value: on });
        void s.update((d) => ({ ...d, settings: { ...d.settings, vibration: on } }));
      },
    },
  ];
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

/** Retoma la partida a medias guardada del modo; si ya no se puede, empieza su siguiente nivel. */
async function resumeSaved(mode: GameMode): Promise<void> {
  const s = requireStore();
  const saved = await s.loadGame(mode);
  const restored = saved ? GameSession.restore(saved) : null;
  if (!restored) {
    await s.clearGame(mode);
    startLevel(mode, s.data.progress[mode].unlocked);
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
  hud.setLevel(next.levelNumber);
  hud.setScore(next.score.points);
  hud.clearCombo();
  hud.setTilesLeft(countTiles(next.board));
  hud.setClock(
    next.timeLimitMs !== null ? 'countdown' : next.rules.showTimer ? 'elapsed' : 'hidden',
  );
  tickClock();
  refreshHelpers();
  const params = next.level.params;
  platform.analytics.logEvent(resumed ? 'level_resume' : 'level_start', {
    level: next.levelNumber,
    mode: next.mode,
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
 * Cierra la partida a medias del modo antes de empezar otra: suma sus estadísticas como
 * abandonada y borra su guardado. Las partidas de otros modos se conservan.
 */
function abandonGame(mode: GameMode): void {
  const s = requireStore();
  const live = session;
  if (live && live.mode === mode) {
    if (isResumable(live)) {
      logQuit(live, 'abandon');
      record(live, 'abandoned');
    }
    void s.clearGame(mode);
    return;
  }
  if (s.savedLevels()[mode] === undefined) return;
  // Partida guardada de una sesión anterior: se reconstruye para contar lo que se jugó.
  void s.loadGame(mode).then((saved) => {
    const old = saved ? GameSession.restore(saved) : null;
    if (old && old.hasProgress) record(old, 'abandoned');
  });
  void s.clearGame(mode);
}

/** Suma el tablero a las estadísticas (y al progreso si se ganó). */
function record(s: GameSession, outcome: GameSummary['outcome']): void {
  const result = outcome === 'won' ? s.result() : null;
  const c = s.counters;
  void requireStore().update((d) =>
    recordGame(d, {
      mode: s.mode,
      level: s.levelNumber,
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
  startLevel(s.mode, s.levelNumber);
}

/** "Otro tablero": desbloquea el siguiente sin ganar para no quedarse atascado. */
function skipLevel(): void {
  const s = session;
  if (!s) return;
  const next = s.levelNumber + 1;
  void requireStore().update((d) => unlockLevel(d, s.mode, next));
  startLevel(s.mode, next);
}

function logQuit(s: GameSession, reason: string): void {
  platform.analytics.logEvent('level_quit', {
    level: s.levelNumber,
    mode: s.mode,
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
      level: s.levelNumber,
      mode: s.mode,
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
  const previous = store.data.progress[s.mode].levels[String(s.levelNumber)];
  const { pairs, slidePairs, invalidTaps, bounces, hints, manualShuffles, autoShuffles, undos } =
    s.counters;
  const time = s.elapsedMs();
  platform.analytics.logEvent('level_complete', {
    level: s.levelNumber,
    mode: s.mode,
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
  record(s, 'won');
  void store.clearGame(s.mode);

  const rows: [string, string][] = [[t('win.score'), numberFormat.format(result.total)]];
  if (result.timeBonus > 0) {
    rows.push([t('win.timeBonus'), `+${numberFormat.format(result.timeBonus)}`]);
  }
  if (s.rules.showTimer) rows.push([t('win.time'), formatTime(time)]);
  rows.push([t('win.bestCombo'), `x${multiplierFormat.format(comboMultiplier(result.bestCombo))}`]);
  const isRecord = !!previous && result.total > previous.score;
  showModal('win', {
    title: t('win.title'),
    stars: { count: result.stars, label: t('win.stars', { count: result.stars }) },
    ...(isRecord ? { body: t('win.record') } : {}),
    rows,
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
  // Un "ding" por estrella, al ritmo en que caen (ver .star en ui.css).
  for (let i = 1; i <= result.stars; i++) {
    setTimeout(() => sfx.play('star', { level: i }), 350 + (i - 1) * 280);
  }
}

function onBlocked(): void {
  const s = session;
  if (!s || s.status !== 'blocked') return;
  platform.analytics.logEvent('level_blocked', {
    level: s.levelNumber,
    mode: s.mode,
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
  const skip = { label: t('blocked.skip'), onClick: () => skipLevel() };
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
    level: s.levelNumber,
    mode: s.mode,
    tiles_left: countTiles(s.board),
    pairs: s.counters.pairs,
  });
  sessionRecorded = true;
  record(s, 'timeout');
  void requireStore().clearGame(s.mode);
  showModal('timeout', {
    title: t('timeout.title'),
    body: t('timeout.body'),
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
      level: s.levelNumber,
      mode: s.mode,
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
    level: s.levelNumber,
    mode: s.mode,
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
  platform.analytics.logEvent('undo_used', { level: s.levelNumber, mode: s.mode });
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
      { label: t('pause.restart'), onClick: () => restartLevel() },
      { label: t('pause.skip'), onClick: () => skipLevel() },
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

function uiSound(name: 'click' | 'page'): void {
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
});

platform.lifecycle.onBackButton(() => {
  const screen = screens.current();
  if (openModal === 'pause') {
    closePause();
    return true;
  }
  if (openModal === 'settings') {
    closeSettings();
    return true;
  }
  if (openModal === 'win' || openModal === 'timeout') {
    showMenu();
    return true;
  }
  if (openModal === 'blocked') return true;
  if (screen === 'levels' || screen === 'stats') {
    showMenu();
    return true;
  }
  // En el menú, el sistema decide (salir de la app). La confirmación nativa llega en la Fase 8.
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
      session: () => session,
      save: () => store?.data,
    },
  });
}
