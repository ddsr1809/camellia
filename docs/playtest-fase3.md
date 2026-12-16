# Prueba con usuarios del prototipo (Fase 3)

Objetivo: saber, con **3–5 personas del público objetivo** (adultos y adultos mayores), si el
juego **se entiende** y **se disfruta** antes de invertir en arte final (plan maestro, Fase 3).
También fija el **tamaño de ficha** con teléfonos reales (plan §6.2) y valida la alternativa por
toques al arrastre (GDD D6).

## 1. Preparación

- **Teléfono Android:** instalar el APK de depuración (`pnpm android:apk` o el artefacto
  `camellia-tiles-debug-apk` del job «APK de depuración» del CI). Activar «Instalar apps
  desconocidas» para el gestor de archivos o usar `adb install app-debug.apk`.
- **Navegador:** `pnpm dev` y abrir la dirección de red que muestra Vite desde el teléfono (misma
  wifi). `?level=12` abre un nivel concreto.
- Al menos **un teléfono pequeño** (≈ 360 dp de ancho) y, si se puede, una tablet.
- Borrar los datos de la app (o usar una ventana privada) antes de cada persona: así ve los
  consejos de los niveles 1 y 2.
- Sonido activado y volumen medio. Grabar la pantalla si la persona está de acuerdo.

## 2. Guion (15–20 min por persona)

1. **Sin explicar nada:** «Es un juego de emparejar fichas. Piensa en voz alta mientras juegas.»
2. Nivel 1 y 2 (consejos incluidos). Observar sin ayudar durante 3 minutos.
3. Si no descubre **arrastrar** por sí sola en el nivel 2, enseñarlo una vez y anotarlo.
4. Si no descubre la **alternativa por toques** (ficha → hueco en su fila o columna), enseñarla al
   final y preguntar si la prefiere.
5. Niveles 3–5 a su ritmo. Después, `?level=60` (tablero mediano) un par de minutos.
6. Preguntas finales (sección 4).

## 3. Qué observar y anotar

| Medida | Cómo | Objetivo orientativo |
|---|---|---|
| Entiende la regla de tocar | Primer par sin ayuda | < 60 s en el nivel 1 |
| Descubre arrastrar | Sola / con el consejo / hubo que enseñarlo | Con el consejo como mucho |
| Toques no válidos | Mismo tipo sin línea libre (sacudida) | Bajan del nivel 1 al 3 |
| Rebotes | Arrastres soltados sin par | Bajan con la práctica |
| Lee bien las fichas | Confunde diseños / acerca la cara / pide gafas | Sin confusiones en 5×6 |
| Toca la ficha que quería | Fallos de dedo, sobre todo con 7 columnas | Casi nunca |
| Bloqueos | Ventana «No quedan parejas» | Raros en los niveles 1–10 |
| Disfrute | Escala 1–5 y comentarios espontáneos | ≥ 4 de media |

Los contadores de cada nivel (`pairs`, `slide_pairs`, `invalid_taps`, `bounces`, `time_s`) se
registran como eventos de analítica (`level_complete`, `level_blocked`, `level_quit`). En el
navegador con `pnpm dev` salen en la consola; en el APK, anotarlos a mano desde la ventana de
victoria (tiempo y parejas).

## 4. Preguntas finales

1. ¿Qué tenías que hacer para quitar fichas? (comprobar que explica la línea libre)
2. ¿Qué te costó más?
3. ¿Las fichas se ven bien? ¿Alguna se parece demasiado a otra?
4. ¿Prefieres arrastrar o tocar ficha → hueco? ¿Por qué?
5. ¿Los sonidos y animaciones te ayudan o molestan?
6. Del 1 al 5, ¿cuánto te gustó? ¿Lo jugarías otro día?

## 5. Hoja de resultados

| # | Edad | Teléfono (ancho dp) | Primer par (s) | Arrastrar | Toques → hueco | Confusiones de fichas | Disfrute 1–5 | Notas |
|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | |
| 2 | | | | | | | | |
| 3 | | | | | | | | |
| 4 | | | | | | | | |
| 5 | | | | | | | | |

## 6. Después de la prueba

- Ajustar el tamaño de ficha y de tablero del GDD §3.1 y §6 (marcados [AJUSTAR]).
- Cerrar la decisión D6 del GDD §15 (alternativa por toques).
- Registrar en `docs/research/` las conclusiones y los cambios que provoquen en el GDD.
