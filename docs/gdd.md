# GDD — Documento de diseño del juego

> Estado: **borrador v0.1 (Fase 0)**. Nombre provisional del juego: **Camellia Tiles** (ver `docs/naming.md`; pendiente de confirmar).
> Las secciones marcadas con **[VALIDAR]** dependen de la sesión de juego con el original (`docs/research/original-analysis.md`).
> Los números marcados con **[AJUSTAR]** son valores iniciales para el prototipo; se afinan en las fases 3–5 y en la beta.

---

## 1. Resumen

| Campo | Valor |
|---|---|
| Género | Puzzle de emparejar fichas (tile matching) sobre cuadrícula plana, estilo mahjong |
| Plataformas | Android (lanzamiento) → iOS/iPadOS → web/escritorio |
| Orientación | Vertical (retrato). Horizontal solo en escritorio/TV (Etapa E) |
| Público | Adultos y adultos mayores (45+), jugadores casuales que buscan relajarse y ejercitar la mente |
| Sesión típica | 3–10 minutos (1–3 tableros o el reto diario) |
| Modelo de negocio | Gratis con anuncios (recompensa + intersticial con límite) y compras (quitar anuncios, pistas, temas) |
| Sin conexión | Todo el juego para un jugador funciona sin red |
| Pilares | **Calma** · **Legibilidad** · **Hábito diario** · **Nunca perder progreso** |

### 1.1 Pilares de diseño
1. **Calma:** sin presión por defecto. El tiempo límite solo existe en Experto. Sonidos suaves, nada estridente.
2. **Legibilidad:** fichas grandes (lado menor ≥ 48 dp), símbolos de alto contraste, texto ≥ 18 pt lógicos, nada se distingue solo por color.
3. **Hábito diario:** reto del día, calendario con sellos, trofeos mensuales y eventos de temporada con postales.
4. **Nunca perder progreso:** guardado en cada par, antes de cada anuncio y al ir a segundo plano. Barajar siempre disponible para no quedar atascado.

### 1.2 Diferenciadores frente al juego de referencia
Se toman de las quejas visibles en su ficha de Play Store (ver `docs/research/original-analysis.md`):

| Queja del original | Respuesta de nuestro juego |
|---|---|
| Se pierde el progreso al cambiar de teléfono | Copia de seguridad local exportable (código/archivo) desde el lanzamiento; nube en la Etapa D |
| No hay barajar ni forma de continuar cuando no quedan jugadas | **Barajar siempre disponible** (gratis en Relajado; con pistas/monedas o anuncio en Normal/Experto) |
| "Continuar con anuncio" aparece de forma irregular | Reglas de ayudas fijas y visibles; el anuncio con recompensa es siempre opcional y predecible |
| Los modos cambian entre versiones | Modos y niveles estables; los cambios de dificultad van por configuración remota y se anuncian |

Más diferencias propias: set de **alto contraste con números grandes**, **número en la esquina** activable, tamaño de ficha ajustable, **reducir animaciones**, marca y arte originales (tema "té y jardín de camelias").

---

## 2. Bucle de juego

```
Abrir app → (Reto diario pendiente? → jugar reto) → Elegir nivel/modo
   → Jugar tablero → Victoria (puntos, estrellas, recompensa) → Siguiente
                    → Bloqueo (pista / barajar / reiniciar) → seguir jugando
Metajuego: sellos del calendario → trofeo mensual; niveles de evento → postales; logros.
```

- **Bucle corto (segundos):** buscar par → tocar o deslizar → efecto + sonido + combo.
- **Bucle medio (minutos):** vaciar el tablero → estrellas y monedas → siguiente nivel.
- **Bucle largo (días/semanas):** sello diario → trofeo del mes; postales del evento; logros y colección de temas.

---

## 3. Reglas del juego

### 3.1 Tablero
- Cuadrícula de **F filas × C columnas**. Cada celda está **vacía** o contiene **una ficha**.
- Cada ficha tiene un **tipo** (`kind`, uno de los 42 diseños del set; ver la guía de estilo).
- Cada tipo aparece un **número par** de veces (2, 4, 6…).
- Tamaños previstos en teléfono vertical: **C = 5–7 columnas**, **F = 6–10 filas** [AJUSTAR tras probar en teléfonos reales]. Con 7 columnas en 360 dp de ancho, la ficha queda en ~48 dp.
- Un tablero puede empezar **lleno** o con **huecos** (densidad 70–100 %).

