# ADR-0003: Capa de plataforma

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
El juego saldrá en Android, iOS, web, portales web y escritorio, con SDKs distintos para guardar,
anuncios, compras, analítica, cuentas, rankings, vibración, notificaciones y compartir. Si el
juego llama a esos SDKs directamente, cada plataforma nueva obliga a tocar el juego.

## Decisión
`@mahjong/platform` define una interfaz `Platform` con estos servicios:
`storage`, `ads`, `iap`, `analytics`, `auth`, `leaderboards`, `haptics`, `notifications`, `share`
y `lifecycle` (este último añadido al plan: pausa/reanudación y botón atrás, necesarios para
guardar en `pause` en la Fase 8).

- Cada servicio expone `available`. Si no está disponible, **no lanza**: devuelve
  `status: 'unavailable'` o no hace nada. Los errores esperables también van en el resultado
  (`status: 'error'`), no como excepciones.
- Implementaciones de la Fase 1: **`web`** (localStorage con respaldo en memoria,
  `navigator.vibrate`, Web Share con respaldo al portapapeles, `visibilitychange`/`pagehide`) y
  **`mock`** (en memoria, registra cada llamada y permite fijar resultados para las pruebas).
- Después: `android`/`ios` con Capacitor (Fases 8, 9 y 13), `desktop` y portales (Etapa E).
- Los nombres de eventos de analítica son un tipo cerrado que sigue `docs/kpis.md` §3.
- **Regla de oro de los anuncios**: el juego guarda el estado antes de `showRewarded` y
  `showInterstitial` (documentado en la interfaz).

## Alternativas consideradas
- Llamar a los plugins de Capacitor directamente: más rápido al principio, pero acopla el juego a
  Capacitor y complica la web, el escritorio y las pruebas.
- Inyección de dependencias con un contenedor: innecesaria; basta con crear la plataforma en el
  arranque y pasarla.

## Consecuencias
- Añadir una plataforma = escribir adaptadores, sin tocar el juego.
- Las pruebas del juego usan `createMockPlatform()` y pueden comprobar, por ejemplo, que se guardó
  antes de mostrar un anuncio.
- Las interfaces se ajustarán cuando se integren los SDKs reales; los cambios se registran aquí o
  en un ADR nuevo.
