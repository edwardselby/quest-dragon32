// T3 owns this file. Lines 3000-3185 (inventory), 5000-5610 (USE, exploring, rope),
// 8700-8810 (selling), 8904 (page pause).
import { tab } from '../contract';
import { digits } from '../basic/num';
import { battle } from './battle';
import { D$, O$, SEARCH_MODE, YESNO, YESNO_LIST } from './data';
import { basicError, clearStatus, deathCheck, inputNumber, pause, R, sub, waitFor } from './io-helpers';
import { drawMap, stepOff } from './map';
import type { G } from './state';

/**
 * GOSUB 3000 (full inventory screen and drop dialogue), GOSUB 3010 (list only, from
 * USE with Q=3) or GOSUB 3030 (totals; with F1=1 it computes TW and WV and returns).
 * Tests may also enter at 3090 (DROP ANYTHING?).
 */
export async function inventory(g: G, entry: 3000 | 3010 | 3030 | 3090 = 3000): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  let pc: number = entry;
  let titled = false; // the list header came from 3000 (with the title) rather than 3010
  let paged = false; // FIX(B22): the list ran past one page, so page 1 is no longer on screen
  for (;;) {
    switch (pc) {
      case 3000:
        sc.cls(0);
        titled = true;
        paged = false;
        listHeader(g, true);
      // falls through
      case 3010:
        if (pc === 3010) listHeader(g, false);
        s.F1 = 0;
        s.ZL = 0;
      // falls through
      case 3030:
        s.WV = 0;
        s.TW = 0;
        for (s.I = 1; s.I <= 17; s.I++) {
          if (s.O[s.I][1] === 0) continue; // 3058
          // 3040
          s.J = s.O[s.I][1];
          s.K = s.O[s.I][2];
          s.TW = s.TW + s.J * s.K;
          if (s.F1 === 0) {
            // FIX(B22): the page break waits until there is an 8th row to print, then a
            // clean screen and the header again (was: pause right after the 7th row, so a
            // list of exactly 7 paused for nothing; and the next page scrolled the header off)
            if (g.fixed && s.ZL === 7) {
              await pressEnter(g, 8904);
              s.ZL = 0;
              paged = true;
              sc.cls(0);
              listHeader(g, titled);
            }
            listItem(g);
            s.ZL = s.ZL + 1;
            if (!g.fixed && s.ZL === 7) {
              await pressEnter(g, 8904);
              s.ZL = 0;
              paged = true;
            }
          }
          // 3050
          s.X = s.O[s.I][4];
          if (s.J > s.M) s.J = s.M;
          // 3055
          s.WV = s.WV + s.J * s.X;
        }
        // 3058
        if (s.F1) return;
        // 3060
        sc.newline();
        sc.newline();
        // 3070
        if (s.Q === 3) return;
        // 3080
        sc.print('TOTAL WEIGHT', s.TW, ' LBS.');
        sc.newline();
        sc.print('YOUR', s.M, ' MEN CAN CARRY', s.M * 100);
        sc.newline();
        // 3085
        if (s.Z === 5) {
          if ((await sell(g, paged)) === 'relist') {
            pc = 3000; // FIX(B22): L at SELL ANYTHING? shows the pages again
            break;
          }
          return;
        }
        pc = 3090;
        break;
      case 3090: {
        // FIX(B22): once the list has paged, page 1 is gone; offer L to list it again
        // (was: any key but Y means no, and you had to remember page 1)
        const relist = g.fixed && paged;
        sc.printAt(s.PL, s.D$, relist ? ' DROP ANYTHING? L=LIST' : ' DROP ANYTHING?');
        // 3095
        s.A$ = await waitFor(g, relist ? YESNO_LIST : YESNO);
        if (relist && s.A$ === 'L') {
          pc = 3000;
          break;
        }
        // 3100
        if (s.A$ !== 'Y') {
          s.Q = 1;
          return;
        }
        // 3110
        for (;;) {
          clearStatus(g);
          sc.printAt(s.PL, s.W$);
          await pause(g, 10005);
          await inputNumber(g);
          if (!(s.Q > 17)) break;
        }
        s.I = s.Q;
        s.QT = s.O[sub(g, s.I, 3110)][1];
        if (s.QT === 0) {
          clearStatus(g);
          sc.printAt(s.PL, s.E$);
          await pause(g, 10005);
          pc = 3090;
          break;
        }
        // 3140
        clearStatus(g);
        sc.printAt(s.PL, s.H$);
        await pause(g, 10005);
        await inputNumber(g);
        if (s.Q > s.QT) {
          sc.printAt(s.PL, s.M$);
          await pause(g, 10005);
          pc = 3090;
          break;
        }
        // 3160
        s.O[sub(g, s.I, 3160)][1] = s.QT - s.Q;
        s.Q = 1;
        pc = 3000;
        break;
      }
      default:
        throw new Error(`inventory: no line ${pc}`);
    }
  }
}

