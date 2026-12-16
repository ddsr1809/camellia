import { tileDesign } from '@mahjong/content';
import {
  type Board,
  canMatch,
  type Cell,
  type Direction,
  getSlideRange,
  getTile,
  listTiles,
  MAX_COMBO_LEVEL,
  type Move,
  type MoveResult,
  type PairScore,
  previewSlide,
  sameCell,
  type Tile,
  type TileShift,
} from '@mahjong/core';
import { type GameObjects, type Input, Scene, WEBGL } from 'phaser';
import {
  alongDirection,
  clampDragOffset,
  directionVector,
  DRAG_THRESHOLD_DP,
  dragDirection,
  slideTowards,
  snapDistance,
} from '../game/gestures';
import {
  type BoardLayout,
  cellAt,
  cellCenter,
  computeBoardLayout,
  MIN_TILE_DP,
  type Rect,
} from '../game/layout';
import type { GameSession } from '../game/session';
import { drawBoardMat, matShadow } from '../render/boardMat';
import {
  CONFETTI_FRAMES,
  drawFx,
  drawTileHighlight,
  drawTileShadow,
  FX_SIZE,
  type FxName,
} from '../render/effects';
import type { TileArt } from '../render/tileArt';
import {
  drawTile,
  drawTileGlow,
  faceColorOf,
  type TileStyle,
  tileTextureSize,
} from '../render/tileTextures';
import { colorNumber } from '../theme';
import { BOARD_THEMES, type BoardTheme, TILE_SIZING, type TileSizing } from '../themes';

export type FeedbackEvent =
  | 'select'
  | 'deselect'
  | 'match'
  | 'invalid'
  | 'bounce'
  | 'snap'
  | 'win'
  | 'blocked'
  | 'combo'
  | 'comboMaster'
  | 'slide'
  | 'deal';

/** Un par terminó de salir del tablero (para los puntos flotantes y los textos de combo). */
export interface PairClearedInfo {
  readonly score: PairScore | null;
  /** Primera vez que la racha llega al nivel máximo: celebración "Combo Master". */
  readonly master: boolean;
  /** Centro del par en píxeles CSS (para colocar el texto en la capa HTML). */
  readonly x: number;
  readonly y: number;
}

type AppliedMove = Extract<MoveResult, { ok: true }>;

export interface GameSceneHooks {
  /** El motor está listo (ya se puede llamar a `setSession`). */
  onReady(renderer: 'webgl' | 'canvas'): void;
  /** Área libre para el tablero, en píxeles CSS (la mide la capa HTML entre el HUD y la barra inferior). */
  getBoardArea(): Rect;
  /** Primer contacto del jugador con el tablero (desbloquea el audio y arranca el cronómetro). */
  onInteraction(): void;
  /** Se aplicó un movimiento válido (actualizar HUD). */
  onMove(move: Move, result: AppliedMove): void;
  /** Terminó la animación de salida de un par. */
  onPairCleared(info: PairClearedInfo): void;
  /** Terminaron las animaciones y el tablero quedó ganado o bloqueado. */
  onEnd(status: 'won' | 'blocked'): void;
  /** El tablero se recolocó (cambio de tamaño): lo que se dibuja encima en HTML debe moverse. */
  onLayout(): void;
  /** Sonido y vibración. `level`: nivel de combo. */
  feedback(event: FeedbackEvent, level?: number): void;
}

/** Duraciones de la guía de estilo §6 (ms). */
const MICRO_MS = 120;
const TRANSITION_MS = 250;
const SLIDE_MS_PER_CELL = 70;
const SHUFFLE_MS = 420;
const HINT_PULSE_MS = 600;
const CELEBRATION_MS = 1100;

const DEPTH_MAT = -1;
const DEPTH_TILE = 0;
const DEPTH_RAISED = 10_000;
const DEPTH_HINT = 15_000;
const DEPTH_OUTLINE = 20_000;
const DEPTH_FX = 30_000;

/** Escala de la ficha levantada al arrastrar (plan §6.2: "sombra más grande + elevación"). */
const LIFT_SCALE = 1.04;

const FX_NAMES: readonly FxName[] = [
  'fx_spark',
  'fx_star_small',
  'fx_ring',
  'fx_burst',
  'fx_rays',
  'fx_hint_arrow',
  'fx_trail',
  'fx_confetti',
];

/** Apariencia del tablero (Ajustes → Apariencia y Accesibilidad). */
export interface BoardVisual {
  readonly theme: BoardTheme;
  readonly style: TileStyle;
  readonly sizing: TileSizing;
}

/** Calidad de los efectos: `low` en gama baja (menos partículas, sin estela). */
export type EffectsQuality = 'high' | 'low';

/** Objeto que sigue a una ficha (brillo de pista o sombra de arrastre). */
interface Follower {
  readonly object: GameObjects.Image;
  readonly target: GameObjects.Image;
  readonly dx: number;
  readonly dy: number;
}

interface HintState {
  readonly move: Move;
  readonly followers: Follower[];
  readonly statics: GameObjects.Image[];
}

interface DragState {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly cell: Cell;
  readonly tile: Tile | null;
  dir: Direction | null;
  /** Fichas del bloque (la primera es la arrastrada) y su celda de partida. */
  block: { sprite: GameObjects.Image; cell: Cell }[];
  maxDistance: number;
  offset: number;
  distance: number;
}

/**
 * Escena del tablero. Dibuja las fichas, gestiona tocar y arrastrar (GDD §3.3–3.4), muestra las
 * ayudas (pista, barajar y deshacer, GDD §3.6) y anima los cambios y los efectos de combo
 * (GDD §5.2). Las reglas viven en `@mahjong/core`; el estado de la partida en `GameSession`.
 * Trabaja en píxeles físicos del canvas (ver `main.ts`).
 */
