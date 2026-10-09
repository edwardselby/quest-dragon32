// T3 owns this file. Lines 2000, 2100, 10000-10010, 20000; the END exception.
import type { InputMode } from '../contract';
import { DELAY_MSG, DELAY_TICK } from '../contract';
import { rnd } from '../basic/rnd';
import { val } from '../basic/num';
import { CHOICE, NUMBER } from './data';
import type { G } from './state';

/** Thrown by END (5900, 9500); caught by Quest.run(). */
export class GameEnd extends Error {
  constructor(public readonly outcome: 'dead' | 'won') {
    super(`game over: ${outcome}`);
    this.name = 'GameEnd';
  }
}

/** RND(x) on the game's random source. */
export function R(g: G, x: number): number {
  return rnd(x, g.env.rng);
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
        s.Q = val(s.A$);
        return s.Q;
      }
      // 2120
      if (s.B$.charCodeAt(0) === 8) break;
      // 2130  FIX(B8): only digits, at most 5 of them (was: any key, any length)
      if (s.B$ >= '0' && s.B$ <= '9' && s.B$.length === 1 && s.A$.length < 5) {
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