/** 3000 (title and blank row, when titled) and 3010 (the column header). */
function listHeader(g: G, titled: boolean): void {
  const sc = g.env.screen;
  if (titled) {
    // 3000
    sc.print(tab(11), 'INVENTORY');
    sc.newline();
    sc.newline();
  }
  // 3010
  sc.print('ITEM         QUANTITY  WT. TOTAL');
  sc.newline();
}

/** 3180-3185: one inventory row for item I (J = qty, K = weight). */
function listItem(g: G): void {
  const s = g.s;
  const sc = g.env.screen;
  // 3180
  sc.print(digits(s.I), ' ');
  if (s.I < 10) sc.print(' ');
  // 3185
  sc.print(O$[s.I], tab(18), s.J, tab(23), digits(s.K), tab(27), digits(s.J * s.K));
  sc.newline();
}

/** 8900 (market, with SPACE to buy) or 8904 (inventory) page pause; SPACE sets ZL=99. */
export async function pressEnter(g: G, entry: 8900 | 8904): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  if (entry === 8900) {
    // 8900
    s.J = 0;
    sc.print('PRESS ENTER TO CONTINUE, OR');
    sc.newline();
    sc.print('SPACE BAR TO BUY');
    sc.newline();
    sc.newline();
  } else {
    // 8904
    sc.print('PRESS ENTER TO CONTINUE');
    sc.newline();
  }
  // 8910
  s.A$ = await waitFor(
    g,
    entry === 8900
      ? { kind: 'continue', label: 'CONTINUE', alt: { key: ' ', label: 'BUY' } }
      : { kind: 'continue', label: 'CONTINUE' },
  );
  // 8920
  if (s.A$.charCodeAt(0) === 32) s.ZL = 99;
  // 8930
}

/** GOSUB 5000: USE. */
export async function use(g: G): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  let pc = 5000;
  for (;;) {
    switch (pc) {
      case 5000: {
        sc.cls(0);
        s.Q = 3;
        await inventory(g, 3010);
        clearStatus(g);
        sc.printAt(s.PL, s.W$);
        await pause(g, 10005);
        await inputNumber(g);
        if (s.Q > 17) {
          pc = 5000;
          break;
        }
        s.I = s.Q; // I keeps any fraction; O(I,1) truncates it (5020/5030 compare the raw I)
        s.P = s.O[sub(g, s.I, 5000)][1];
        if (s.P === 0) {
          clearStatus(g);
          sc.printAt(s.PL, s.E$);
          await pause(g, 10005);
          pc = 5041;
          break;
        }
        // 5020
        if ((s.I === 16 && s.Z === 1) || (s.I === 6 && s.Z === 2) || (s.I === 4 && s.Z === 3) || (s.I === 3 && s.Z === 4)) {
          pc = 5100;
          break;
        }
        // 5030
        if (s.I === 7 && s.DF === 1) {
          await rope(g);
          return;
        }
        // 5040
        clearStatus(g);
        sc.printAt(s.PL, O$[sub(g, s.I, 5040)], ' - NO EFFECT');
        await pause(g, 10005);
        pc = 5041;
        break;
      }
      case 5041:
        clearStatus(g);
        sc.printAt(s.PL, 'SOMETHING ELSE?');
        await pause(g, 10000);
        // 5045
        s.A$ = await waitFor(g, YESNO);
        // 5050
        if (s.A$ === 'Y') {
          pc = 5000;
          break;
        }
        // 5060
        drawMap(g);
        return;
      case 5100:
        await search(g, true);
        return;
      default:
        throw new Error(`use: no line ${pc}`);
    }
  }
}

/**
 * 5100-5400: inside a site (search, chest, trap, ambush). viaGosub is true when it is
 * reached from USE (GOSUB 5000 at 1020), false when 7930 GOTOs 5100 from the main loop
 * (Classic B4, stale SF): then leaving at 5130 is ?RG ERROR. In Fixed mode a GOTO entry
 * (only after a Classic-to-Fixed flip) just returns to the caller.
 */
