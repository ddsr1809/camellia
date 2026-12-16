import { tileDesign } from '@mahjong/content';
import {
  type Board,
  canMatch,
  type Cell,
  type Direction,
  getSlideRange,
  getTile,
  listTiles,
  type Move,
  type MoveResult,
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
import { drawPlaceholderTile, drawTileOutline, tileTextureSize } from '../render/placeholderTiles';
import { colorNumber, colors } from '../theme';

export type FeedbackEvent =
  'select' | 'deselect' | 'match' | 'invalid' | 'bounce' | 'snap' | 'win' | 'blocked';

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
  /** Terminaron las animaciones y el tablero quedó ganado o bloqueado. */
  onEnd(status: 'won' | 'blocked'): void;
  /** Sonido y vibración. */
  feedback(event: FeedbackEvent): void;
}

/** Duraciones de la guía de estilo §6 (ms). */
const MICRO_MS = 120;
const TRANSITION_MS = 250;
const SLIDE_MS_PER_CELL = 70;

const DEPTH_TILE = 0;
const DEPTH_RAISED = 10_000;
const DEPTH_OUTLINE = 20_000;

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
 * Escena del tablero (greybox de la Fase 3). Dibuja las fichas, gestiona tocar y arrastrar
 * (GDD §3.3–3.4) y anima los cambios. Las reglas viven en `@mahjong/core`; el estado de la
 * partida en `GameSession`. Trabaja en píxeles físicos del canvas (ver `main.ts`).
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
  private selectTarget: GameObjects.Image | null = null;
  private partnerTarget: GameObjects.Image | null = null;
  private selected: Cell | null = null;
  private drag: DragState | null = null;
  private inputEnabled = true;
  private reducedMotion = false;
  private warnedSmallTiles = false;
  /** Pares que aún se están animando: el final de partida se anuncia cuando llegan a 0. */
  private pendingPairs = 0;

  constructor(hooks: GameSceneHooks) {
    super({ key: 'game' });
    this.hooks = hooks;
  }

  create(): void {
    this.cameras.main.setBackgroundColor(colors.table);
    this.selectOutline = this.add
      .image(0, 0, '__DEFAULT')
      .setVisible(false)
      .setDepth(DEPTH_OUTLINE);
    this.partnerOutline = this.add
      .image(0, 0, '__DEFAULT')
      .setVisible(false)
      .setDepth(DEPTH_OUTLINE);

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
  }

  // -------------------------------------------------------------------------------------------
  // API para el controlador
  // -------------------------------------------------------------------------------------------

  /** Muestra una partida nueva (o reiniciada) con la animación de reparto. */
  setSession(session: GameSession): void {
    this.cancelDrag();
    this.clearSelection();
    this.pendingPairs = 0;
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

  /** Recalcula el tablero al cambiar el tamaño de la ventana o del HUD. */
  relayout(): void {
    const session = this.session;
    if (!session) return;
    this.cancelDrag();
    const dpr = 1 / this.scale.zoom;
    const css = this.hooks.getBoardArea();
    const area: Rect = {
      x: css.x * dpr,
      y: css.y * dpr,
      width: css.width * dpr,
      height: css.height * dpr,
    };
    const board = session.board;
    this.layout = computeBoardLayout(area, board.rows, board.cols, { dpr });
    if (this.layout.tileWidthDp < MIN_TILE_DP && !this.warnedSmallTiles) {
      this.warnedSmallTiles = true;
      console.warn(
        `[tablero] ficha de ${this.layout.tileWidthDp.toFixed(1)} dp (< ${MIN_TILE_DP} dp) en ${board.cols}×${board.rows}`,
      );
    }
    this.refreshTextures();
    this.syncSprites(board);
  }

  // -------------------------------------------------------------------------------------------
  // Sprites y texturas
  // -------------------------------------------------------------------------------------------

  private refreshTextures(): void {
    const layout = this.layout;
    if (!layout) return;
    const sizeKey = `${layout.tileWidth}x${layout.tileHeight}`;
    if (sizeKey === this.textureSizeKey) return;
    const old = [...this.textureKeys];
    this.textureKeys.clear();
    this.textureSizeKey = sizeKey;
    const size = tileTextureSize(layout.tileWidth, layout.tileHeight);
    this.selectOutline.setTexture(
      this.addCanvasTexture(`ph-select-${sizeKey}`, () =>
        drawTileOutline(size, colors.jade, false),
      ),
    );
    this.partnerOutline.setTexture(
      this.addCanvasTexture(`ph-partner-${sizeKey}`, () =>
        drawTileOutline(size, colors.hint, true),
      ),
    );
    for (const sprite of this.sprites.values()) {
      sprite.setTexture(this.tileTexture(sprite.getData('kind') as number));
    }
    for (const key of old) if (!this.textureKeys.has(key)) this.textures.remove(key);
  }

  private tileTexture(kind: number): string {
    const layout = this.layout;
    if (!layout) return '__DEFAULT';
    const key = `ph-tile-${kind}-${this.textureSizeKey}`;
    return this.addCanvasTexture(key, () =>
      drawPlaceholderTile(tileDesign(kind), tileTextureSize(layout.tileWidth, layout.tileHeight)),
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

  private dealIn(): void {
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
    if (this.session.status !== 'playing') return;
    this.hooks.onInteraction();
    const cell = cellAt(this.layout, p.x, p.y);
    if (!cell) {
      if (this.selected) this.deselect();
      return;
    }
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
    this.hooks.onMove(move, result);
    const slideMs = this.reducedMotion ? 0 : this.animateShifts(result.shifts, layout, fromStart);
    const pairSprites = result.pair
      .map((tile) => this.sprites.get(tile.id))
      .filter((s): s is GameObjects.Image => !!s);
    for (const tile of result.pair) this.sprites.delete(tile.id);
    this.pendingPairs++;
    this.time.delayedCall(slideMs, () => this.animatePairOut(pairSprites));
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

  private animatePairOut(sprites: GameObjects.Image[]): void {
    this.hooks.feedback('match');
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

/** Las fichas de filas inferiores se dibujan encima (la sombra cae hacia abajo a la derecha). */
function depthFor(layout: BoardLayout, cell: Cell): number {
  return DEPTH_TILE + cell.row * layout.cols + cell.col;
}

function syncOutline(outline: GameObjects.Image, target: GameObjects.Image | null): void {
  if (!target || !target.active) {
    outline.setVisible(false);
    return;
  }
  outline.setVisible(true).setPosition(target.x, target.y).setScale(target.scaleX, target.scaleY);
}
