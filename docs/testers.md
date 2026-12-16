# Testers para la prueba cerrada (Fase 10)

> Empieza en la Fase 7 (plan maestro §7, Fase 10). Reclutar ahora da margen: la prueba cerrada de
> Google Play no puede empezar hasta que haya suficientes testers inscritos.

## Por qué hace falta
- **Requisito de Google Play** (plan §7, Fase 10): las cuentas de desarrollador **personales**
  creadas después del 13 nov 2023 deben hacer una prueba cerrada con **al menos 12 testers
  inscritos durante 14 días seguidos** antes de pedir acceso a producción. Las cuentas de
  organización están exentas. Comprobar la norma vigente en la Consola de Play antes de empezar.
- **Legibilidad con el público objetivo:** el juego es para adultos y adultos mayores; las fichas,
  el texto y los ajustes de accesibilidad se validan con ellos (ADR-0010).

## Objetivo
- **15–25 testers** inscritos (margen sobre los 12 por si alguien se da de baja), de los que:
  - al menos la mitad de **55 años o más**;
  - varios con **teléfonos de gama baja** (2–3 GB de RAM) y Android antiguo (7–10);
  - alguno con **tablet** y alguno con letra del sistema grande o problemas de visión;
  - hablantes de **español, inglés y portugués**.

## Dónde buscar
1. Familia, amigos y compañeros (el núcleo más fiable para los 14 días).
2. Grupos locales: centros de mayores, clubes de lectura o de juegos de mesa, parroquias,
   asociaciones vecinales.
3. Comunidades de intercambio de testers de Google Play (foros y grupos de desarrolladores
   independientes). Útiles para llegar a 12, menos útiles para opinar sobre la legibilidad.
4. Redes propias del juego cuando existan (página web, publicaciones de eventos).

## Qué se pide a cada tester
- Una **cuenta de Google** (la que usa en Play Store) para añadirla a la lista de la prueba.
- Instalar la versión de prueba desde el enlace de inscripción y **no desinstalarla durante 14
  días**.
- Jugar **unos minutos al día** (el reto diario basta) y contestar un formulario corto al final
  (y cuando algo falle).

## Formulario de inscripción (mínimo de datos)
| Campo | Para qué |
|---|---|
| Nombre o apodo | Saber a quién escribir |
| Correo de la cuenta de Google | Añadirlo a la prueba cerrada |
| Modelo del teléfono o tablet y versión de Android | Cubrir la matriz de dispositivos (Fase 10) |
| Franja de edad (menos de 40, 40–54, 55–69, 70 o más) | Asegurar el público objetivo |
| Idioma preferido | Probar es, en y pt |
| ¿Usa letra grande en el teléfono? (sí/no) | Probar la escala de texto |
| Consentimiento | Usar sus respuestas para mejorar el juego; borrarlas al acabar la prueba |

No pedir más datos de los necesarios. Guardar la lista fuera del repositorio (nunca en Git).

## Mensaje de invitación

**Español**
> ¡Hola! Estoy terminando **Camellia Tiles**, un juego tranquilo de emparejar fichas de mahjong,
> con fichas grandes y fáciles de ver y un reto nuevo cada día. ¿Me ayudas a probarlo? Solo hace
> falta un teléfono o tablet Android, jugar unos minutos al día durante dos semanas y contarme qué
> te parece. Si te apuntas, te envío el enlace. ¡Gracias!

**English**
> Hi! I'm finishing **Camellia Tiles**, a relaxing mahjong tile-matching game with big, easy-to-read
> tiles and a new challenge every day. Would you help me test it? All you need is an Android phone
> or tablet, a few minutes a day for two weeks, and your honest opinion. If you're in, I'll send
> you the link. Thank you!

**Português**
> Olá! Estou terminando o **Camellia Tiles**, um jogo tranquilo de combinar peças de mahjong, com
> peças grandes e fáceis de ver e um desafio novo a cada dia. Você me ajuda a testar? Só precisa de
> um celular ou tablet Android, jogar alguns minutos por dia durante duas semanas e me dizer o que
> achou. Se topar, eu mando o link. Obrigado!

## Formulario de opinión (al final de los 14 días)
1. ¿Se distinguen bien las fichas? ¿Alguna se confunde con otra? (con capturas si es posible)
2. ¿El texto se lee bien? ¿Cambiaste el tamaño de fichas o de texto en Ajustes?
3. ¿Probaste las fichas de alto contraste? ¿Cuáles prefieres?
4. ¿Algo fue lento, se cortó o perdió tu progreso?
5. ¿La música y los sonidos te gustan, molestan o los quitaste?
6. Del 1 al 5, ¿lo seguirías jugando? ¿Por qué?

## Seguimiento
Una hoja privada (fuera del repositorio) con una fila por tester:

| Tester | Dispositivo / Android | Edad | Idioma | Invitado | Inscrito | Día 1 | Día 14 | Opinión |
|---|---|---|---|---|---|---|---|---|

## Calendario
- **Fase 7 (ahora):** preparar formulario y mensaje, empezar a invitar.
- **Fase 8–9:** confirmar a los 15–25 testers y sus cuentas de Google.
- **Fase 10:** crear la prueba cerrada en la Consola de Play, añadir las cuentas, enviar el enlace
  y contar 14 días seguidos con 12 o más inscritos.
