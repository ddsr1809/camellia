# ADR-0007: Ayudas, combos, puntuación y estrellas

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
La Fase 4 añade pista, barajar, deshacer, combos, puntos y estrellas (GDD §3.6 y §5) para que
ninguna partida se quede atascada. Había que decidir dónde vive cada regla (núcleo o cliente), cómo
se reproducen las partidas con ayudas, qué hacer con los modos antes de que exista su menú (Fase 5)
y cómo producir los assets de la fase sin adelantar el arte final (Fase 7).

## Decisión

### Reglas en `@mahjong/core`
- **Modos** (`modes.ts`): `MODE_RULES` reúne por modo las pistas y barajadas incluidas (`null` =
  ilimitadas), el barajado automático, deshacer, la ventana del combo, el bono de tiempo, el reloj
  visible, el factor de tiempo límite y la regla de estrellas. Valores del GDD [AJUSTAR]:

  | | Relajado | Normal | Experto |
  |---|---|---|---|
  | Pistas | ilimitadas | 3 | 1 |
  | Barajar | automático + ilimitado | 1 | 0 |
  | Deshacer | sí | no | no |
  | Ventana de combo | 4 s | 4 s | 3 s |
  | Estrellas | por ayudas | por tiempo | por tiempo restante |

- **Puntuación** (`scoring.ts`), funciones puras con el tiempo como parámetro:
  100 por par × 1,2 si es deslizando × multiplicador de combo (x1 → x3); bono de 10 puntos por
  segundo por debajo del **tiempo objetivo** (3–6 s por par según la dificultad, en múltiplos de
  5 s); estrellas del GDD §5.3. El **tiempo límite de Experto** es 2 × el objetivo, así "≥ 50 % de
  tiempo restante" equivale a terminar en el objetivo.
- **Combo:** sube si el par llega dentro de la ventana desde el anterior y vuelve a 1 si no. El
  tiempo es el de partida (sin pausas), así una ventana abierta no se pierde al pausar.
- **Barajar** (`shuffle.ts`): reparte las mismas fichas (con su `id`) en las mismas celdas. Hasta
  24 intentos con semilla; acepta el primero que el solver resuelve (4 000 nodos por intento,
  12 000 en total para no congelar la pantalla) y, si no, el primero con algún par. Último recurso:
  pone dos fichas iguales seguidas en una fila o columna. En tableros `hard` a medio jugar la
  mediana es < 1 ms y el peor caso medido ~250 ms en escritorio; todos salieron resolubles.
- **Pista:** `findHint` con 20 000 nodos (desde el cliente). Pedirla otra vez sobre el mismo tablero
  devuelve la misma sin gastar otra.

### Partidas reproducibles con ayudas
- `GameAction = Move | shuffle | undo`. La barajada número *n* usa `shuffleSeed(semilla, n)`, así
  cliente y servidor barajan igual sin guardar el resultado. Deshacer vuelve al tablero de antes del
  último par (las barajadas no se deshacen) y el contador de barajadas no retrocede.
- `encodeActions` añade `x` (barajar) y `z` (deshacer) a los tokens de 5 caracteres de
  `encodeMoves`; un texto solo con movimientos es idéntico, así que `GameRecord` y
  `CORE_RULES_VERSION` no cambian. Cambiar el algoritmo de barajar sí obliga a subir la versión.
- La pista no cambia el tablero y no se graba. `replayActions` no valida los límites del modo: lo
  hará el servidor en la Etapa D.

### Cliente
- `GameSession` recibe el modo, aplica los límites, suma los puntos con el tiempo de partida, guarda
  instantáneas `{tablero, puntos}` para deshacer y calcula el resultado final.
- **Modo sin menú todavía:** por defecto Normal; `?mode=relaxed|normal|expert` en la URL para probar.
  La cuenta atrás de Experto y la ventana "¿Un poco más?" son de la Fase 5.
- **Relajado al bloquearse:** se baraja solo con un aviso breve (sin ventana). Normal/Experto:
  ventana de bloqueo con «Barajar (n gratis)» si quedan; si no, reiniciar u otro tablero (las
  ayudas extra con monedas o anuncio llegan en la Fase 9).
- **Estrellas de Relajado:** cuentan las pistas y las barajadas **manuales**; deshacer y las
  barajadas automáticas no cuentan (el GDD solo nombra pistas y barajar manual) [AJUSTAR].
- HUD (wireframe 2.3): puntos bajo el nivel, barra fina del combo con "Combo x2", y la barra
  inferior **deshacer · barajar · pista** con el contador en una insignia (deshacer solo en
  Relajado). «Reiniciar» pasa a la pausa. Victoria con estrellas que caen, puntos, bono, tiempo y
  mejor combo.

### Assets de la fase
- **Iconos y estrellas (propios, SVG)** en `art-source/ui/`: `ui_icon_pause`, `ui_icon_hint`,
  `ui_icon_shuffle`, `ui_icon_undo`, `ui_star_full`, `ui_star_empty`. El HUD los inserta en línea
  con `?raw` (toman el color del texto); son la fuente única y `assets:build` también los exporta.
- **Efectos y brillos dibujados por código** (`render/effects.ts`), blancos y teñidos con `setTint`,
  con la clave del asset definitivo: `tile_glow`, `tile_shadow`, `tile_highlight`, `fx_spark`,
  `fx_star_small`, `fx_ring`, `fx_burst`, `fx_rays` y `fx_hint_arrow`. Partículas y tweens de
  Phaser, sin Spine ni Lottie (plan §6.5). Con "reducir movimiento" no hay partículas ni flecha
  animada; los textos solo aparecen y se desvanecen.
- **Sonidos** sintetizados con Web Audio (pentatónica): tres variantes de emparejar, combo con tono
  ascendente, Combo Master (acorde + gong suave), pista, barajar, deshacer y una nota por estrella.
  `SFX_ASSETS` fija el nombre `sfx_*` definitivo de cada uno.
- **Atlas:** se aplaza a la Fase 7. No hay todavía sprites finales que empaquetar; los efectos por
  código ya usan los nombres del atlas.

## Alternativas consideradas
- **Puntos y combos solo en el cliente:** más rápido de escribir, pero el servidor de la Etapa D
  tendría que copiar la lógica para validar puntuaciones.
- **Guardar el tablero barajado en el registro:** más simple de reproducir, pero el registro crece y
  el servidor tendría que confiar en el tablero que envía el cliente.
- **Barajar hasta que el solver confirme siempre:** en tableros grandes puede tardar segundos; el
  presupuesto fijo mantiene la pantalla fluida y en la práctica todos salen resolubles.
- **Textos de combo en Phaser:** descartado por ADR-0001 (nitidez, i18n y fuentes del sistema).
- **Exportar ya los efectos a PNG y atlas:** obligaría a mantener binarios en LFS que se van a
  rehacer en la Fase 7.

## Consecuencias
- `@mahjong/core` exporta `MODE_RULES`, `scorePair`, `finalScore`, `starsFor`, `targetTimeMs`,
  `shuffleBoard`, `replayActions`, `encodeActions`/`decodeActions` y `shuffleSeed`.
- `GameRecord.moves` puede contener `x` y `z`; los registros anteriores siguen siendo válidos.
- Nuevo evento de analítica `undo_used`; `combo_reached` se envía una vez por nivel de combo y
  tablero (`docs/kpis.md`).
- El progreso de la Fase 3 no guarda todavía estrellas ni puntuaciones: llegan con el guardado
  versionado de la Fase 5.
