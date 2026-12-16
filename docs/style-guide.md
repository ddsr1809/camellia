# Guía de estilo visual

> Estado: **v0.1 inicial (Fase 0)**. Se completa en la Fase 2 (mockups) y la Fase 7 (arte final).
> Especificaciones de producción (resoluciones, atlas, nombres de archivo): ver la sección 6 del plan maestro.
> Bocetos: `docs/style/sketches/` (paleta, anatomía de ficha, primeras caras y logo provisional).

## 1. Concepto: "té de la tarde en un jardín de camelias"
- **Sensación:** cálida, limpia, tranquila. Como sentarse en una casa de té con luz de tarde.
- **Materiales:** madera clara (mesa y marcos), papel de arroz (paneles), jade (acciones), detalles en dorado suave (recompensas).
- **Motivo propio:** la **camelia** (la planta del té, *Camellia sinensis*): flor de 5 pétalos redondeados, hojas ovaladas brillantes. Aparece en el logo, en los sellos, en los separadores y como mascota opcional.
- **Qué evitamos:** copiar la paleta, composición, fondos o iconos del juego de referencia; dorados recargados de "casino"; texturas ruidosas detrás de las fichas; tipografías "falso chino".

## 2. Paleta

### 2.1 Tema por defecto (día)
| Rol | Nombre | Hex | Uso |
|---|---|---|---|
| Primario | Jade | `#2A7464` | Botones principales, interruptores activos, enlaces |
| Secundario | Madera de té | `#C89B6D` | Marcos, separadores, botón secundario (borde) |
| Acento | Oro suave | `#D4A33B` | Recompensas, estrellas, monedas, trofeos |
| Neutro claro | Papel de arroz | `#F7F1E3` | Fondos de paneles y ventanas |
| Neutro oscuro | Tinta | `#2B2622` | Texto principal |
| Neutro medio | Tinta suave | `#5E554C` | Texto secundario |
| Mesa | Verde mesa | `#3E6B5C` | Superficie del tablero (fondo detrás de las fichas) |
| Ficha | Marfil | `#FBF7EC` | Cara de la ficha |
| Canto | Marfil canto | `#E3D6B8` | Canto/volumen de la ficha |
| Éxito | Verde éxito | `#2E7D32` | Confirmaciones |
| Error | Rojo laca | `#B3261E` | Movimiento no válido, peligro |
| Pista | Ámbar | `#F2B705` | Brillo de pista (sobre la mesa) |
| Desactivado | Gris | `#8A8A8A` | Elementos deshabilitados, ficha atenuada (tinte) |

### 2.2 Colores de los símbolos de las fichas
| Color | Hex | Uso |
|---|---|---|
| Rojo laca | `#B3261E` | Dragón rojo, detalles de círculos y caracteres |
| Verde bambú | `#1E6B3A` | Bambúes, dragón verde |
| Azul índigo | `#1F4E8C` | Círculos, vientos |
| Negro tinta | `#1C1C1C` | Caracteres (萬), números de esquina |

### 2.3 Tema noche (para el fondo "noche" y la base oscura)
| Rol | Hex |
|---|---|
| Panel | `#22303A` |
| Texto | `#F3EDE2` |
| Mesa | `#16222B` |
| Ficha (marfil apagado) | `#EDE6D6` |

### 2.4 Contraste verificado (WCAG 2.x)
Los colores y los pares a comprobar están en `docs/style/palette.json`. Para recalcular: `node tools/check-contrast.mjs` (falla si algún par no cumple su mínimo).

| Par | Ratio | Requisito | |
|---|---|---|---|
| Tinta sobre papel | 13,3:1 | 4,5:1 texto | ✅ |
| Tinta suave sobre papel | 6,5:1 | 4,5:1 texto | ✅ |
| Blanco sobre jade (botón) | 5,6:1 | 4,5:1 texto | ✅ |
| Jade sobre papel (texto/icono) | 4,9:1 | 4,5:1 | ✅ |
| Tinta sobre oro (botón recompensa) | 6,5:1 | 4,5:1 | ✅ |
| Blanco sobre rojo laca (peligro) | 6,5:1 | 4,5:1 | ✅ |
| Símbolo rojo / verde / azul / negro sobre marfil | 6,1 / 6,1 / 7,8 / 15,9:1 | 3:1 gráficos | ✅ |
| Marfil (ficha) sobre mesa | 5,7:1 | 3:1 | ✅ |
| Canto de ficha sobre mesa | 4,2:1 | 3:1 | ✅ |
| Ámbar de pista sobre mesa | 3,3:1 | 3:1 | ✅ (justo: el brillo debe ser ancho y animado) |
| Verde éxito / rojo error sobre papel | 4,6 / 5,8:1 | 4,5:1 | ✅ |
| Texto noche sobre panel noche | 11,6:1 | 4,5:1 | ✅ |

> El jade inicial `#2F7D6B` daba 4,4:1 sobre papel (no pasaba AA para texto); por eso se oscureció a `#2A7464`.

### 2.5 Daltonismo
Simulando deuteranopía y protanopía (Machado 2009), el **rojo y el verde de los símbolos quedan casi iguales** (contraste entre ellos 1,2–1,5:1), aunque los dos siguen contrastando bien con el marfil. Reglas:
- **Ningún par de fichas se distingue solo por color.** Familias distintas tienen formas distintas (círculos, cañas, caracteres).
- **Dragón rojo y dragón verde** deben tener **silueta diferente** (no el mismo glifo en dos colores).
- El set de **alto contraste** añade número/letra grande y fondo de color sólido distinto por familia.
- Los estados (pista, seleccionada, no válido) se comunican también con **forma o movimiento** (contorno grueso, pulso, sacudida), no solo con color.

