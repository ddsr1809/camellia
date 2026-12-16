# Mapa de pantallas, flujos y wireframes

> Estado: **borrador v0.1 (Fase 0)**. Wireframes de baja fidelidad (solo estructura). Los mockups finales se hacen en Figma o Penpot en la Fase 2.
> Retícula lógica 360×780 (pantalla de referencia 1080×2340). Zona segura: 24 dp arriba y abajo para notch y barra de gestos.

## 1. Mapa de pantallas

```mermaid
flowchart TD
    Splash[Splash / carga] --> Consent{¿Primera vez?}
    Consent -- sí --> Privacidad[Consentimiento y privacidad] --> Tutorial[Tutorial nivel 1–3]
    Consent -- no --> Menu[Menú principal]
    Tutorial --> Menu

    Menu --> Niveles[Selector de niveles]
    Menu --> Diario[Calendario del reto diario]
    Menu --> Evento[Evento de temporada]
    Menu --> Trofeos[Vitrina de trofeos]
    Menu --> Ajustes[Ajustes]
    Menu --> Tienda[Tienda]
    Menu --> Logros[Logros y estadísticas]

    Niveles --> Juego[Juego]
    Diario --> Juego
    Evento --> Juego
    Menu -- "Continuar" --> Juego

    Juego --> Pausa[Pausa]
    Pausa --> Juego
    Pausa --> Ajustes
    Pausa --> Menu
    Juego --> Victoria[Victoria]
    Juego --> Bloqueo[Bloqueo]
    Juego --> SinTiempo[Sin tiempo - Experto]
    Bloqueo --> Juego
    SinTiempo --> Juego

    Victoria --> Recompensa[Recompensa: sello / postal / trofeo / logro]
    Recompensa --> Juego
    Victoria --> Juego
    Victoria --> Menu

    Evento --> Album[Álbum de postales]
    Ajustes --> Privacidad
    Tienda --> QuitarAnuncios[Quitar anuncios]
```

### Flujos clave
1. **Primera sesión:** Splash → Consentimiento (UMP) → Nivel 1 con tutorial de tocar → Nivel 2 tutorial de deslizar → Nivel 3 tutorial de pista y barajar → Menú (se presenta el reto diario).
2. **Sesión diaria típica:** Splash → Menú (insignia "Reto de hoy") → Calendario → Juego → Victoria → animación del sello → (si sube de metal) Trofeo → Menú.
3. **Sesión de niveles:** Menú → "Jugar" (continúa el siguiente nivel del modo actual) → Juego → Victoria → Siguiente (intersticial como máximo cada 3 niveles) → Juego…
4. **Atasco:** Juego → Bloqueo → Barajar (incluido / monedas / anuncio) → Juego. En Relajado no hay ventana: barajar automático con aviso.
5. **Interrupción:** cualquier pantalla → app en segundo plano → se guarda → al volver: Juego en **Pausa** con "Continuar".
6. **Evento:** Menú (banner del evento) → Evento → nivel → Victoria → postal nueva (cada 3 niveles) → Álbum.

### Reglas de navegación
- **Botón atrás de Android:** cierra la ventana superior; en Juego abre Pausa; en Menú pide confirmar salir.
- Máximo **2 toques** desde el Menú hasta jugar.
- Ninguna ventana modal encima de otra salvo confirmaciones.

---

## 2. Wireframes

Leyenda: `[ Botón ]`, `( icono )`, `▢` ficha, `·` hueco, `★` estrella.

### 2.1 Splash
```
┌──────────────────────────────┐
│                              │
│                              │
│           (logo)             │
│        CAMELLIA TILES        │
│                              │
│        ▂▂▂▂▂▂▂░░░░░          │  barra de carga (solo si > 1 s)
│                              │
└──────────────────────────────┘
```

