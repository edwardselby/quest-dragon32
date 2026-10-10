// T3 owns this file. Lines 7100-7220 (city), 8000-8610 (market and haggling), 8990.
import { tab } from '../contract';
import { digits } from '../basic/num';
import { O$, YESNO } from './data';
import { clearStatus, getChoice, inputNumber, pause, R, sub, waitFor } from './io-helpers';
import { inventory, pressEnter } from './inventory';
import { drawMap, stepOff } from './map';
import type { G } from './state';

/** 7100-7220: arriving at a city. Returns when the player leaves (GOTO 1000). */
export async function city(g: G): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  // 7100
  if (!(s.MC < 6)) {
    // 7110
    s.MC = 0;
    for (s.I = 1; s.I <= 15; s.I++) {
      s.O[s.I][5] = 0;
      // OR evaluates both sides: RND is always called.
      if ((R(g, 100) > 50 ? -1 : 0) | (s.I === 1 && s.A > 8 ? -1 : 0)) if (s.I < 15) continue; // 7190
      // 7120
      s.O[s.I][5] = R(g, 20);
      s.V = s.O[s.I][3];
      cut8990(g);
      s.O[s.I][6] = s.V;
      if (s.I === 1) s.O[s.I][5] = 1;
      // 7130
      if (s.I === 15) s.O[s.I][5] = R(g, 100) + s.M;
      // 7190
    }
  }
  for (;;) {
    // 7200
    clearStatus(g);
    sc.printAt(s.PL, 'LEAVE,BUY AT MARKET,INVENTORY?');
    s.A$ = 'LBMI';
    await getChoice(g);
    if (s.Q === 0) continue;
    // 7220
    if (s.Q === 1) {
      stepOff(g);
      drawMap(g);
      return;
    } else if (s.Q === 4) {
      await inventory(g, 3000);
    } else {
      await market(g);
    }
  }
}

/** 8000-8610: the market list and one purchase. Every path ends GOTO 7200 (return). */
export async function market(g: G): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  // 8000
  s.HC = 0;
  s.OC = 0;
  s.ZL = 0;
  sc.cls(0);
  s.VF = 1;
  marketHeader(g);
  for (s.I = 1; s.I <= 15; s.I++) {
    if (s.O[s.I][5] === 0) continue; // 8090
    // FIX(B22): the page break waits until there is an 8th row to print, then a clean
    // screen and the header again (was: pause right after the 7th row, so a list of
    // exactly 7 paused for nothing; and the next page scrolled the header off)
    if (g.fixed && s.ZL === 7) {
      await pressEnter(g, 8900);
      if ((s.ZL as number) === 99) break; // 8100
      s.ZL = 0;
      sc.cls(0);
      marketHeader(g);
    }
    // 8005
    sc.print(digits(s.I), ' ');
    if (s.I < 10) sc.print(' ');
    // 8010
    sc.print(O$[s.I], tab(18), s.O[s.I][6], tab(23), s.O[s.I][2], tab(27), s.O[s.I][5]);
    sc.newline();
    // 8020
    s.ZL = s.ZL + 1;
    if (!g.fixed && s.ZL === 7) {
      await pressEnter(g, 8900);
      if ((s.ZL as number) === 99) break; // 8100
    }
    // 8090
  }
  // 8100
  s.HB = 0;
  s.F1 = 1;
  await inventory(g, 3030);
  sc.print('YOU HAVE', s.O[17][1], 'GOLD COINS');
  sc.newline();
  sc.print('YOUR', s.M, 'MEN ARE CARRYING', s.TW, 'LBS');
  sc.newline();
  await haggle(g);
}

/** 8000: the column header and a blank row. */
function marketHeader(g: G): void {
  const sc = g.env.screen;
  sc.print('ITEM      PRICE   WT. QUANTITY');
  sc.newline();
  sc.newline();
}

