// Shared setup for the game unit tests.
import type { PrintItem } from '../../../src/contract';
import { VdgScreen } from '../../../src/basic/screen';
import { QueuedRng } from '../../../src/basic/rnd';
import { ScriptedIo, type ScriptItem } from '../../../src/testing/fake-io';
import { Quest } from '../../../src/game/quest';

/** A VdgScreen that also logs every PRINT@/PRINT as text and counts CRs. */
export class LoggingScreen extends VdgScreen {
  readonly log: string[] = [];
  newlines = 0;
  private text(items: PrintItem[]): string {
    return items.map((i) => (typeof i === 'object' ? '' : typeof i === 'number' ? ` ${i} ` : i)).join('');
  }
  override printAt(pos: number, ...items: PrintItem[]): void {
    this.log.push(this.text(items));
    super.printAt(pos, ...items);
  }
  override print(...items: PrintItem[]): void {
    this.log.push(this.text(items));
    super.print(...items);
  }
  override newline(): void {
    this.newlines++;
    super.newline();
  }
}

/** A new game after title() and init(), with a fresh script for what follows. */
export async function newGame(seed = 1, script: ScriptItem[] = []) {
  const screen = new LoggingScreen();
  const rng = new QueuedRng(seed);
  const q = new Quest({ screen, io: new ScriptedIo(['\r'], screen), rng });
  await q.title();
  await q.init();
  const io = new ScriptedIo(script, screen);
  q.env.io = io;
  screen.log.length = 0;
  screen.newlines = 0;
  return { q, s: q.state, screen, rng, io };
}

/** Type a number then Enter, as 2100 reads it. */
export function num(n: number): string[] {
  return [...String(n).split(''), '\r'];
}

/** Rolls consumed by one 9000 map draw (11x4 swamp + 7x7 mountain pairs). */
export const DRAW_ROLLS = 44 + 49;
export function filler(n: number): number[] {
  return new Array<number>(n).fill(0.5);
}
