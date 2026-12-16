# Análisis del juego de referencia

> Juego: **Daily Mahjong Match** — Big Cake (BIG CAKE GROUP LIMITED, Hong Kong). Paquete `com.bigcake.android.mahjongmatch`.
> Objetivo: entender las **mecánicas** (que sí se pueden reproducir) y las **quejas** de sus jugadores. No se copia nombre, arte, sonidos, textos ni presentación.

## 1. Lo que dicen las fichas públicas (consultado el 16 dic 2026)

### Datos generales (ficha de Google Play)
- 10 M+ descargas; valoración 4,9 con unas 246 000 reseñas; clasificación 3+; contiene anuncios y compras; Android y Windows.
- La sección de seguridad de datos declara que puede compartir datos con terceros (entre ellos ubicación e información financiera).

### Mecánica (Play Store, BlueStacks y una ficha similar en App Store)
- Se quitan dos fichas **idénticas y libres** tocándolas.
- Se pueden emparejar en la **misma fila o columna** si hay **camino libre**, aunque haya **huecos vacíos** entre ellas.
- Se pueden **arrastrar** fichas en **vertical u horizontal**. Una ficha de App Store con la misma mecánica ("Daily Mahjong Match", otro editor) indica que **las fichas contiguas se mueven juntas** y que el movimiento **se detiene ante fichas separadas** → coincide con nuestra regla del "bloque empujado" (GDD §3.4).
- Niveles de dificultad: **Fácil/Relajado, Normal y Experto**. El modo Relajado no tiene temporizador.

### Funciones
- Reto diario con rompecabezas nuevos cada día, recompensas en monedas y trofeos coleccionables.
- Eventos temáticos que dan **postales**.
- Combos ("Combo Master") con recompensas extra.
- Pistas y ayudas gratuitas.
- Juego sin conexión.
- Tablero plano con fichas grandes, orientado a adultos y mayores.

### Quejas frecuentes en reseñas visibles → oportunidades
| Queja | Nuestra respuesta (GDD) |
|---|---|
| Se pierde el progreso al cambiar de dispositivo (no hay transferencia) | Exportar/importar copia desde el lanzamiento; nube en la Etapa D |
| No hay barajar ni forma de continuar cuando no quedan jugadas | Barajar siempre disponible |
| "Continuar con anuncio" aparece de forma irregular | Ayudas con reglas fijas y visibles |
| La app se simplificó; modos y niveles cambiaron | Modos estables; ajustes por Remote Config comunicados |
| Respuestas de soporte automáticas | Respuesta humana a reseñas (Fase 12) |

### Elogios frecuentes → mantener
Rompecabezas desafiantes (sobre todo en Experto), fichas grandes y legibles, sensación relajante.

## 2. Protocolo de la sesión de juego (lo hace ddsr1809)

**Preparación:** instalar el original en un teléfono de pruebas, activar la grabación de pantalla, tener abierta esta plantilla. Jugar al menos: 10 niveles en Relajado, 10 en Normal, 5 en Experto, 2 retos diarios, 3 niveles de un evento (si hay uno activo).

### 2.1 Reglas a confirmar
| # | Pregunta | Respuesta | Minuto del video |
|---|---|---|---|
| R1 | ¿Tocar dos iguales en línea libre siempre las quita? ¿Y si son contiguas en diagonal? | | |
| R2 | Al arrastrar, ¿se mueve solo el bloque delante de la ficha o también las de detrás? | | |
| R3 | ¿Se puede soltar en cualquier celda intermedia o solo en la que forma par? | | |
| R4 | Si tras deslizar no hay par, ¿vuelve todo atrás? ¿Cuenta como movimiento? | | |
| R5 | ¿Solo empareja la ficha arrastrada o también otras del bloque? | | |
| R6 | Si hay varias parejas posibles tras deslizar, ¿cuál elige o pregunta? | | |
| R7 | ¿Qué pasa al quedar bloqueado en cada modo? | | |
| R8 | ¿Cuánto dura la ventana de combo? ¿Cuántos niveles de combo hay? ¿Cuándo sale "Combo Master"? | | |
| R9 | ¿Cómo se calculan los puntos y las estrellas? | | |
| R10 | ¿El progreso de niveles es común a los modos o separado? | | |

### 2.2 Medidas
| Medida | Relajado | Normal | Experto |
|---|---|---|---|
| Tamaño de tablero (filas × columnas) en los niveles 1, 5, 10 | | | |
| Número de tipos de ficha distintos | | | |
| Tiempo medio para completar un nivel | | | |
| Tiempo límite (si hay) | — | | |
| Pistas gratis por nivel | | | |
| ¿Hay barajar? ¿Cuántos? | | | |

### 2.3 Pantallas y flujo
- Lista de pantallas en el orden en que aparecen (de la apertura al primer nivel, y del menú al reto diario).
- ¿Cuántos toques hay desde abrir la app hasta jugar?
- ¿Qué pide la primera vez (consentimiento, notificaciones, idioma)?

### 2.4 Anuncios y recompensas
| Medida | Valor |
|---|---|
| ¿Cada cuántos niveles sale un intersticial? | |
| ¿Hay banner? ¿Dónde? | |
| Ofertas con anuncio con recompensa (dónde y qué dan) | |
| Monedas por nivel / por reto diario | |
| Precio de "quitar anuncios" y otros productos | |
| ¿Algún anuncio interrumpe la partida? | |

### 2.5 Reto diario, trofeos y eventos
- ¿Se pueden jugar días pasados? ¿De qué meses?
- ¿Cuántos días hacen falta para cada trofeo?
- ¿Cuántas postales tiene un evento y cómo se consiguen?

### 2.6 Impresiones
- Qué se siente bien (animaciones, sonidos, ritmo).
- Qué molesta o confunde.
- Fichas difíciles de distinguir.

> Al terminar: actualizar el GDD (las secciones marcadas **[VALIDAR]**) y la tabla de decisiones abiertas (GDD §15).