export async function search(g: G, viaGosub: boolean): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  let pc = 5100;
  for (;;) {
    switch (pc) {
      case 5100:
        drawMap(g);
        clearStatus(g);
        sc.printAt(s.PL, "YOU'RE IN A ", D$[s.Z].slice(3));
        await pause(g, 10000);
        s.J = 0;
        pc = 5110;
        break;
      case 5110:
        clearStatus(g);
        sc.printAt(s.PL, 'SEARCH OR LEAVE?');
        // 5115
        s.A$ = await waitFor(g, SEARCH_MODE);
        // 5120
        if (s.A$ === 'S') {
          s.J = s.J + 10;
          pc = 5210;
          break;
        }
        pc = 5130;
        break;
      case 5130:
        stepOff(g);
        // 5130 GOSUB3500:RETURN. Reached by GOTO (7930 with a stale SF, Classic B4) there is
        // no GOSUB to return to: ?RG ERROR IN 5130.
        if (!viaGosub && !g.fixed) basicError(g, 'RG', 5130);
        return;
      case 5210: {
        s.SF = 0;
        if (R(g, 100) > 90) {
          s.SF = s.Z;
          s.SU = 1;
          s.Z = 9;
          const next = await battle(g, 7300);
          if (next !== 5100) {
            // Unreachable: SF=Z is non-zero here, so 7930 always GOTOs 5100.
            throw new Error(`search: battle returned to ${next} with SF set`);
          }
          pc = 5100;
          break;
        }
        // 5220
        if (R(g, 100) > s.J) {
          sc.printAt(s.PL, "THERE'S NOTHING HERE!");
          await pause(g, 10000);
          pc = 5110;
          break;
        }
        // 5250
        clearStatus(g);
        sc.printAt(s.PL, "THERE'S A CHEST HERE!");
        await pause(g, 10000);
        if (R(g, 100) > 90) {
          pc = 5390;
          break;
        }
        // 5255
        if (s.D[s.AL][4] === -1) {
          clearStatus(g);
          sc.printAt(s.PL, "IT'S EMPTY!");
          await pause(g, 10000);
          pc = 5350;
          break;
        }
        // 5260  (OR is bitwise and evaluates both sides: RND is always called)
        s.D[s.AL][4] = -1;
        clearStatus(g);
        sc.printAt(s.PL, 'CONTAINING');
        if (s.O[16][1] | (R(g, 100) > 20 ? -1 : 0)) {
          // 5300
          s.J = R(g, 500) + 50;
          sc.print(s.J, O$[17]);
          s.O[17][1] = s.O[17][1] + s.J;
        } else {
          sc.print(' A ', O$[16]);
          s.O[16][1] = 1;
        }
        pc = 5350;
        break;
      }
      case 5350:
        await pause(g, 10005);
        // FIX(B7): after the trap message has been shown (was: none until 1000)
        // Classic: 5350 GOSUB10005:GOSUB10010:... -- no death check; M may be <= 0
        if (g.fixed) deathCheck(g);
        clearStatus(g);
        sc.printAt(s.PL, 'BETTER LEAVE NOW!');
        await pause(g, 10005);
        s.Q = 0;
        pc = 5130;
        break;
      case 5390:
        s.J = R(g, 2);
        if (s.M > 20) s.J = R(g, 5);
        // 5400
        clearStatus(g);
        sc.printAt(s.PL, "IT'S A TRAP!", s.J, 'MEN ARE KILLED');
        s.M = s.M - s.J; // FIX(B7): death check at 5350 in Fixed mode, once this message has been seen
        pc = 5350;
        break;
      default:
        throw new Error(`search: no line ${pc}`);
    }
  }
}

/** 5600-5610: the rope. */
async function rope(g: G): Promise<void> {
  const s = g.s;
  const sc = g.env.screen;
  // 5600
  clearStatus(g);
  if (R(g, 100) < 80) {
    sc.printAt(s.PL, "THE ROPE BROKE-IT'S USELESS NOW");
    await pause(g, 10005);
    s.O[7][1] = s.O[7][1] - 1;
    s.DF = 0;
  } else {
    sc.printAt(s.PL, 'YOU SAVED THEM'); // FIX(B9): trailing ';' added (was: CR scrolls the map)
    if (!g.fixed) sc.newline(); // Classic: 5600 ...PRINT@PL,"YOU SAVED THEM":GOSUB10005 (no ';')
    await pause(g, 10005);
    s.DF = 0;
    s.M = s.M + 2;
  }
  // 5610
  drawMap(g);
}