### 2.2 Menú principal
```
┌──────────────────────────────┐
│ (ajustes)        🪙 1 240 (+)│  barra superior: ajustes, monedas → tienda
│                              │
│           (logo)             │
│                              │
│  ┌────────────────────────┐  │
│  │ RETO DE HOY  · 16 dic  │  │  tarjeta grande; insignia si está pendiente
│  │ [   Jugar el reto    ] │  │
│  └────────────────────────┘  │
│                              │
│  [      JUGAR · Nivel 37   ] │  botón primario (continúa el modo actual)
│  Modo: ‹ Normal ›            │  selector de modo (Relajado/Normal/Experto)
│                              │
│  ┌──────────┐  ┌──────────┐  │
│  │ Evento   │  │ Niveles  │  │
│  └──────────┘  └──────────┘  │
│                              │
│ (trofeos) (logros) (tienda)  │  barra inferior de iconos grandes con texto
└──────────────────────────────┘
```

### 2.3 Juego (HUD)
```
┌──────────────────────────────┐
│ (pausa)  Nivel 37   ⏱ 02:14 │  tiempo solo en Normal/Experto
│ 12 400 pts      Combo x2 ▓▓░ │  barra de ventana de combo
│                              │
│   ▢ ▢ · ▢ ▢ ▢ ▢              │
│   ▢ · ▢ ▢ ▢ · ▢              │  tablero centrado, máx. 7 columnas
│   ▢ ▢ ▢ ▢ · ▢ ▢              │
│   · ▢ ▢ ▢ ▢ ▢ ·              │
│   ▢ ▢ · ▢ ▢ ▢ ▢              │
│   ▢ ▢ ▢ ▢ ▢ · ▢              │
│   ▢ · ▢ ▢ ▢ ▢ ▢              │
│   ▢ ▢ ▢ · ▢ ▢ ▢              │
│                              │
│ (deshacer) (barajar)  (pista)│  ayudas con contador: (pista 3)
│                              │  zona inferior libre de la barra de gestos
└──────────────────────────────┘
```
Notas: la pausa está arriba a la izquierda, lejos de las ayudas. Los contadores van dentro del botón (insignia). Deshacer solo aparece en Relajado.

### 2.4 Pausa
```
┌──────────────────────────────┐
│ ░░░░░░░ tablero atenuado ░░░ │
│   ┌──────────────────────┐   │
│   │       PAUSA          │   │
│   │ [     Continuar     ]│   │
│   │ [     Reiniciar     ]│   │
│   │ [     Ajustes       ]│   │
│   │ [  Menú principal   ]│   │
│   │ (música) (sonido) (vib)│ │  interruptores rápidos
│   └──────────────────────┘   │
└──────────────────────────────┘
```

### 2.5 Victoria
```
┌──────────────────────────────┐
│          ¡Completado!        │
│          ★   ★   ★           │  las estrellas caen una a una
│      Puntos      14 820      │
│      Tiempo       02:31      │
│      Mejor combo     x3      │
│      🪙 +25                  │
│  [ ▶ Duplicar monedas (anuncio) ]│  opcional
│  [        Siguiente        ] │  primario
│  (inicio)        (reintentar)│
└──────────────────────────────┘
```

### 2.6 Bloqueo (Normal/Experto)
```
┌──────────────────────────────┐
│   ┌──────────────────────┐   │
│   │  No quedan parejas   │   │
│   │  Puedes barajar las  │   │
│   │  fichas y seguir.    │   │
│   │ [ Barajar (1 gratis)]│   │  o "Barajar 🪙60" / "▶ Barajar con anuncio"
│   │ [     Reiniciar     ]│   │
│   └──────────────────────┘   │
└──────────────────────────────┘
```

### 2.7 Calendario del reto diario
```
┌──────────────────────────────┐
│ (atrás)   Diciembre 2026     │
│  🏆 bronce ▓▓▓▓▓▓▓░░ plata   │  progreso hacia el siguiente metal
│  L  M  X  J  V  S  D         │
│     1✓ 2✓ 3  4✓ 5✓ 6✓        │  ✓ = sello
│  7✓ 8  9✓ 10 11✓12 13        │
│ 14 15 [16] 17 18 19 20       │  hoy resaltado; futuros bloqueados
│ 21 22 23 24 25 26 27         │
│ 28 29 30 31                  │
│  [   Jugar el 16 dic   ]     │
└──────────────────────────────┘
```

### 2.8 Vitrina de trofeos
```
┌──────────────────────────────┐
│ (atrás)   Trofeos   ‹ 2026 › │
│  Ene   Feb   Mar   Abr       │
│  (oro)(plata)( - )( - )      │  silueta gris si no se consiguió
│  May   Jun   Jul   Ago       │
│  ...                         │
│  Toca un trofeo para ver     │
│  días completados.           │
└──────────────────────────────┘
```

