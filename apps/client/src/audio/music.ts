import { createRng, hashString, type Rng } from '@mahjong/core';
import type { AudioEngine } from './engine';

/**
 * Música (Fase 7, plan §6.7): 4 piezas tranquilas propias, una para el menú y una por fondo de
 * juego. Cada pieza es una **partitura generada** a partir de una semilla fija (siempre suena
 * igual) y se toca en tiempo real con los instrumentos del motor: koto (melodía y bajo), acordes
 * suaves y campanillas. Escalas pentatónicas, sin percusión y sin melodías estridentes.
 *
 * Forma: 4 secciones de 8 compases (A, A′, B, A″) ≈ 1,7–2,2 minutos según el tempo; al terminar
 * vuelve a empezar sin corte (el último compás resuelve en la tónica). No hay archivos que cargar:
 * las notas se programan con 0,3 s de antelación sobre el reloj de audio.
 */

export type MusicTrack = 'menu' | 'garden' | 'tea' | 'night';

export const MUSIC_TRACKS: readonly MusicTrack[] = ['menu', 'garden', 'tea', 'night'];

/** Nombre de asset de cada pieza (plan §6.10). */
export const MUSIC_ASSETS: Readonly<Record<MusicTrack, string>> = {
  menu: 'mus_menu_tea',
  garden: 'mus_game_calm_01',
  tea: 'mus_game_calm_02',
  night: 'mus_game_calm_03',
};

interface TrackSpec {
  readonly bpm: number;
  /** Tónica en Hz (octava de la melodía grave). */
  readonly root: number;
  /** Escala en semitonos (pentatónica). */
  readonly scale: readonly number[];
  /** Grado (índice de la escala) del acorde de cada 2 compases, 4 por sección. */
  readonly chords: readonly (readonly number[])[];
  /** Probabilidad de silencio en cada corchea de la melodía. */
  readonly rest: number;
  /** 0–1: cuánto brillo tiene el koto. */
  readonly bright: number;
  /** Campanillas por sección. */
  readonly bells: number;
}

const SPECS: Readonly<Record<MusicTrack, TrackSpec>> = {
  // Re mayor pentatónica, paso tranquilo: bienvenida.
  menu: {
    bpm: 76,
    root: 146.83,
    scale: [0, 2, 4, 7, 9],
    chords: [
      [0, 3, 4, 0],
      [0, 3, 1, 4],
      [3, 4, 3, 4],
      [0, 3, 4, 0],
    ],
    rest: 0.38,
    bright: 0.6,
    bells: 2,
  },
  // Do mayor pentatónica: jardín de día.
  garden: {
    bpm: 70,
    root: 130.81,
    scale: [0, 2, 4, 7, 9],
    chords: [
      [0, 4, 3, 0],
      [0, 4, 1, 3],
      [3, 1, 3, 4],
      [0, 4, 3, 0],
    ],
    rest: 0.45,
    bright: 0.5,
    bells: 1,
  },
  // Escala "yo" japonesa sobre Fa: casa de té.
  tea: {
    bpm: 64,
    root: 174.61 / 2,
    scale: [0, 2, 5, 7, 9],
    chords: [
      [0, 2, 3, 0],
      [0, 3, 2, 4],
      [2, 3, 1, 4],
      [0, 2, 3, 0],
    ],
    rest: 0.5,
    bright: 0.45,
    bells: 1,
  },
  // La menor pentatónica, más lenta y con más campanas: noche.
  night: {
    bpm: 58,
    root: 110,
    scale: [0, 3, 5, 7, 10],
    chords: [
      [0, 2, 3, 0],
      [0, 3, 4, 2],
      [2, 3, 2, 4],
      [0, 3, 2, 0],
    ],
    rest: 0.55,
    bright: 0.35,
    bells: 3,
  },
};

export type Instrument = 'melody' | 'bass' | 'pad' | 'bell';

export interface MusicEvent {
  /** En tiempos (negras) desde el principio de la pieza. */
  readonly beat: number;
  readonly instrument: Instrument;
  /** Frecuencias (una nota o un acorde). */
  readonly freqs: readonly number[];
  /** Duración en tiempos. */
  readonly beats: number;
  readonly gain: number;
}

export interface Score {
  readonly bpm: number;
  /** Duración total en tiempos. */
  readonly length: number;
  readonly events: readonly MusicEvent[];
  readonly bright: number;
}

const BEATS_PER_BAR = 4;
const BARS_PER_SECTION = 8;
const SECTIONS = ['A', 'A2', 'B', 'A3'] as const;