### 3.2 Línea libre
Dos celdas están en **línea libre** si están en la **misma fila o la misma columna** y **todas las celdas entre ellas están vacías**. Dos fichas contiguas siempre están en línea libre.

### 3.3 Emparejar tocando
1. El jugador toca una ficha → queda **seleccionada** (brillo + escala 1,05 + vibración ligera).
2. Toca una segunda ficha:
   - Si es del **mismo tipo** y está en **línea libre** con la primera → **se quitan las dos** (par).
   - Si no → la selección pasa a la segunda ficha (sin penalización; sonido neutro). Si es del mismo tipo pero no está en línea libre → sacudida breve de "no válido".
3. Tocar la ficha seleccionada la deselecciona.

### 3.4 Emparejar deslizando
1. El jugador arrastra una ficha **T** en horizontal o vertical (la dirección se fija con los primeros ~8 dp de movimiento; la diagonal no existe).
2. **Bloque empujado:** T más todas las fichas **contiguas delante de T** en esa dirección (sin huecos entre ellas). Las fichas que están detrás de T no se mueven.
3. **Distancia máxima k_max:** número de celdas vacías seguidas que hay delante del bloque hasta otra ficha o el borde. Si k_max = 0 no se puede deslizar.
4. Mientras arrastra, el bloque sigue el dedo y se **ajusta a la cuadrícula** (k = 1…k_max). Se muestra una **vista previa**: si en la posición actual T tiene pareja en línea libre, esa pareja **brilla**.
5. Al **soltar** en la posición k:
   - Si T está en línea libre con una ficha de su mismo tipo → se quita el par y **el bloque se queda en su nueva posición**.
   - Si no → **todo vuelve a su posición original** (animación de rebote). No cuenta como movimiento ni penaliza.
6. **Varias parejas posibles** tras deslizar (p. ej. una en la fila y otra en la columna): por defecto se empareja con la **más cercana**; empate → la de la fila. [VALIDAR cómo lo resuelve el original]
7. **Solo cuenta la ficha arrastrada** para formar el par, no las demás fichas del bloque. [VALIDAR]

> Ejemplo (fila, `_` = vacío, se arrastra **A** a la derecha):
> `A B _ _ A` → el bloque es `A B`; k_max = 2.
> k = 1: `_ A B _ A` → A no está en línea libre con la otra A (B en medio) → no hay par.
> En la columna de A, tras moverse, puede haber otra A libre → par.

### 3.5 Victoria, bloqueo y derrota
- **Victoria:** no quedan fichas.
- **Bloqueo:** no existe ningún par posible, ni tocando ni con ningún deslizamiento. Se detecta tras cada movimiento.
  - Relajado: **barajar automático** (gratis) con aviso suave.
  - Normal/Experto: ventana de bloqueo → **Barajar** (cuesta 1 barajar: incluido por nivel, monedas o anuncio), **Pista** no aplica, **Reiniciar**.
- **Derrota (solo Experto):** se acaba el tiempo → ventana "¿Un poco más?" (+60 s con anuncio o monedas, una vez) o reiniciar. **Implementado en la Fase 5** (ADR-0008): cuenta atrás con aviso en el último 20 % (o 10 s) y ventana "Se acabó el tiempo" con Reintentar y Menú; "¿Un poco más?" llega con los anuncios y las monedas (Fase 9).
- El generador garantiza que **todo tablero inicial tiene solución** (ver 9). Barajar también produce siempre un estado con al menos un par y, si es posible, resoluble según el solver.

### 3.6 Ayudas
| Ayuda | Qué hace | Relajado | Normal | Experto |
|---|---|---|---|---|
| **Pista** | Resalta un par jugable (el primer paso de una solución del solver; si es un deslizamiento, muestra la mano/flecha) | Ilimitada | 3 por nivel | 1 por nivel |
| **Barajar** | Reordena las fichas restantes en las mismas celdas ocupadas, sin dejar el tablero bloqueado | Automático e ilimitado | 1 por nivel | 0 incluidos |
| **Deshacer** | Revierte el último par | Ilimitado | No | No |
| Ayudas extra | Anuncio con recompensa o monedas | — | Sí | Sí |

