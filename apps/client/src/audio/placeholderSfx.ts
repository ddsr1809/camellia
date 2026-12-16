/**
 * Efectos de sonido **placeholder** (fases 3 a 6), sintetizados al momento con Web Audio (al estilo
 * de jsfxr: osciladores con envolvente corta). No hay archivos ni licencias. En la Fase 7 se
 * sustituyen por los `sfx_*` del plan §6.7 con la misma interfaz (`play(nombre)`); el nombre del
 * asset definitivo de cada uno está en `SFX_ASSETS`.
 *
 * Tonos de la escala pentatónica para que nada suene estridente (GDD §11).
 */

export type SfxName =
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
  | 'hint'
  | 'shuffle'
  | 'undo'
  | 'star'
  // Interfaz (Fase 5, plan §6.7): botones, ventanas, interruptores y páginas.
  | 'click'
  | 'open'
  | 'close'
  | 'toggle'
  | 'page'
  // Reloj de Experto: aviso de poco tiempo y tiempo agotado (suaves, GDD §11).
  | 'timeLow'
  | 'timeUp'
  // Metajuego (Fase 6, plan §6.7): sello del reto, recompensa (monedas), trofeo y logro.
  | 'stamp'
  | 'reward'
  | 'trophy'
  | 'achievement';

/** Asset final de cada sonido (plan §6.7 y §6.10). `match` y `combo` tienen variantes. */
export const SFX_ASSETS: Readonly<Record<SfxName, string>> = {
  select: 'sfx_tile_select',
  deselect: 'sfx_tile_deselect',
  match: 'sfx_match_01',
  invalid: 'sfx_tile_invalid',
  bounce: 'sfx_tile_bounce',
  snap: 'sfx_tile_snap',
  win: 'sfx_win',
  blocked: 'sfx_blocked',
  combo: 'sfx_combo_2',
  comboMaster: 'sfx_combo_master',
  hint: 'sfx_hint',
  shuffle: 'sfx_shuffle',
  undo: 'sfx_undo',
  star: 'sfx_star_1',
  click: 'sfx_ui_click',
  open: 'sfx_ui_open',
  close: 'sfx_ui_close',
  toggle: 'sfx_ui_toggle',
  page: 'sfx_ui_page',
  timeLow: 'sfx_time_low',
  timeUp: 'sfx_time_up',
  stamp: 'sfx_daily_stamp',
  reward: 'sfx_reward',
  trophy: 'sfx_trophy',
  achievement: 'sfx_achievement',
};

export interface SfxOptions {
  /** Nivel de combo (2–4) o número de estrella (1–3): sube el tono. */
  readonly level?: number;
}

export interface Sfx {
  play(name: SfxName, options?: SfxOptions): void;
  setEnabled(enabled: boolean): void;
  /** Los navegadores solo permiten sonar tras un gesto del usuario: llamar en el primer toque. */
  unlock(): void;
}

interface Note {
  /** Frecuencia en Hz. */
  readonly freq: number;
  /** Inicio en segundos desde el disparo. */
  readonly at: number;
  /** Duración en segundos. */
  readonly dur: number;
  readonly type?: OscillatorType;
  readonly gain?: number;
  /** Frecuencia final (glissando). */
  readonly to?: number;
}

// Pentatónica mayor de Do: Do, Re, Mi, Sol, La en varias octavas.
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880;
const C6 = 1046.5;
const G4 = 392;
const E4 = 329.63;
const C4 = 261.63;

const D6 = 1174.66;
const E6 = 1318.51;
const G3 = 196;

/** Escala ascendente para los combos y las estrellas (pentatónica). */
const LADDER = [C5, D5, E5, G5, A5, C6, D6, E6];

/** "Tac" + campanilla con tres variantes para que no se repita (plan §6.7). */
const MATCH_VARIANTS: readonly (readonly Note[])[] = [
  [
    { freq: 1200, to: 800, at: 0, dur: 0.04, type: 'triangle', gain: 0.35 },
    { freq: E5, at: 0.05, dur: 0.18, type: 'sine', gain: 0.3 },
    { freq: G5, at: 0.09, dur: 0.22, type: 'sine', gain: 0.22 },
  ],
  [
    { freq: 1250, to: 820, at: 0, dur: 0.04, type: 'triangle', gain: 0.35 },
    { freq: D5, at: 0.05, dur: 0.18, type: 'sine', gain: 0.3 },
    { freq: A5, at: 0.09, dur: 0.22, type: 'sine', gain: 0.2 },
  ],
  [
    { freq: 1150, to: 780, at: 0, dur: 0.04, type: 'triangle', gain: 0.35 },
    { freq: G5, at: 0.05, dur: 0.18, type: 'sine', gain: 0.28 },
    { freq: C6, at: 0.09, dur: 0.22, type: 'sine', gain: 0.18 },
  ],
];