function degreeFreq(spec: TrackSpec, degree: number, octave = 0): number {
  const size = spec.scale.length;
  const oct = Math.floor(degree / size) + octave;
  const step = spec.scale[((degree % size) + size) % size] ?? 0;
  return spec.root * Math.pow(2, (step + 12 * oct) / 12);
}

/** Motivo de 2 compases: grados de la melodía en corcheas (`null` = silencio). */
function motif(rng: Rng, spec: TrackSpec, start: number): (number | null)[] {
  const notes: (number | null)[] = [];
  let degree = start;
  for (let i = 0; i < BEATS_PER_BAR * 2 * 2; i++) {
    // Los tiempos fuertes suenan casi siempre; los débiles, según `rest`.
    const strong = i % 4 === 0;
    if (!strong && rng.next() < spec.rest) {
      notes.push(null);
      continue;
    }
    // Paso a paso casi siempre, algún salto de tercera.
    const r = rng.next();
    const step = r < 0.35 ? 0 : r < 0.62 ? 1 : r < 0.88 ? -1 : rng.next() < 0.5 ? 2 : -2;
    degree = Math.min(spec.scale.length * 2 + 2, Math.max(spec.scale.length - 1, degree + step));
    notes.push(degree);
  }
  return notes;
}

/**
 * Partitura completa de una pieza (pura y determinista: misma pieza → mismos eventos). Se exporta
 * para poder probarla sin Web Audio.
 */
export function composeScore(track: MusicTrack): Score {
  const spec = SPECS[track];
  const rng = createRng(hashString(`music-${track}-v1`));
  const events: MusicEvent[] = [];
  const size = spec.scale.length;
  // Motivos base de las secciones A y B, en la octava media (grado `size` = tónica +1 octava).
  const motifA = [motif(rng, spec, size), motif(rng, spec, size + 2)];
  const motifB = [motif(rng, spec, size + 3), motif(rng, spec, size + 1)];

  SECTIONS.forEach((section, s) => {
    const sectionStart = s * BARS_PER_SECTION * BEATS_PER_BAR;
    const chords = spec.chords[s] ?? spec.chords[0] ?? [0];
    const base = section === 'B' ? motifB : motifA;
    for (let phrase = 0; phrase < 4; phrase++) {
      const phraseStart = sectionStart + phrase * 2 * BEATS_PER_BAR;
      const chord = chords[phrase] ?? 0;
      // Acorde suave (tónica, quinta aproximada y octava) toda la frase.
      events.push({
        beat: phraseStart,
        instrument: 'pad',
        freqs: [
          degreeFreq(spec, chord, -1),
          degreeFreq(spec, chord + 2, -1),
          degreeFreq(spec, chord + 4, -1),
        ],
        beats: 2 * BEATS_PER_BAR,
        gain: 0.045,
      });
      // Bajo: koto grave en el 1 y el 3 (a veces el 3 sube una quinta).
      for (let bar = 0; bar < 2; bar++) {
        const b = phraseStart + bar * BEATS_PER_BAR;
        events.push({
          beat: b,
          instrument: 'bass',
          freqs: [degreeFreq(spec, chord, -1)],
          beats: 2,
          gain: 0.3,
        });
        const third = rng.next() < 0.5 ? chord : chord + 2;
        events.push({
          beat: b + 2,
          instrument: 'bass',
          freqs: [degreeFreq(spec, third, -1)],
          beats: 2,
          gain: 0.22,
        });
      }
      // Melodía: el motivo de la sección; las repeticiones (A2, A3) varían alguna nota.
      const notes = base[phrase % 2] ?? [];
      const vary = section === 'A2' || section === 'A3';
      notes.forEach((degree, i) => {
        if (degree === null) return;
        let d = degree;
        if (vary && rng.next() < 0.25) d += rng.next() < 0.5 ? 1 : -1;
        // La última nota de la sección resuelve en la tónica.
        const lastOfSection = phrase === 3 && i >= notes.length - 4;
        if (lastOfSection) d = size;
        events.push({
          beat: phraseStart + i * 0.5,
          instrument: 'melody',
          freqs: [degreeFreq(spec, d)],
          beats: 0.5,
          gain: i % 4 === 0 ? 0.3 : 0.22,
        });
      });
    }
    // Campanillas: al principio de alguna frase, en la octava alta.
    for (let i = 0; i < spec.bells; i++) {
      const phrase = rng.int(4);
      events.push({
        beat: sectionStart + phrase * 2 * BEATS_PER_BAR + rng.int(4),
        instrument: 'bell',
        freqs: [degreeFreq(spec, size * 2 + rng.int(size))],
        beats: 4,
        gain: 0.07,
      });
    }
  });

  events.sort((a, b) => a.beat - b.beat);
  return {
    bpm: spec.bpm,
    length: SECTIONS.length * BARS_PER_SECTION * BEATS_PER_BAR,
    events,
    bright: spec.bright,
  };
}

