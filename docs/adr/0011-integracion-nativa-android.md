# ADR-0011: Integración nativa Android

- **Estado:** Aceptada
- **Fecha:** 2026-12-17
- **Decide:** ddsr1809

## Contexto
La Fase 8 convierte el APK de depuración de la Fase 3 en una app lista para Google Play:
target API 36 (obligatorio para apps nuevas y actualizaciones desde el 31 ago 2026), guardado
nativo, vibración, ciclo de vida y botón atrás, splash de Android 12+, notificaciones locales,
compartir, orientación, pantalla de borde a borde, firma con Play App Signing, AAB en el CI y el
logo e iconos finales. Restricciones:

- El juego nunca llama a Capacitor directamente (ADR-0003): todo pasa por `@mahjong/platform`.
- Los jugadores de los APK de las fases 3–7 tienen su progreso en el `localStorage` del WebView:
  no se puede perder.
- Nada secreto en Git (keystore, contraseñas).
- Capacitor 9 salió el 30 nov 2026, pero la rama 8 sigue recibiendo versiones (8.7.1, 11 dic).

## Decisión

### Capacitor 8 y plugins oficiales
Se queda en **Capacitor 8.7** (un cambio de versión mayor no aporta nada a esta fase; se revisa
antes de la Fase 13). Plugins oficiales de la rama 8: `app`, `haptics`, `preferences`,
`local-notifications`, `share`, `splash-screen` y `screen-orientation`. `SystemBars` viene con
`@capacitor/core`. Los plugins se declaran en `@mahjong/platform` (los importa) **y** en
`@mahjong/client` (`cap sync` solo busca plugins nativos en las dependencias de la app).
`Filesystem` no hace falta todavía: no hay exportación de copias de seguridad.

### `@mahjong/platform/capacitor`
`createCapacitorPlatform()` y `isNativeApp()`; `main.ts` elige Capacitor dentro de la app y la web
en el navegador.

- **Guardado:** `Preferences` (grupo `CamelliaTiles`, `SharedPreferences` en Android). Al primer
  arranque copia las claves `mahjong:*` del `localStorage` del WebView sin pisar nada y deja una
  marca interna (`__migrated_from_webview__`, invisible para el juego); el original se conserva
  como respaldo. Si el plugin falla, se usa `localStorage`.
- **Copia de seguridad de Android:** `backup_rules.xml` y `data_extraction_rules.xml` incluyen solo
  `shared_prefs`: el progreso vuelve al reinstalar o al cambiar de teléfono.
- **Vibración:** efectos del sistema (`impact`, `notification`, `selection`); los fallos se ignoran.
- **Ciclo de vida:** eventos `pause`/`resume` de la actividad. El botón o gesto "atrás" pregunta a
  los manejadores del juego (del más reciente al más antiguo); si ninguno lo consume (menú
  principal), la app **pasa a segundo plano** con `minimizeApp`, como Android 12+, sin cerrarse ni
  pedir confirmación.
- **Notificaciones:** canal propio "Reto diario" traducido (`DailyNotification.channel`, nuevo en la
  interfaz). El recordatorio es una alarma **inexacta** (`isExactNotification: false`) y el permiso
  `SCHEDULE_EXACT_ALARM` que declara el plugin se quita del manifiesto: ni declaración en Play ni
  pantalla de "Alarmas y recordatorios". Icono pequeño `ic_stat_camellia` en color jade.
- **Compartir:** hoja del sistema; cerrarla sin elegir devuelve `cancelled`.
- **Contenedor (`app`, servicio nuevo `AppShellService`):** `ready()` oculta el splash (y bloquea
  la orientación vertical en teléfonos, lado menor < 600 dp; en tablets se deja libre: Android 16
  ignora el bloqueo en pantallas grandes y el tablero ya se adapta en horizontal).
  `setSystemBars('light' | 'dark')` elige iconos oscuros sobre los menús (papel) y claros sobre el
  tablero (fondos de tema oscuros). En la web y el mock no hace nada.
- Anuncios, compras y analítica real siguen sin implementar en nativo (Fase 9); la analítica usa la
  de la web (consola en desarrollo).

### Proyecto Android
- **Target y compileSdk 36**, minSdk 24 (los de Capacitor 8).
- **Borde a borde:** `SystemBars` con `insetsHandling: "css"` inyecta `--safe-area-inset-*`, que la
  interfaz ya usaba desde la Fase 3; `viewport-fit=cover` en `index.html`.