export class GameScene extends Scene {
  private readonly hooks: GameSceneHooks;
  private session: GameSession | null = null;
  private layout: BoardLayout | null = null;
  private readonly sprites = new Map<number, GameObjects.Image>();
  private textureSizeKey = '';
  private readonly textureKeys = new Set<string>();
  private selectOutline!: GameObjects.Image;
  private partnerOutline!: GameObjects.Image;
  private dragShadow!: GameObjects.Image;
  private selectTarget: GameObjects.Image | null = null;
  private partnerTarget: GameObjects.Image | null = null;
  private shadowTarget: GameObjects.Image | null = null;
  private sparks: GameObjects.Particles.ParticleEmitter | null = null;
  private stars: GameObjects.Particles.ParticleEmitter | null = null;
  private trail: GameObjects.Particles.ParticleEmitter | null = null;
  private confetti: GameObjects.Particles.ParticleEmitter | null = null;
  private mat!: GameObjects.Image;
  private matKey = '';
  private readonly art: TileArt;
  private visual: BoardVisual = {
    theme: BOARD_THEMES.garden,
    style: {
      base: 'ivory',
      set: 'classic',
      cornerNumbers: true,
      windLetters: ['E', 'S', 'W', 'N'],
      symbolScale: 1,
    },
    sizing: TILE_SIZING.normal,
  };
  private quality: EffectsQuality = 'high';
  /** Última posición en la que se soltó estela al arrastrar. */
  private trailFrom: { x: number; y: number } | null = null;
  private hint: HintState | null = null;
  /** Nivel de combo del último par que salió (para celebrar solo al llegar al máximo). */
  private lastComboLevel = 0;
  private selected: Cell | null = null;
  private drag: DragState | null = null;
  private inputEnabled = true;
  private reducedMotion = false;
  private warnedSmallTiles = false;
  /** Pares que aún se están animando: el final de partida se anuncia cuando llegan a 0. */
  private pendingPairs = 0;
  /** Tutorial: solo estas celdas responden y el resto del tablero se atenúa. */
  private focus: readonly Cell[] | null = null;

  constructor(hooks: GameSceneHooks, art: TileArt) {
    super({ key: 'game' });
    this.hooks = hooks;
    this.art = art;
  }

  create(): void {
    // El canvas es transparente: el fondo del tema es CSS (`#game`) y el tapete se dibuja aquí.
    for (const name of FX_NAMES) {
      if (this.textures.exists(name)) continue;
      const texture = this.textures.addCanvas(name, drawFx(name));
      if (name === 'fx_confetti' && texture) {
        const size = FX_SIZE.fx_confetti;
        for (let i = 0; i < CONFETTI_FRAMES; i++)
          texture.add(String(i), 0, i * size, 0, size, size);
      }
    }
    this.mat = this.add.image(0, 0, '__DEFAULT').setVisible(false).setDepth(DEPTH_MAT);
    this.selectOutline = this.add
      .image(0, 0, '__DEFAULT')
      .setVisible(false)
      .setTint(colorNumber('jade'))
      .setDepth(DEPTH_OUTLINE);
    this.partnerOutline = this.add
      .image(0, 0, '__DEFAULT')
      .setVisible(false)
      .setTint(colorNumber('hint'))
      .setDepth(DEPTH_OUTLINE);
    this.dragShadow = this.add.image(0, 0, '__DEFAULT').setVisible(false);

    this.input.on('pointerdown', (p: Input.Pointer) => this.onPointerDown(p));
    this.input.on('pointermove', (p: Input.Pointer) => this.onPointerMove(p));
    this.input.on('pointerup', (p: Input.Pointer) => this.onPointerUp(p));
    this.input.on('pointerupoutside', (p: Input.Pointer) => this.onPointerUp(p));
    this.scale.on('resize', () => this.relayout());

    this.hooks.onReady(this.game.renderer.type === WEBGL ? 'webgl' : 'canvas');
  }

  override update(): void {
    syncOutline(this.selectOutline, this.selectTarget);
    syncOutline(this.partnerOutline, this.partnerTarget);
    this.syncDragShadow();
    for (const f of this.hint?.followers ?? []) {
      if (f.target.active) f.object.setPosition(f.target.x + f.dx, f.target.y + f.dy);
    }
  }

  // -------------------------------------------------------------------------------------------
  // API para el controlador
  // -------------------------------------------------------------------------------------------

  /** Muestra una partida nueva (o reiniciada) con la animación de reparto. */
  setSession(session: GameSession): void {
    this.cancelDrag();
    this.clearSelection();
    this.clearHint();
    this.focus = null;
    this.pendingPairs = 0;
    this.lastComboLevel = 0;
    for (const sprite of this.sprites.values()) sprite.destroy();
    this.sprites.clear();
    this.session = session;
    this.relayout();
    this.dealIn();
  }

