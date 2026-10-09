import { describe, expect, it } from 'vitest';
import { BLACK, PALETTE } from '../../src/host/palette';

describe('PALETTE', () => {
  it('has 8 valid hex colours', () => {
    expect(PALETTE).toHaveLength(8);
    for (const c of PALETTE) expect(c).toMatch(/^#[0-9a-f]{6}$/);
    expect(BLACK).toBe('#000000');
  });
});