/**
 * 8700-8810: selling (reached from 3085 in a city); RETURNs to 3000's caller.
 * `paged`: the inventory list ran past one page; FIX(B22) then offers L to list it again,
 * and the result 'relist' asks the caller to redo 3000.
 */
export async function sell(g: G, paged = false): Promise<'relist' | void> {
  const s = g.s;
  const sc = g.env.screen;
  let pc = 8700;
  for (;;) {
    switch (pc) {
      case 8700: {
        const relist = g.fixed && paged;
        sc.printAt(s.PL, s.D$, relist ? ' SELL ANYTHING? L=LIST' : ' SELL ANYTHING?');
        s.A$ = await waitFor(g, relist ? YESNO_LIST : YESNO);
        if (relist && s.A$ === 'L') return 'relist';
        if (s.A$ !== 'Y') return;
      }
      // falls through
      case 8710:
        clearStatus(g);
        sc.printAt(s.PL, s.W$);
        await pause(g, 10005);
        await inputNumber(g);
        if (s.Q > 17) {
          pc = 8710;
          break;
        }
        s.I = s.Q;
        if (s.O[sub(g, s.I, 8710)][1] === 0) {
          sc.printAt(s.PL, s.E$); // FIX(B9): trailing ';' added (was: CR scrolls the inventory)
          if (!g.fixed) sc.newline(); // Classic: 8710 ...PRINT@PL,E$:GOSUB10005 (no ';')
          await pause(g, 10005);
          pc = 8700;
          break;
        }
        s.V = Math.floor(s.O[sub(g, s.I, 8710)][3] / (R(g, 3) + 2));
        s.OL = 5 + R(g, 5) - 10 * (s.V > 80 ? -1 : 0);
        s.HB = s.O[sub(g, s.I, 8710)][3] + 1;
        s.HC = 0;
      // falls through
      case 8720:
        if (R(g, 100) > 50) sc.printAt(s.PL, "I'LL GIVE YOU", s.V, 'OK?');
        else sc.printAt(s.PL, 'WILL YOU TAKE', s.V, '?');
        // 8725
        s.A$ = await waitFor(g, YESNO);
        if (s.A$ === 'Y') {
          pc = 8800;
          break;
        }
        // 8730
        clearStatus(g);
        sc.printAt(s.PL, 'HOW MUCH DO YOU WANT?');
        await pause(g, 10005);
        await inputNumber(g);
        s.J = s.Q;
        if (s.J === s.HB) s.HC = s.HC + 1;
        else s.HC = 0;
        // 8735
        if (s.J <= s.V) {
          pc = 8800;
          break;
        }
        // 8740
        if (s.J > s.HB || (s.J === s.HB && s.HC === 2) || s.OL === 0) {
          sc.printAt(s.PL, s.Y$);
          await pause(g, 10005);
          return;
        }
        // 8750
        s.HB = s.J;
        s.ZZ = Math.floor((s.V * (R(g, 20) + 10)) / 100);
        if (s.ZZ < 1) s.ZZ = 1;
        // 8760
        s.V = s.V + s.ZZ;
        // FIX(B10): the raised offer never exceeds your ask
        // Classic: 8760 V=V+ZZ:IFV<J THEN8720 -- V may pass J and you are paid V
        if (g.fixed && s.V > s.J) s.V = s.J;
        if (s.V < s.J) {
          pc = 8720;
          break;
        }
        pc = 8800;
        break;
      case 8800:
        clearStatus(g);
        sc.printAt(s.PL, s.H$);
        await pause(g, 10005);
        await inputNumber(g);
        if (s.Q > s.O[sub(g, s.I, 8800)][1]) {
          sc.printAt(s.PL, s.M$);
          await pause(g, 10005);
          pc = 8800;
          break;
        }
        // 8810
        s.O[17][1] = s.O[17][1] + s.V * s.Q;
        s.O[sub(g, s.I, 8810)][1] = s.O[sub(g, s.I, 8810)][1] - s.Q;
        return;
      default:
        throw new Error(`sell: no line ${pc}`);
    }
  }
}
