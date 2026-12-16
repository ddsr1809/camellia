# @mahjong/content

Contenido del juego como datos (JSON) para poder cambiarlo sin tocar el código y, más adelante,
servirlo desde la configuración remota.

| Carpeta | Contenido | Fase |
|---|---|---|
| `src/i18n/` | Textos por idioma (`es` es la referencia; `en` y `pt-BR` deben tener las mismas claves) | 1 |
| `levels/`, `events/`, `trophies/`, `themes/` | Niveles, eventos, trofeos y temas, validados con esquemas | 5–7 |

Para añadir un texto: créalo en `es.json` y después en los demás idiomas con la misma clave. Una
prueba comprueba que todos los idiomas tienen exactamente las mismas claves.