export interface Music {
  /** Toca una pieza (con fundido cruzado si ya sonaba otra). `null` la para. */
  play(track: MusicTrack | null): void;
  setEnabled(enabled: boolean): void;
  setVolume(volume: number): void;
  readonly current: MusicTrack | null;
}

const LOOKAHEAD_S = 0.3;
const TICK_MS = 100;

export function createMusic(engine: AudioEngine): Music {
  const scores = new Map<MusicTrack, Score>();
  let wanted: MusicTrack | null = null;
  let enabled = true;
  let volume = 0.5;
  let timer: ReturnType<typeof setInterval> | null = null;
  /** Pieza que suena: partitura, inicio (reloj de audio) y siguiente evento por programar. */
  let playing: {
    track: MusicTrack;
    score: Score;
    start: number;
    index: number;
    loop: number;
  } | null = null;

  const scoreOf = (track: MusicTrack): Score => {
    let score = scores.get(track);
    if (!score) {
      score = composeScore(track);
      scores.set(track, score);
    }
    return score;
  };

  const schedule = (): void => {
    const ctx = engine.context();
    if (!ctx || ctx.state !== 'running' || !playing) return;
    const { score } = playing;
    const spb = 60 / score.bpm;
    const horizon = ctx.currentTime + LOOKAHEAD_S;
    // Si el contexto estuvo parado (segundo plano), se recoloca el inicio para no amontonar notas.
    const loopSeconds = score.length * spb;
    const nextAt = (): number => {
      const event = score.events[playing?.index ?? 0];
      return (
        (playing?.start ?? 0) + ((playing?.loop ?? 0) * score.length + (event?.beat ?? 0)) * spb
      );
    };
    if (nextAt() < ctx.currentTime - 0.5) {
      playing.start =
        ctx.currentTime +
        0.1 -
        (score.events[playing.index]?.beat ?? 0) * spb -
        playing.loop * loopSeconds;
    }
    for (let guard = 0; guard < 64; guard++) {
      const event = score.events[playing.index];
      if (!event) {
        playing.index = 0;
        playing.loop++;
        continue;
      }
      const at = nextAt();
      if (at > horizon) break;
      playEvent(engine, event, at, spb, score.bright);
      playing.index++;
    }
  };

  const start = (track: MusicTrack): void => {
    const ctx = engine.context();
    if (!ctx) return;
    playing = { track, score: scoreOf(track), start: ctx.currentTime + 0.15, index: 0, loop: 0 };
    timer ??= setInterval(schedule, TICK_MS);
    schedule();
  };

  const stop = (): void => {
    playing = null;
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const apply = (): void => {
    const target = enabled && volume > 0 ? wanted : null;
    engine.setVolume('music', volume);
    if (target === (playing?.track ?? null)) return;
    // Cambio de pieza: las notas ya programadas de la anterior se apagan solas (cola de los
    // acordes y la reverberación) mientras empieza la nueva.
    stop();
    if (target) start(target);
  };

  // Al volver del segundo plano (o tras el primer toque) se reprograma desde ahora.
  engine.onRunningChange((running) => {
    if (running && playing) schedule();
  });

  return {
    play(track) {
      wanted = track;
      apply();
    },
    setEnabled(value) {
      enabled = value;
      apply();
    },
    setVolume(value) {
      volume = Math.min(1, Math.max(0, value));
      apply();
    },
    get current() {
      return playing?.track ?? null;
    },
  };
}

function playEvent(
  engine: AudioEngine,
  event: MusicEvent,
  at: number,
  spb: number,
  bright: number,
): void {
  const dur = event.beats * spb;
  switch (event.instrument) {
    case 'melody':
      for (const f of event.freqs) {
        engine.pluck(f, { at, gain: event.gain, bright, bus: 'music', wet: 0.3, pan: 0.1 });
      }
      break;
    case 'bass':
      for (const f of event.freqs) {
        engine.pluck(f, {
          at,
          gain: event.gain,
          bright: bright * 0.4,
          bus: 'music',
          wet: 0.15,
          pan: -0.15,
        });
      }
      break;
    case 'pad':
      engine.pad(event.freqs, { at, dur, gain: event.gain, bus: 'music' });
      break;
    case 'bell':
      for (const f of event.freqs) {
        engine.bell(f, {
          at,
          gain: event.gain,
          dur: Math.min(3, dur),
          bus: 'music',
          wet: 0.6,
          ratio: 1.4,
          pan: 0.3,
        });
      }
      break;
  }
}
