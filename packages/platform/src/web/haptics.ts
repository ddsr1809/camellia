import { unavailableHaptics } from '../unavailable';
import type { HapticsService, ImpactStyle, NotificationFeedback } from '../types';

const IMPACT_MS: Record<ImpactStyle, number> = { light: 10, medium: 20, heavy: 35 };
const NOTIFICATION_PATTERN: Record<NotificationFeedback, number[]> = {
  success: [15, 60, 15],
  warning: [25, 80, 25],
  error: [40, 60, 40, 60, 40],
};

/** `navigator.vibrate` (Android Chrome). Safari no lo soporta: en ese caso no hace nada. */
export function createWebHaptics(): HapticsService {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return unavailableHaptics;
  }
  const vibrate = (pattern: number | number[]): Promise<void> => {
    navigator.vibrate(pattern);
    return Promise.resolve();
  };
  return {
    available: true,
    impact: (style) => vibrate(IMPACT_MS[style]),
    notification: (type) => vibrate(NOTIFICATION_PATTERN[type]),
    selection: () => vibrate(5),
  };
}
