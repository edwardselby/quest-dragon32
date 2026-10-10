// T3 owns this file. Lines 6000-6050 (the tower), 7300-7960 (encounters), 9500 (victory).
import { DELAY_LUCK, tab } from '../contract';
import { D$, O$, ARF, FRT } from './data';
import { clearStatus, deathCheck, GameEnd, getChoice, pause, R, tick } from './io-helpers';
import { inventory } from './inventory';
import { drawMap } from './map';
import type { G } from './state';

const b = (x: boolean): number => (x ? -1 : 0);

/**
 * 6000-6050: at the Morlock's tower. Returns the main-loop label to GOTO:
 * 1084 after leaving, or whatever the battle returns (7930) after attacking.
 */
export async function tower(g: G): Promise<number> {
  const s = g.s;
  const sc = g.env.screen;
  // 6000
  if (s.TW < 2400) {
    clearStatus(g);
    sc.printAt(s.PL, 'YOUR ARMY IS NOT STRONG ENOUGH');
    await pause(g, 10006);
    clearStatus(g);
    sc.printAt(s.PL, 'TO MAKE SUCCESS LIKELY!');
    await pause(g, 10006);
  }
  // 6010
  if (s.O[1][1] === 0) {
    clearStatus(g);
    sc.printAt(s.PL, 'THE WALLS ARE TOO HIGH');
    await pause(g, 10006);
    sc.printAt(s.PL, 'FOR YOU TO BESIEGE THE TOWER!');
    await pause(g, 10006);
  }
  // 6020
  clearStatus(g);
  sc.printAt(s.PL, s.D$);
  await pause(g, 10000);
  sc.printAt(s.PL, 'ATTACK OR LEAVE?');
  // 6030
  do {
    s.A$ = 'LA';
    await getChoice(g);
  } while (s.Q === 0);
  // FIX(B1): was IF2THEN6050 (always true: L attacked too)
  // Classic: 6030 ...:ELSEIF2THEN6050 -- any key attacks
  if (g.fixed ? s.Q === 2 : true) {
    // 6050
    s.FA = 1;
    s.BM = R(g, 40) + 160;
    s.IW = 20;
    s.BW = 2000;
    s.SU = 0;
    return battle(g, 7470);
  }
  // 6040
  if (R(g, 100) > 70) {
    s.I = R(g, s.M / 10);
    s.M = s.M - s.I;
    sc.printAt(s.PL, 'A VOLLEY OF ARROWS');
    await pause(g, 10006);
    sc.printAt(s.PL, 'FROM THE TOWER HAS KILLED');
    await pause(g, 10006);
    clearStatus(g);
    sc.printAt(s.PL, s.I, 'OF YOUR MEN!');
    await pause(g, 10006);
  }
  // 6045
  s.A = s.A - 1;
  return 1084;
}

/**
 * The encounter, entered at 7300 (a band; Z = its type) or 7470 (the tower, from 6050);
 * tests may enter at any label of the routine.
 * Ends at 7930 and returns where that GOTOs: 5100 (back into the site after an ambush)
 * or 1330 (the main loop). 9500 and 5900 end the game by throwing GameEnd.
 */