- **Splash de Android 12+:** tema `Theme.SplashScreen` con `windowSplashScreenBackground` (color del
  tapete) y `windowSplashScreenAnimatedIcon` (símbolo del logo), también en Android 7–11 con la
  biblioteca de compatibilidad. `launchAutoHide: false`: el juego lo quita cuando ya se ve la
  primera pantalla (y, como red de seguridad, a los 8 s).
- **Atrás predictivo:** `enableOnBackInvokedCallback="true"` (por defecto con target 36);
  `@capacitor/app` usa `OnBackPressedDispatcher`.
- **Firma:** Play App Signing. El AAB se firma con una **clave de subida** que se lee de variables
  de entorno (CI) o de `android/keystore.properties` (local, ignorado por Git). Sin clave, la build
  de release sale sin firmar y Gradle avisa.
- **Versión:** `tools/android/version.mjs` la calcula desde la etiqueta:
  `versionName` = etiqueta sin "v"; `versionCode` = MAJOR·1 000 000 + MINOR·10 000 + PATCH·100 + N
  (N = número de subida de la misma versión, 0–99).
- **R8 desactivado** (`minifyEnabled false`): el código nativo es Capacitor y sus plugins; el
  tamaño lo pone el contenido web.

### CI
Nuevo job `android-release`: en cada etiqueta `v*` (o «Run workflow» con `release`) instala,
calcula la versión, decodifica la clave de subida de los secretos, genera el AAB con
`pnpm android:aab`, comprueba la firma con `jarsigner` y lo publica como artefacto. El job de APK
de depuración pasa a elegirse con la opción `debug` del «Run workflow». El check añade
`pnpm icons:check`.

### Logo e iconos
Logo final en `art-source/brand/`: símbolo (ficha marfil con camelia roja y dos hojas de té),
versión de una tinta y logos horizontal y vertical, claros y oscuros, con el texto convertido a
trazos. `pnpm icons` genera desde el símbolo el icono adaptativo (frente PNG, fondo vectorial con
degradado jade y capa monocroma para los iconos temáticos de Android 13+), los iconos de Android 7,
el icono del splash y el de las notificaciones; `pnpm icons:check` lo comprueba en el CI. Se
generan con `sharp` (ya era dependencia) en lugar de `@capacitor/assets`, para no añadir otra
herramienta y controlar las zonas seguras.

## Alternativas consideradas
- **Capacitor 9:** salió hace dos semanas; migrar ahora mezcla un cambio de versión mayor con la
  integración nativa. Se revisa antes de iOS (Fase 13).
- **Seguir con `localStorage`:** funciona en Android, pero no entra en la copia de seguridad
  selectiva y iOS puede borrarlo bajo presión de espacio.
- **Confirmar la salida en el menú** ("¿Salir del juego?"): Android desaconseja interceptar "atrás"
  en la pantalla raíz; pasar a segundo plano no pierde nada y es lo que hace el sistema.
- **Alarmas exactas** para el recordatorio: exigen permiso especial y declaración en Play para un
  aviso que puede llegar unos minutos tarde sin problema.
- **`@capacitor/assets`** para los iconos: genera desde un PNG cuadrado sin capa monocroma ni
  control fino de las zonas seguras; `sharp` ya estaba en el repositorio.
- **`versionCode` = número de ejecución del CI:** no se puede reproducir y cambia al reorganizar
  los workflows; el derivado de SemVer es estable.

## Consecuencias
- El juego funciona igual en el navegador; dentro de la app usa los servicios nativos sin cambios
  en la lógica (solo la elección de plataforma, el canal del aviso, `ready()` y el color de las
  barras).
- El progreso de los testers de los APK anteriores se conserva al instalar el nuevo encima.
- Hay que crear la clave de subida y los 4 secretos del repositorio antes de la primera etiqueta
  (`docs/android-release.md`). Perder la clave de subida no es grave con Play App Signing (se pide
  un restablecimiento), pero filtrarla sí: nunca en Git ni en mensajes.
- Pendiente de comprobar en teléfonos reales (Fase 10): splash, borde a borde con y sin barra de
  gestos, botón atrás, aviso diario tras reiniciar el teléfono, iconos temáticos y migración del
  guardado.
