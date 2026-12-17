import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import type { HapticsService, ImpactStyle as Impact, NotificationFeedback } from '../types';

const IMPACT: Record<Impact, ImpactStyle> = {
  light: ImpactStyle.Light,
  medium: ImpactStyle.Medium,
  heavy: ImpactStyle.Heavy,
};

const NOTIFICATION: Record<NotificationFeedback, NotificationType> = {
  success: NotificationType.Success,
  warning: NotificationType.Warning,
  error: NotificationType.Error,
};

/** La vibración nunca debe interrumpir el juego: los fallos se ignoran. */
const quiet = (task: Promise<void>): Promise<void> => task.catch(() => undefined);

/** Vibración nativa (`@capacitor/haptics`): efectos del sistema en lugar de pulsos fijos. */
export function createCapacitorHaptics(): HapticsService {
  return {
    available: true,
    impact: (style) => quiet(Haptics.impact({ style: IMPACT[style] })),
    notification: (type) => quiet(Haptics.notification({ type: NOTIFICATION[type] })),
    selection: () =>
      quiet(
        (async () => {
          await Haptics.selectionStart();
          await Haptics.selectionChanged();
          await Haptics.selectionEnd();
        })(),
      ),
  };
}
