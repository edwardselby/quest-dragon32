// T3 owns this file. Lines 2000, 2100, 10000-10010, 20000; the END exception.
import type { InputMode } from '../contract';
import { DELAY_MSG, DELAY_TICK } from '../contract';
import { rnd, rndNegative } from '../basic/rnd';
import { val } from '../basic/num';
import { CHOICE, NUMBER } from './data';
import type { G } from './state';

/** Thrown by END (5900, 9500); caught by Quest.run(). */
export class GameEnd extends Error {
  constructor(public readonly outcome: 'dead' | 'won' | 'error') {
    super(`game over: ${outcome}`);
    this.name = 'GameEnd';
  }
}

/** A Dragon BASIC run-time error (Classic mode): the program stops, as the ROM stops it. */
export class BasicError extends GameEnd {
  constructor(
    public readonly code: string,
    public readonly line: number,
  ) {
    super('error');
    this.message = `?${code} ERROR IN ${line}`;
    this.name = 'BasicError';
  }
}

/** What the ROM prints for a run-time error (CR, ?XX ERROR IN n, CR, OK, CR), then stop. */
export function basicError(g: G, code: string, line: number): never {
  const sc = g.env.screen;
  sc.newline();
  sc.print(`?${code} ERROR IN ${line}`);
  sc.newline();
  sc.print('OK');
  sc.newline();
  throw new BasicError(code, line);
}

/**
 * An array subscript into O(17,6) that came from a typed number. Colour BASIC truncates the
 * fraction, rejects a negative subscript with ?FC ERROR and one past the DIM with ?BS ERROR.
 * Row 0 is valid (all zeros).
 */
export function sub(g: G, i: number, line: number): number {
  const t = Math.trunc(i);
  if (t < 0 || !Number.isFinite(t)) basicError(g, 'FC', line);
  if (t > 17) basicError(g, 'BS', line);
  return t === 0 ? 0 : t; // no -0
}

/** RND(x) on the game's random source. x < 0 only happens in Classic mode (B7). */
export function R(g: G, x: number): number {
  return x < 0 ? rndNegative(x, g.env.rng) : rnd(x, g.env.rng);
}

/** An `A$=INKEY$:IF A$="" THEN loop` wait, after telling the host what to offer. */
export async function waitFor(g: G, mode: InputMode): Promise<string> {
  g.env.io.setInput(mode);
  return g.env.io.waitKey();
}

/** 2000: wait for a key; Q = its 1-based position in A$, or 0. Clobbers B$ and I. */
export async function getChoice(g: G, mode?: InputMode): Promise<number> {
  const s = g.s;
  // 2000
  const key = await waitFor(g, mode ?? CHOICE[s.A$] ?? { kind: 'choice', keys: s.A$, labels: s.A$.split('') });
  s.B$ = key;
  s.Q = 0;
  for (s.I = 1; s.I <= s.A$.length; s.I++) {
    if (s.B$ === s.A$.charAt(s.I - 1)) {
      s.Q = s.I;
      return s.Q;
    }
  }
  // 2010
  return s.Q;
}

/** 2100: read a number typed at PL; Enter returns Q=VAL(A$), backspace restarts. */
export async function inputNumber(g: G): Promise<number> {
  const s = g.s;
  const sc = g.env.screen;
  for (;;) {
    // 2100
    s.A$ = '';
    s.Q = 0;
    clearStatus(g);
    for (;;) {
      // 2110
      s.B$ = await waitFor(g, NUMBER);
      if (s.B$.charCodeAt(0) === 13) {
        const v = val(s.A$);
        // Classic: VAL of a typed number past the Dragon's range (about 1.7E+38) is ?OV ERROR.
        if (!g.fixed && !(Math.abs(v) < 1.70141183e38)) basicError(g, 'OV', 2110);
        s.Q = v;
        return s.Q;
      }
      // 2120
      if (s.B$.charCodeAt(0) === 8) break;
      // 2130  FIX(B8): only digits, at most 5 of them (was: any key, any length)
      if (g.fixed) {
        if (s.B$ >= '0' && s.B$ <= '9' && s.B$.length === 1 && s.A$.length < 5) {
          s.A$ = s.A$ + s.B$;
          sc.printAt(s.PL, s.A$);
        }
      } else {
        // 2130  IFB$<>""THENA$=A$+B$:PRINT@PL,A$;  (every key; strings stop at 255: ?LS ERROR)
        if (s.A$.length + s.B$.length > 255) basicError(g, 'LS', 2130);
        s.A$ = s.A$ + s.B$;
        sc.printAt(s.PL, s.A$);
      }
      // 2140
    }
  }
}

/** 10000 / 10005 / 10006: the long message delays. */
export async function pause(g: G, line: 10000 | 10005 | 10006 = 10000): Promise<void> {
  void line;
  await g.env.io.delay(DELAY_MSG);
  g.s.WT = 1001;
}

/** 10010: clear the status line. */
export function clearStatus(g: G): void {
  // 10010
  g.env.screen.poke(1535, 143);
  g.env.screen.printAt(g.s.PL, '                               ');
}

/** 20000: the short delay. */
export async function tick(g: G): Promise<void> {
  await g.env.io.delay(DELAY_TICK);
  g.s.WT = 26;
}

/** 5900: death check. */
export function deathCheck(g: G): void {
  // 5900
  if (g.s.M > 0) return;
  g.env.screen.printAt(g.s.PL, 'ALL YOUR MEN ARE DEAD!');
  g.env.screen.newline();
  throw new GameEnd('dead');
}
