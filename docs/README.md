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
| [`adr/`](adr/) | Decisiones técnicas (stack, monorepo, plataforma, assets, núcleo, prototipo) | 0001–0006 |
| [`ASSET_LICENSES.md`](ASSET_LICENSES.md) | Registro obligatorio de licencias de assets | Plantilla de Android (Fase 3) |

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