/** 8280-8610: choose an item, haggle, buy. Returns at every GOTO 7200. */
export async function haggle(g: G): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  // 8280
  for (;;) {
    clearStatus(g);
    sc.printAt(s.PL, s.W$);
    await pause(g, 10005);
    await inputNumber(g);
    if (!(s.Q > 17)) break;
  }
  s.V = s.O[sub(g, s.Q, 8280)][6];
  s.OL = 3 + R(g, 4) - 5 * (s.V > 150 ? -1 : 0);
  cut8990(g);
  s.X = s.Q; // X keeps any fraction; O(X,c) truncates it
  clearStatus(g);
  if (s.O[sub(g, s.X, 8280)][5] === 0) {
    sc.printAt(s.PL, s.E$);
    await pause(g, 10005);
    return;
  }
  let pc = 8300;
  for (;;) {
    switch (pc) {
      case 8300:
        clearStatus(g);
        sc.printAt(s.PL, 'YOUR OFFER?');
        await pause(g, 10005);
        await inputNumber(g);
        s.Q = Math.floor(s.Q);
        clearStatus(g);
        if (s.Q >= s.V) {
          s.V = s.Q;
          pc = 8400;
          break;
        }
        // 8305
        if (R(g, 30) === 15) {
          s.V = s.Q;
          pc = 8400;
          break;
        }
        // 8306
        if (R(g, 20) === 12) s.OL = s.OL + 10;
        // 8307
        if (R(g, 100) === 74) s.V = s.V * 2;
        // 8310
        if (s.Q < s.V / 3) {
          sc.printAt(s.PL, 'NOT INTERESTED!');
          pc = 8610;
          break;
        }
        // 8315
        if (s.Q === s.HB) s.HC = s.HC + 1;
        // 8320
        if (s.Q < s.HB || (s.Q === s.HB && s.HC === 2)) {
          pc = 8600;
          break;
        }
        // 8330
        s.HB = s.Q;
        sc.printAt(s.PL, "TELL YOU WHAT I'M GOING TO DO--");
        await pause(g, 10000);
        s.ZZ = Math.floor((s.V * (R(g, 15) + 5)) / 100);
        if (s.ZZ < 1) s.ZZ = 1;
        // 8340
        s.V = s.V - s.ZZ;
        if (s.V < s.HB) s.V = s.HB;
        // 8345
        if (s.Q >= s.V) {
          s.V = s.Q;
          pc = 8400;
          break;
        }
        // 8350
        clearStatus(g);
        if (R(g, 100) > 50) sc.printAt(s.PL, "FOR YOU I'LL MAKE IT", s.V, 'OK?');
        else sc.printAt(s.PL, 'WHAT DO YOU SAY TO', s.V, '?');
        // 8355
        s.A$ = await waitFor(g, YESNO);
        // 8360  (the ELSE binds to the inner IF; "Y" falls through to 8400)
        if (s.A$ !== 'Y') {
          s.OC = s.OC + 1;
          if (s.OC < s.OL) pc = 8300;
          else pc = 8600;
          break;
        }
        pc = 8400;
        break;
      case 8400:
        clearStatus(g);
        sc.printAt(s.PL, s.H$);
        await pause(g, 10005);
        await inputNumber(g);
        if (s.Q > s.O[sub(g, s.X, 8400)][5]) {
          sc.printAt(s.PL, s.M$);
          await pause(g, 10005);
          pc = 8400;
          break;
        }
        // 8420
        if (s.Q * s.V > s.O[17][1]) {
          clearStatus(g);
          sc.printAt(s.PL, 'NOT ENOUGH GOLD!');
          await pause(g, 10005);
          pc = 8400;
          break;
        }
        // 8430
        {
          const x = sub(g, s.X, 8430);
          s.O[x][1] = s.O[x][1] + s.Q;
          s.O[17][1] = s.O[17][1] - s.Q * s.V;
          s.O[x][5] = s.O[x][5] - s.Q;
        }
        return;
      case 8600:
        clearStatus(g);
        sc.printAt(s.PL, s.Y$);
      // falls through
      case 8610:
        await pause(g, 10005);
        {
          const x = sub(g, s.X, 8610);
          s.O[x][6] = Math.floor(s.O[x][6] / 4) + s.O[x][6];
        }
        return;
      default:
        throw new Error(`haggle: no line ${pc}`);
    }
  }
}

/** 8990: V = V - RND(V/4). */
export function cut8990(g: G): void {
  // 8990
  g.s.V = g.s.V - R(g, g.s.V / 4);
}
