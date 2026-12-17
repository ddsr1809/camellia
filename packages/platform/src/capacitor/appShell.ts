import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { SplashScreen } from '@capacitor/splash-screen';
import type { AppShellService } from '../types';

export interface CapacitorAppShellOptions {
  /**
   * Bloquea la orientación vertical en teléfonos (lado menor < 600 dp). En tablets no se bloquea:
   * Android 16 ignora el bloqueo en pantallas grandes y el tablero se adapta en horizontal.
   */
  portraitOnPhones?: boolean;
  /** Duración del fundido al ocultar el splash (ms). */
  splashFadeOutMs?: number;
}

/** Lado menor de la pantalla en dp (en el WebView, 1 px CSS = 1 dp). */
const PHONE_MAX_DP = 600;

const quiet = (task: Promise<void>): Promise<void> =>
  task.catch((error: unknown) => console.warn('[platform/capacitor]', error));

/**
 * Splash nativo (API SplashScreen de Android 12+, `launchAutoHide: false` en
 * `capacitor.config.json`), orientación y color de los iconos de las barras del sistema
 * (`SystemBars`, incluido en Capacitor 8; la app se dibuja de borde a borde).
 */
export function createCapacitorAppShell({
  portraitOnPhones = true,
  splashFadeOutMs = 250,
}: CapacitorAppShellOptions = {}): AppShellService {
  let ready: Promise<void> | null = null;
  let barsBackground: string | null = null;

  return {
    available: true,
    ready() {
      ready ??= (async () => {
        const isPhone = Math.min(window.screen.width, window.screen.height) < PHONE_MAX_DP;
        if (portraitOnPhones && isPhone) {
          await quiet(ScreenOrientation.lock({ orientation: 'portrait' }));
        }
        await quiet(SplashScreen.hide({ fadeOutDuration: splashFadeOutMs }));
      })();
      return ready;
    },
    setSystemBars(background) {
      if (background === barsBackground) return Promise.resolve();
      barsBackground = background;
      // `Dark` = iconos claros para fondos oscuros; `Light` = iconos oscuros para fondos claros.
      const style = background === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light;
      return quiet(SystemBars.setStyle({ style }));
    },
  };
}
