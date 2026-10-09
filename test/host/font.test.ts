import { describe, expect, it } from 'vitest';
import { FONT } from '../../src/host/font';

describe('FONT', () => {
  it('has 64 glyphs of 12 bytes', () => {
    expect(FONT).toHaveLength(64);
    for (const g of FONT) expect(g).toHaveLength(12);
  });
  it('only space is blank', () => {
    FONT.forEach((g, i) => expect(g.some((b) => b !== 0), `glyph ${i}`).toBe(i === 32 ? false : true));
  });
  it('uses columns 1..5 only', () => {
    for (const g of FONT) for (const b of g) expect(b & 0b10000011).toBe(0);
  });
});
