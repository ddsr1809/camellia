import { LocalNotifications, type PermissionStatus } from '@capacitor/local-notifications';
import type { NotificationPermission, NotificationsService } from '../types';

function toPermission(status: PermissionStatus): NotificationPermission {
  switch (status.display) {
    case 'granted':
      return 'granted';
    case 'denied':
      return 'denied';
    default:
      return 'prompt';
  }
}

/**
 * Notificaciones locales (`@capacitor/local-notifications`). El recordatorio diario es **inexacto**
 * (`isExactNotification: false`): no hace falta el permiso de alarmas exactas, que la app no pide
 * (se quita del manifiesto). El icono pequeño y su color se configuran en `capacitor.config.json`.
 */
export function createCapacitorNotifications(): NotificationsService {
  return {
    available: true,
    async checkPermission() {
      try {
        return toPermission(await LocalNotifications.checkPermissions());
      } catch {
        return 'unavailable';
      }
    },
    async requestPermission() {
      try {
        return toPermission(await LocalNotifications.requestPermissions());
      } catch {
        return 'unavailable';
      }
    },
    async scheduleDaily(notification) {
      try {
        const permission = toPermission(await LocalNotifications.checkPermissions());
        if (permission !== 'granted') return { status: 'denied' };
        const { channel } = notification;
        if (channel) {
          // Crear un canal que ya existe solo actualiza su nombre y descripción (cambio de idioma).
          await LocalNotifications.createChannel({
            id: channel.id,
            name: channel.name,
            ...(channel.description === undefined ? {} : { description: channel.description }),
            importance: 3,
            vibration: true,
          });
        }
        // Volver a programar con el mismo id reemplaza el aviso (p. ej. al cambiar de idioma).
        await LocalNotifications.cancel({ notifications: [{ id: notification.id }] });
        await LocalNotifications.schedule({
          notifications: [
            {
              id: notification.id,
              title: notification.title,
              body: notification.body,
              ...(channel ? { channelId: channel.id } : {}),
              autoCancel: true,
              isExactNotification: false,
              schedule: {
                on: { hour: notification.hour, minute: notification.minute },
                allowWhileIdle: true,
              },
            },
          ],
        });
        return { status: 'scheduled' };
      } catch (error) {
        console.warn('[platform/capacitor] no se pudo programar la notificación', error);
        return { status: 'unavailable' };
      }
    },
    async cancel(id) {
      try {
        await LocalNotifications.cancel({ notifications: [{ id }] });
      } catch (error) {
        console.warn('[platform/capacitor] no se pudo cancelar la notificación', error);
      }
    },
    async cancelAll() {
      try {
        const { notifications } = await LocalNotifications.getPending();
        if (notifications.length > 0) {
          await LocalNotifications.cancel({
            notifications: notifications.map(({ id }) => ({ id })),
          });
        }
      } catch (error) {
        console.warn('[platform/capacitor] no se pudieron cancelar las notificaciones', error);
      }
    },
  };
}
