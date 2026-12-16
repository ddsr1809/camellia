import type { ShareContent, ShareResult, ShareService } from '../types';

/** Web Share API con respaldo al portapapeles. */
export function createWebShare(): ShareService {
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const canCopy = typeof navigator !== 'undefined' && !!navigator.clipboard;

  return {
    available: canShare || canCopy,
    async share(content: ShareContent): Promise<ShareResult> {
      if (canShare) {
        try {
          await navigator.share(content);
          return { status: 'shared' };
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            return { status: 'cancelled' };
          }
          // Otros errores (permisos, contenido no soportado): se intenta copiar.
        }
      }
      if (canCopy) {
        const text = [content.title, content.text, content.url].filter(Boolean).join('\n');
        try {
          await navigator.clipboard.writeText(text);
          return { status: 'copied' };
        } catch {
          return { status: 'unavailable' };
        }
      }
      return { status: 'unavailable' };
    },
  };
}
