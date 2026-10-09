// Shared setup for the scenario tests: a quiet, flat arena so a test controls everything.
import type { GameResult } from '../../../src/contract';
import { Quest } from '../../../src/game/quest';
import { drawPlayerAndSites } from '../../../src/game/map';
import { ScriptedIo, ScriptExhausted, type ScriptItem } from '../../../src/testing/fake-io';
import type { VdgScreen } from '../../../src/basic/screen';
import { LoggingScreen, newGame } from '../unit/helpers';

export { DRAW_ROLLS, filler, num } from '../unit/helpers';
export { roll } from '../../../src/basic/rnd';

/** ScriptedIo that snapshots all 16 screen rows at every wait and can hook each inkey() poll. */
export class SnapIo extends ScriptedIo {
  readonly snaps: string[][] = [];
  onInkey?: () => void;
  constructor(script: ScriptItem[], private readonly scr: VdgScreen) {
    super(script, scr);
  }
  override inkey(): string {
    this.onInkey?.();
    return super.inkey();
  }
  override async waitKey(): Promise<string> {
    this.snaps.push(rows(this.scr));
    return super.waitKey();
  }
}

export function rows(screen: VdgScreen): string[] {
  return Array.from({ length: 16 }, (_, r) => screen.rowText(r));
}

/** Everything printed so far, joined (PRINT items concatenate on screen). */
export function said(screen: LoggingScreen): string {
  return screen.log.join('');
}

/** Run the state machine from label pc until the script runs dry or the game ends. */
export async function runUntilExhausted(q: Quest, pc = 1000): Promise<GameResult | 'exhausted'> {
  try {
    return await q.loop(pc);
  } catch (e) {
    if (e instanceof ScriptExhausted) return 'exhausted';
    throw e;
  }
}

export interface ArenaOpts {
  seed?: number;
  script?: ScriptItem[];
  /** Player position (default 5,11). */
  a?: number;
  b?: number;
  m?: number;
  /** Site index (1..28) -> [row, col]. Unlisted sites are parked far away. */
  sites?: Record<number, [number, number]>;
  /** Item number -> quantity (everything else is zeroed; rations default 100). */
  items?: Record<number, number>;
  gold?: number;
}

/**
 * A new game with the map flattened to open ground (code 223) plus river and tower,
 * all sites parked in rows 13-15 away from the action, the inventory reduced to a few
 * rations and some gold, and MC=1 (no restock). Pending rolls are none.
 */
export async function arena(o: ArenaOpts = {}) {
  const g = await newGame(o.seed ?? 1);
  const { q, s, screen, rng } = g;
  const io = new SnapIo(o.script ?? [], screen);
  q.env.io = io;
  // inventory
  for (let i = 1; i <= 16; i++) s.O[i][1] = 0;
  s.O[15][1] = 100;
  for (const [i, n] of Object.entries(o.items ?? {})) s.O[Number(i)][1] = n;
  s.O[17][1] = o.gold ?? 500;
  s.M = o.m ?? 10;
  s.EX = 0;
  s.EG = 0;
  s.F = 0;
  s.MC = 1;
  s.BC = 0;
  s.DF = 0;
  s.Z = 0;
  s.SU = 0;
  s.SF = 0;
  // sites: park, then place
  for (let k = 0; k < 26; k++) {
    s.D[3 + k][2] = 13 + Math.floor(k / 13);
    s.D[3 + k][3] = 1 + (k % 13);
  }
  s.D[1][2] = 15;
  s.D[1][3] = 18;
  s.D[2][2] = 15;
  s.D[2][3] = 19;
  for (const [i, [a, b]] of Object.entries(o.sites ?? {})) {
    s.D[Number(i)][2] = a;
    s.D[Number(i)][3] = b;
  }
  put(q, o.a ?? 5, o.b ?? 11);
  screen.log.length = 0;
  screen.newlines = 0;
  return { q, s, screen, rng, io };
}

/** Put the player at (a,b) on open ground and redraw a flat map. */
export function put(q: Quest, a: number, b: number): void {
  const s = q.state;
  const sc = q.env.screen;
  s.A = a;
  s.B = b;
  s.N = s.C + s.B + s.A * s.L;
  s.S1 = 223;
  for (let addr = 1024; addr < 1504; addr++) sc.poke(addr, 223);
  for (let i = 1248; i <= 1279; i++) sc.poke(i, 175);
  sc.poke(1497, 216);
  sc.poke(1498, 220);
  sc.poke(1499, 212);
  drawPlayerAndSites(q);
}

/** Screen address of map cell (a,b). */
export const cell = (a: number, b: number): number => 991 + b + a * 32;

/** Swap in a fresh script, to resume a game at its prompt with runUntilExhausted(q, 1008). */
export function feed(q: Quest, script: ScriptItem[]): SnapIo {
  const io = new SnapIo(script, q.env.screen as VdgScreen);
  q.env.io = io;
  return io;
}
