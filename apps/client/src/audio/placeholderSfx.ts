/**
 * Efectos de sonido **placeholder** de la Fase 3, sintetizados al momento con Web Audio (al estilo
 * de jsfxr: osciladores con envolvente corta). No hay archivos ni licencias. En la Fase 4 y la 7 se
 * sustituyen por los `sfx_*` del plan §6.7 con la misma interfaz (`play(nombre)`).
 *
 * Tonos de la escala pentatónica para que nada suene estridente (GDD §11).
 */

export type SfxName =
  'select' | 'deselect' | 'match' | 'invalid' | 'bounce' | 'snap' | 'win' | 'blocked';

export interface Sfx {
  play(name: SfxName): void;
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

const SOUNDS: Readonly<Record<SfxName, readonly Note[]>> = {
  select: [{ freq: 1400, to: 900, at: 0, dur: 0.05, type: 'triangle', gain: 0.35 }],
  deselect: [{ freq: 900, to: 700, at: 0, dur: 0.05, type: 'triangle', gain: 0.25 }],
  match: [
    { freq: 1200, to: 800, at: 0, dur: 0.04, type: 'triangle', gain: 0.35 },
    { freq: E5, at: 0.05, dur: 0.18, type: 'sine', gain: 0.3 },
    { freq: G5, at: 0.09, dur: 0.22, type: 'sine', gain: 0.22 },
  ],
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
};

const MASTER_GAIN = 0.6;

export function createPlaceholderSfx(): Sfx {
  let ctx: AudioContext | null = null;
  let enabled = true;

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
    play(name) {
      if (!enabled) return;
      const ac = context();
      if (!ac || ac.state !== 'running') return;
      for (const note of SOUNDS[name]) playNote(ac, ac.destination, note);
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
