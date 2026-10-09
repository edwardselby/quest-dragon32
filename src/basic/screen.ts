// See docs/porting-notes.md §3.6-3.9 for the exact PRINT behaviour.
import type { PrintItem, Screen } from '../contract';
import { COLS, ROWS, SCREEN_BASE, SCREEN_END, SCREEN_SIZE } from '../contract';
import { printNum } from './num';

function toVdg(ch: string): number {
  let c = ch.charCodeAt(0);
  if (c >= 97 && c <= 122) c -= 32;
  if (c >= 64 && c <= 95) return c;
  if (c >= 32 && c <= 63) return c + 64;
  return 96;
}

export class VdgScreen implements Screen {
  readonly mem = new Uint8Array(SCREEN_SIZE);
  version = 0;
  cursor = 0;

  cls(colour?: number): void {
    const code = colour === undefined ? 96 : colour === 0 ? 128 : 128 + 16 * (colour - 1) + 15;
    this.mem.fill(code);
    this.cursor = 0;
    this.version++;
  }
  poke(addr: number, code: number): void {
    if (!(addr >= SCREEN_BASE && addr <= SCREEN_END)) throw new RangeError(`POKE address ${addr}`);
    this.mem[addr - SCREEN_BASE] = code;
    this.version++;
  }
  peek(addr: number): number {
    if (!(addr >= SCREEN_BASE && addr <= SCREEN_END)) throw new RangeError(`PEEK address ${addr}`);
    return this.mem[addr - SCREEN_BASE];
  }
  printAt(pos: number, ...items: PrintItem[]): void {
    if (!(pos >= 0 && pos < SCREEN_SIZE)) throw new RangeError(`PRINT@ position ${pos}`);
    this.cursor = Math.floor(pos);
    this.version++;
    this.print(...items);
  }
  print(...items: PrintItem[]): void {
    this.version++;
    for (const item of items) {
      if (typeof item === 'string') {
        for (const ch of item) this.put(toVdg(ch));
      } else if (typeof item === 'number') {
        for (const ch of printNum(item)) this.put(toVdg(ch));
      } else {
        const target = Math.min(item.tab, COLS - 1);
        while (this.cursor % COLS < target) this.put(96);
      }
    }
  }
  newline(): void {
    this.version++;
    const rowEnd = (Math.floor(this.cursor / COLS) + 1) * COLS;
    this.mem.fill(96, this.cursor, rowEnd);
    this.cursor = rowEnd;
    if (this.cursor >= SCREEN_SIZE) this.scroll();
  }
  rowText(row: number): string {
    let s = '';
    for (let i = 0; i < COLS; i++) {
      const c = this.mem[row * COLS + i];
      if (c >= 128) s += '#';
      else s += String.fromCharCode(c < 64 ? c + 64 : c < 96 ? c : c - 64);
    }
    return s;
  }

  private put(code: number): void {
    this.mem[this.cursor++] = code;
    if (this.cursor >= SCREEN_SIZE) this.scroll();
  }
  private scroll(): void {
    this.mem.copyWithin(0, COLS, SCREEN_SIZE);
    this.mem.fill(96, (ROWS - 1) * COLS);
    this.cursor = (ROWS - 1) * COLS;
  }
}
