import type { AudioEngine } from './engine';

/**
 * Efectos de sonido finales (Fase 7, plan §6.7). Cada efecto es una receta de instrumentos del
 * motor (`engine.ts`): madera para las fichas, campanillas para los aciertos y cuerdas para las
 * celebraciones, siempre en la escala pentatónica para que nada suene estridente (GDD §11).
 *
 * `SFX_ASSETS` da el nombre de asset de cada efecto (plan §6.10). Si algún día se sustituye un
 * efecto por una grabación (`sfx_*.m4a` en `public/assets/audio/`), se cambia su receta aquí y el
 * resto del juego no se entera. Con variantes son 37 efectos (`SFX_VARIANT_COUNT`).
 */

export type SfxName =
  // Fichas
  | 'select'
  | 'deselect'
  | 'match'
  | 'invalid'
  | 'bounce'
  | 'snap'
  | 'slide'
  | 'deal'
  // Resultado
  | 'win'
  | 'blocked'
  | 'star'
  | 'newRecord'
  // Combos (nivel 2–4 en `level`) y Combo Master
  | 'combo'
  | 'comboMaster'
  // Ayudas
  | 'hint'
  | 'shuffle'
  | 'undo'
  // Interfaz
  | 'click'
  | 'back'
  | 'tab'
  | 'open'
  | 'close'
  | 'toggle'
  | 'page'
  | 'slider'
  // Reloj de Experto
  | 'timeLow'
  | 'timeUp'
  // Metajuego
  | 'stamp'
  | 'reward'
  | 'trophy'
  | 'achievement';

/** Asset de cada efecto. `match`, `combo` y `star` tienen variantes (`_01`…, `_2`…, `_1`…). */
export const SFX_ASSETS: Readonly<Record<SfxName, string>> = {
  select: 'sfx_tile_select',
  deselect: 'sfx_tile_deselect',
  match: 'sfx_match_01',
  invalid: 'sfx_tile_invalid',
  bounce: 'sfx_tile_bounce',
  snap: 'sfx_tile_snap',
  slide: 'sfx_tile_slide',
  deal: 'sfx_tile_deal',
  win: 'sfx_win',
  blocked: 'sfx_blocked',
  star: 'sfx_star_1',
  newRecord: 'sfx_new_record',
  combo: 'sfx_combo_2',
  comboMaster: 'sfx_combo_master',
  hint: 'sfx_hint',
  shuffle: 'sfx_shuffle',
  undo: 'sfx_undo',
  click: 'sfx_ui_click',
  back: 'sfx_ui_back',
  tab: 'sfx_ui_tab',
  open: 'sfx_ui_open',
  close: 'sfx_ui_close',
  toggle: 'sfx_ui_toggle',
  page: 'sfx_ui_page',
  slider: 'sfx_ui_slider',
  timeLow: 'sfx_time_low',
  timeUp: 'sfx_time_up',
  stamp: 'sfx_daily_stamp',
  reward: 'sfx_reward',
  trophy: 'sfx_trophy',
  achievement: 'sfx_achievement',
};

/** Variantes: 3 de `match`, 3 de `combo` (niveles 2–4) y 3 de `star`. */
export const SFX_VARIANT_COUNT = Object.keys(SFX_ASSETS).length + 2 + 2 + 2;

export interface SfxOptions {
  /** Nivel de combo (2–4) o número de estrella (1–3): sube el tono. */
  readonly level?: number;
}

export interface Sfx {
  play(name: SfxName, options?: SfxOptions): void;
  setEnabled(enabled: boolean): void;
  /** Volumen de los efectos, 0–1. */
  setVolume(volume: number): void;
  /** Los navegadores solo permiten sonar tras un gesto del usuario: llamar en el primer toque. */
  unlock(): void;
}

// Pentatónica mayor de Do en varias octavas.
const NOTE = {
  G3: 196,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  G4: 392,
  A4: 440,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  G6: 1567.98,
} as const;

/** Escala ascendente para combos y estrellas. */
const LADDER = [NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.C6, NOTE.D6, NOTE.E6, NOTE.G6];

type Recipe = (e: AudioEngine, t: number, level: number, variant: number) => void;

/** Variantes del par: dos fichas que chocan ("clac-clac") y una campanilla distinta. */
const MATCH_BELLS = [
  [NOTE.E5, NOTE.G5],
  [NOTE.D5, NOTE.A5],
  [NOTE.G5, NOTE.C6],
] as const;

