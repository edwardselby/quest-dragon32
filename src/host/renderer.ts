// T2 owns this file. Draws Screen.mem onto a canvas; redraws when version changes.
import type { Screen } from '../contract';
import { COLS, ROWS } from '../contract';
import { FONT, GLYPH_H, GLYPH_W } from './font';
import { BLACK, PALETTE } from './palette';

export const PIXEL_W = COLS * GLYPH_W; // 256
export const PIXEL_H = ROWS * GLYPH_H; // 192

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private lastVersion = -1;

  constructor(
    canvas: HTMLCanvasElement,
    private screen: Screen,
  ) {
    canvas.width = PIXEL_W;
    canvas.height = PIXEL_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2d canvas unavailable');
    this.ctx = ctx;
  }

  /** Redraw if the screen version changed. Call from requestAnimationFrame. */
  frame(): void {
    const v = this.screen.version;
    if (v === this.lastVersion) return;
    this.lastVersion = v;
    const mem = this.screen.mem;
    for (let i = 0; i < COLS * ROWS; i++) this.cell(i % COLS, (i / COLS) | 0, mem[i]);
  }

  private cell(col: number, row: number, code: number): void {
    const ctx = this.ctx;
    const x0 = col * GLYPH_W;
    const y0 = row * GLYPH_H;
    if (code >= 128) {
      const colour = PALETTE[(code >> 4) & 7];
      const hw = GLYPH_W / 2;
      const hh = GLYPH_H / 2;
      ctx.fillStyle = BLACK;
      ctx.fillRect(x0, y0, GLYPH_W, GLYPH_H);
      ctx.fillStyle = colour;
      if (code & 8) ctx.fillRect(x0, y0, hw, hh);
      if (code & 4) ctx.fillRect(x0 + hw, y0, hw, hh);
      if (code & 2) ctx.fillRect(x0, y0 + hh, hw, hh);
      if (code & 1) ctx.fillRect(x0 + hw, y0 + hh, hw, hh);
      return;
    }
    // 64..127 normal (black on green); 0..63 inverse (green on black).
    const inverse = code < 64;
    const green = PALETTE[0];
    ctx.fillStyle = inverse ? BLACK : green;
    ctx.fillRect(x0, y0, GLYPH_W, GLYPH_H);
    ctx.fillStyle = inverse ? green : BLACK;
    const glyph = FONT[code & 63];
    for (let y = 0; y < GLYPH_H; y++) {
      const bits = glyph[y];
      if (!bits) continue;
      for (let x = 0; x < GLYPH_W; x++) if (bits & (0x80 >> x)) ctx.fillRect(x0 + x, y0 + y, 1, 1);
    }
  }
}
