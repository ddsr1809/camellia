# ADR-0006: Prototipo jugable (greybox): render, entrada y Android de depuración

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
La Fase 3 tiene que dejar el juego jugable de principio a fin en el navegador y en Android (APK de
depuración), con fichas de prueba, para medir con 3–5 personas del público objetivo si se entiende
y se disfruta. Había que decidir cómo dibujar nítido en pantallas de alta densidad con Phaser 4,
cómo convivir con la capa HTML, qué hacer con el arte mientras no existe, si la alternativa por
toques al arrastre (GDD D6) es viable y cómo llegar a un APK sin adelantar la Fase 8.

## Decisión

### Render y escalado
- **Canvas en píxeles físicos.** Phaser 4 no tiene `resolution`: el juego usa `Scale.NONE` con
  tamaño `CSS × devicePixelRatio` (máximo 3) y `zoom = 1 / dpr`. La escena trabaja en píxeles
  físicos; las medidas de diseño en dp se multiplican por `dpr`.
- **El HTML decide dónde va el tablero.** El HUD (arriba) y la barra inferior son HTML con
  `padding` de áreas seguras; el hueco entre ambos (`.hud-board`) se mide con
  `getBoundingClientRect` y un `ResizeObserver`. `computeBoardLayout` encaja ahí la cuadrícula con
  la ficha 4:5 más grande posible (tope 120 dp para tablets). Así funciona igual de 16:9 a 21:9,
  en tablets 4:3 y en horizontal, y la escala de texto del sistema nunca tapa el tablero.
- **Áreas seguras en Android:** Capacitor 8 dibuja de borde a borde e inyecta
  `--safe-area-inset-*`; el CSS las prefiere y cae en `env(safe-area-inset-*)` en el resto.

### Fichas y sonido placeholder
- Las fichas se **dibujan por código** (canvas 2D) al tamaño exacto en pantalla, una textura por
  tipo y una por brillo (selección jade, pareja/pista ámbar). Cada familia tiene una forma distinta
  (palos con número grande y marca de familia, vientos con flecha, dragones con figura, flores y
  estaciones con 4–7 pétalos o puntas) para no depender del color.
- El **orden de los 42 tipos** queda fijado en `@mahjong/content` (`CLASSIC_TILES`, con su nombre
  de asset `tile_*`) junto con los pares confusos (`CONFUSABLE_PAIRS`) y el pool de los primeros 50
  niveles sin ellos (`EARLY_KIND_POOL`).
- Los **sonidos** se sintetizan con Web Audio al estilo de jsfxr (pentatónica, sin archivos).
- Ninguno necesita licencia ni pasa por `assets:build`; en la Fase 7 se sustituyen por los atlas
  y los `sfx_*` con la misma interfaz.

### Entrada
- **Tocar** y **arrastrar** siguen el GDD §3.3–3.4: la dirección se fija a los 8 dp, el bloque sigue
  al dedo, la pareja de la posición actual brilla, al soltar se ajusta a la cuadrícula y, si no hay
  par, rebota. Sin sitio, el bloque cede un poco (resistencia) y rebota.
- **Alternativa por toques (D6): sí.** Tocar una ficha y después una celda **vacía** de su fila o
  columna equivale a deslizarla hasta esa celda (mismo `SlideMove` del núcleo). No añade botones
  ni modos y es accesible para quien no puede arrastrar. Se valida en la prueba con usuarios.
- El estado de la partida vive en `GameSession` (sin Phaser ni DOM); la escena solo dibuja y anima.

### Android de depuración
- **Capacitor 8.7** (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`) y el proyecto nativo
  `apps/client/android/` (plantilla de Capacitor: compileSdk/targetSdk 36, minSdk 24, Java 21).
  Capacitor 9 pide Node 24 y el repositorio está en Node 22: la subida se decide en la Fase 8.
- `pnpm android:apk` (build web → `cap sync` → `gradlew assembleDebug`) y un job del CI bajo
  demanda que publica el APK como artefacto.
- **`applicationId` provisional: `com.ddsr1809.camelliatiles`.** Es inmutable una vez publicado:
  se confirma en la Fase 8, antes de subir nada a Google Play (`docs/naming.md`).
- Dentro del WebView se usa todavía la plataforma `web` (guardado en `localStorage`). Vibración
  nativa, botón atrás, pantalla de inicio e iconos propios son trabajo de la Fase 8.

## Alternativas consideradas
- **`Scale.RESIZE` a 1x:** más simple, pero borroso en teléfonos de 2–3x, justo donde se juzga si
  las fichas se leen bien.
- **Fichas con el set CC0 de Kenney:** habría que registrarlas, exportarlas y luego quitarlas; los
  placeholders por código no dejan rastro y ya prueban el tamaño real de ficha.
- **Texto de Phaser para el HUD:** descartado por ADR-0001 (nitidez, i18n, lectores de pantalla).
- **Alternativa D6 con flechas o botón "mover":** más UI en pantalla y otro modo que explicar.
- **Adelantar Capacitor 9 / plugins nativos:** fuera del alcance de la Fase 3.

## Consecuencias
- El tablero queda listo para el arte final: cambiar `placeholderTiles.ts` por los atlas no toca
  la escena ni las reglas.
- Si el nuevo tamaño de ficha baja de 44 dp, la consola lo avisa (para la prueba en teléfonos).
- El proyecto Android vive en Git; la carpeta `assets/public` y los plugins de Cordova se
  regeneran con `cap sync` y están ignorados.
- Los iconos y el splash de Android son los de la plantilla de Capacitor hasta la Fase 8.