[AJUSTAR] cantidades tras la beta. **Implementado en la Fase 4** (ADR-0007): los valores viven en `MODE_RULES` de `@mahjong/core`. Pedir otra vez la pista sobre el mismo tablero no gasta otra.

---

## 4. Modos de juego

| | **Relajado** | **Normal** | **Experto** |
|---|---|---|---|
| Tiempo | Sin reloj visible | Cronómetro (solo para bono) | Tiempo límite por tablero |
| Combos | Sí (solo efecto y puntos) | Sí | Sí, ventana más corta |
| Ayudas | Ver 3.6 | Ver 3.6 | Ver 3.6 |
| Estrellas | Por ayudas usadas | Por tiempo | Por tiempo restante |
| Para quién | Jugar tranquilo, aprender | La experiencia principal | Jugadores que buscan reto |

- El modo se elige en el menú y se recuerda. Cada modo tiene **su propia progresión de niveles** (nivel 1…N por modo) y sus propios tableros (semillas por modo). [VALIDAR si el original comparte progreso entre modos] **Implementado en la Fase 5** (ADR-0008).
- El **reto diario** se juega en un modo fijo (Normal) para que sea comparable entre jugadores.

---

## 5. Puntuación, combos y estrellas

### 5.1 Puntos
- **Base por par:** 100 puntos.
- **Bono por deslizar:** +20 % si el par se forma con un deslizamiento (premia la mecánica más interesante). [AJUSTAR]
- **Multiplicador de combo:** ver 5.2.
- **Bono de tiempo (Normal y Experto):** `max(0, tiempo_objetivo − tiempo_usado) × 10` puntos por segundo.
- **Total:** `Σ(base × bono_deslizar × multiplicador) + bono_tiempo`.

### 5.2 Combos
- **Ventana de combo:** 4 s en Relajado y Normal, 3 s en Experto [AJUSTAR]. Cada par dentro de la ventana desde el anterior sube el nivel de combo.
- **Multiplicador:** x1 → x1,5 → x2 → x2,5 → x3 (tope).
- **Textos de ánimo** (i18n): nivel 2 "¡Bien!", nivel 3 "¡Genial!", nivel 4 "¡Increíble!", nivel 5 **"Combo Master"** con animación especial y sonido propio.
- Una barra fina bajo el HUD muestra el tiempo restante de la ventana.
- "Combo Master" cuenta para logros y para la analítica (`combo_reached`).

### 5.3 Estrellas (1–3 por nivel)
| Modo | ★★★ | ★★ | ★ |
|---|---|---|---|
| Relajado | Sin pistas ni barajar manual | ≤ 2 ayudas | Completado |
| Normal | Tiempo ≤ objetivo | Tiempo ≤ 1,5 × objetivo | Completado |
| Experto | ≥ 50 % del tiempo restante | ≥ 20 % | Completado |

El **tiempo objetivo** se calcula a partir del número de pares y de la dificultad del generador: 3–6 s por par, redondeado a múltiplos de 5 s (`targetTimeMs`) [AJUSTAR]. El **tiempo límite de Experto** es 2 × el objetivo. En Relajado cuentan como ayudas las pistas y las barajadas manuales; deshacer y el barajado automático no (D8). Implementado en la Fase 4 (ADR-0007).

---

## 6. Progresión y curva de dificultad

- **500–1000 niveles por modo** al lanzar, generados con semillas fijas (sin costo de contenido).
- Parámetros del generador por nivel:

| Parámetro | Niveles 1–10 | 11–50 | 51–200 | 201+ |
|---|---|---|---|---|
| Columnas × filas | 5×6 | 6×7 | 6×8 – 7×9 | 7×9 – 7×10 |
| Tipos distintos | 6–8 (muy distintos) | 10–14 | 16–28 | 28–42 |
| Densidad inicial | 100 % | 90–100 % | 80–100 % | 70–100 % |
| "Holgura" (pares disponibles por paso) | Alta | Media-alta | Media | Baja |

