import { describe, expect, it } from 'vitest';
import { createMockPlatform } from './index';

describe('createMockPlatform', () => {
  it('guarda y lee en memoria', async () => {
    const platform = createMockPlatform({ storage: { save: '{"version":1}' } });
    expect(await platform.storage.get('save')).toBe('{"version":1}');
    await platform.storage.set('settings', '{}');
    expect((await platform.storage.keys()).sort()).toEqual(['save', 'settings']);
    await platform.storage.remove('save');
    expect(await platform.storage.get('save')).toBeNull();
  });

  it('registra las llamadas y devuelve los resultados configurados', async () => {
    const platform = createMockPlatform({ rewardedResult: { status: 'dismissed' } });
    expect(await platform.ads.showRewarded('hint_reward')).toEqual({ status: 'dismissed' });
    platform.analytics.logEvent('hint_used', { mode: 'relaxed', level: 3, source: 'ad' });
    expect(platform.callsTo('ads', 'showRewarded')).toHaveLength(1);
    expect(platform.callsTo('analytics')[0]?.args[0]).toBe('hint_used');

    platform.options.rewardedResult = { status: 'rewarded' };
    expect(await platform.ads.showRewarded('hint_reward')).toEqual({ status: 'rewarded' });
  });

  it('simula el ciclo de vida y el botón atrás', () => {
    const platform = createMockPlatform();
    let paused = 0;
    const off = platform.lifecycle.onPause(() => paused++);
    platform.emitPause();
    off();
    platform.emitPause();
    expect(paused).toBe(1);

    expect(platform.emitBackButton()).toBe(false);
    platform.lifecycle.onBackButton(() => true);
    expect(platform.emitBackButton()).toBe(true);
  });
});
