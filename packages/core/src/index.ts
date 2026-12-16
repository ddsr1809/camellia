/**
 * @mahjong/core: lógica pura del juego.
 *
 * Fase 1 solo deja el paquete preparado. Las reglas, el solver y el generador llegan en la Fase 2.
 */

/**
 * Versión del formato de la lógica. Se incrementa cuando un cambio en las reglas hace que
 * `semilla + movimientos` ya no reproduzca la misma partida (afecta a repeticiones y validación).
 */
export const CORE_RULES_VERSION = 1;