- **Ritmo de dientes de sierra:** cada 5 niveles uno más fácil ("respiro"); cada 10 uno algo más largo.
- **Tutorial** en el nivel 1 (tocar), nivel 2 (deslizar) y nivel 3 (pista y barajar). Ver `docs/wireframes.md`.
- **Implementado en la Fase 5** (`levelPlan` de `@mahjong/core`, ADR-0008): dentro de cada banda el tablero crece de forma lineal (filas, columnas, tipos) y la dificultad avanza hacia la de la banda siguiente; los niveles 10, 20, 30… tienen una fila más y el tablero lleno, y los 5, 15, 25… un 30 % menos de tipos y −0,2 de dificultad. Máximo 10 × 7. 1000 niveles por modo validados en el CI (`pnpm levels:curve`); el nivel 2 empieza con huecos (D9). [AJUSTAR tras la beta]
- **Selección de tipos:** en los primeros niveles se usan diseños muy distintos entre sí (p. ej. círculos 1, bambú 5, dragón rojo, viento Este…) y nunca pares confusos (6/9 círculos, 7/8 bambúes) hasta el nivel ~50.

---

## 7. Economía

### 7.1 Moneda
- Una única moneda blanda: **monedas** (nombre temático provisional: "hojas de té"). Sin moneda premium para no complicar.
- **Se gana:** completar nivel (10 + 5 por estrella), reto diario (50), primer combo master del día (20), logros (50–200), anuncio con recompensa opcional (×2 en la pantalla de victoria, máx. 5 al día).
- **Se gasta:** pista extra (40), barajar extra (60), +60 s en Experto (80), temas de fichas y fondos (1500–3000). [AJUSTAR]
- **Fase 6** (ADR-0009): las monedas se ganan ya (niveles: 10 + 5 por estrella la primera vez y 5 por cada estrella nueva; reto diario 50; primer Combo Master del día 20; logros) y se ven en el menú y en la victoria. Se gastan desde la Fase 9.

### 7.2 Anuncios (detalle en la Fase 9)
- **Con recompensa** (siempre opcionales): pista extra, barajar extra, duplicar monedas, +60 s.
- **Intersticial:** como máximo uno cada 3 niveles completados y nunca antes de que pasen 2 minutos desde el anterior, **nunca a mitad de partida**, nunca en el reto diario antes de ver el resultado. Se muestra al pulsar "Siguiente".
- **Banner:** opcional, solo en el menú (decidir en la Fase 9).
- **Guardar SIEMPRE el estado antes de mostrar cualquier anuncio.**

### 7.3 Compras
| Producto | Tipo | Precio orientativo |
|---|---|---|
| Quitar anuncios (intersticiales y banner) | No consumible | 3,99–4,99 USD |
| Paquete de pistas (20) | Consumible | 0,99 USD |
| Paquete grande de monedas | Consumible | 1,99–4,99 USD |
| Temas (fichas/fondo) | No consumible | 0,99–1,99 USD o monedas |

"Quitar anuncios" **no** quita los anuncios con recompensa, que siguen siendo una opción del jugador.

---

## 8. Metajuego

### 8.1 Reto diario
- Semilla = `hash("daily-" + fecha local AAAA-MM-DD)`. Mismo tablero para todos, sin servidor.
- Modo Normal, tablero mediano-grande, dificultad media (fijada para que se resuelva en 3–6 min).
- Al completarlo: **sello** en el calendario + 50 monedas + animación del sello.
- Se pueden jugar los **días pasados del mes en curso** (sin límite) para completar el calendario. Los días futuros están bloqueados. Los meses anteriores quedan cerrados. [VALIDAR qué permite el original]
- Notificación local opcional (por defecto **desactivada**; se ofrece tras completar el primer reto): "Tu reto de hoy está listo".
- **Implementado en la Fase 6** (ADR-0009): `dailyPlan` de `@mahjong/core` con ritmo semanal (lunes más corto, fin de semana con 10 filas); días pasados del mes en curso jugables, futuros bloqueados y meses anteriores cerrados; repetir un día sellado solo mejora el récord. La **racha** cuenta los días seguidos en que se completó el reto **ese mismo día** (D12). El recordatorio se programa a las 10:00 [AJUSTAR] donde la plataforma tiene notificaciones locales (Android, Fase 8).

### 8.2 Trofeos mensuales
- Un objeto distinto por mes (abanico, farolillo, tetera, camelia…).
- **Bronce:** ≥ 10 días del mes completados · **Plata:** ≥ 20 · **Oro:** todos los días del mes.
- Se muestran en la **vitrina de trofeos** (por año).
- **Implementado en la Fase 6:** 12 objetos (farolillo, abanico, camelia, cometa, tetera, sombrilla, campanilla de viento, koi, luna de la cosecha, hoja de arce, taza de té, pino nevado), un diseño por mes teñido de bronce, plata u oro; ventana "¡Nuevo trofeo!" al subir de metal.

