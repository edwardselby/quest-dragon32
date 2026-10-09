// T2: a hand-built demo Screen so the host can be checked without src/basic/screen.ts.
import type { Screen } from '../contract';
import { CODE, COLS, SCREEN_BASE, SCREEN_SIZE } from '../contract';

/** ASCII -> VDG code, as PRINT does it (64..95 as-is, 32..63 + 64). */
export function vdg(ch: string): number {
  const c = ch.charCodeAt(0);
  return c >= 64 ? c : c + 64;
}

export class DemoScreen implements Screen {
  readonly mem = new Uint8Array(SCREEN_SIZE);
  version = 1;
  cursor = 0;
  cls(): void {
    this.mem.fill(CODE.SPACE);
    this.version++;
  }
  poke(addr: number, code: number): void {
    this.mem[addr - SCREEN_BASE] = code;
    this.version++;
  }
  peek(addr: number): number {
    return this.mem[addr - SCREEN_BASE];
  }
  printAt(pos: number, ...items: Array<string | number | { tab: number }>): void {
    let p = pos;
    for (const it of items) {
      if (typeof it === 'string') for (const ch of it) this.mem[p++ % SCREEN_SIZE] = vdg(ch);
    }
    this.version++;
  }
  print(): void {}
  newline(): void {}
  rowText(row: number): string {
    return [...this.mem.subarray(row * COLS, (row + 1) * COLS)].map((c) => (c >= 128 ? '#' : String.fromCharCode(c < 64 ? c + 64 : c >= 96 ? c - 64 : c))).join('');
  }
}

/** Rows 0-7: codes 0..255. Rows 8-15: a mock of screenshot 02. */
export function buildDemoScreen(): DemoScreen {
  const s = new DemoScreen();
  for (let i = 0; i < 256; i++) s.mem[i] = i;
  const at = (row: number, col: number, code: number): void => {
    s.mem[row * COLS + col] = code;
  };
  s.mem.fill(CODE.EMPTY, 8 * COLS, 15 * COLS);
  s.mem.fill(CODE.RIVER, 11 * COLS, 12 * COLS);
  at(9, 4, CODE.PLAYER);
  at(9, 2, CODE.CITY);
  for (let c = 8; c < 11; c++) at(10, c, CODE.SWAMP);
  at(13, 20, CODE.CITY);
  [CODE.MOUNTAIN_L, CODE.MOUNTAIN_R, CODE.MOUNTAIN_L, CODE.MOUNTAIN_R].forEach((m, i) => at(9, 14 + i, m));
  at(14, 15, CODE.TOWER_L);
  at(14, 16, CODE.TOWER_C);
  at(14, 17, CODE.TOWER_R);
  s.mem.fill(CODE.SPACE, 15 * COLS, 16 * COLS);
  [...'WHAT NOW SIRE?'].forEach((ch, i) => at(15, i, vdg(ch)));
  s.mem[1535 - SCREEN_BASE] = CODE.GREEN;
  return s;
}
