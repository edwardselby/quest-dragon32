import { describe, expect, it } from 'vitest';
import { toneToHz } from '../../src/host/audio';

describe('toneToHz', () => {
  it('fits the anchors', () => {
    expect(Math.abs(toneToHz(89) - 262)).toBeLessThanOrEqual(5);
    expect(Math.abs(toneToHz(176) - 523)).toBeLessThanOrEqual(10);
  });
  it('clamps', () => {
    expect(toneToHz(0)).toBe(toneToHz(1));
    expect(toneToHz(-5)).toBe(toneToHz(1));
    expect(toneToHz(999)).toBe(toneToHz(255));
    expect(Number.isFinite(toneToHz(255))).toBe(true);
  });
});
