import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: la misma build sirve en Capacitor (Fase 8), itch.io y subcarpetas (Fase 18).
  base: './',
  server: {
    host: true, // accesible desde el teléfono en la misma red para probar en dispositivo
    port: 5173,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    // `dist/assets/` queda para el arte de `public/assets/`; el JS/CSS empaquetado va aparte.
    assetsDir: 'bundle',
    // Phaser ocupa ~1,5 MB minificado; el aviso por defecto (500 kB) no aporta nada aquí.
    chunkSizeWarningLimit: 2000,
  },
});