const RECIPES: Readonly<Record<SfxName, Recipe>> = {
  select: (e, t) => e.wood(2100, { at: t, gain: 0.45, decay: 0.045 }),
  deselect: (e, t) => e.wood(1500, { at: t, gain: 0.3, decay: 0.04 }),
  match: (e, t, _l, v) => {
    const [a, b] = MATCH_BELLS[v % MATCH_BELLS.length] ?? MATCH_BELLS[0];
    e.wood(1900, { at: t, gain: 0.5, decay: 0.05, pan: -0.15 });
    e.wood(2300, { at: t + 0.045, gain: 0.5, decay: 0.05, pan: 0.15 });
    e.bell(a, { at: t + 0.06, gain: 0.16, dur: 0.7 });
    e.bell(b, { at: t + 0.1, gain: 0.1, dur: 0.8 });
  },
  invalid: (e, t) => {
    e.wood(700, { at: t, gain: 0.35, decay: 0.05 });
    e.wood(620, { at: t + 0.09, gain: 0.3, decay: 0.05 });
  },
  bounce: (e, t) => {
    e.wood(900, { at: t, gain: 0.3, decay: 0.05 });
    e.tone(420, { at: t, dur: 0.12, to: 260, type: 'triangle', gain: 0.12 });
  },
  snap: (e, t) => e.wood(2600, { at: t, gain: 0.18, decay: 0.025 }),
  slide: (e, t) => e.whoosh({ at: t, dur: 0.18, from: 900, to: 2600, gain: 0.12 }),
  deal: (e, t) => {
    for (let i = 0; i < 7; i++) {
      e.wood(1700 + (i % 3) * 260, {
        at: t + i * 0.055,
        gain: 0.22,
        decay: 0.035,
        pan: i % 2 ? 0.3 : -0.3,
      });
    }
  },
  win: (e, t) => {
    const notes = [NOTE.C5, NOTE.D5, NOTE.E5, NOTE.G5, NOTE.A5, NOTE.C6];
    notes.forEach((f, i) => e.pluck(f, { at: t + i * 0.11, gain: 0.32, bright: 0.7 }));
    e.bell(NOTE.E6, { at: t + 0.66, gain: 0.16, dur: 1.6 });
    e.bell(NOTE.C6, { at: t + 0.66, gain: 0.12, dur: 1.8, ratio: 1.4 });
    e.pad([NOTE.C4, NOTE.G4, NOTE.E5], { at: t + 0.6, dur: 1.4, gain: 0.05 });
  },
  // Descendente y suave: nunca un error estridente (GDD §11).
  blocked: (e, t) => {
    [NOTE.G4, NOTE.E4, NOTE.C4].forEach((f, i) =>
      e.pluck(f, { at: t + i * 0.22, gain: 0.3, bright: 0.25 }),
    );
  },
  star: (e, t, level) => {
    const f = LADDER[Math.min(Math.max(level, 1), 3) + 3] ?? NOTE.G5;
    e.bell(f, { at: t, gain: 0.2, dur: 0.9 });
    e.bell(f * 2, { at: t + 0.02, gain: 0.05, dur: 0.5 });
  },
  newRecord: (e, t) => {
    [NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) =>
      e.bell(f, { at: t + i * 0.09, gain: 0.14, dur: 0.9 }),
    );
  },
  combo: (e, t, level) => {
    // Nivel 2 → Mi, 3 → Sol, 4 → La: dos notas que suben (tono ascendente, GDD §11).
    const i = Math.min(Math.max(level, 2), 4);
    const a = LADDER[i] ?? NOTE.E5;
    const b = LADDER[i + 2] ?? NOTE.C6;
    e.pluck(a, { at: t + 0.12, gain: 0.3, bright: 0.8 });
    e.pluck(b, { at: t + 0.2, gain: 0.32, bright: 0.85 });
    e.bell(b * 2, { at: t + 0.22, gain: 0.05, dur: 0.6 });
  },
  // Tambor suave, arpegio y campana grave (GDD §11).
  comboMaster: (e, t) => {
    e.drum({ at: t, gain: 0.55, freq: 98 });
    [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) =>
      e.pluck(f, { at: t + 0.04 + i * 0.08, gain: 0.3, bright: 0.8 }),
    );
    e.bell(NOTE.C6, { at: t + 0.34, gain: 0.18, dur: 1.8, ratio: 1.4 });
    e.bell(NOTE.G6, { at: t + 0.36, gain: 0.08, dur: 1.2 });
  },
  hint: (e, t) => {
    e.bell(NOTE.A5, { at: t, gain: 0.18, dur: 0.6 });
    e.bell(NOTE.E6, { at: t + 0.1, gain: 0.13, dur: 0.8 });
  },
  // Soplo y ráfaga de fichas.
  shuffle: (e, t) => {
    e.whoosh({ at: t, dur: 0.45, from: 600, to: 3000, gain: 0.14 });
    for (let i = 0; i < 6; i++) {
      e.wood(1500 + ((i * 7) % 5) * 180, {
        at: t + 0.05 + i * 0.05,
        gain: 0.22,
        decay: 0.035,
        pan: i % 2 ? 0.35 : -0.35,
      });
    }
  },
  undo: (e, t) => {
    e.whoosh({ at: t, dur: 0.16, from: 2400, to: 900, gain: 0.1 });
    e.wood(1800, { at: t + 0.12, gain: 0.3, decay: 0.04 });
  },
  // Interfaz: madera más corta y baja que la de las fichas.
  click: (e, t) => e.wood(1300, { at: t, gain: 0.28, decay: 0.03 }),
  back: (e, t) => {
    e.wood(1100, { at: t, gain: 0.24, decay: 0.03 });
    e.tone(NOTE.E5, { at: t + 0.02, dur: 0.12, to: NOTE.C5, type: 'sine', gain: 0.06 });
  },
  tab: (e, t) => e.wood(1600, { at: t, gain: 0.24, decay: 0.03 }),
  open: (e, t) => {
    e.tone(NOTE.E5, { at: t, dur: 0.1, type: 'sine', gain: 0.1 });
    e.tone(NOTE.A5, { at: t + 0.06, dur: 0.16, type: 'sine', gain: 0.08 });
  },
  close: (e, t) => {
    e.tone(NOTE.A5, { at: t, dur: 0.1, type: 'sine', gain: 0.08 });
    e.tone(NOTE.E5, { at: t + 0.06, dur: 0.16, type: 'sine', gain: 0.07 });
  },
  toggle: (e, t) => e.wood(1900, { at: t, gain: 0.22, decay: 0.025 }),
  page: (e, t) => e.whoosh({ at: t, dur: 0.12, from: 1500, to: 3500, gain: 0.08 }),
  slider: (e, t) => e.bell(NOTE.A5, { at: t, gain: 0.12, dur: 0.35 }),
  // Dos campanadas graves: aviso, no alarma.
  timeLow: (e, t) => {
    e.bell(NOTE.G4, { at: t, gain: 0.18, dur: 0.6, ratio: 1.4 });
    e.bell(NOTE.G4, { at: t + 0.32, gain: 0.18, dur: 0.6, ratio: 1.4 });
  },
  timeUp: (e, t) => {
    e.bell(NOTE.E4, { at: t, gain: 0.2, dur: 1.2, ratio: 1.4 });
    e.bell(NOTE.C4, { at: t + 0.25, gain: 0.2, dur: 1.6, ratio: 1.4 });
    e.tone(NOTE.G3, { at: t + 0.25, dur: 0.9, type: 'sine', gain: 0.12 });
  },
  // El sello cae a los ~0,4 s de la animación: golpe de madera sobre papel y una campanilla.
  stamp: (e, t) => {
    e.wood(420, { at: t + 0.38, gain: 0.55, decay: 0.09 });
    e.tone(180, { at: t + 0.38, dur: 0.14, to: 80, type: 'sine', gain: 0.25 });
    e.bell(NOTE.G5, { at: t + 0.5, gain: 0.13, dur: 0.8 });
  },
  // Monedas ("hojas de té"): tintineo rápido.
  reward: (e, t) => {
    [NOTE.E6, NOTE.C6, NOTE.E6, NOTE.G6].forEach((f, i) =>
      e.bell(f, { at: t + i * 0.07, gain: 0.1, dur: 0.4, ratio: 3.5, index: 1 }),
    );
  },
  // Fanfarria corta y suave para el trofeo del mes.
  trophy: (e, t) => {
    e.drum({ at: t, gain: 0.35, freq: 110 });
    [NOTE.G4, NOTE.C5, NOTE.E5].forEach((f, i) =>
      e.pluck(f, { at: t + i * 0.14, gain: 0.3, bright: 0.7 }),
    );
    e.bell(NOTE.G5, { at: t + 0.42, gain: 0.2, dur: 1.6, ratio: 1.4 });
    e.bell(NOTE.C6, { at: t + 0.42, gain: 0.12, dur: 1.4 });
    e.pad([NOTE.C4, NOTE.G4], { at: t + 0.4, dur: 1.2, gain: 0.05 });
  },
  achievement: (e, t) => {
    e.pluck(NOTE.A5, { at: t, gain: 0.26, bright: 0.8 });
    e.pluck(NOTE.D6, { at: t + 0.1, gain: 0.28, bright: 0.85 });
    e.bell(NOTE.E6 * 2, { at: t + 0.16, gain: 0.04, dur: 0.5 });
  },
};

export function createSfx(engine: AudioEngine): Sfx {
  let enabled = true;
  let matchVariant = 0;
  return {
    play(name, options) {
      if (!enabled) return;
      const ctx = engine.context();
      if (!ctx || ctx.state !== 'running') return;
      const variant = name === 'match' ? matchVariant++ : 0;
      RECIPES[name](engine, ctx.currentTime + 0.005, options?.level ?? 1, variant);
    },
    setEnabled(value) {
      enabled = value;
    },
    setVolume(volume) {
      engine.setVolume('sfx', volume);
    },
    unlock() {
      engine.unlock();
    },
  };
}