type StaticSfx = Exclude<SfxName, 'match' | 'combo' | 'star'>;

const SOUNDS: Readonly<Record<StaticSfx, readonly Note[]>> = {
  select: [{ freq: 1400, to: 900, at: 0, dur: 0.05, type: 'triangle', gain: 0.35 }],
  deselect: [{ freq: 900, to: 700, at: 0, dur: 0.05, type: 'triangle', gain: 0.25 }],
  invalid: [
    { freq: 300, to: 240, at: 0, dur: 0.08, type: 'square', gain: 0.08 },
    { freq: 280, to: 220, at: 0.09, dur: 0.08, type: 'square', gain: 0.08 },
  ],
  bounce: [{ freq: 500, to: 260, at: 0, dur: 0.12, type: 'triangle', gain: 0.22 }],
  snap: [{ freq: 1800, to: 1500, at: 0, dur: 0.025, type: 'triangle', gain: 0.15 }],
  win: [
    { freq: C5, at: 0, dur: 0.16, type: 'triangle', gain: 0.25 },
    { freq: D5, at: 0.12, dur: 0.16, type: 'triangle', gain: 0.25 },
    { freq: E5, at: 0.24, dur: 0.16, type: 'triangle', gain: 0.25 },
    { freq: G5, at: 0.36, dur: 0.16, type: 'triangle', gain: 0.25 },
    { freq: A5, at: 0.48, dur: 0.16, type: 'triangle', gain: 0.25 },
    { freq: C6, at: 0.6, dur: 0.5, type: 'sine', gain: 0.3 },
  ],
  // Descendente y suave: nunca un error estridente (GDD §11).
  blocked: [
    { freq: G4, at: 0, dur: 0.25, type: 'sine', gain: 0.25 },
    { freq: E4, at: 0.2, dur: 0.25, type: 'sine', gain: 0.22 },
    { freq: C4, at: 0.4, dur: 0.45, type: 'sine', gain: 0.2 },
  ],
  // Acorde arpegiado + "gong" grave y suave (GDD §11).
  comboMaster: [
    { freq: G3, at: 0, dur: 1.1, type: 'sine', gain: 0.3 },
    { freq: C5, at: 0.02, dur: 0.5, type: 'triangle', gain: 0.22 },
    { freq: E5, at: 0.1, dur: 0.5, type: 'triangle', gain: 0.22 },
    { freq: G5, at: 0.18, dur: 0.55, type: 'triangle', gain: 0.22 },
    { freq: C6, at: 0.26, dur: 0.8, type: 'sine', gain: 0.28 },
  ],
  // Campanilla doble y brillante.
  hint: [
    { freq: A5, at: 0, dur: 0.14, type: 'sine', gain: 0.25 },
    { freq: E6, at: 0.1, dur: 0.25, type: 'sine', gain: 0.18 },
  ],
  // Ráfaga de "tacs" de madera.
  shuffle: Array.from({ length: 6 }, (_, i) => ({
    freq: 1500 - i * 90,
    to: 900 - i * 40,
    at: i * 0.045,
    dur: 0.035,
    type: 'triangle' as const,
    gain: 0.22,
  })),
  undo: [{ freq: 700, to: 1100, at: 0, dur: 0.12, type: 'triangle', gain: 0.22 }],
  // Interfaz: clics de madera más cortos y bajos que los de las fichas.
  click: [{ freq: 1100, to: 800, at: 0, dur: 0.035, type: 'triangle', gain: 0.22 }],
  open: [
    { freq: E5, at: 0, dur: 0.08, type: 'sine', gain: 0.16 },
    { freq: A5, at: 0.06, dur: 0.12, type: 'sine', gain: 0.14 },
  ],
  close: [
    { freq: A5, at: 0, dur: 0.08, type: 'sine', gain: 0.14 },
    { freq: E5, at: 0.06, dur: 0.12, type: 'sine', gain: 0.12 },
  ],
  toggle: [{ freq: 1500, to: 1200, at: 0, dur: 0.03, type: 'triangle', gain: 0.2 }],
  page: [{ freq: 900, to: 1300, at: 0, dur: 0.06, type: 'triangle', gain: 0.16 }],
  // Dos campanadas graves: aviso, no alarma.
  timeLow: [
    { freq: G4, at: 0, dur: 0.18, type: 'sine', gain: 0.22 },
    { freq: G4, at: 0.3, dur: 0.18, type: 'sine', gain: 0.22 },
  ],
  timeUp: [
    { freq: E4, at: 0, dur: 0.3, type: 'sine', gain: 0.22 },
    { freq: C4, at: 0.25, dur: 0.6, type: 'sine', gain: 0.2 },
    { freq: G3, at: 0.25, dur: 0.8, type: 'sine', gain: 0.18 },
  ],
  // Golpe seco de madera (el sello cae a los ~0,4 s de la animación) y una campanilla.
  stamp: [
    { freq: 220, to: 90, at: 0.38, dur: 0.12, type: 'triangle', gain: 0.4 },
    { freq: 1600, to: 1100, at: 0.38, dur: 0.03, type: 'triangle', gain: 0.18 },
    { freq: G5, at: 0.5, dur: 0.3, type: 'sine', gain: 0.18 },
  ],
  // Monedas: tintineo rápido y brillante.
  reward: [
    { freq: E6, at: 0, dur: 0.08, type: 'sine', gain: 0.16 },
    { freq: C6, at: 0.07, dur: 0.08, type: 'sine', gain: 0.16 },
    { freq: E6, at: 0.14, dur: 0.08, type: 'sine', gain: 0.16 },
    { freq: G5 * 2, at: 0.21, dur: 0.25, type: 'sine', gain: 0.14 },
  ],
  // Fanfarria corta y suave (pentatónica) para el trofeo del mes.
  trophy: [
    { freq: G4, at: 0, dur: 0.18, type: 'triangle', gain: 0.22 },
    { freq: C5, at: 0.14, dur: 0.18, type: 'triangle', gain: 0.22 },
    { freq: E5, at: 0.28, dur: 0.18, type: 'triangle', gain: 0.22 },
    { freq: G5, at: 0.42, dur: 0.7, type: 'sine', gain: 0.24 },
    { freq: C6, at: 0.42, dur: 0.7, type: 'sine', gain: 0.14 },
    { freq: G3, at: 0.42, dur: 0.9, type: 'sine', gain: 0.18 },
  ],
  // Dos notas que suben y un brillo.
  achievement: [
    { freq: A5, at: 0, dur: 0.12, type: 'triangle', gain: 0.2 },
    { freq: D6, at: 0.1, dur: 0.3, type: 'sine', gain: 0.2 },
    { freq: E6 * 2, at: 0.16, dur: 0.15, type: 'sine', gain: 0.05 },
  ],
};

