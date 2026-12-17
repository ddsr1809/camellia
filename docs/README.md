# Documentación

| Documento | Contenido | Estado |
|---|---|---|
| [`gdd.md`](gdd.md) | Documento de diseño del juego: reglas, modos, puntuación, combos, dificultad, economía, metajuego | Borrador v0.1 |
| [`wireframes.md`](wireframes.md) | Mapa de pantallas, flujos clave y wireframes de baja fidelidad | Borrador v0.1 |
| [`style-guide.md`](style-guide.md) | Dirección de arte, paleta con contraste verificado, tipografía, fichas, movimiento | v0.1 inicial |
| [`naming.md`](naming.md) | Candidatos de nombre, búsqueda preliminar y lista de comprobación | Propuesta |
| [`kpis.md`](kpis.md) | KPIs, objetivos iniciales y eventos de analítica | v0.1 |
| [`research/original-analysis.md`](research/original-analysis.md) | Lo que se sabe del juego de referencia + protocolo para la sesión de juego | Pendiente de la sesión |
| [`style/palette.json`](style/palette.json) | Colores y pares de contraste (fuente única) | v1 |
| [`style/sketches/`](style/sketches/) | Bocetos SVG: paleta, anatomía de ficha, primeras caras, logo provisional | v0.1 |
| [`playtest-fase3.md`](playtest-fase3.md) | Protocolo y hoja de resultados de la prueba con usuarios del prototipo | Fase 3 |
| [`android-release.md`](android-release.md) | Clave de subida, secretos del CI, versiones y AAB para Google Play | Fase 8 |
| [`adr/`](adr/) | Decisiones técnicas (stack, monorepo, plataforma, assets, núcleo, prototipo… integración Android) | 0001–0011 |
| [`ASSET_LICENSES.md`](ASSET_LICENSES.md) | Registro obligatorio de licencias de assets | Al día (Fase 8) |

Comprobar el contraste de la paleta: `node tools/check-contrast.mjs`.

## Fase 0 — Investigación y diseño: estado

- [x] Análisis de la ficha pública del original y de sus reseñas visibles
- [ ] **Sesión de juego del original** (Relajado, Normal, Experto, reto diario) con video → completar `research/original-analysis.md` §2
- [x] GDD v0.1 (con puntos **[VALIDAR]** que dependen de la sesión)
- [x] Mapa de pantallas, flujos y wireframes
- [x] Propuesta de nombre propio + búsqueda preliminar
- [ ] **Decidir el nombre** y completar la lista de comprobación (`naming.md` §4)
- [x] KPIs y eventos de analítica
- [x] Guía de estilo inicial, paleta verificada, bocetos de ficha y de logo
- [ ] Reunir el moodboard (`style-guide.md` §7)
- [ ] **Decidir** arte en casa / encargo / mixto (`style-guide.md` §9)
- [ ] Revisar y cerrar las decisiones abiertas del GDD (§15)

Cuando todo esté marcado: merge `development` → `main` con la etiqueta `v0.0.1-fase0`.

## Fase 1 — Base técnica: estado

- [x] Monorepo pnpm con TypeScript estricto, ESLint, Prettier, Vitest y Vite
- [x] `apps/client` con Phaser 4, escena vacía y capa de interfaz HTML (es, en, pt-BR)
- [x] `packages/platform` con interfaces e implementaciones `web` y `mock`
- [x] CI en GitHub Actions y `docs/adr/` (ADR 0001–0004)
- [x] Git LFS, estructura de `art-source/`, `ASSET_LICENSES.md` y scripts `assets:build` / `assets:check`
- [ ] Comprobar que el CI pasa en GitHub tras el primer push a `development`

Cuando esté todo marcado: merge `development` → `main` con la etiqueta `v0.1.0-fase1`.

## Fase 3 — Prototipo jugable (greybox): estado

- [x] Escena de juego con fichas de prueba dibujadas por código (42 tipos, forma distinta por familia)
- [x] Tocar para seleccionar, arrastrar con vista previa, ajuste a la cuadrícula y rebote
- [x] Alternativa por toques al arrastre (ficha → hueco en su fila o columna, GDD D6)
- [x] Escalado responsivo (16:9–21:9, tablets 4:3, horizontal) con canvas nítido y áreas seguras
- [x] Animaciones básicas con tweens (reparto, selección, deslizar, par, sacudida, rebote)
- [x] HUD mínimo (pausa, nivel, fichas restantes, tiempo) y ventanas de victoria, bloqueo y pausa
- [x] Sonidos placeholder sintetizados y vibración (web)
- [x] Proyecto Android con Capacitor 8 y `pnpm android:apk` (+ job del CI bajo demanda)
- [ ] Generar el APK y probarlo en un teléfono real
- [ ] **Prueba con 3–5 personas** ([`playtest-fase3.md`](playtest-fase3.md)) y ajustar tamaños de ficha y tablero
- [ ] Cerrar la decisión D6 del GDD y confirmar el `applicationId` provisional (antes de la Fase 8)

Cuando esté todo marcado: merge `development` → `main` con la etiqueta `v0.3.0-fase3` (hito M1).

## Fase 8 — Integración nativa Android: estado

- [x] Capacitor Android con target API 36 (compileSdk 36, minSdk 24)
- [x] `@mahjong/platform/capacitor`: Preferences (con migración del `localStorage` de los APK anteriores), Haptics, App (pausa, reanudación y "atrás"), Local Notifications (canal propio, aviso inexacto), Share, Splash Screen, Screen Orientation y SystemBars
- [x] Pantalla de borde a borde con áreas seguras (`--safe-area-inset-*`) e iconos de las barras según el fondo
- [x] Pausar y guardar al ir a segundo plano; "atrás" en el menú deja la app en segundo plano
- [x] Splash de Android 12+ que se quita al ver la primera pantalla
- [x] Firma con la clave de subida (Play App Signing) desde secretos o `keystore.properties`, nunca en Git
- [x] AAB firmado en el CI con cada etiqueta `v*` y versión calculada desde la etiqueta
- [x] Logo final, icono adaptativo (frente, fondo y monocromo), iconos de Android 7, splash e icono de notificación con `pnpm icons`
- [ ] Crear la clave de subida y los 4 secretos del repositorio ([`android-release.md`](android-release.md))
- [ ] Confirmar el `applicationId` `com.ddsr1809.camelliatiles` (no se puede cambiar tras la primera subida a Play)
- [ ] Instalar el APK en teléfonos reales: splash, borde a borde, "atrás", aviso diario, iconos temáticos y migración del guardado

Cuando esté todo marcado: merge `development` → `main` con la etiqueta `v0.8.0-fase8` (genera el
primer AAB firmado).
