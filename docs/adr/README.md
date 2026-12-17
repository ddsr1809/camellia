# Registro de decisiones de arquitectura (ADR)

Cada decisión técnica importante se registra en un archivo numerado para saber **qué** se decidió,
**por qué** y **qué alternativas** se descartaron. Un ADR aceptado no se edita: si la decisión
cambia, se escribe uno nuevo que lo sustituye y se marca el antiguo como «Sustituida por ADR-XXXX».

Para crear uno: copiar `0000-plantilla.md` con el siguiente número y un título corto.

| ADR | Decisión | Estado |
|---|---|---|
| [0001](0001-stack-tecnologico.md) | Stack: TypeScript + Phaser 4 + Capacitor, UI en HTML | Aceptada |
| [0002](0002-monorepo-y-paquetes.md) | Monorepo pnpm con paquetes internos en TypeScript fuente | Aceptada |
| [0003](0003-capa-de-plataforma.md) | Capa de plataforma con interfaces e implementaciones por plataforma | Aceptada |
| [0004](0004-assets-y-git-lfs.md) | Pipeline de assets, Git LFS y registro de licencias | Aceptada |
| [0005](0005-reglas-solver-y-generador.md) | Reglas del núcleo, solver y generador de niveles | Aceptada |
| [0006](0006-prototipo-jugable.md) | Prototipo jugable: render HiDPI, fichas placeholder, entrada y Android de depuración | Aceptada |
| [0007](0007-ayudas-combos-y-puntuacion.md) | Ayudas, combos, puntuación y estrellas; partidas reproducibles con barajar y deshacer | Aceptada |
| [0008](0008-progresion-modos-y-guardado.md) | Curva de niveles por modo, guardado versionado, menús, tutorial interactivo y tiempo límite de Experto | Aceptada |
| [0009](0009-reto-diario-trofeos-y-logros.md) | Reto diario sin servidor, calendario, trofeos mensuales, logros, monedas y recordatorio | Aceptada |
| [0010](0010-arte-audio-accesibilidad-e-idiomas.md) | Arte final por código y SVG (sin atlas), audio sintetizado, ajustes de accesibilidad, temas e idioma elegible | Aceptada |
| [0011](0011-integracion-nativa-android.md) | Integración nativa Android: plataforma Capacitor, guardado nativo con migración, splash, borde a borde, firma, versión, AAB en el CI e iconos | Aceptada |
