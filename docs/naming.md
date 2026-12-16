# Nombre e identidad del juego

> Estado: **propuesta (Fase 0)**. Decisión pendiente de ddsr1809. Búsqueda preliminar hecha el 16 dic 2026 con buscador web (App Store, Play Store vía BlueStacks/MuMu, portales web, Steam, Microsoft Store).
> **No sustituye** una búsqueda formal de marcas ni la comprobación de dominios en un registrador.

## 1. Criterios
1. **Propio y distintivo** (requisito legal y de la guía 4.3 de Apple): nada que recuerde a "Daily Mahjong Match" / Big Cake.
2. **Fácil de leer y pronunciar** en español, inglés y portugués; sin tildes ni caracteres especiales en el nombre base (paquete, dominio, URLs).
3. **Encaja con la dirección de arte** (té y jardín de camelias) y deja sitio a una mascota.
4. **Título de tienda** = nombre propio + palabra clave genérica para ASO, p. ej. `Camellia Tiles: Mahjong Match` (las palabras genéricas "mahjong" y "match" no son exclusivas de nadie, pero no deben formar el nombre de marca).

## 2. Qué está saturado (evitar como nombre principal)
La búsqueda muestra muchos juegos con estas palabras, así que no sirven como marca:
- **Mahjong Match / Daily Mahjong Match / Mahjong Match Game** (varios estudios, incluido el de referencia).
- **Mahjong Slide, Dream Slide Mahjong, Slide Mahjong Link, Romantic Mahjong Slide** (la mecánica de deslizar ya tiene muchos nombres con "Slide").
- **Jade Mahjong** (4,9★, 55 K valoraciones en App Store), **Koi Mahjong**, **Sparrow Mahjong / Sparrow Solitaire**, **Mahjong Garden**, **Tile Garden** (varios), **Mahjong Bloom**, **Mahjong Tea House** (麻将茶馆), **Twin Tiles**, **Tile Pairs**, **Tile Charm**, **Charm Mahjong**, **Lanterns**.

## 3. Candidatos

| # | Nombre | Idea | Resultado de la búsqueda preliminar | Riesgo |
|---|---|---|---|---|
| **1** | **Camellia Tiles** | La camelia es la planta del té (*Camellia sinensis*): une "té" y "jardín" en una sola imagen; flor fácil de convertir en logo, sello y mascota | No apareció ningún juego con ese nombre. Existe una alfombrilla de mahjong llamada "Camellia" de la marca OH MY MAHJONG (producto físico, otra categoría) | Bajo-medio: evitar "Camellia Mahjong" como marca por esa alfombrilla |
| 2 | Teacup Tiles | Aliteración, muy clara en inglés | No apareció un juego con ese nombre; existe "Teacup Manor" (triple-match, otro nombre) | Medio: "teacup" es común en juegos casuales |
| 3 | Chá Tiles | "Chá" = té en portugués y en chino (茶 chá) | Sin resultados de juegos | Medio-alto: la tilde complica dominio y paquete; "chatiles" se lee raro |

**Recomendación: Camellia Tiles.**
- Paquete Android: `com.<tu-dominio>.camelliatiles` (definitivo e **inmutable** tras publicar). El APK de depuración de la Fase 3 usa `com.ddsr1809.camelliatiles` de forma **provisional**; confirmarlo o cambiarlo antes de la primera subida a Google Play (Fase 8).
- Dominios a comprobar: `camelliatiles.com`, `camelliatiles.app`, `camelliatiles.game`.
- Redes: `@camelliatiles` (Instagram, TikTok, YouTube, Facebook).
- Mascota opcional: un **gato** o un **panda rojo** con una camelia (para la revisión 4.3 y para las celebraciones).

## 4. Lista de comprobación antes de decidir (la hace ddsr1809)
- [ ] Buscar el nombre exacto en **Google Play** (app y en la web play.google.com) y en la **App Store** (web y app, varios países).
- [ ] Buscar en **Steam**, **itch.io**, **Poki** y **CrazyGames**.
- [ ] Comprobar dominios en un registrador (Namecheap, Porkbun, Cloudflare Registrar…).
- [ ] Buscar la marca en la **WIPO Global Brand Database** y en la oficina del país donde se publique la cuenta (USPTO en EE. UU., EUIPO en la UE, IMPI en México, INPI en Brasil…), clases **9** (software/juegos descargables) y **41** (servicios de entretenimiento en línea).
- [ ] Comprobar los nombres de usuario en redes.
- [ ] Decir el nombre en voz alta en es/en/pt y escribirlo sin mirar (¿se entiende al dictarlo?).
- [ ] Registrar la decisión en este documento y en un ADR.

## 5. Si se elige otro nombre
Basta con cambiar el nombre provisional en: `docs/gdd.md` (cabecera), `docs/wireframes.md` (splash), `docs/style-guide.md` (§8) y el boceto `docs/style/sketches/logo-sketch.svg`. El nombre del repositorio y de los paquetes internos (`mahjong`) no cambia.
