import { describe, expect, it } from 'vitest';
import { CORE_RULES_VERSION } from './index';

describe('@mahjong/core', () => {
  it('expone la versión de las reglas', () => {
    expect(CORE_RULES_VERSION).toBeGreaterThanOrEqual(1);
  });
});
