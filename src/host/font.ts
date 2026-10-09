// T2 owns this file. 64 hand-drawn glyphs (5x7 in an 8x12 cell) for VDG text codes 0..63
// (the ASCII subset '@A-Z[\]^_ !"#$%&'()*+,-./0-9:;<=>?' in VDG order).
export const GLYPH_W = 8;
export const GLYPH_H = 12;
/** FONT[i] is 12 bytes, one per scanline, MSB = leftmost pixel. */
export const FONT: readonly Uint8Array[] = [];
