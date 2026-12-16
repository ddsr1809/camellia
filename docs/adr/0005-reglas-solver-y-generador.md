# ADR-0005: Reglas del núcleo, solver y generador de niveles

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
La Fase 2 implementa en `@mahjong/core` las reglas del GDD §3, el solver y el generador. Varias
cosas quedaban abiertas o sin precisar en el GDD y tenían que fijarse para que una partida sea
reproducible desde `semilla + movimientos` en el cliente, en las pruebas y, más adelante, en el
servidor.

## Decisión

### Reglas
- **Un movimiento siempre quita un par.** Tocar = dos fichas iguales en línea libre. Deslizar =
  mover la ficha arrastrada `k` celdas (1 ≤ k ≤ k_max) empujando el bloque contiguo que tiene
  delante; solo es movimiento si al soltar **la ficha arrastrada** queda en línea libre con otra de
  su tipo. Si no, rebota y no cuenta (`applyMove` devuelve `no-pair`).
- **Desempate de parejas tras deslizar (D4 del GDD, provisional):** gana la más cercana; a igual
  distancia, la fila antes que la columna; dentro de la fila, la izquierda; dentro de la columna,
  la de arriba. La pareja puede ser la ficha del bloque que va justo delante. El orden vive en
  un solo sitio (`DIRECTIONS` en `grid.ts`); si la sesión con el original dice otra cosa, se
  cambia ahí y se sube `CORE_RULES_VERSION`.
- **Una sola implementación de las reglas:** `grid.ts` trabaja sobre un `Int8Array` y lo usan las
  reglas públicas, el solver y el generador. La API pública (`rules.ts`) solo traduce a celdas y
  fichas con `id` estable (para animar sprites).
- **Inmutable:** `applyMove` devuelve un tablero nuevo e informa del par quitado, sus celdas
  finales y las fichas desplazadas.

### Solver
- DFS con memorización de estados sin salida (clave de 1 carácter por celda), sin repetir hijos
  idénticos, y un presupuesto de nodos (200 000 por defecto) que devuelve `unknown` al agotarse.
- Orden: toques de tipos con solo 2 fichas (quitarlos solo abre líneas), otros toques y por último
  deslizamientos.
- La pista es el primer paso de la solución; si el solver no decide, cualquier par disponible.

### Generador
- **Construcción inversa:** desde el tablero vacío se colocan pares de modo que cada uno sea
  exactamente el movimiento que lo quita. Los pasos de deslizamiento se deshacen y se comprueban
  hacia delante con las reglas reales.
- **Certificado de terminación:** se mantiene un emparejamiento de celdas vacías contiguas con
  tamaño ≥ pares que faltan. Colocar un par contiguo siempre es válido, así que la construcción
  nunca se atasca ni necesita reintentos.
- **Comprobación:** cada nivel reproduce su solución de referencia antes de devolverse. El solver
  se usa además en la validación masiva (`pnpm levels:validate`) y opcionalmente con
  `verifyWithSolver`.
- **Dificultad (0–1):** distancia entre parejas, evitar parejas "regaladas", proporción de pasos
  de deslizamiento y, en los extremos, elegir entre varios candidatos el de holgura más alta o más
  baja. La **holgura** se mide como la media de pares distintos disponibles en cada paso.
- **Determinismo:** RNG xoshiro128\*\* sembrado con splitmix32. `GENERATOR_VERSION` se sube si la
  misma semilla deja de producir el mismo tablero.
- Bandas iniciales del GDD §6 en `bands.ts` (valores [AJUSTAR]; la curva por nivel es de la
  Fase 5).

### Repeticiones y serialización
- `replay(tablero | {seed, params}, moves)` se detiene en el primer movimiento no válido.
- Tablero como texto `"FxC:<celdas>"` y movimientos en tokens de 5 caracteres; `GameRecord`
  guarda las versiones de reglas y generador para detectar registros que ya no se reproducen.

## Alternativas consideradas
- **Generar al azar y filtrar con el solver:** muchos tableros densos no tienen solución y el
  coste sería impredecible en el teléfono.
- **Construcción inversa solo con toques:** más simple, pero ningún nivel necesitaría deslizar.
- **Reglas duplicadas (rápidas para el solver y legibles para la UI):** riesgo de que diverjan;
  se prefirió una sola implementación compacta.
- **Hash numérico como clave del solver:** menos memoria, pero una colisión podría marcar como
  imposible un estado resoluble.

## Consecuencias
- Generar un nivel cuesta del orden de 1–5 ms, así que se puede hacer en el dispositivo al abrir
  cada nivel; no hace falta incluir niveles pregenerados.
- Cambiar el desempate o cualquier regla invalida repeticiones guardadas: hay que subir
  `CORE_RULES_VERSION` y migrar las partidas en curso.
- La holgura por banda (≈ 12 → 9 de fácil a difícil) es un primer ajuste; se afinará con las
  pruebas de usuarios (Fase 3) y la beta.
