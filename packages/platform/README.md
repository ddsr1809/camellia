# @mahjong/platform

Capa de plataforma (ver `docs/adr/0003-capa-de-plataforma.md`). El juego solo conoce las
interfaces de `src/types.ts`; cada plataforma aporta su implementación:

| Entrada | Implementación | Estado |
|---|---|---|
| `@mahjong/platform/web` | Navegador: `localStorage`, `navigator.vibrate`, `navigator.share`, `visibilitychange` | Fase 1 |
| `@mahjong/platform/mock` | En memoria, registra todas las llamadas y permite fijar resultados (pruebas y desarrollo) | Fase 1 |
| `android` / `ios` | Capacitor (Preferences, Haptics, AdMob, Billing…) | Fases 8, 9 y 13 |
| `desktop`, portales web | Tauri/Electron, SDKs de portales | Etapa E |

Servicios: `storage`, `ads`, `iap`, `analytics`, `auth`, `leaderboards`, `haptics`,
`notifications`, `share` y `lifecycle`.

Reglas:

- Ningún método lanza excepciones por "no soportado": cada servicio tiene `available` y los
  métodos devuelven resultados con `status` (`'unavailable'`, `'error'`…).
- Las importaciones de plugins nativos (`@capacitor/*`, etc.) solo están permitidas aquí (ESLint).
- **Regla de oro de los anuncios**: el juego guarda el estado **antes** de llamar a
  `ads.showRewarded` o `ads.showInterstitial`.