### 8.3 Logros (20–30 al lanzar)
Ejemplos: primer par, primer deslizamiento, 10/100/1000 pares, primer Combo Master, 10 Combo Master, racha de 3/7/30 retos diarios, completar 10/50/100/500 niveles, 3 estrellas en 25 niveles, primer trofeo de oro, completar un evento, cambiar de tema.
**Implementado en la Fase 6:** 26 logros como datos (`ACHIEVEMENTS` de `@mahjong/content`) con premio de 50/100/200 monedas según su metal; se comprueban al terminar cada tablero y al abrir el juego. Los de eventos y temas llegan con sus fases.

### 8.4 Eventos de temporada y postales
- Evento = rango de fechas + set de niveles temáticos (15–30) + fondo + música (+ set de fichas opcional).
- Cada **3 niveles** del evento se gana **1 postal** (6–10 por evento). Las postales van al **álbum**.
- Completar el álbum del evento da un **marco/tema** cosmético.
- Calendario inicial propuesto: Año Nuevo Lunar, Primavera (floración de camelias), Verano (festival de faroles), Otoño (luna de la cosecha), Halloween, Navidad. 2 eventos listos al lanzar.

### 8.5 Estadísticas
Partidas, victorias por modo, mejor tiempo, pares totales, mejor combo, rachas del reto diario, porcentaje de días completados.
**Implementado en la Fase 5** (las del reto diario, en la Fase 6: retos completados, racha actual y mejor racha, días del mes, mejor tiempo y puntuación; más trofeos, logros y monedas ganadas): tableros jugados y completados, porcentaje, tiempo de juego, parejas (y deslizando), mejor combo, Combo Master, pistas y barajadas; por modo, nivel actual, niveles completados, estrellas, niveles con 3 estrellas, mejor tiempo, mejor puntuación y, en Experto, tableros sin tiempo. Se suman al terminar cada tablero (D11).

---

## 9. Generación de niveles (resumen para la Fase 2)
- **Generador inverso:** se parte del tablero vacío y se **colocan pares** de forma que cada par colocado sea jugable sobre el estado siguiente (el tablero se construye "deshaciendo" una partida). Después se confirma con el **solver** (DFS con poda y memorización).
- **Dificultad** = combinación de tamaño, número de tipos, densidad y **holgura** (media de pares disponibles en cada paso de la solución).
- **Semillas fijas:** `nivel N del modo M` → `seed = hash(M, N, versión_generador)`. Cambiar el generador requiere subir `versión_generador` y migrar el progreso (los niveles ya jugados guardan su estado).
- **Validación masiva:** script que genera ≥ 10 000 tableros por banda de dificultad y confirma que todos se resuelven (CI).

---

## 10. Guardado y datos
- `SaveData { version, settings, progress[modo], currentGame?, daily, trophies, achievements, stats, wallet, purchases, events }`.
- La partida en curso se guarda como `seed + lista de movimientos` (reproducible) más un *snapshot* por rapidez.
- Momentos de guardado: cada par, al pausar, al ir a segundo plano, antes de cada anuncio y de cada compra.
- **Exportar/importar copia** (código o archivo) desde Ajustes: mitiga el problema de "perdí todo al cambiar de teléfono" antes de que existan cuentas.
- **Implementado en la Fase 5** (ADR-0008): `SaveData` v1 (ajustes, tutorial, progreso y mejores resultados por modo, estadísticas) en la clave `save`, copia de la versión anterior en `save.prev` y una partida a medias por modo en `game.<modo>` (`semilla + acciones + tiempos`, se reconstruye con los mismos puntos y deshacer). El progreso del prototipo se migra al modo Normal. Reto diario, trofeos, logros, monedas, compras y eventos se añaden en sus fases con su migración; exportar/importar llega con la pantalla de Ajustes (Fase 7).
- **Fase 6** (ADR-0009): `SaveData` v2 con `daily`, `trophies`, `achievements`, `wallet`, `stats.daily` y los ajustes del recordatorio (la migración desde v1 solo rellena valores por defecto); el reto a medias va en su propia clave `game.daily`.

---

