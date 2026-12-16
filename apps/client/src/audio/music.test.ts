import { describe, expect, it } from 'vitest';
import { composeScore, MUSIC_ASSETS, MUSIC_TRACKS } from './music';
import { SFX_ASSETS, SFX_VARIANT_COUNT } from './sfx';

describe('música', () => {
  it.each(MUSIC_TRACKS)('%s: la partitura es siempre la misma (semilla fija)', (track) => {
    expect(composeScore(track)).toEqual(composeScore(track));
  });

  it.each(MUSIC_TRACKS)('%s: dura entre 1,5 y 2,5 minutos y no se sale de la pieza', (track) => {
    const score = composeScore(track);
    const seconds = (score.length * 60) / score.bpm;
    expect(seconds).toBeGreaterThanOrEqual(90);
    expect(seconds).toBeLessThanOrEqual(150);
    for (const event of score.events) {
      expect(event.beat).toBeGreaterThanOrEqual(0);
      expect(event.beat).toBeLessThan(score.length);
      for (const f of event.freqs) {
        expect(f).toBeGreaterThan(40);
        expect(f).toBeLessThan(4000);
      }
    }
  });

  it.each(MUSIC_TRACKS)('%s: tiene melodía, bajo, acordes y campanillas', (track) => {
    const kinds = new Set(composeScore(track).events.map((e) => e.instrument));
    expect([...kinds].sort()).toEqual(['bass', 'bell', 'melody', 'pad']);
  });

  it('cada pieza tiene su nombre de asset', () => {
    expect(new Set(Object.values(MUSIC_ASSETS)).size).toBe(MUSIC_TRACKS.length);
  });
});

describe('efectos de sonido', () => {
  it('cumple el plan: entre 35 y 40 efectos con variantes, con nombres únicos', () => {
    expect(SFX_VARIANT_COUNT).toBeGreaterThanOrEqual(35);
    expect(SFX_VARIANT_COUNT).toBeLessThanOrEqual(40);
    const names = Object.values(SFX_ASSETS);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^sfx_[a-z0-9_]+$/);
  });
});
