import './ui/ui.css';

import { createTranslator, resolveLocale } from '@mahjong/content';
import { CORE_RULES_VERSION } from '@mahjong/core';
import { createWebPlatform } from '@mahjong/platform/web';
import { AUTO, Game, Scale } from 'phaser';
import { BootScene } from './scenes/BootScene';
import { applyThemeVariables, colors } from './theme';
import { createOverlay } from './ui/overlay';

function requireElement(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Falta el elemento #${id} en index.html`);
  return el;
}

const locale = resolveLocale(navigator.languages);
const t = createTranslator(locale);
document.documentElement.lang = locale;
document.title = t('app.title');
applyThemeVariables(document.documentElement);

// Fase 8: aquí se elegirá la plataforma (Capacitor en Android/iOS, web en el navegador).
const platform = createWebPlatform({ debugAnalytics: import.meta.env.DEV });

const overlay = createOverlay(requireElement('ui'), t);
overlay.setStatus(t('boot.loading'));

const game = new Game({
  type: AUTO,
  parent: requireElement('game'),
  backgroundColor: colors.table,
  scale: {
    // El tamaño lógico del tablero y el escalado responsivo se definen en la Fase 3.
    mode: Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  scene: [
    new BootScene({
      onReady: (renderer) => {
        overlay.setStatus(t('boot.ready'));
        overlay.setDetail(`${t('boot.phase')} ${t('boot.platform', { platform: platform.id })}`);
        platform.analytics.logEvent('app_open', { renderer, rules: CORE_RULES_VERSION });
      },
    }),
  ],
});

if (import.meta.env.DEV) {
  // Acceso rápido desde la consola del navegador durante el desarrollo.
  Object.assign(window, { __mahjong: { game, platform, locale } });
}
