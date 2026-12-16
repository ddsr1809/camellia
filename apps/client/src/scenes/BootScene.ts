import { Scene, WEBGL } from 'phaser';
import { colors } from '../theme';

export interface BootSceneOptions {
  /** Se llama cuando Phaser ha creado la escena (el renderizador ya funciona). */
  onReady: (renderer: 'webgl' | 'canvas') => void;
}

/**
 * Escena vacía de la Fase 1: solo pinta la mesa y avisa de que el motor arrancó.
 * En la Fase 3 la sustituyen la precarga de assets y la escena de juego.
 */
export class BootScene extends Scene {
  private readonly options: BootSceneOptions;

  constructor(options: BootSceneOptions) {
    super({ key: 'boot' });
    this.options = options;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(colors.table);
    const renderer = this.game.renderer.type === WEBGL ? 'webgl' : 'canvas';
    this.options.onReady(renderer);
  }
}