## 11. Audio y sensación (feel)
- Tocar/seleccionar: clic de madera suave. Emparejar: "tac-tac" + campanilla (2–3 variantes). Combos: tono ascendente (pentatónica). Combo Master: acorde + golpe de gong suave.
- Bloqueo: sonido descendente suave, **nunca de error estridente**.
- Vibración: ligera al seleccionar, media al emparejar, patrón corto en Combo Master. Desactivable.
- Música: loops tranquilos (guzheng/koto + piano + ambiente). Volúmenes separados.

---

## 12. Accesibilidad (requisitos de diseño)
- Lado menor de ficha ≥ 48 dp en el tamaño de tablero por defecto; opción de **fichas grandes** (tableros con menos columnas).
- Set **alto contraste / números grandes**; **número en la esquina** activable en el set clásico.
- Nada se distingue **solo por color** (los dragones rojo y verde se distinguen también por la forma; ver guía de estilo).
- Texto ≥ 18 pt lógicos y respeta la escala de fuente del sistema; los menús son HTML para que los lectores de pantalla funcionen.
- **Reducir animaciones** (también respeta la preferencia del sistema).
- Objetivos táctiles ≥ 48 dp; botón de pausa lejos de las fichas.
- Deslizar tiene **alternativa por toques** (toda jugada que se logra deslizando se puede indicar también tocando la ficha y luego la celda de destino). Implementado en la Fase 3 (ADR-0006) [VALIDAR con usuarios].

---

## 13. Idiomas
- Lanzamiento: **español, inglés y portugués (Brasil)**. Ningún texto dentro de imágenes.
- Los símbolos chinos de las fichas (萬, vientos, dragones) son arte, no texto traducible; el set de alto contraste usa números y letras grandes.

---

## 14. Fuera de alcance para el lanzamiento en Android
Cuentas, nube, rankings, torneos, multijugador (Etapa D); iOS (Etapa C); web/escritorio (Etapa E); chat libre (nunca al inicio).

---

## 15. Decisiones abiertas
| # | Decisión | Propuesta | Quién/cuándo |
|---|---|---|---|
| D1 | Nombre definitivo | Camellia Tiles (ver `naming.md`) | ddsr1809, Fase 0 |
| D2 | Stack (TS + Phaser 4 + Capacitor) | **Decidido:** registrado en `docs/adr/0001-stack-tecnologico.md` | ddsr1809, Fase 1 |
| D3 | Arte en casa, por encargo o mixto | Mixto (ver guía de estilo §9) | ddsr1809, Fase 0 |
| D4 | Desempate de parejas tras deslizar | La más cercana; empate → fila. **Implementado así en `core` (ADR-0005)**; se cambia en un solo sitio si el original difiere | Validar con el original |
| D5 | ¿Progreso separado por modo? | Sí. **Implementado en la Fase 5** (también tableros distintos por modo) | Validar con el original |
| D6 | Alternativa por toques al deslizar | **Implementada en la Fase 3:** tocar la ficha y después una celda vacía de su fila o columna (ADR-0006). Pendiente de validar con usuarios | Fase 3 (prueba con usuarios) |
| D7 | Banner en el menú | No al lanzar | Fase 9 |
| D8 | ¿Deshacer cuenta como ayuda para las estrellas de Relajado? | No (solo pistas y barajar manual). Implementado así en la Fase 4 | Validar en la beta |
| D9 | Tutorial de deslizar con el tablero lleno no tiene deslizamientos | El nivel 2 empieza al 80 % de densidad. Implementado en la Fase 5 | Validar con usuarios |
| D10 | ¿"Otro tablero" desbloquea el nivel siguiente sin ganar? | Sí: nadie se queda atascado en un nivel (no da estrellas). Implementado en la Fase 5 | Validar en la beta |
| D11 | ¿Cuándo cuentan las estadísticas de un tablero? | Al terminarlo (ganado, sin tiempo o abandonado tras jugar algo); un tablero abierto y cerrado sin jugar no cuenta | Fase 5 |
| D12 | ¿Jugar días pasados alarga la racha? | No: la racha cuenta solo los retos completados el mismo día; los días pasados sí cuentan para el calendario y el trofeo. Implementado en la Fase 6 | Validar en la beta |
| D13 | ¿Monedas antes de la tienda? | Sí: se ganan desde la Fase 6 y se gastan desde la Fase 9 | Fase 9 |
| D14 | Hora del recordatorio diario | 10:00 local, una notificación fija; elegir la hora en Ajustes si los testers lo piden | Fase 10 |
