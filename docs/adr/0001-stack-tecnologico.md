# ADR-0001: Stack tecnológico

- **Estado:** Aceptada
- **Fecha:** 2026-12-16
- **Decide:** ddsr1809 (decisión D2 del GDD)

## Contexto
El juego sale primero en Android, después en iOS, luego en línea (cuentas, rankings, multijugador)
y en web y escritorio. El público son adultos y adultos mayores: texto nítido, grande y accesible.
La lógica tiene que poder ejecutarse igual en el cliente y en el servidor (anti-trampas,
multijugador con el mismo tablero).

## Decisión
- **TypeScript** en todo el proyecto (cliente, lógica y, más adelante, servidor).
- **Phaser 4** (4.3.x) para dibujar el tablero, las fichas y los efectos (WebGL con respaldo Canvas).
- **Interfaz en HTML/CSS** encima del canvas (vanilla en la Fase 1; Preact si los menús lo piden en
  la Fase 5): texto nítido, escala con la fuente del sistema, se traduce fácil y lo leen los
  lectores de pantalla.
- **Vite** (8.x) para desarrollo y build.
- **Capacitor** (8 o posterior) para generar las apps de Android (Fase 8) e iOS (Fase 13).
- **pnpm** (10.x) y **Node.js 22 LTS**.
- **TypeScript 6.0.x** (no 7): typescript-eslint 8 solo admite TypeScript < 6.1. Se sube a TS 7
  cuando typescript-eslint lo soporte.
- Calidad: **ESLint 10** (flat config, reglas con tipos) + **Prettier 3** + **Vitest 5**.

## Alternativas consideradas
Unity, Godot 4 y Flutter + Flame (comparativa en el plan maestro §3). Unity y Godot ganan en
consolas pero pierden en web y en compartir la lógica con el servidor; Flutter es viable, pero
TypeScript permite usar el mismo `core` en el servidor en línea (Nakama tiene módulos en TS).

## Consecuencias
- Un solo lenguaje y la misma lógica en cliente, servidor, web y escritorio.
- Iteración rápida en el navegador.
- El juego corre en un WebView en Android/iOS: hay que vigilar el rendimiento en gama baja
  (atlas ≤ 2048 px, pocas partículas, perfilar desde la Fase 3).
- Las consolas exigirían rehacer el render en otro motor (solo `core` se reutiliza).