### 2.9 Ajustes
```
┌──────────────────────────────┐
│ (atrás)   Ajustes            │
│ Música        [====○---]     │
│ Efectos       [======○-]     │
│ Vibración             (on)   │
│ Tamaño de ficha  ‹ Grande ›  │
│ Juego de fichas  ‹ Clásico › │  Clásico / Alto contraste
│ Número en esquina     (off)  │
│ Reducir animaciones   (off)  │
│ Recordatorio diario   (off)  │
│ Idioma           ‹ Español › │
│ ─────────────────────────────│
│ Copia de seguridad (exportar/importar) │
│ Restaurar compras · Privacidad · Ayuda │
└──────────────────────────────┘
```

### 2.10 Tienda
```
┌──────────────────────────────┐
│ (atrás)   Tienda    🪙 1 240 │
│ ┌──────────────────────────┐ │
│ │ Quitar anuncios   4,99 $ │ │  destacado
│ └──────────────────────────┘ │
│ Pistas x20             0,99 $│
│ Monedas x3000          1,99 $│
│ ▶ Monedas gratis (anuncio) 3/5 hoy │
│ ── Temas ──                  │
│ [Jade]  [Madera]  [Noche]    │  vista previa + precio / 🪙
└──────────────────────────────┘
```

### 2.11 Evento y álbum de postales
```
┌──────────────────────────────┐
│ (atrás) Festival de faroles  │
│ Termina en 9 días            │
│ Postales 3/8  ▓▓▓░░░░░       │
│  ① ② ③ ④ ⑤ ⑥ … (niveles)    │  camino de niveles del evento
│ [ Jugar nivel 10 del evento ]│
│ (álbum)                      │
└──────────────────────────────┘
```

> **Fase 5:** implementados el menú (sin reto diario, evento ni barra de trofeos/logros/tienda, que
> llegan en sus fases), el selector de niveles (pestañas de modo, páginas de 30 niveles, candado,
> estrellas y marca de completado), las estadísticas, el tutorial de los niveles 1–3 y la ventana
> "Se acabó el tiempo" de Experto (ADR-0008).
>
> **Fase 6:** el menú añade la tarjeta "Reto de hoy" (fecha, racha, insignia "Nuevo", jugar,
> continuar o ver el calendario), las monedas arriba a la derecha y los accesos a Trofeos y Logros
> (el de la tienda llega en la Fase 9). Implementados el calendario (2.7, con navegación entre
> meses, detalle del día y botón de jugar, continuar o repetir), la vitrina de trofeos (2.8), la
> pantalla de logros y el flujo 2: victoria con sello → calendario → "¡Nuevo trofeo!" →
> oferta del recordatorio (ADR-0009).

### 2.12 Tutorial (nivel 1)
```
┌──────────────────────────────┐
│  Toca dos fichas iguales     │  burbuja de texto grande
│  que se vean sin nada        │
│  en medio.                   │
│        ▢A · · ▢A             │  tablero mínimo; resto atenuado
│        👆                     │  mano animada
└──────────────────────────────┘
```
Nivel 2: "Arrastra una ficha para alinearla con su pareja" (flecha + mano). Nivel 3: botones de pista y barajar resaltados.

### 2.13 Consentimiento y privacidad
Pantalla del formulario de Google UMP (no se diseña; solo se prepara la pantalla previa con logo y texto breve). Enlace a la política de privacidad en Ajustes.

---

## 3. Lista de pantallas por etapa
| Etapa | Pantallas |
|---|---|
| Lanzamiento | Splash, consentimiento, menú, selector de niveles, juego, pausa, victoria, bloqueo, sin tiempo, tutorial, calendario, trofeos, logros, estadísticas, ajustes, tienda, quitar anuncios, evento, álbum, nuevo trofeo, Combo Master (efecto) |
| Etapa D | Inicio de sesión, vincular cuenta, perfil, ranking, torneos, búsqueda de partida, sala de duelo, resultados, amigos, invitar |
| Etapa E | Variantes horizontales (escritorio, TV, tablet) |
