import './ui/ui.css';

import { createTranslator, type MessageKey, resolveLocale } from '@mahjong/content';
import {
  comboMultiplier,
  CORE_RULES_VERSION,
  countTiles,
  DEFAULT_GAME_MODE,
  type GameMode,
  isGameMode,
  MAX_COMBO_LEVEL,
} from '@mahjong/core';
import { createWebPlatform } from '@mahjong/platform/web';
import { AUTO, Game, Scale } from 'phaser';
import { createPlaceholderSfx, type SfxName } from './audio/placeholderSfx';
import {
  DEFAULT_PROGRESS,
  loadProgress,
  type PrototypeProgress,
  saveProgress,
} from './game/progress';
import { formatTime, GameSession } from './game/session';
import { GameScene, type PairClearedInfo } from './scenes/GameScene';
import { applyThemeVariables, colors } from './theme';
import { createHud, type ModalContent } from './ui/hud';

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

// Fase 8: aquí se elegirá la plataforma (Capacitor en Android/iOS, web en el navegador).
const platform = createWebPlatform({ debugAnalytics: import.meta.env.DEV });
const sfx = createPlaceholderSfx();
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

const query = new URLSearchParams(location.search);
// El menú de modos llega en la Fase 5; mientras tanto `?mode=relaxed|normal|expert`.
const modeFromUrl = query.get('mode');
const mode: GameMode = isGameMode(modeFromUrl) ? modeFromUrl : DEFAULT_GAME_MODE;

let progress: PrototypeProgress = DEFAULT_PROGRESS;
let session: GameSession | null = null;
/** El cronómetro estaba en marcha antes de abrir la pausa. */
let resumeAfterPause = false;
/** Ventana abierta ahora mismo (para el botón atrás y las ayudas). */
let openModal: 'pause' | 'win' | 'blocked' | 'tip' | null = null;
/** Niveles de combo ya registrados en la analítica en este tablero (`combo_reached`, una vez cada uno). */
const combosLogged = new Set<number>();

const hud = createHud(requireElement('ui'), t, locale, {
  onPause: () => openPause(),
  onHint: () => useHint(),
  onShuffle: () => useShuffle(false),
  onUndo: () => useUndo(),
});
hud.setLoading(t('boot.loading'));