## 3. Tipografía
| Uso | Fuente | Licencia | Notas |
|---|---|---|---|
| Texto de cuerpo y UI | **Atkinson Hyperlegible** (Next) | SIL OFL 1.1 | Diseñada para baja visión; distingue bien I/l/1, O/0 |
| Títulos y números grandes | **Nunito** (ExtraBold) | SIL OFL 1.1 | Redondeada y amable; para puntos, combos y títulos |
| Respaldo multi-idioma | **Noto Sans** (+ CJK más adelante) | SIL OFL 1.1 | |

- Escala (pt lógicos): cuerpo **18**, secundario 16 (solo etiquetas cortas), botón 20, título de ventana 26, título de pantalla 32, números de puntuación 28, texto de combo 40–56.
- Interlineado 1,35 en cuerpo. Mayúsculas solo en botones cortos; nunca párrafos en mayúsculas.
- **Ningún texto dentro de imágenes.**

## 4. Formas, luz y profundidad
- **Esquinas:** radio 12 dp en botones y tarjetas, 20 dp en ventanas, 10 % del ancho en fichas.
- **Luz:** una sola fuente, **arriba a la izquierda**. Sombras hacia abajo-derecha, suaves (desenfoque grande, opacidad 20–30 %).
- **Ficha:** cara plana marfil + canto inferior/derecho de 8–10 % del alto (volumen) + sombra suave sobre la mesa. Sin degradados fuertes.
- **Botón primario:** jade sólido, texto blanco, sombra corta; al pulsar baja 2 dp y pierde sombra.
- **Botón secundario:** papel con borde madera de 2 dp, texto tinta.
- **Iconos:** trazo grueso (2,5 dp a 24 dp), extremos redondeados, rellenos parciales; siempre con texto debajo en la barra inferior.

## 5. Fichas
- Proporción **4:5**. Producción de la cara a 240×300 px @3x.
- Zona útil del símbolo: 80 % del ancho y 75 % del alto, centrada (margen para el número de esquina arriba a la izquierda).
- **Número de esquina:** Nunito ExtraBold, 22 % del alto de la ficha, tinta, sobre círculo marfil.
- **Pares confusos a vigilar:** círculos 6/9, círculos 7/8, bambúes 7/8, caracteres 6/9 y 7/8, vientos Oeste/Norte. Soluciones: disposición de puntos muy distinta, número de esquina, prueba de legibilidad con mayores (Fase 10).
- Estados por código (ver plan, 6.2): seleccionada (contorno jade 4 dp + escala 1,05), pista (pulso ámbar), arrastrando (sombra mayor), no válido (sacudida + tinte rojo 150 ms), atenuada (gris 60 %).

## 6. Movimiento
- Duraciones: micro 120 ms, transición 250 ms, celebración 600–1200 ms. Curvas `easeOutCubic` (entrada) y `easeInOutSine` (bucles suaves). Rebote solo en el "snap" de las fichas.
- **Reducir animaciones:** sin partículas, sin sacudidas de cámara, transiciones de fundido de 150 ms.

## 7. Moodboard (por reunir, 20–30 referencias)
Guardar en `art-source/moodboard/` (privado, solo referencia; **no** se usa en el juego) con nota de la fuente:
1. Fotos de fichas de mahjong reales (marfil/hueso y bambú) — para volumen, canto y grosor del trazo.
2. Camelias (flor y hoja) y plantaciones de té — formas y verdes.
3. Interiores de casas de té con luz de tarde — paleta de madera y papel.
4. Cerámica celadón y jade — tonos del primario.
5. Papel washi / xuan — texturas muy sutiles para paneles.
6. Juegos casuales para adultos con buena legibilidad (como referencia de jerarquía y tamaño, no de estilo).
7. Sellos de tinta roja (hanko/印章) — para el sello del reto diario (diseño propio).
8. Farolillos de papel y abanicos — objetos de los trofeos mensuales.

Fuentes recomendadas: fotos propias, Unsplash/Pexels (solo referencia), Wikimedia Commons, museos con colecciones de dominio público.

## 8. Logo (provisional)
- Wordmark "Camellia Tiles" en Nunito ExtraBold + símbolo: **ficha de mahjong con una camelia** en lugar del símbolo.
- Versiones: horizontal, vertical, clara y oscura; el símbolo solo sirve de base para el icono adaptativo (capa foreground).
- Boceto en `docs/style/sketches/logo-sketch.svg`. El logo definitivo se dibuja **a mano** (no con IA) para poder registrar la marca.

## 9. Producción del arte: propuesta
**Recomendación: mixto.**
| Bloque | Quién | Motivo |
|---|---|---|
| Placeholders (Fases 3–6) | En casa (Kenney CC0 + rectángulos) | Coste cero, no bloquea el desarrollo |
| UI, iconos, paneles 9-slice | En casa (vector simple en Figma/Inkscape) | Estilo plano, fácil de mantener |
| 42 fichas clásicas + 42 alto contraste | En casa o encargo a ilustrador vectorial | Es el asset más visible; encargarlo si el presupuesto lo permite |
| Logo e icono | Encargo (o en casa con revisión) | Marca registrable, revisión 4.3 de Apple |
| Fondos (4) y postales | Encargo a ilustrador | Arte raster más costoso |
| Música | Encargo o biblioteca con licencia de juegos | Calidad y licencia clara |
| Efectos de sonido | jsfxr + bibliotecas CC0 | Coste bajo |

Toda pieza se registra en `docs/ASSET_LICENSES.md` (se crea en la Fase 1).
