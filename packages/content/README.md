# @mahjong/content

Contenido del juego como datos (JSON) para poder cambiarlo sin tocar el código y, más adelante,
servirlo desde la configuración remota.

| Carpeta | Contenido | Fase |
|---|---|---|
| `src/i18n/` | Textos por idioma (`es` es la referencia; `en` y `pt-BR` deben tener las mismas claves) | 1 |
| `src/tiles.ts` | Catálogo del set clásico (42 diseños) y tipos fáciles de distinguir | 3 |
| `src/meta.ts` | Trofeo de cada mes (`MONTHLY_TROPHIES`) y logros (`ACHIEVEMENTS`, métrica, objetivo, metal, icono y premio) | 6 |
| `levels/`, `events/`, `themes/` | Niveles especiales, eventos y temas, validados con esquemas | 7–12 |

El `id` de un logro se guarda en la partida del jugador: no se cambia nunca (se puede añadir uno
nuevo). Cada trofeo y logro necesita sus textos (`trophy.<objeto>`, `achievement.<id>` y
`achievementGoal.<métrica>`); una prueba lo comprueba.

Para añadir un texto: créalo en `es.json` y después en los demás idiomas con la misma clave. Una
prueba comprueba que todos los idiomas tienen exactamente las mismas claves.
