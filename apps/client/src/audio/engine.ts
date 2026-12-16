/**
 * Motor de audio (Fase 7, ADR-0010). Todo el sonido del juego se **sintetiza** con Web Audio a
 * partir de instrumentos propios: no hay archivos de audio que descargar ni licencias de terceros.
 *
 * Grafo: instrumento → bus de efectos o de música (volumen de cada uno) → maestro (compresor
 * suave) → salida. Las campanas y la música mandan parte de la señal a una reverberación corta
 * (respuesta al impulso generada aquí) para que suenen "en una sala de té" y no secas.
 *
 * Instrumentos:
 * - `wood`: golpe de madera (ruido filtrado + tono corto): el "clac" de las fichas.
 * - `bell`: campanilla por FM (dos osciladores), de cristal a cuenco según la relación.
 * - `pluck`: cuerda pulsada tipo koto/guzheng (Karplus-Strong precalculado en un búfer).
 * - `tone`: nota simple con envolvente (interfaz).
 * - `pad`: acorde suave y lento (música).
 * - `drum`: tambor grave y suave (taiko) para el Combo Master.
 * - `whoosh`: soplo de ruido filtrado que barre (deslizar, barajar).
 */

export type Bus = 'sfx' | 'music';

export interface Voice {
  /** Instante de inicio en segundos (tiempo del `AudioContext`). */
  readonly at: number;
  readonly gain?: number;
  /** Proporción enviada a la reverberación (0–1). */
  readonly wet?: number;
  readonly bus?: Bus;
  /** Panorama estéreo (−1 izquierda … 1 derecha). */
  readonly pan?: number;
}