  /** Bloquea el tablero mientras hay una ventana abierta (pausa, victoria, bloqueo). */
  setInputEnabled(enabled: boolean): void {
    this.inputEnabled = enabled;
    if (!enabled) this.cancelDrag();
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  setQuality(quality: EffectsQuality): void {
    this.quality = quality;
  }

  /** Calidad de efectos en uso (para el indicador de rendimiento `?perf=1`). */
  get qualityLabel(): EffectsQuality {
    return this.quality;
  }

  /** Cambia tema, set de fichas, número de esquina o tamaño: se redibujan las texturas. */
  setVisual(visual: BoardVisual): void {
    this.visual = visual;
    this.textureSizeKey = '';
    this.relayout();
  }

  /** Las caras finales terminaron de decodificarse (o se cargó la fuente): redibujar. */
  refreshArt(): void {
    this.textureSizeKey = '';
    this.relayout();
  }

  /** Victoria (plan §6.5): lluvia de confeti sobre el tablero. */
  celebrateWin(): void {
    const layout = this.layout;
    if (!layout || this.reducedMotion || !this.confetti) return;
    const { x, y, width } = layout.bounds;
    const count = this.quality === 'low' ? 40 : 110;
    for (let i = 0; i < count; i++) {
      this.confetti.emitParticleAt(x + Math.random() * width, y - layout.tileHeight * 0.5, 1);
    }
  }

  /** Recalcula el tablero al cambiar el tamaño de la ventana o del HUD. */
  relayout(): void {
    const session = this.session;
    if (!session) return;
    this.cancelDrag();
    const dpr = 1 / this.scale.zoom;
    const css = this.hooks.getBoardArea();
    // HUD oculto (pantallas de menú): no hay hueco que medir; se recoloca al volver.
    if (css.width <= 0 || css.height <= 0) return;
    const area: Rect = {
      x: css.x * dpr,
      y: css.y * dpr,
      width: css.width * dpr,
      height: css.height * dpr,
    };
    const board = session.board;
    // Dos pasadas: el margen del tapete depende del tamaño de ficha que salga.
    const { gapRatio, matRatio, maxTileDp } = this.visual.sizing;
    const options = { dpr, gapRatio, maxTileDp };
    const first = computeBoardLayout(area, board.rows, board.cols, options);
    const { pad, rim, shadow } = matFrame(first.tileWidth, matRatio);
    const inset = pad + rim + shadow;
    this.layout = computeBoardLayout(
      {
        x: area.x + inset,
        y: area.y + inset,
        width: area.width - inset * 2,
        height: area.height - inset * 2,
      },
      board.rows,
      board.cols,
      options,
    );
    if (this.layout.tileWidthDp < MIN_TILE_DP && !this.warnedSmallTiles) {
      this.warnedSmallTiles = true;
      console.warn(
        `[tablero] ficha de ${this.layout.tileWidthDp.toFixed(1)} dp (< ${MIN_TILE_DP} dp) en ${board.cols}×${board.rows}`,
      );
    }
    this.refreshTextures();
    this.syncSprites(board);
    this.applyFocus();
    const hint = this.hint?.move;
    if (hint) this.showHint(hint);
    this.hooks.onLayout();
  }

  /** Centro y ancho de una celda en píxeles CSS (para dibujar encima en la capa HTML). */
  cellPosition(
    cell: Cell,
  ): { readonly x: number; readonly y: number; readonly size: number } | null {
    const layout = this.layout;
    if (!layout) return null;
    const dpr = 1 / this.scale.zoom;
    const { x, y } = cellCenter(layout, cell);
    return { x: x / dpr, y: y / dpr, size: layout.tileWidth / dpr };
  }

  /**
   * Tutorial (wireframe 2.12): solo `cells` responden a los toques y el resto de fichas se atenúa.
   * `null` lo quita.
   */
  setFocus(cells: readonly Cell[] | null): void {
    this.focus = cells && cells.length > 0 ? cells : null;
    if (this.focus) this.clearSelection();
    this.applyFocus();
  }

  /** Tiempo agotado en Experto: el tablero se apaga como al bloquearse y deja de responder. */
  showTimeUp(): void {
    this.cancelDrag();
    this.clearSelection();
    this.clearHint();
    for (const sprite of this.sprites.values()) sprite.setTint(0x9a9a9a);
  }

  /** Pista (GDD §3.6): brillo ámbar que late en el par; si es un deslizamiento, flecha y destino. */
  showHint(move: Move): void {
    const session = this.session;
    const layout = this.layout;
    this.clearHint();
    if (!session || !layout) return;
    this.clearSelection();
    const board = session.board;
    const targets: GameObjects.Image[] = [];
    const statics: GameObjects.Image[] = [];
    const glowKey = this.sizedTexture('tile_glow', drawTileGlow);
    const hintColor = colorNumber('hint');

    if (move.type === 'tap') {
      targets.push(...[this.spriteAt(move.a), this.spriteAt(move.b)].filter(isSprite));
    } else {
      const v = directionVector(move.dir);
      const preview = previewSlide(board, move.from, move.dir, move.distance);
      const dragged = this.spriteAt(move.from);
      if (dragged) targets.push(dragged);
      const partner = preview?.partner;
      if (partner && preview) {
        // La pareja puede ir dentro del bloque empujado: se busca su celda antes de deslizar.
        const inBlock = preview.block.find(
          (cell) =>
            cell.row + v.dy * move.distance === partner.row &&
            cell.col + v.dx * move.distance === partner.col,
        );
        const sprite = this.spriteAt(inBlock ?? partner);
        if (sprite) targets.push(sprite);
      }
      const from = cellCenter(layout, move.from);
      const to = cellCenter(layout, {
        row: move.from.row + v.dy * move.distance,
        col: move.from.col + v.dx * move.distance,
      });
      statics.push(
        this.add.image(to.x, to.y, glowKey).setTint(hintColor).setAlpha(0.5).setDepth(DEPTH_HINT),
      );
      const arrow = this.add
        .image((from.x + to.x) / 2, (from.y + to.y) / 2, 'fx_hint_arrow')
        .setTint(hintColor)
        .setRotation(Math.atan2(v.dy, v.dx))
        .setScale((layout.tileWidth * 0.8) / FX_SIZE.fx_hint_arrow)
        .setDepth(DEPTH_HINT + 2);
      statics.push(arrow);
      if (!this.reducedMotion) {
        const pitch = v.dx !== 0 ? layout.pitchX : layout.pitchY;
        this.tweens.add({
          targets: arrow,
          x: arrow.x + v.dx * pitch * 0.25,
          y: arrow.y + v.dy * pitch * 0.25,
          duration: HINT_PULSE_MS,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    const highlightKey = this.sizedTexture('tile_highlight', drawTileHighlight);
    const followers: Follower[] = [];
    for (const target of targets) {
      const glow = this.add.image(target.x, target.y, glowKey).setTint(hintColor);
      const shine = this.add.image(target.x, target.y, highlightKey).setAlpha(0.7);
      glow.setDepth(DEPTH_HINT);
      shine.setDepth(DEPTH_HINT + 1);
      followers.push(
        { object: glow, target, dx: 0, dy: 0 },
        { object: shine, target, dx: 0, dy: 0 },
      );
    }
    if (!this.reducedMotion && followers.length > 0) {
      this.tweens.add({
        targets: followers.map((f) => f.object),
        alpha: { from: 1, to: 0.35 },
        duration: HINT_PULSE_MS,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    this.hint = { move, followers, statics };
  }

  clearHint(): void {
    const hint = this.hint;
    if (!hint) return;
    this.hint = null;
    for (const object of [...hint.followers.map((f) => f.object), ...hint.statics]) {
      this.tweens.killTweensOf(object);
      object.destroy();
    }
  }

  /**
   * Lleva el tablero al estado actual de la sesión tras barajar o deshacer: las fichas vuelan a su
   * celda nueva y las que reaparecen (deshacer) entran con un pequeño salto. Devuelve la duración.
   */
  transitionToBoard(kind: 'shuffle' | 'undo'): number {
    const session = this.session;
    const layout = this.layout;
    if (!session || !layout) return 0;
    this.cancelDrag();
    this.clearSelection();
    this.clearHint();
    this.lastComboLevel = 0;
    const alive = new Set<number>();
    let longest = 0;
    let moved = 0;
    for (const { tile, cell } of listTiles(session.board)) {
      alive.add(tile.id);
      const { x, y } = cellCenter(layout, cell);
      let sprite = this.sprites.get(tile.id);
      const isNew = !sprite;
      if (!sprite) {
        sprite = this.add.image(x, y, this.tileTexture(tile.kind)).setData('kind', tile.kind);
        this.sprites.set(tile.id, sprite);
      }
      this.tweens.killTweensOf(sprite);
      sprite.clearTint().setDepth(depthFor(layout, cell));
      if (this.reducedMotion) {
        sprite.setPosition(x, y).setScale(1).setAlpha(1);
        continue;
      }
      if (isNew) {
        sprite.setScale(0.6).setAlpha(0);
        this.tweens.add({
          targets: sprite,
          scale: 1,
          alpha: 1,
          duration: TRANSITION_MS,
          ease: 'Back.easeOut',
        });
        longest = Math.max(longest, TRANSITION_MS);
      } else if (sprite.x !== x || sprite.y !== y) {
        const delay = kind === 'shuffle' ? Math.min(moved * 12, 300) : 0;
        const duration = kind === 'shuffle' ? SHUFFLE_MS : TRANSITION_MS;
        sprite.setScale(1).setAlpha(1);
        this.tweens.add({ targets: sprite, x, y, delay, duration, ease: 'Cubic.easeInOut' });
        if (kind === 'shuffle') {
          this.tweens.add({
            targets: sprite,
            scale: 1.08,
            delay,
            duration: duration / 2,
            yoyo: true,
            ease: 'Sine.easeInOut',
          });
        }
        longest = Math.max(longest, delay + duration);
        moved++;
      } else {
        sprite.setScale(1).setAlpha(1);
      }
    }
    for (const [id, sprite] of this.sprites) {
      if (alive.has(id)) continue;
      this.sprites.delete(id);
      sprite.destroy();
    }
    return longest;
  }

  // -------------------------------------------------------------------------------------------
  // Sprites y texturas
  // -------------------------------------------------------------------------------------------

  private refreshTextures(): void {
    const layout = this.layout;
    if (!layout) return;
    this.placeMat(layout);
    const { style } = this.visual;
    const ready = this.art.isReady(style.set, faceColorOf(style)) ? 'art' : 'fallback';
    const styleKey = `${style.base}.${style.set}.${style.cornerNumbers ? 'n' : 'x'}.${style.symbolScale}.${ready}`;
    const sizeKey = `${layout.tileWidth}x${layout.tileHeight}-${styleKey}`;
    if (sizeKey === this.textureSizeKey) return;
    const old = [...this.textureKeys];
    this.textureKeys.clear();
    this.textureSizeKey = sizeKey;
    const glow = this.sizedTexture('tile_glow', drawTileGlow);
    this.selectOutline.setTexture(glow);
    this.partnerOutline.setTexture(glow);
    this.dragShadow.setTexture(this.sizedTexture('tile_shadow', drawTileShadow));
    for (const sprite of this.sprites.values()) {
      sprite.setTexture(this.tileTexture(sprite.getData('kind') as number));
    }
    for (const key of old) if (!this.textureKeys.has(key)) this.textures.remove(key);
    this.rebuildEmitters(layout);
  }

  /** Textura del tamaño de ficha actual; la clave lleva el nombre del asset (`tile_glow`…). */
  private sizedTexture(
    asset: string,
    draw: (size: ReturnType<typeof tileTextureSize>) => HTMLCanvasElement,
  ): string {
    const layout = this.layout;
    if (!layout) return '__DEFAULT';
    return this.addCanvasTexture(`${asset}-${this.textureSizeKey}`, () =>
      draw(tileTextureSize(layout.tileWidth, layout.tileHeight)),
    );
  }

  /** Tapete bajo las fichas, al tamaño del tablero más su margen (tema actual). */
  private placeMat(layout: BoardLayout): void {
    const { x, y, width, height } = layout.bounds;
    const { pad, rim, shadow } = matFrame(layout.tileWidth, this.visual.sizing.matRatio);
    const w = Math.round(width + (pad + rim + shadow) * 2);
    const h = Math.round(height + (pad + rim + shadow) * 2);
    const key = `board_mat-${w}x${h}-${this.visual.theme.id}`;
    // El tapete va aparte de las texturas de ficha: solo se rehace si cambia su tamaño o el tema.
    if (key !== this.matKey) {
      if (!this.textures.exists(key)) {
        this.textures.addCanvas(key, drawBoardMat(w, h, rim, this.visual.theme.mat));
      }
      this.mat.setTexture(key);
      if (this.matKey && this.textures.exists(this.matKey)) this.textures.remove(this.matKey);
      this.matKey = key;
    }
    this.mat.setPosition(x + width / 2, y + height / 2 + shadow / 2).setVisible(true);
  }

  /** Partículas al emparejar (plan §6.5), a escala de la ficha actual. */
  private rebuildEmitters(layout: BoardLayout): void {
    this.sparks?.destroy();
    this.stars?.destroy();
    this.trail?.destroy();
    this.confetti?.destroy();
    const unit = layout.tileWidth;
    const gold = colorNumber('gold');
    this.sparks = this.add
      .particles(0, 0, 'fx_spark', {
        emitting: false,
        lifespan: { min: 350, max: 650 },
        speed: { min: unit * 1.2, max: unit * 3.2 },
        angle: { min: 0, max: 360 },
        rotate: { min: 0, max: 90 },
        scale: { start: (unit * 0.3) / FX_SIZE.fx_spark, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [gold, colorNumber('hint'), 0xffffff],
        blendMode: 'ADD',
      })
      .setDepth(DEPTH_FX);
    this.stars = this.add
      .particles(0, 0, 'fx_star_small', {
        emitting: false,
        lifespan: { min: 600, max: 1000 },
        speed: { min: unit * 2, max: unit * 4.5 },
        angle: { min: 200, max: 340 },
        gravityY: unit * 6,
        rotate: { min: -180, max: 180 },
        scale: { start: (unit * 0.24) / FX_SIZE.fx_star_small, end: 0.05 },
        alpha: { start: 1, end: 0 },
        tint: [gold, 0xffffff],
      })
      .setDepth(DEPTH_FX + 1);
    // Estela al deslizar (plan §6.5): manchas suaves que se desvanecen tras la ficha arrastrada.
    this.trail = this.add
      .particles(0, 0, 'fx_trail', {
        emitting: false,
        lifespan: 320,
        scale: { start: (unit * 0.9) / FX_SIZE.fx_trail, end: (unit * 0.3) / FX_SIZE.fx_trail },
        alpha: { start: 0.45, end: 0 },
        tint: [0xffffff, colorNumber('goldLight')],
        blendMode: 'ADD',
      })
      .setDepth(DEPTH_RAISED - 1);
    // Confeti de la victoria: cae girando por todo el tablero.
    this.confetti = this.add
      .particles(0, 0, 'fx_confetti', {
        emitting: false,
        frame: Array.from({ length: CONFETTI_FRAMES }, (_, i) => String(i)),
        lifespan: { min: 1800, max: 2800 },
        speedX: { min: -unit * 1.2, max: unit * 1.2 },
        speedY: { min: unit * 0.5, max: unit * 2.5 },
        gravityY: unit * 2.2,
        rotate: { start: 0, end: 540 },
        scale: {
          min: (unit * 0.22) / FX_SIZE.fx_confetti,
          max: (unit * 0.36) / FX_SIZE.fx_confetti,
        },
        alpha: { start: 1, end: 0.6 },
        tint: [
          colorNumber('gold'),
          colorNumber('jade'),
          colorNumber('symbolRed'),
          colorNumber('hint'),
          colorNumber('goldLight'),
          0xffffff,
        ],
      })
      .setDepth(DEPTH_FX + 2);
  }

  private tileTexture(kind: number): string {
    const layout = this.layout;
    if (!layout) return '__DEFAULT';
    const design = tileDesign(kind);
    const key = `${design?.asset ?? `tile_unknown_${kind}`}-${this.textureSizeKey}`;
    const { style } = this.visual;
    return this.addCanvasTexture(key, () =>
      drawTile(
        design,
        tileTextureSize(layout.tileWidth, layout.tileHeight),
        style,
        design ? this.art.face(style.set, faceColorOf(style), design.asset) : null,
      ),
    );
  }

  private addCanvasTexture(key: string, draw: () => HTMLCanvasElement): string {
    if (!this.textures.exists(key)) this.textures.addCanvas(key, draw());
    this.textureKeys.add(key);
    return key;
  }

  /** Crea los sprites que faltan y coloca todos en su celda. */
  private syncSprites(board: Board): void {
    const layout = this.layout;
    if (!layout) return;
    const alive = new Set<number>();
    for (const { tile, cell } of listTiles(board)) {
      alive.add(tile.id);
      let sprite = this.sprites.get(tile.id);
      if (!sprite) {
        sprite = this.add.image(0, 0, this.tileTexture(tile.kind));
        sprite.setData('kind', tile.kind);
        this.sprites.set(tile.id, sprite);
      }
      this.tweens.killTweensOf(sprite);
      const { x, y } = cellCenter(layout, cell);
      sprite.setPosition(x, y).setDepth(depthFor(layout, cell));
      sprite.setScale(this.selected && sameCell(this.selected, cell) ? 1.05 : 1).setAlpha(1);
    }
    for (const [id, sprite] of this.sprites) {
      if (!alive.has(id)) {
        sprite.destroy();
        this.sprites.delete(id);
      }
    }
  }

  private spriteAt(cell: Cell): GameObjects.Image | null {
    const tile = this.session ? getTile(this.session.board, cell) : null;
    return tile ? (this.sprites.get(tile.id) ?? null) : null;
  }

  private applyFocus(): void {
    const focus = this.focus;
    const session = this.session;
    for (const sprite of this.sprites.values()) sprite.setAlpha(1);
    if (!focus || !session) return;
    const keep = new Set(
      focus.map((cell) => getTile(session.board, cell)?.id).filter((id) => id !== undefined),
    );
    for (const [id, sprite] of this.sprites) {
      this.tweens.killTweensOf(sprite);
      sprite.setScale(1).setAlpha(keep.has(id) ? 1 : 0.35);
    }
  }

  private dealIn(): void {
    if (this.sprites.size > 0) this.hooks.feedback('deal');
    if (this.reducedMotion) return;
    let i = 0;
    for (const sprite of this.sprites.values()) {
      sprite.setScale(0.6).setAlpha(0);
      this.tweens.add({
        targets: sprite,
        scale: 1,
        alpha: 1,
        duration: TRANSITION_MS,
        delay: Math.min(i * 10, 400),
        ease: 'Back.easeOut',
      });
      i++;
    }
  }

  // -------------------------------------------------------------------------------------------
  // Entrada: tocar y arrastrar
  // -------------------------------------------------------------------------------------------

  private onPointerDown(p: Input.Pointer): void {
    if (!this.inputEnabled || this.drag || !this.session || !this.layout) return;
    if (!this.session.isPlayable) return;
    this.hooks.onInteraction();
    const cell = cellAt(this.layout, p.x, p.y);
    if (!cell) {
      if (this.selected) this.deselect();
      return;
    }
    if (this.focus && !this.focus.some((c) => sameCell(c, cell))) return;
    this.drag = {
      pointerId: p.id,
      startX: p.x,
      startY: p.y,
      cell,
      tile: getTile(this.session.board, cell),
      dir: null,
      block: [],
      maxDistance: 0,
      offset: 0,
      distance: 0,
    };
  }

  private onPointerMove(p: Input.Pointer): void {
    const drag = this.drag;
    const layout = this.layout;
    const session = this.session;
    if (!drag || p.id !== drag.pointerId || !p.isDown || !layout || !session || !drag.tile) return;
    const dx = p.x - drag.startX;
    const dy = p.y - drag.startY;

    if (drag.dir === null) {
      const dpr = 1 / this.scale.zoom;
      const dir = dragDirection(dx, dy, DRAG_THRESHOLD_DP * dpr);
      if (!dir) return;
      this.beginDrag(drag, dir, session.board);
    }
    const dir = drag.dir;
    if (!dir) return;

    const pitch = dir === 'left' || dir === 'right' ? layout.pitchX : layout.pitchY;
    const raw = alongDirection(dir, dx, dy);
    // Sin sitio: el bloque apenas cede (resistencia) para que se note que no se puede.
    drag.offset =
      drag.maxDistance === 0
        ? Math.min(Math.max(raw, 0), pitch * 0.12)
        : clampDragOffset(raw, pitch, drag.maxDistance);
    this.placeBlock(drag, drag.offset);
    this.leaveTrail(drag, pitch);

    const distance = snapDistance(drag.offset, pitch, drag.maxDistance);
    if (distance !== drag.distance) {
      drag.distance = distance;
      if (distance > 0) this.hooks.feedback('snap');
      this.updateSlidePreview(drag, session.board);
    }
  }

  private beginDrag(drag: DragState, dir: Direction, board: Board): void {
    const range = getSlideRange(board, drag.cell, dir);
    drag.dir = dir;
    drag.maxDistance = range?.maxDistance ?? 0;
    drag.block = [];
    for (const cell of range?.block ?? [drag.cell]) {
      const sprite = this.spriteAt(cell);
      if (!sprite) continue;
      this.tweens.killTweensOf(sprite);
      sprite.setDepth(DEPTH_RAISED + drag.block.length).setScale(1);
      drag.block.push({ sprite, cell });
    }
    if (this.selected) this.clearSelection();
    const lifted = drag.block[0]?.sprite;
    if (lifted && drag.maxDistance > 0) {
      lifted.setScale(LIFT_SCALE);
      this.shadowTarget = lifted;
      this.dragShadow.setDepth(lifted.depth - 0.5);
    }
  }

  /** Suelta estela cada ~15 % de celda que avanza la ficha arrastrada. */
  private leaveTrail(drag: DragState, pitch: number): void {
    const lifted = drag.block[0]?.sprite;
    if (!lifted || drag.maxDistance === 0 || this.reducedMotion || this.quality === 'low') return;
    const from = this.trailFrom;
    if (from && Math.hypot(lifted.x - from.x, lifted.y - from.y) < pitch * 0.15) return;
    this.trailFrom = { x: lifted.x, y: lifted.y };
    this.trail?.emitParticleAt(lifted.x, lifted.y, 1);
  }

  /** Sombra más grande bajo la ficha arrastrada, desplazada hacia abajo a la derecha. */
  private syncDragShadow(): void {
    const target = this.shadowTarget;
    const layout = this.layout;
    if (!target || !target.active || !layout) {
      this.dragShadow.setVisible(false);
      return;
    }
    this.dragShadow
      .setVisible(true)
      .setPosition(target.x + layout.tileWidth * 0.05, target.y + layout.tileWidth * 0.09)
      .setScale(target.scaleX * 1.06);
  }

  private dropLift(drag: DragState): void {
    this.shadowTarget = null;
    this.trailFrom = null;
    const lifted = drag.block[0]?.sprite;
    if (lifted?.active && lifted.scaleX !== 1) this.tweenScale(lifted, 1);
  }

  private placeBlock(drag: DragState, offset: number): void {
    const layout = this.layout;
    if (!layout || !drag.dir) return;
    const v = directionVector(drag.dir);
    for (const { sprite, cell } of drag.block) {
      const base = cellCenter(layout, cell);
      sprite.setPosition(base.x + v.dx * offset, base.y + v.dy * offset);
    }
  }

  /** Vista previa (GDD §3.4.4): la pareja que se quitaría al soltar aquí brilla. */
  private updateSlidePreview(drag: DragState, board: Board): void {
    this.partnerTarget = null;
    if (!drag.dir || drag.distance === 0) return;
    const preview = previewSlide(board, drag.cell, drag.dir, drag.distance);
    const partner = preview?.partner;
    if (!partner) return;
    const v = directionVector(drag.dir);
    const inBlock = drag.block.find(
      ({ cell }) =>
        cell.row + v.dy * drag.distance === partner.row &&
        cell.col + v.dx * drag.distance === partner.col,
    );
    this.partnerTarget = inBlock?.sprite ?? this.spriteAt(partner);
  }

  private onPointerUp(p: Input.Pointer): void {
    const drag = this.drag;
    if (!drag || p.id !== drag.pointerId) return;
    this.drag = null;
    this.partnerTarget = null;
    this.dropLift(drag);
    const session = this.session;
    if (!session || !this.inputEnabled) {
      this.returnBlock(drag, false);
      return;
    }

    if (drag.dir === null) {
      this.handleTap(drag.cell);
      return;
    }
    if (drag.distance === 0) {
      this.returnBlock(drag, drag.maxDistance === 0 && drag.offset > 0);
      return;
    }
    const move: Move = { type: 'slide', from: drag.cell, dir: drag.dir, distance: drag.distance };
    const result = session.apply(move);
    if (result.ok) {
      this.playMove(move, result, false);
    } else {
      session.recordBounce();
      this.returnBlock(drag, true);
    }
  }

  /** Devuelve el bloque a su sitio; con `bounce`, con rebote y sonido (GDD §3.4.5). */
  private returnBlock(drag: DragState, bounce: boolean): void {
    const layout = this.layout;
    if (!layout) return;
    if (bounce) this.hooks.feedback('bounce');
    for (const { sprite, cell } of drag.block) {
      const { x, y } = cellCenter(layout, cell);
      sprite.setDepth(depthFor(layout, cell));
      if (this.reducedMotion) {
        sprite.setPosition(x, y);
        continue;
      }
      this.tweens.add({
        targets: sprite,
        x,
        y,
        duration: bounce ? TRANSITION_MS : MICRO_MS,
        ease: bounce ? 'Back.easeOut' : 'Cubic.easeOut',
      });
    }
  }

  private cancelDrag(): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    this.partnerTarget = null;
    this.dropLift(drag);
    this.returnBlock(drag, false);
  }

  private handleTap(cell: Cell): void {
    const session = this.session;
    if (!session) return;
    const board = session.board;
    const tile = getTile(board, cell);
    const selected = this.selected;

    if (!selected) {
      if (tile) this.select(cell);
      return;
    }
    if (sameCell(selected, cell)) {
      this.deselect();
      return;
    }
    if (tile) {
      const selectedTile = getTile(board, selected);
      if (canMatch(board, selected, cell)) {
        const move: Move = { type: 'tap', a: selected, b: cell };
        const result = session.apply(move);
        this.clearSelection();
        if (result.ok) this.playMove(move, result, false);
        return;
      }
      if (selectedTile && selectedTile.kind === tile.kind) {
        // Mismo tipo sin línea libre: aviso suave y la selección pasa a la nueva (GDD §3.3).
        session.recordInvalidTap();
        this.hooks.feedback('invalid');
        this.shake(this.spriteAt(selected));
        this.shake(this.spriteAt(cell));
      }
      this.select(cell, selectedTile?.kind !== tile.kind);
      return;
    }
    this.tapToSlide(selected, cell);
  }

  /** Alternativa por toques al arrastre (GDD §12, D6): ficha seleccionada → celda vacía en línea. */
  private tapToSlide(from: Cell, target: Cell): void {
    const session = this.session;
    if (!session) return;
    const towards = slideTowards(from, target);
    const preview = towards
      ? previewSlide(session.board, from, towards.dir, towards.distance)
      : null;
    if (!towards || !preview) {
      this.deselect();
      return;
    }
    if (!preview.partner) {
      session.recordBounce();
      this.nudge(preview.block, towards.dir);
      return;
    }
    const move: Move = { type: 'slide', from, dir: towards.dir, distance: towards.distance };
    const result = session.apply(move);
    this.clearSelection();
    if (result.ok) this.playMove(move, result, true);
  }

  // -------------------------------------------------------------------------------------------
  // Selección
  // -------------------------------------------------------------------------------------------

  private select(cell: Cell, withSound = true): void {
    this.clearSelection();
    const sprite = this.spriteAt(cell);
    if (!sprite) return;
    this.selected = cell;
    this.selectTarget = sprite;
    if (withSound) this.hooks.feedback('select');
    this.tweenScale(sprite, 1.05);
  }

  private deselect(): void {
    if (!this.selected) return;
    this.clearSelection();
    this.hooks.feedback('deselect');
  }

  private clearSelection(): void {
    if (this.selectTarget) this.tweenScale(this.selectTarget, 1);
    this.selected = null;
    this.selectTarget = null;
  }

  // -------------------------------------------------------------------------------------------
  // Animaciones
  // -------------------------------------------------------------------------------------------

  /**
   * Anima un movimiento ya aplicado: primero las fichas desplazadas (si las hay) y después la
   * salida del par. `fromStart`: las fichas parten de su celda original (alternativa por toques).
   */
  private playMove(move: Move, result: AppliedMove, fromStart: boolean): void {
    const layout = this.layout;
    if (!layout) return;
    this.clearHint();
    this.hooks.onMove(move, result);
    const score = this.session?.lastPairScore ?? null;
    if (move.type === 'slide') this.hooks.feedback('slide');
    const slideMs = this.reducedMotion ? 0 : this.animateShifts(result.shifts, layout, fromStart);
    const pairSprites = result.pair.map((tile) => this.sprites.get(tile.id)).filter(isSprite);
    for (const tile of result.pair) this.sprites.delete(tile.id);
    this.pendingPairs++;
    this.time.delayedCall(slideMs, () => this.animatePairOut(pairSprites, score));
  }

  /** Desplaza las fichas de un deslizamiento a su celda final. Devuelve la duración en ms. */
  private animateShifts(
    shifts: readonly TileShift[],
    layout: BoardLayout,
    fromStart: boolean,
  ): number {
    let longest = 0;
    for (const shift of shifts) {
      const sprite = this.sprites.get(shift.tile.id);
      if (!sprite) continue;
      const from = cellCenter(layout, shift.from);
      const to = cellCenter(layout, shift.to);
      if (fromStart) sprite.setPosition(from.x, from.y);
      const cells =
        Math.abs(shift.to.row - shift.from.row) + Math.abs(shift.to.col - shift.from.col);
      const remaining = Math.hypot(to.x - sprite.x, to.y - sprite.y);
      const full = Math.hypot(to.x - from.x, to.y - from.y) || 1;
      const duration = Math.max(MICRO_MS * 0.6, (cells * SLIDE_MS_PER_CELL * remaining) / full);
      longest = Math.max(longest, duration);
      sprite.setDepth(depthFor(layout, shift.to));
      this.tweens.add({ targets: sprite, x: to.x, y: to.y, duration, ease: 'Cubic.easeOut' });
    }
    return longest;
  }

  private animatePairOut(sprites: GameObjects.Image[], score: PairScore | null): void {
    const level = score?.comboLevel ?? 0;
    const master = level >= MAX_COMBO_LEVEL && this.lastComboLevel < MAX_COMBO_LEVEL;
    this.lastComboLevel = level;
    this.hooks.feedback('match');
    if (master) this.hooks.feedback('comboMaster', level);
    else if (level >= 2) this.hooks.feedback('combo', level);

    const points = sprites.map((s) => ({ x: s.x, y: s.y }));
    const cx = points.reduce((sum, p) => sum + p.x, 0) / Math.max(1, points.length);
    const cy = points.reduce((sum, p) => sum + p.y, 0) / Math.max(1, points.length);
    const dpr = 1 / this.scale.zoom;
    this.hooks.onPairCleared({ score, master, x: cx / dpr, y: cy / dpr });
    if (!this.reducedMotion) this.burst(points, level, master);

    const done = (): void => {
      this.pendingPairs = Math.max(0, this.pendingPairs - 1);
      this.checkEnd();
    };
    if (this.reducedMotion || sprites.length === 0) {
      for (const sprite of sprites) sprite.destroy();
      done();
      return;
    }
    for (const sprite of sprites) sprite.setDepth(DEPTH_RAISED);
    this.tweens.add({
      targets: sprites,
      scale: { from: 1.12, to: 0.2 },
      alpha: 0,
      duration: TRANSITION_MS,
      ease: 'Back.easeIn',
      onComplete: () => {
        for (const sprite of sprites) sprite.destroy();
        done();
      },
    });
  }

  /** Efectos al emparejar (plan §6.5): anillo y chispas; estrellas desde x2 de combo. */
  private burst(points: readonly { x: number; y: number }[], level: number, master: boolean): void {
    const layout = this.layout;
    if (!layout) return;
    const gold = colorNumber('gold');
    const ringScale = (layout.tileWidth * 1.3) / FX_SIZE.fx_ring;
    for (const { x, y } of points) {
      const ring = this.add.image(x, y, 'fx_ring').setTint(gold).setDepth(DEPTH_FX);
      ring.setScale(ringScale * 0.3);
      this.tweens.add({
        targets: ring,
        scale: ringScale,
        alpha: { from: 0.9, to: 0 },
        duration: 380,
        ease: 'Cubic.easeOut',
        onComplete: () => ring.destroy(),
      });
      this.sparks?.explode(this.quality === 'low' ? 3 + level : 5 + level * 2, x, y);
    }
    if (level >= 3 && points.length > 0) {
      const mid = points[0] as { x: number; y: number };
      this.stars?.explode(level * 2, mid.x, mid.y);
    }
    if (master) this.celebrate();
  }

  /** "Combo Master" (GDD §5.2): rayos girando, destello y lluvia de estrellas sobre el tablero. */
  private celebrate(): void {
    const layout = this.layout;
    if (!layout) return;
    const { x, y, width, height } = layout.bounds;
    const cx = x + width / 2;
    const cy = y + height / 2;
    const span = Math.max(width, height);
    const rays = this.add
      .image(cx, cy, 'fx_rays')
      .setTint(colorNumber('gold'))
      .setDepth(DEPTH_FX - 1)
      .setAlpha(0)
      .setScale((span * 0.4) / FX_SIZE.fx_rays);
    this.tweens.add({
      targets: rays,
      scale: (span * 1.1) / FX_SIZE.fx_rays,
      angle: 60,
      duration: CELEBRATION_MS,
      ease: 'Cubic.easeOut',
      onComplete: () => rays.destroy(),
    });
    this.tweens.add({
      targets: rays,
      alpha: 0.75,
      duration: CELEBRATION_MS / 2,
      yoyo: true,
      ease: 'Sine.easeInOut',
    });
    const flash = this.add
      .image(cx, cy, 'fx_burst')
      .setTint(colorNumber('hint'))
      .setDepth(DEPTH_FX - 1)
      .setScale((span * 0.2) / FX_SIZE.fx_burst);
    this.tweens.add({
      targets: flash,
      scale: (span * 0.9) / FX_SIZE.fx_burst,
      alpha: { from: 0.8, to: 0 },
      duration: CELEBRATION_MS * 0.6,
      ease: 'Cubic.easeOut',
      onComplete: () => flash.destroy(),
    });
    this.stars?.explode(24, cx, cy);
  }

  private checkEnd(): void {
    const session = this.session;
    if (!session || this.pendingPairs > 0 || session.status === 'playing') return;
    if (session.status === 'blocked') {
      // Atenuada (plan §6.2): tinte gris en las fichas que quedan.
      for (const sprite of this.sprites.values()) sprite.setTint(0x9a9a9a);
    }
    this.hooks.onEnd(session.status);
  }

  /** Movimiento no válido: sacudida horizontal + tinte de error (guía de estilo §5). */
  private shake(sprite: GameObjects.Image | null): void {
    const layout = this.layout;
    if (!sprite || !layout) return;
    sprite.setTint(colorNumber('error'));
    this.time.delayedCall(150, () => sprite.active && sprite.clearTint());
    if (this.reducedMotion) return;
    const x = sprite.x;
    this.tweens.add({
      targets: sprite,
      x: x + layout.tileWidth * 0.07,
      duration: 45,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeInOut',
      onComplete: () => sprite.setX(x),
    });
  }

  /** Rebote de la alternativa por toques: el bloque avanza un poco y vuelve. */
  private nudge(block: readonly Cell[], dir: Direction): void {
    const layout = this.layout;
    if (!layout) return;
    this.hooks.feedback('bounce');
    if (this.reducedMotion) return;
    const v = directionVector(dir);
    const amount = (dir === 'left' || dir === 'right' ? layout.pitchX : layout.pitchY) * 0.25;
    for (const cell of block) {
      const sprite = this.spriteAt(cell);
      if (!sprite) continue;
      const base = cellCenter(layout, cell);
      this.tweens.add({
        targets: sprite,
        x: base.x + v.dx * amount,
        y: base.y + v.dy * amount,
        duration: MICRO_MS,
        yoyo: true,
        ease: 'Sine.easeOut',
        onComplete: () => sprite.setPosition(base.x, base.y),
      });
    }
  }

  private tweenScale(sprite: GameObjects.Image, scale: number): void {
    if (this.reducedMotion) {
      sprite.setScale(scale);
      return;
    }
    this.tweens.add({ targets: sprite, scale, duration: MICRO_MS, ease: 'Cubic.easeOut' });
  }
}

/** Margen del tapete, grosor del borde de madera y sombra (píxeles) para un ancho de ficha. */
function matFrame(
  tileWidth: number,
  matRatio: number,
): { readonly pad: number; readonly rim: number; readonly shadow: number } {
  const pad = Math.round(tileWidth * matRatio);
  const rim = Math.max(3, Math.round(Math.max(pad, tileWidth * 0.1) * 0.45));
  return { pad, rim, shadow: Math.round(matShadow(rim)) };
}

/** Las fichas de filas inferiores se dibujan encima (la sombra cae hacia abajo a la derecha). */
function depthFor(layout: BoardLayout, cell: Cell): number {
  return DEPTH_TILE + cell.row * layout.cols + cell.col;
}

function isSprite(sprite: GameObjects.Image | null | undefined): sprite is GameObjects.Image {
  return !!sprite;
}

function syncOutline(outline: GameObjects.Image, target: GameObjects.Image | null): void {
  if (!target || !target.active) {
    outline.setVisible(false);
    return;
  }
  outline.setVisible(true).setPosition(target.x, target.y).setScale(target.scaleX, target.scaleY);
}
