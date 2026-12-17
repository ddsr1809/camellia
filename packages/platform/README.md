# @mahjong/platform

Capa de plataforma (ver `docs/adr/0003-capa-de-plataforma.md`). El juego solo conoce las
interfaces de `src/types.ts`; cada plataforma aporta su implementación:

| Entrada | Implementación | Estado |
|---|---|---|
| `@mahjong/platform/web` | Navegador: `localStorage`, `navigator.vibrate`, `navigator.share`, `visibilitychange` | Fase 1 |
| `@mahjong/platform/mock` | En memoria, registra todas las llamadas y permite fijar resultados (pruebas y desarrollo) | Fase 1 |
| `@mahjong/platform/capacitor` | Android (e iOS en la Fase 13): Preferences con migración desde `localStorage`, Haptics, App (pausa y "atrás"), Local Notifications, Share, Splash Screen, Screen Orientation y SystemBars | Fase 8 |
| Anuncios, compras y analítica nativos | AdMob, Play Billing, Firebase | Fase 9 |
| `desktop`, portales web | Tauri/Electron, SDKs de portales | Etapa E |

Servicios: `storage`, `ads`, `iap`, `analytics`, `auth`, `leaderboards`, `haptics`,
`notifications`, `share`, `lifecycle` y `app` (splash nativo, orientación y color de las barras del
sistema; Fase 8).

Reglas:

- Ningún método lanza excepciones por "no soportado": cada servicio tiene `available` y los
  métodos devuelven resultados con `status` (`'unavailable'`, `'error'`…).
- Las importaciones de plugins nativos (`@capacitor/*`, etc.) solo están permitidas aquí (ESLint).
  Cada plugin nativo también se declara en `apps/client/package.json`: `cap sync` solo instala en
  Android los plugins que son dependencias de la app.
- **Regla de oro de los anuncios**: el juego guarda el estado **antes** de llamar a
  `ads.showRewarded` o `ads.showInterstitial`.
