import { Share } from '@capacitor/share';
import type { ShareService } from '../types';

/** Hoja de compartir del sistema (`@capacitor/share`). */
export function createCapacitorShare(): ShareService {
  return {
    available: true,
    async share(content) {
      try {
        const { title, text, url } = content;
        await Share.share({
          ...(title === undefined ? {} : { title, dialogTitle: title }),
          ...(text === undefined ? {} : { text }),
          ...(url === undefined ? {} : { url }),
        });
        return { status: 'shared' };
      } catch (error) {
        // Android rechaza con "Share canceled" si el jugador cierra la hoja sin elegir.
        const message = error instanceof Error ? error.message : String(error);
        return { status: /cancel/i.test(message) ? 'cancelled' : 'unavailable' };
      }
    },
  };
}
