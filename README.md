# Camellia Tiles (nombre provisional)

Puzzle relajante de emparejar fichas tipo mahjong, con fichas grandes y texto legible, reto diario
y eventos de temporada. Primero para Android, después iOS, luego en línea y otras plataformas.

## Requisitos

- **Node.js 22** (ver `.nvmrc`) y **pnpm 10** (`corepack enable` activa la versión fijada en
  `package.json`).
- **Git LFS** para el arte y el audio: `git lfs install` una vez por máquina.
- Opcional, solo para exportar assets: **ffmpeg** (audio).
- Opcional, solo para Android: **JDK 21** y el **SDK de Android** (lo instala Android Studio;
  `ANDROID_HOME` o `apps/client/android/local.properties` con `sdk.dir=…`).

## Empezar

```bash
git checkout development
pnpm install
pnpm dev          # abre el juego en http://localhost:5173 (también accesible desde el teléfono en la misma red)
```

## Android

```bash
pnpm android:apk    # APK de depuración: build web + cap sync + gradlew assembleDebug
adb install -r apps/client/android/app/build/outputs/apk/debug/app-debug.apk
pnpm android:open   # abre el proyecto en Android Studio
pnpm android:aab    # AAB de release para Google Play (firmado si hay clave de subida)
```

Sin SDK local: GitHub → Actions → **CI** → «Run workflow» en `development` con **debug** genera el
artefacto `camellia-tiles-debug-apk`. Cada etiqueta `v*` genera el AAB firmado; la clave, los
secretos y las versiones se explican en [`docs/android-release.md`](docs/android-release.md).

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidor de desarrollo del cliente (Vite) |
| `pnpm build` / `pnpm preview` | Build web de producción en `apps/client/dist` y vista previa |
| `pnpm android:apk` / `pnpm android:open` | APK de depuración / abrir en Android Studio |
| `pnpm android:aab` | AAB de release para Google Play (`docs/android-release.md`) |
| `pnpm icons` / `pnpm icons:check` | Genera el icono, el splash y el icono de notificación de Android desde el logo / comprueba que están |
| `pnpm typecheck` | TypeScript estricto en todos los paquetes |
| `pnpm lint` / `pnpm lint:fix` | ESLint |
| `pnpm format` / `pnpm format:check` | Prettier |
| `pnpm test` / `pnpm test:watch` | Pruebas con Vitest |
| `pnpm assets:build` | Exporta `art-source/` → `apps/client/public/assets/` |
| `pnpm assets:check` | Valida nombres, tamaños, presupuesto y licencias de los assets |
| `pnpm contrast` | Comprueba el contraste WCAG de la paleta |
| `pnpm art:tiles` / `pnpm art:check` | Genera las 84 caras de las fichas (SVG) / comprueba que están al día |
| `pnpm size` | Tamaño de la build web frente al presupuesto de descarga (tras `pnpm build`) |
| `pnpm levels:validate` | Genera y resuelve 10 000 tableros al azar repartidos por bandas de dificultad |
| `pnpm levels:curve` | Genera y resuelve los 1000 niveles de cada modo (la progresión real) |
| `pnpm check` | Todo lo anterior (menos el build), como el CI |

## Estructura

```
packages/
  core/       Reglas, tablero, solver, generador, RNG, puntuación (sin dependencias)
  content/    Textos i18n (es, en, pt-BR) y, más adelante, niveles, eventos y temas
  protocol/   Tipos cliente-servidor (Etapa D)
  platform/   Interfaces de plataforma + implementaciones web, Capacitor (Android/iOS) y mock
apps/
  client/     Juego: Phaser 4 (tablero) + capa de interfaz HTML; android/ (Capacitor)
art-source/   Fuentes de arte y audio (Git LFS)
tools/        Scripts: assets, caras de fichas, iconos de Android, versión, contraste, tamaño y niveles
docs/         GDD, guía de estilo, wireframes, KPIs, ADR, licencias de assets
```

## Flujo de trabajo

- Solo hay dos ramas: **`development`** (todo el trabajo) y **`main`** (lo publicado). Al cerrar
  una fase: merge `development` → `main` y etiqueta.
- Commits convencionales (`feat:`, `fix:`, `chore:`, `docs:`, `art:`…).
- El CI (GitHub Actions) ejecuta formato, lint, tipos, pruebas, validación de niveles, assets,
  iconos, contraste y build web en cada push a `development` y `main`; en las etiquetas `v*`
  genera además el AAB firmado.
- Decisiones técnicas en [`docs/adr/`](docs/adr/); el resto de la documentación en
  [`docs/README.md`](docs/README.md).
