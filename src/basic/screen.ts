// T1 owns this file. See docs/porting-notes.md §3.6-3.9 for the exact PRINT behaviour.
import type { PrintItem, Screen } from '../contract';
import { SCREEN_SIZE } from '../contract';

export class VdgScreen implements Screen {
  readonly mem = new Uint8Array(SCREEN_SIZE);
  version = 0;
  cursor = 0;

  cls(colour?: number): void {
    void colour;
    throw new Error('not implemented');
  }
  poke(addr: number, code: number): void {
    void addr;
    void code;
    throw new Error('not implemented');
  }
  peek(addr: number): number {
    void addr;
    throw new Error('not implemented');
  }
  printAt(pos: number, ...items: PrintItem[]): void {
    void pos;
    void items;
    throw new Error('not implemented');
  }
  print(...items: PrintItem[]): void {
    void items;
    throw new Error('not implemented');
  }
  newline(): void {
    throw new Error('not implemented');
  }
  rowText(row: number): string {
    void row;
    throw new Error('not implemented');
  }
}
