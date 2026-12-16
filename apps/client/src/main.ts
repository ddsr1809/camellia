import './ui/ui.css';

import { createTranslator, resolveLocale } from '@mahjong/content';
import { CORE_RULES_VERSION, countTiles } from '@mahjong/core';
import { createWebPlatform } from '@mahjong/platform/web';
import { AUTO, Game, Scale } from 'phaser';
import { createPlaceholderSfx } from './audio/placeholderSfx';
import {
  DEFAULT_PROGRESS,
  loadProgress,
  type PrototypeProgress,
  saveProgress,
} from './game/progress';
import { formatTime, GameSession } from './game/session';
import { type FeedbackEvent, GameScene } from './scenes/GameScene';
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

// Fase 8: aquí se elegirá la plataforma (Capacitor en Android/iOS, web en el navegador).
const platform = createWebPlatform({ debugAnalytics: import.meta.env.DEV });
const sfx = createPlaceholderSfx();
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

let progress: PrototypeProgress = DEFAULT_PROGRESS;
let session: GameSession | null = null;
/** El cronómetro estaba en marcha antes de abrir la pausa. */
let resumeAfterPause = false;
/** Ventana abierta ahora mismo (para el botón atrás). */
let openModal: 'pause' | 'win' | 'blocked' | 'tip' | null = null;

const hud = createHud(requireElement('ui'), t, {
  onPause: () => openPause(),
  onRestart: () => restartLevel(),
});
hud.setLoading(t('boot.loading'));

const scene = new GameScene({
  onReady: (renderer) => {
    platform.analytics.logEvent('app_open', { renderer, rules: CORE_RULES_VERSION });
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
  onMove: () => {
    if (session) hud.setTilesLeft(countTiles(session.board));
  },
  onEnd: (status) => (status === 'won' ? onWin() : onBlocked()),
  feedback: (event) => feedback(event),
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
  const fromUrl = Number.parseInt(new URLSearchParams(location.search).get('level') ?? '', 10);
  hud.setLoading(null);
  startLevel(Number.isInteger(fromUrl) && fromUrl >= 1 ? fromUrl : progress.level);
}

function showModal(kind: NonNullable<typeof openModal>, content: ModalContent): void {
  openModal = kind;
  scene.setInputEnabled(false);
  hud.openModal(content);
}

function hideModal(): void {
  openModal = null;
  hud.closeModal();
  scene.setInputEnabled(true);
}

function startLevel(level: number): void {
  hideModal();
  session = new GameSession(level);
  scene.setSession(session);
  hud.setLevel(session.levelNumber);
  hud.setTilesLeft(countTiles(session.board));
  hud.setTime(formatTime(0));
  const params = session.level.params;
  platform.analytics.logEvent('level_start', {
    level: session.levelNumber,
    band: session.band,
    rows: params.rows,
    cols: params.cols,
    kinds: params.kinds,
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
  if (!session || session.status !== 'playing' || session.moves.length === 0) return;
  platform.analytics.logEvent('level_quit', {
    level: session.levelNumber,
    reason,
    pairs: session.counters.pairs,
    time_s: Math.round(session.elapsedMs() / 1000),
  });
}

function onWin(): void {
  const s = session;
  if (!s) return;
  feedback('win');
  const { pairs, slidePairs, invalidTaps, bounces } = s.counters;
  const time = s.elapsedMs();
  platform.analytics.logEvent('level_complete', {
    level: s.levelNumber,
    time_s: Math.round(time / 1000),
    pairs,
    slide_pairs: slidePairs,
    invalid_taps: invalidTaps,
    bounces,
  });
  void updateProgress({ level: Math.max(progress.level, s.levelNumber + 1) });
  showModal('win', {
    title: t('win.title'),
    rows: [
      [t('win.time'), formatTime(time)],
      [t('win.pairs'), String(pairs)],
      [t('win.slides'), String(slidePairs)],
    ],
    actions: [
      { label: t('win.next'), kind: 'primary', onClick: () => startLevel(s.levelNumber + 1) },
      { label: t('win.retry'), onClick: () => startLevel(s.levelNumber) },
    ],
  });
}

function onBlocked(): void {
  const s = session;
  if (!s) return;
  feedback('blocked');
  platform.analytics.logEvent('level_blocked', {
    level: s.levelNumber,
    tiles_left: countTiles(s.board),
    time_s: Math.round(s.elapsedMs() / 1000),
  });
  // Barajar llega en la Fase 4; por ahora: reiniciar u otro tablero.
  showModal('blocked', {
    title: t('blocked.title'),
    body: t('blocked.body'),
    actions: [
      { label: t('blocked.restart'), kind: 'primary', onClick: () => startLevel(s.levelNumber) },
      { label: t('blocked.skip'), onClick: () => skipLevel() },
    ],
  });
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

/** Consejo breve en los niveles 1 (tocar) y 2 (deslizar). El tutorial interactivo es de la Fase 5. */
function showTipFor(level: number): void {
  const tip = level === 1 ? 'tap' : level === 2 ? 'slide' : null;
  if (!tip || progress.tipsSeen.includes(tip)) return;
  platform.analytics.logEvent('tutorial_step', { step: tip });
  showModal('tip', {
    title: t('app.title'),
    body: t(tip === 'tap' ? 'tutorial.tap' : 'tutorial.slide'),
    actions: [
      {
        label: t('tutorial.ok'),
        kind: 'primary',
        onClick: () => {
          hideModal();
          void updateProgress({ tipsSeen: [...progress.tipsSeen, tip] });
        },
      },
    ],
  });
}

async function updateProgress(change: Partial<PrototypeProgress>): Promise<void> {
  progress = { ...progress, ...change };
  await saveProgress(platform.storage, progress);
}

const HAPTICS: Partial<Record<FeedbackEvent, () => Promise<void>>> = {
  select: () => platform.haptics.selection(),
  match: () => platform.haptics.impact('medium'),
  invalid: () => platform.haptics.impact('light'),
  bounce: () => platform.haptics.impact('light'),
  win: () => platform.haptics.notification('success'),
};

function feedback(event: FeedbackEvent): void {
  sfx.play(event);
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
    __mahjong: { game, platform, locale, startLevel, session: () => session },
  });
}