const scene = new GameScene({
  onReady: (renderer) => {
    platform.analytics.logEvent('app_open', { renderer, rules: CORE_RULES_VERSION, mode });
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
  onMove: () => onMove(),
  onPairCleared: (info) => onPairCleared(info),
  onEnd: (status) => (status === 'won' ? onWin() : onBlocked()),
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

setInterval(() => {
  if (session) hud.setTime(formatTime(session.elapsedMs()));
}, 250);

// ---------------------------------------------------------------------------------------------
// Partida
// ---------------------------------------------------------------------------------------------

async function boot(): Promise<void> {
  progress = await loadProgress(platform.storage);
  sfx.setEnabled(progress.sound);
  // `?level=N` para probar un nivel concreto (pruebas con usuarios, depuración).
  const fromUrl = Number.parseInt(query.get('level') ?? '', 10);
  hud.setLoading(null);
  startLevel(Number.isInteger(fromUrl) && fromUrl >= 1 ? fromUrl : progress.level);
}

function showModal(kind: NonNullable<typeof openModal>, content: ModalContent): void {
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
  scene.setInputEnabled(true);
  refreshHelpers();
}

function startLevel(level: number): void {
  hideModal();
  session = new GameSession(level, mode);
  combosLogged.clear();
  scene.setSession(session);
  hud.setLevel(session.levelNumber);
  hud.setScore(0);
  hud.clearCombo();
  hud.setTilesLeft(countTiles(session.board));
  hud.setTime(formatTime(0));
  hud.setTimeVisible(session.rules.showTimer);
  refreshHelpers();
  const params = session.level.params;
  platform.analytics.logEvent('level_start', {
    level: session.levelNumber,
    mode,
    band: session.band,
    rows: params.rows,
    cols: params.cols,
    kinds: params.kinds,
    target_s: Math.round(session.targetMs / 1000),
  });
  showTipFor(session.levelNumber);
}

function restartLevel(): void {
  if (!session) return;
  logQuit('restart');
  startLevel(session.levelNumber);
}

function skipLevel(): void {
  if (!session) return;
  logQuit('skip');
  void updateProgress({ level: session.levelNumber + 1 });
  startLevel(session.levelNumber + 1);
}

function logQuit(reason: string): void {
  if (!session || session.status === 'won' || session.actions.length === 0) return;
  platform.analytics.logEvent('level_quit', {
    level: session.levelNumber,
    mode,
    reason,
    pairs: session.counters.pairs,
    time_s: Math.round(session.elapsedMs() / 1000),
  });
}

/** Activa o desactiva la barra de ayudas según el modo, lo que queda y lo que está abierto. */
function refreshHelpers(): void {
  const s = session;
  const free = !!s && openModal === null;
  const playing = free && s.status === 'playing';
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

function onMove(): void {
  const s = session;
  if (!s) return;
  hud.setTilesLeft(countTiles(s.board));
  const pair = s.lastPairScore;
  if (pair) {
    hud.setCombo(pair.comboLevel, pair.multiplier, s.comboRemainingMs(), s.rules.comboWindowMs);
  }
  refreshHelpers();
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
  if (!info.score) return;
  hud.floatText(info.x, info.y, `+${numberFormat.format(info.score.points)}`);
  const combo = Math.min(info.score.comboLevel, MAX_COMBO_LEVEL);
  const key = COMBO_TEXT[combo];
  if (key) hud.showComboText(t(key), info.master);
  if (combo >= 2 && !combosLogged.has(combo)) {
    combosLogged.add(combo);
    platform.analytics.logEvent('combo_reached', {
      level: s.levelNumber,
      mode,
      level_of_combo: combo,
    });
  }
}

function onWin(): void {
  const s = session;
  if (!s) return;
  feedback('win');
  hud.clearCombo();
  const result = s.result();
  const { pairs, slidePairs, invalidTaps, bounces, hints, manualShuffles, autoShuffles, undos } =
    s.counters;
  const time = s.elapsedMs();
  platform.analytics.logEvent('level_complete', {
    level: s.levelNumber,
    mode,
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
  void updateProgress({ level: Math.max(progress.level, s.levelNumber + 1) });

  const rows: [string, string][] = [[t('win.score'), numberFormat.format(result.total)]];
  if (result.timeBonus > 0) {
    rows.push([t('win.timeBonus'), `+${numberFormat.format(result.timeBonus)}`]);
  }
  if (s.rules.showTimer) rows.push([t('win.time'), formatTime(time)]);
  rows.push([t('win.bestCombo'), `x${multiplierFormat.format(comboMultiplier(result.bestCombo))}`]);
  showModal('win', {
    title: t('win.title'),
    stars: { count: result.stars, label: t('win.stars', { count: result.stars }) },
    rows,
    actions: [
      { label: t('win.next'), kind: 'primary', onClick: () => startLevel(s.levelNumber + 1) },
      { label: t('win.retry'), onClick: () => startLevel(s.levelNumber) },
    ],
  });
  // Un "ding" por estrella, al ritmo en que caen (ver .star en ui.css).
  for (let i = 1; i <= result.stars; i++) {
    setTimeout(() => sfx.play('star', { level: i }), 350 + (i - 1) * 280);
  }
}

function onBlocked(): void {
  const s = session;
  if (!s) return;
  platform.analytics.logEvent('level_blocked', {
    level: s.levelNumber,
    mode,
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
  const restart = { label: t('blocked.restart'), onClick: () => startLevel(s.levelNumber) };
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

// ---------------------------------------------------------------------------------------------
// Ayudas (GDD §3.6)
// ---------------------------------------------------------------------------------------------

function useHint(): void {
  const s = session;
  if (!s || openModal !== null || s.status !== 'playing') return;
  const used = s.counters.hints;
  const move = s.hint();
  if (!move) return;
  scene.showHint(move);
  feedback('hint');
  if (s.counters.hints > used) {
    platform.analytics.logEvent('hint_used', {
      level: s.levelNumber,
      mode,
      source: 'free',
      left: s.hintsLeft ?? -1,
      kind: move.type,
    });
  }
  refreshHelpers();
}

/** Barajar a petición del jugador (barra de ayudas o ventana de bloqueo). */
function useShuffle(fromBlockedModal: boolean): void {
  const s = session;
  if (!s || !s.canShuffle()) return;
  if (fromBlockedModal) hideModal();
  else if (openModal !== null || s.status !== 'playing') return;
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
    mode,
    source: auto ? 'auto' : 'free',
    quality: result.quality,
    left: s.shufflesLeft ?? -1,
  });
  refreshHelpers();
  if (s.status === 'blocked') {
    // Solo pasa con muy pocas fichas mal repartidas: no se insiste para no entrar en un bucle.
    setTimeout(() => {
      if (session !== s) return;
      feedback('blocked');
      showBlockedModal(auto || !s.canShuffle() ? 'stuck' : 'shuffle');
    }, duration + 100);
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
  platform.analytics.logEvent('undo_used', { level: s.levelNumber, mode });
  refreshHelpers();
}

// ---------------------------------------------------------------------------------------------
// Pausa, consejos y ajustes
// ---------------------------------------------------------------------------------------------

function openPause(): void {
  if (!session || openModal || session.status !== 'playing') return;
  resumeAfterPause = session.isRunning;
  session.pause();
  showModal('pause', {
    title: t('pause.title'),
    toggles: [
      {
        label: t('settings.sound'),
        checked: progress.sound,
        onChange: (on) => {
          sfx.setEnabled(on);
          platform.analytics.logEvent('settings_changed', { setting: 'sound', value: on });
          void updateProgress({ sound: on });
        },
      },
      {
        label: t('settings.vibration'),
        checked: progress.vibration,
        onChange: (on) => {
          platform.analytics.logEvent('settings_changed', { setting: 'vibration', value: on });
          void updateProgress({ vibration: on });
        },
      },
    ],
    actions: [
      { label: t('pause.resume'), kind: 'primary', onClick: () => closePause() },
      { label: t('pause.restart'), onClick: () => restartLevel() },
      { label: t('pause.skip'), onClick: () => skipLevel() },
    ],
  });
}

function closePause(): void {
  hideModal();
  if (resumeAfterPause) session?.resume();
}

type Tip = 'tap' | 'slide' | 'helpers';

/** Tutorial interactivo de la Fase 5 aparte, consejos breves: 1 tocar, 2 deslizar, 3 ayudas. */
const TIPS: Readonly<Record<number, { readonly id: Tip; readonly text: MessageKey }>> = {
  1: { id: 'tap', text: 'tutorial.tap' },
  2: { id: 'slide', text: 'tutorial.slide' },
  3: { id: 'helpers', text: 'tutorial.helpers' },
};

function showTipFor(level: number): void {
  const tip = TIPS[level];
  if (!tip || progress.tipsSeen.includes(tip.id)) return;
  platform.analytics.logEvent('tutorial_step', { step: tip.id });
  showModal('tip', {
    title: t('app.title'),
    body: t(tip.text),
    actions: [
      {
        label: t('tutorial.ok'),
        kind: 'primary',
        onClick: () => {
          hideModal();
          void updateProgress({ tipsSeen: [...progress.tipsSeen, tip.id] });
        },
      },
    ],
  });
}

async function updateProgress(change: Partial<PrototypeProgress>): Promise<void> {
  progress = { ...progress, ...change };
  await saveProgress(platform.storage, progress);
}

const HAPTICS: Partial<Record<SfxName, () => Promise<void>>> = {
  select: () => platform.haptics.selection(),
  match: () => platform.haptics.impact('medium'),
  invalid: () => platform.haptics.impact('light'),
  bounce: () => platform.haptics.impact('light'),
  win: () => platform.haptics.notification('success'),
  // Patrón corto en el Combo Master (GDD §11).
  comboMaster: () => platform.haptics.notification('success'),
  shuffle: () => platform.haptics.impact('light'),
};

function feedback(event: SfxName, level?: number): void {
  sfx.play(event, level === undefined ? undefined : { level });
  if (progress.vibration) void HAPTICS[event]?.();
}

// ---------------------------------------------------------------------------------------------
// Ciclo de vida
// ---------------------------------------------------------------------------------------------

platform.lifecycle.onPause(() => {
  // Segundo plano, llamada entrante…: se para el reloj y se muestra la pausa al volver.
  openPause();
  void saveProgress(platform.storage, progress);
});

platform.lifecycle.onBackButton(() => {
  if (openModal === null) {
    openPause();
    return true;
  }
  if (openModal === 'pause') {
    closePause();
    return true;
  }
  return false;
});

if (import.meta.env.DEV) {
  // Acceso rápido desde la consola del navegador durante el desarrollo.
  Object.assign(window, {
    __mahjong: { game, platform, locale, mode, startLevel, session: () => session },
  });
}