export async function battle(g: G, entry: number): Promise<5100 | 1330> {
  const s = g.s;
  const sc = g.env.screen;
  let pc: number = entry;
  for (;;) {
    switch (pc) {
      case 7300:
        await g.env.io.sound(110, 3);
        await tick(g);
        await g.env.io.sound(10, 4);
        clearStatus(g);
        sc.printAt(s.PL, "YOU'VE ENCOUNTERED A BAND OF");
        await pause(g, 10000);
        clearStatus(g);
        sc.printAt(s.PL, D$[s.Z].slice(3));
        await pause(g, 10000);
        // 7310
        s.BM = R(g, s.M + s.M / 4) + Math.floor(s.EG / 10);
        s.BS = R(g, 10);
        s.BX = R(g, Math.floor(s.EG / 10));
        s.SB = R(g, 10);
        s.BI = s.BM;
        s.BX = Math.floor(s.BX);
        // 7320
        if (s.Z < 8) {
          clearStatus(g);
          sc.printAt(s.PL, 'THEY HAVE AN ESCORT!');
          await pause(g, 10000);
        }
        // 7330
        s.IW = R(g, 8) - 10 * b(s.EX > 2);
        s.BW = s.BM * s.IW;
        clearStatus(g);
        sc.printAt(s.PL, 'THERE ARE', s.BM, ',');
        if (s.IW < 6) sc.print(' LIGHTLY');
        else if (s.IW > 5 && s.IW < 15) sc.print(' WELL');
        else sc.print(' HEAVILY');
        // 7331
        sc.print(' ARMED');
        await pause(g, 10000);
        // 7340
        if (s.SU) {
          pc = 7450;
          break;
        }
        pc = 7400;
        break;
      case 7400:
        clearStatus(g);
        sc.printAt(s.PL, s.D$);
        await pause(g, 10000);
        sc.printAt(s.PL, 'ATTACK, RUN OR BE FRIENDLY?');
        await pause(g, 10000);
        s.A$ = ARF;
        await getChoice(g);
        if (s.Q === 1) pc = 7440;
        else if (s.Q === 2) pc = 7800;
        else if (s.Q === 3) pc = 7900;
        else pc = 7400;
        break;
      case 7440:
        s.SU = -1;
        if (R(g, 100) > 50) {
          s.SU = 0;
          pc = 7470;
          break;
        }
        pc = 7450;
        break;
      case 7450:
        clearStatus(g);
        s.B$ = 'THEY';
        if (s.SU === 1) s.B$ = 'YOU';
        // FIX(B2): print for either side (was: only inside IF SU=1, so "THEY" never printed)
        // Classic: 7450 IFSU=1THENB$="YOU":PRINT@PL,B$;" WERE SURPRISED!";:GOSUB10000
        if (g.fixed || s.SU === 1) {
          sc.printAt(s.PL, s.B$, ' WERE SURPRISED!');
          await pause(g, 10000);
        }
        pc = 7470;
        break;
      case 7470:
        s.F1 = 1;
        await inventory(g, 3030);
        s.BW = s.BM * s.IW;
        sc.cls();
        sc.print(tab(12), 'YOU', tab(22), 'THEM');
        sc.newline();
        sc.print('MEN', tab(12), s.M, tab(22), s.BM);
        sc.newline();
        sc.print('WEAPONS', tab(12), s.WV, tab(22), s.BW);
        sc.newline();
        sc.print('EXPERIENCE', tab(12), s.EX, tab(22), s.BX);
        sc.newline();
        // 7475
        sc.printAt(128, 'LUCK');
        // 7480
        g.env.io.setInput({ kind: 'stop' });
        // One pass took ~85 ms on the Dragon (the SOUND plus the interpreter); the host's
        // speed factor would make the numbers unreadable, so the pace is a wall-clock tick.
        do {
          await Promise.all([g.env.io.sound(250, 1), g.env.io.tick(DELAY_LUCK)]);
          s.I = R(g, 100);
          s.J = R(g, 100);
          sc.printAt(140, s.I, '        ', s.J);
          s.A$ = g.env.io.inkey();
        } while (s.A$ === '');
        // 7490
        s.I = s.I - s.SU * 10;
        s.J = s.J + s.SU * 10;
        s.TW = s.WV + s.I + s.ST * 5 + s.EX * 5;
        if (s.FA) if (s.O[1][1] === 0) s.TW = s.TW / 5;
        // 7500  (booleans are -1/0; all four RNDs are always called, in this order)
        s.WT = s.BW + s.J + s.SB * 2 + s.BX * 2;
        {
          const lose = b(s.WT > s.TW) * R(g, s.M / 10);
          const win = b(s.TW > s.WT) * (R(g, s.M / 20) - 1);
          s.M = s.M + Math.floor(lose + win);
        }
        {
          const lose = b(s.TW > s.WT) * R(g, s.BM / 10);
          const win = b(s.WT > s.TW) * (R(g, s.BM / 20) - 1);
          s.BM = s.BM + Math.floor(lose + win);
        }
        if (s.BM < 0) s.BM = 0;
        // 7505
        deathCheck(g);
        sc.newline();
        sc.print('SURVIVORS', tab(12), s.M, tab(22), s.BM);
        sc.newline();
        if (s.BM === 0) {
          pc = 7950;
          break;
        }
        if (b(s.BM < s.BI / 4) & b(R(g, 100) > 50) & b(s.FA === 0)) {
          pc = 7901;
          break;
        }
        pc = 7510;
        break;
      case 7510:
        sc.newline();
        sc.print('FIGHT, RUN OR TERMS?');
        sc.newline();
        s.A$ = FRT;
        await getChoice(g);
        if (s.Q === 0) pc = 7510;
        else if (s.Q === 2) pc = 7800;
        else if (s.Q === 3) pc = 7820;
        else pc = 7470;
        break;
      case 7800:
        // FIX(B3): compare speed with the band's speed BS (was: SP>B, the player's column)
        // Classic: 7800 IFSP>B OR RND(100)>90ORFA=1THEN...
        if (b(s.SP > (g.fixed ? s.BS : s.B)) | b(R(g, 100) > 90) | b(s.FA === 1)) {
          clearStatus(g);
          sc.printAt(s.PL, 'YOU GOT AWAY!');
          await pause(g, 10000);
          s.FA = 0;
          pc = 7930;
          break;
        }
        // 7810
        clearStatus(g);
        sc.printAt(s.PL, 'THEY CAUGHT YOU!');
        await pause(g, 10000);
        s.SU = 1;
        pc = 7450;
        break;
      case 7820:
        s.I = s.WT * R(g, 100);
        s.J = s.TW * R(g, 10) * s.CH;
        await pause(g, 10000);
        if (b(s.J > s.I) & b(s.FA === 0)) {
          // 7830
          s.BM = R(g, s.BM);
          pc = 7901;
          break;
        }
        sc.printAt(s.PL, s.R$);
        await pause(g, 10000);
        s.SU = 1;
        pc = 7450;
        break;
      case 7900:
        clearStatus(g);
        if (R(g, 10) > s.CH) {
          sc.printAt(s.PL, s.R$);
          await pause(g, 10005);
          s.SU = 1;
          pc = 7450;
          break;
        }
        s.BM = R(g, s.BM);
        pc = 7901;
        break;
      case 7901:
        sc.printAt(s.PL, s.BM, 'WILL JOIN YOU!');
        await pause(g, 10000);
        s.M = s.M + s.BM;
        sc.newline();
        sc.print('THEY HAVE:');
        sc.newline();
        sc.newline();
        pc = 7910;
        break;
      case 7910:
        for (s.I = 8; s.I <= 15; s.I++) {
          if (R(g, 100) > 50) {
            s.QT = R(g, s.BM);
            s.O[s.I][1] = s.O[s.I][1] + s.QT;
            sc.print(s.QT, O$[s.I]);
            sc.newline();
          }
        }
        // 7920
        if (R(g, 100) > 90) {
          sc.print('TOO BAD THEY HAD NO GOLD!');
          sc.newline();
        } else {
          s.QT = Math.floor(R(g, 5) * (s.EG / 10 + 1) * s.BM);
          s.O[17][1] = s.O[17][1] + s.QT;
          sc.print(s.QT, O$[17]);
          sc.newline();
        }
        pc = 7930;
        break;
      case 7930:
        s.EX = s.EX + 1;
        sc.printAt(s.PL, 'READY TO GO ON?');
        s.A$ = 'A';
        await getChoice(g);
        if (s.SF) {
          s.Z = s.SF;
          // FIX(B4): clear SF once used (was: stale SF sent later encounters into the site)
          // Classic: 7930 IFSF THENZ=SF:GOTO5100  (SF stays set; see search() for the ?RG ERROR)
          if (g.fixed) s.SF = 0;
          return 5100;
        }
        drawMap(g);
        return 1330;
      case 7950:
        if (s.FA) await victory(g);
        for (s.J = 1; s.J <= 2; s.J++) {
          await g.env.io.sound(32, 3);
          await tick(g);
          await g.env.io.sound(147, 5);
          await tick(g);
        }
        sc.print('YOU WON!');
        sc.newline();
        // 7960
        s.BM = 2;
        sc.print('YOU MANAGED TO SALVAGE:');
        sc.newline();
        pc = 7910;
        break;
      default:
        throw new Error(`battle: no line ${pc}`);
    }
  }
}

/** 9500: the fanfare and END. */
export async function victory(g: G): Promise<never> {
  const s = g.s;
  const sc = g.env.screen;
  // 9500
  for (s.I = 1; s.I <= 5; s.I++) {
    await g.env.io.sound(89, 4);
    await tick(g);
    await g.env.io.sound(176, 4);
    await tick(g);
  }
  sc.printAt(s.PL, "YOU'VE CONQUERED THE FORCES OF");
  await pause(g, 10006);
  clearStatus(g);
  sc.printAt(s.PL, 'EVIL!    ALL HAIL THE VICTOR!!!!');
  sc.newline();
  throw new GameEnd('won');
}