const PLUCK_RATE = 22_050;
const MASTER_LEVEL = 0.9;

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private unavailable = false;
  private buses: Record<Bus, GainNode> | null = null;
  private reverb: ConvolverNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly plucks = new Map<number, AudioBuffer>();
  private readonly volumes: Record<Bus, number> = { sfx: 0.8, music: 0.5 };
  private readonly listeners = new Set<(running: boolean) => void>();

  /** Contexto de audio (se crea la primera vez). `null` si el navegador no tiene Web Audio. */
  context(): AudioContext | null {
    if (this.ctx || this.unavailable) return this.ctx;
    const Ctor = window.AudioContext as typeof AudioContext | undefined;
    if (!Ctor) {
      this.unavailable = true;
      return null;
    }
    try {
      this.ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      this.unavailable = true;
      return null;
    }
    const ctx = this.ctx;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 12;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;
    const master = ctx.createGain();
    master.gain.value = MASTER_LEVEL;
    compressor.connect(master).connect(ctx.destination);
    const sfx = ctx.createGain();
    const music = ctx.createGain();
    sfx.gain.value = this.volumes.sfx;
    music.gain.value = this.volumes.music;
    sfx.connect(compressor);
    music.connect(compressor);
    this.buses = { sfx, music };
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulseResponse(ctx, 1.8, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.reverb.connect(wet).connect(compressor);
    ctx.addEventListener('statechange', () => {
      for (const listener of this.listeners) listener(ctx.state === 'running');
    });
    return ctx;
  }

  /** Los navegadores solo permiten sonar tras un gesto del usuario: llamar en cada toque. */
  unlock(): void {
    const ctx = this.context();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  }

  /** Detiene el audio en segundo plano (ahorra batería) y lo reanuda al volver. */
  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => undefined);
  }

  get running(): boolean {
    return this.ctx?.state === 'running';
  }

  onRunningChange(listener: (running: boolean) => void): void {
    this.listeners.add(listener);
  }

  /** Volumen de un bus (0–1), con una rampa corta para que no chasquee. */
  setVolume(bus: Bus, value: number): void {
    const v = Math.min(1, Math.max(0, value));
    this.volumes[bus] = v;
    const node = this.buses?.[bus];
    const ctx = this.ctx;
    if (node && ctx) node.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
  }

  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  // -------------------------------------------------------------------------------------------
  // Instrumentos
  // -------------------------------------------------------------------------------------------

  /** Golpe de madera: `freq` es el tono del cuerpo (fichas: 1,2–2,4 kHz; mesa: 300–600 Hz). */
  wood(freq: number, voice: Voice & { readonly decay?: number }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const decay = voice.decay ?? 0.06;
    const out = this.output(voice);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = 6;
    const env = ctx.createGain();
    const peak = voice.gain ?? 0.5;
    env.gain.setValueAtTime(peak, voice.at);
    env.gain.exponentialRampToValueAtTime(0.0001, voice.at + decay);
    src.connect(band).connect(env).connect(out);
    src.start(voice.at, Math.random() * 0.5, decay + 0.02);
    // Cuerpo: un tono corto una octava por debajo.
    this.tone(freq * 0.5, { ...voice, gain: peak * 0.5, dur: decay * 0.9, type: 'triangle' });
  }

  /** Campanilla FM. `ratio` 3,5 = cristal; 1,4 = cuenco; `dur` en segundos. */
  bell(
    freq: number,
    voice: Voice & { readonly dur?: number; readonly ratio?: number; readonly index?: number },
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const dur = voice.dur ?? 1.2;
    const out = this.output({ wet: 0.35, ...voice });
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const env = ctx.createGain();
    carrier.frequency.value = freq;
    mod.frequency.value = freq * (voice.ratio ?? 3.5);
    const index = (voice.index ?? 1.6) * freq;
    modGain.gain.setValueAtTime(index, voice.at);
    modGain.gain.exponentialRampToValueAtTime(Math.max(1, index * 0.05), voice.at + dur * 0.6);
    const peak = voice.gain ?? 0.25;
    env.gain.setValueAtTime(0.0001, voice.at);
    env.gain.exponentialRampToValueAtTime(peak, voice.at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, voice.at + dur);
    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(env).connect(out);
    carrier.start(voice.at);
    mod.start(voice.at);
    carrier.stop(voice.at + dur + 0.05);
    mod.stop(voice.at + dur + 0.05);
  }

  /** Cuerda pulsada (koto). `bright` 0–1 abre el filtro. */
  pluck(freq: number, voice: Voice & { readonly bright?: number; readonly dur?: number }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = this.output({ wet: 0.25, ...voice });
    const src = ctx.createBufferSource();
    src.buffer = this.pluckBuffer(ctx, freq);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900 + (voice.bright ?? 0.5) * 5000;
    const env = ctx.createGain();
    env.gain.value = voice.gain ?? 0.4;
    src.connect(filter).connect(env).connect(out);
    src.start(voice.at);
    if (voice.dur !== undefined) {
      env.gain.setValueAtTime(voice.gain ?? 0.4, voice.at + voice.dur);
      env.gain.exponentialRampToValueAtTime(0.0001, voice.at + voice.dur + 0.15);
      src.stop(voice.at + voice.dur + 0.2);
    }
  }

  /** Nota simple con ataque corto y caída exponencial; `to` hace un glissando. */
  tone(
    freq: number,
    voice: Voice & {
      readonly dur: number;
      readonly type?: OscillatorType;
      readonly to?: number;
      readonly attack?: number;
    },
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = this.output(voice);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = voice.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, voice.at);
    if (voice.to !== undefined)
      osc.frequency.exponentialRampToValueAtTime(voice.to, voice.at + voice.dur);
    const peak = voice.gain ?? 0.3;
    const attack = voice.attack ?? Math.min(0.01, voice.dur / 4);
    env.gain.setValueAtTime(0.0001, voice.at);
    env.gain.exponentialRampToValueAtTime(peak, voice.at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, voice.at + voice.dur);
    osc.connect(env).connect(out);
    osc.start(voice.at);
    osc.stop(voice.at + voice.dur + 0.02);
  }

  /** Acorde de fondo: varias voces desafinadas con filtro y ataque lento. */
  pad(freqs: readonly number[], voice: Voice & { readonly dur: number }): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = this.output({ wet: 0.5, ...voice });
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.3;
    const env = ctx.createGain();
    const peak = voice.gain ?? 0.08;
    const attack = Math.min(1.5, voice.dur * 0.3);
    env.gain.setValueAtTime(0.0001, voice.at);
    env.gain.exponentialRampToValueAtTime(peak, voice.at + attack);
    env.gain.setValueAtTime(peak, voice.at + voice.dur - attack);
    env.gain.exponentialRampToValueAtTime(0.0001, voice.at + voice.dur + 0.6);
    filter.connect(env).connect(out);
    for (const freq of freqs) {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(voice.at);
        osc.stop(voice.at + voice.dur + 0.7);
      }
    }
  }

  /** Tambor grave (taiko suave). */
  drum(voice: Voice & { readonly freq?: number }): void {
    const freq = voice.freq ?? 110;
    this.tone(freq, { ...voice, dur: 0.7, to: freq * 0.45, type: 'sine', attack: 0.004 });
    this.wood(freq * 2.2, { ...voice, gain: (voice.gain ?? 0.5) * 0.35, decay: 0.05 });
  }

  /** Soplo de ruido que barre de `from` a `to` Hz. */
  whoosh(
    voice: Voice & { readonly dur: number; readonly from: number; readonly to: number },
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const out = this.output(voice);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx);
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 1.4;
    band.frequency.setValueAtTime(voice.from, voice.at);
    band.frequency.exponentialRampToValueAtTime(voice.to, voice.at + voice.dur);
    const env = ctx.createGain();
    const peak = voice.gain ?? 0.2;
    env.gain.setValueAtTime(0.0001, voice.at);
    env.gain.exponentialRampToValueAtTime(peak, voice.at + voice.dur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, voice.at + voice.dur);
    src.connect(band).connect(env).connect(out);
    src.start(voice.at);
    src.stop(voice.at + voice.dur + 0.02);
  }

  // -------------------------------------------------------------------------------------------
  // Interno
  // -------------------------------------------------------------------------------------------

  /** Nodo de salida de una voz: panorama + bus + envío a reverberación. */
  private output(voice: Voice): AudioNode {
    const ctx = this.ctx as AudioContext;
    const buses = this.buses as Record<Bus, GainNode>;
    const bus = buses[voice.bus ?? 'sfx'];
    const input = ctx.createGain();
    let tail: AudioNode = input;
    if (voice.pan) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = voice.pan;
      tail = input.connect(panner);
    }
    tail.connect(bus);
    const wet = voice.wet ?? 0;
    if (wet > 0 && this.reverb) {
      const send = ctx.createGain();
      send.gain.value = wet * (voice.bus === 'music' ? this.volumes.music : this.volumes.sfx);
      tail.connect(send).connect(this.reverb);
    }
    return input;
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buffer;
    return buffer;
  }

  /** Karplus-Strong: un búfer por nota (se reutiliza), a 22 kHz para ahorrar memoria. */
  private pluckBuffer(ctx: AudioContext, freq: number): AudioBuffer {
    const key = Math.round(freq * 10);
    const cached = this.plucks.get(key);
    if (cached) return cached;
    const seconds = 1.8;
    const length = Math.floor(PLUCK_RATE * seconds);
    const buffer = ctx.createBuffer(1, length, PLUCK_RATE);
    const data = buffer.getChannelData(0);
    const period = Math.max(2, Math.round(PLUCK_RATE / freq));
    // Excitación: ruido suavizado (púa de seda, no metálica).
    let last = 0;
    for (let i = 0; i < period; i++) {
      last = last * 0.55 + (Math.random() * 2 - 1) * 0.45;
      data[i] = last;
    }
    // Las notas agudas se apagan antes, como en una cuerda real.
    const decay = Math.min(0.9985, 0.9975 + (110 / freq) * 0.002);
    for (let i = period; i < length; i++) {
      const a = data[i - period] ?? 0;
      const b = data[i - period + 1] ?? a;
      data[i] = (a + b) * 0.5 * decay;
    }
    // Normaliza el pico para que todas las notas tengan un volumen parecido.
    let peak = 0;
    for (let i = 0; i < Math.min(length, period * 4); i++)
      peak = Math.max(peak, Math.abs(data[i] ?? 0));
    if (peak > 0) for (let i = 0; i < length; i++) data[i] = (data[i] ?? 0) / peak;
    this.plucks.set(key, buffer);
    return buffer;
  }
}

/** Respuesta al impulso de una sala pequeña: ruido estéreo con caída exponencial. */
function impulseResponse(ctx: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      // Ruido algo filtrado: la cola suena más cálida.
      smooth = smooth * 0.4 + (Math.random() * 2 - 1) * 0.6;
      data[i] = smooth * Math.pow(1 - i / length, decay);
    }
  }
  return buffer;
}
