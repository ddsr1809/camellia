# ADR-0004: Pipeline de assets, Git LFS y registro de licencias

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809

## Contexto
El juego tendrá cientos de assets (84 caras de ficha al lanzar, fondos, UI, efectos, audio) que
se editan en herramientas distintas y deben cumplir límites de tamaño (atlas ≤ 2048 px, descarga
inicial ≤ 60 MB) y de licencia (solo assets propios o con licencia comercial).

## Decisión
- **Fuentes** en `art-source/` y **exportados** en `apps/client/public/assets/`, generados por
  `pnpm assets:build` (nunca a mano).
- **Git LFS** para los binarios de ambas carpetas (`.gitattributes`). Los SVG quedan fuera de LFS
  porque son texto y sus diffs se pueden revisar.
- **Convención de nombres** con prefijo de tipo y sufijos `@2x`/`@3x`/`.9` (plan maestro §6.10).
- **SVG a tamaño lógico (1x)**; la exportación genera @2x y @3x. Los raster se dibujan a 3x.
- **`docs/ASSET_LICENSES.md`** obligatorio: una fila por asset o paquete, con patrones.
- **`pnpm assets:check`** en el CI: nombres, extensiones, dimensiones, peso por archivo,
  presupuesto total (45 MB para assets), atlas con su JSON y licencias. Funciona sin descargar LFS
  (lee el tamaño de los punteros) para no gastar cuota en cada ejecución del CI.
- Herramientas: **sharp** (SVG → PNG, PNG/JPG → WebP) y **ffmpeg** del sistema (audio → M4A/AAC
  normalizado). Los límites viven en `tools/assets/config.mjs`.
- Versión 1 sin atlas: el empaquetado (free-tex-packer o TexturePacker) llega en la Fase 4 con los
  primeros sprites finales.

## Alternativas consideradas
- Guardar binarios en Git normal: el repositorio crecería con cada versión de cada imagen.
- No versionar los exportados y generarlos en el CI: exige sharp, ffmpeg y LFS en cada build, y
  hace los builds más lentos y frágiles. Se puede revisar más adelante.

## Consecuencias
- Cada máquina necesita `git lfs install` antes de añadir arte.
- GitHub da 1 GB de almacenamiento y 1 GB/mes de transferencia de LFS gratis; vigilarlo cuando
  llegue el arte final (Fase 7) y, si hace falta, comprar un paquete de datos.
- El Android build del CI (Fase 8) sí tendrá que descargar LFS.