/** Notas de un sonido; `match` rota sus variantes y `combo`/`star` suben con el nivel. */
function notesFor(name: SfxName, level: number, variant: number): readonly Note[] {
  if (name === 'match') return MATCH_VARIANTS[variant % MATCH_VARIANTS.length] ?? [];
  if (name === 'combo') {
    // Nivel 2 → Mi, 3 → Sol, 4 → La: dos notas que suben (tono ascendente, GDD §11).
    const i = Math.min(Math.max(level, 2), 4);
    const a = LADDER[i] ?? E5;
    const b = LADDER[i + 2] ?? C6;
    return [
      { freq: a, at: 0.12, dur: 0.14, type: 'triangle', gain: 0.2 },
      { freq: b, at: 0.2, dur: 0.24, type: 'sine', gain: 0.22 },
    ];
  }
  if (name === 'star') {
    const freq = LADDER[Math.min(Math.max(level, 1), 3) + 3] ?? G5;
    return [
      { freq, at: 0, dur: 0.2, type: 'sine', gain: 0.25 },
      { freq: freq * 2, at: 0.02, dur: 0.12, type: 'sine', gain: 0.08 },
    ];
  }
  return SOUNDS[name];
}

const MASTER_GAIN = 0.6;

export function createPlaceholderSfx(): Sfx {
  let ctx: AudioContext | null = null;
  let enabled = true;
  let matchVariant = 0;

  const context = (): AudioContext | null => {
    if (ctx) return ctx;
    const Ctor = window.AudioContext as typeof AudioContext | undefined;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
    return ctx;
  };

  const playNote = (ac: AudioContext, out: AudioNode, note: Note): void => {
    const start = ac.currentTime + note.at;
    const end = start + note.dur;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = note.type ?? 'sine';
    osc.frequency.setValueAtTime(note.freq, start);
    if (note.to !== undefined) osc.frequency.exponentialRampToValueAtTime(note.to, end);
    const peak = (note.gain ?? 0.3) * MASTER_GAIN;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(peak, start + Math.min(0.01, note.dur / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(end + 0.02);
  };

  return {
    play(name, options) {
      if (!enabled) return;
      const ac = context();
      if (!ac || ac.state !== 'running') return;
      const notes = notesFor(name, options?.level ?? 1, name === 'match' ? matchVariant++ : 0);
      for (const note of notes) playNote(ac, ac.destination, note);
    },
    setEnabled(value) {
      enabled = value;
    },
    unlock() {
      const ac = context();
      if (ac && ac.state === 'suspended') void ac.resume();
    },
  };
}
