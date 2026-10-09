// One regression test per FIX(Bn), B1-B10 (docs/porting-notes.md §4).
import { describe, expect, it } from 'vitest';
import { roll } from '../../../src/basic/rnd';
import { battle, tower } from '../../../src/game/battle';
import { GameEnd, inputNumber } from '../../../src/game/io-helpers';
import { sell, use } from '../../../src/game/inventory';
import { ScriptExhausted } from '../../../src/testing/fake-io';
import { DRAW_ROLLS, filler, newGame, num } from './helpers';

/** Moves the player to a cell with no site on it, in row a. */
function placeClear(s: { A: number; B: number; D: number[][]; N: number; C: number; L: number }, a: number) {
  for (let b = 2; b <= 30; b++) {
    const busy = s.D.some((d, i) => i > 0 && d[2] === a && Math.abs(d[3] - b) <= 0);
    if (!busy) {
      s.A = a;
      s.B = b;
      s.N = s.C + s.B + s.A * s.L;
      return;
    }
  }
  throw new Error('no clear cell');
}

describe('FIX(B1) 6030: L leaves the tower', () => {
  it('L takes the leave branch (6040) and steps north', async () => {
    const { q, s, rng } = await newGame(3, ['L']);
    s.A = 15;
    s.B = 27;
    s.TW = 3000;
    s.O[1][1] = 1;
    rng.push(roll(1, 100)); // 6040: no volley
    expect(await tower(q)).toBe(1084);
    expect(s.FA).toBe(0);
    expect(s.A).toBe(14);
  });
  it('A still attacks (6050)', async () => {
    const { q, s } = await newGame(3, ['A']);
    s.O[1][1] = 1;
    await expect(tower(q)).rejects.toBeInstanceOf(ScriptExhausted); // stops in the luck loop
    expect(s.FA).toBe(1);
    expect(s.IW).toBe(20);
  });
});

describe('FIX(B2) 7450: THEY WERE SURPRISED! prints', () => {
  it('attacking with surprise prints it', async () => {
    const { q, s, rng, screen } = await newGame(5, ['A']);
    s.Z = 8;
    s.SU = 0;
    // 7310 four rolls (RND(0) for BX consumes one), 7330 RND(8), then 7440 RND(100)=1: SU stays -1
    rng.push(0.5, 0.5, 0.5, 0.5, 0.5, roll(1, 100));
    await expect(battle(q, 7300)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(s.SU).toBe(-1);
    expect(screen.log).toContain('THEY WERE SURPRISED!');
  });
});

describe('FIX(B3) 7800: running compares SP with the band speed BS', () => {
  it('a faster party gets away even in column 32', async () => {
    const { q, s, rng, screen } = await newGame(5, ['A']);
    s.SP = 9;
    s.BS = 1;
    s.B = 32; // the original compared SP > B: 9 > 32 is false
    s.FA = 0;
    s.SF = 0;
    rng.push(roll(1, 100)); // the 10% chance does not fire
    expect(await battle(q, 7800)).toBe(1330);
    expect(screen.log).toContain('YOU GOT AWAY!');
  });
  it('a slower party is caught even in column 1', async () => {
    const { q, s, rng, screen } = await newGame(5, []);
    s.SP = 1;
    s.BS = 9;
    s.B = 1;
    s.FA = 0;
    rng.push(roll(1, 100));
    await expect(battle(q, 7800)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(screen.log).toContain('THEY CAUGHT YOU!');
  });
});

describe('FIX(B4) 7930: SF is cleared once used', () => {
  it('back into the site once, then ordinary encounters return to the map', async () => {
    const { q, s } = await newGame(5, ['A', 'A']);
    s.SF = 2;
    s.Z = 9;
    expect(await battle(q, 7930)).toBe(5100);
    expect(s.Z).toBe(2);
    expect(s.SF).toBe(0);
    expect(await battle(q, 7930)).toBe(1330);
  });
});

describe('FIX(B5) 1100: Z is reset when you move onto open ground', () => {
  it('Z=0 after a move off a site', async () => {
    const { q, s } = await newGame(9, []);
    placeClear(s, 3);
    s.Z = 1;
    s.BC = 0;
    await expect(q.loop(1084)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(s.Z).toBe(0);
  });
});

describe('FIX(B6) 1020: USE never moves you', () => {
  it('using item 3 (hooks) with no effect leaves A,B alone', async () => {
    const { q, s } = await newGame(11, ['U', ...num(3), 'N']);
    placeClear(s, 4);
    for (const row of s.O) row[1] = 0; // short list: no 8904 page break
    s.Z = 0;
    s.O[3][1] = 2;
    s.O[2][1] = 1;
    s.DF = 0;
    const [a, b] = [s.A, s.B];
    await expect(q.loop(1008)).rejects.toBeInstanceOf(ScriptExhausted);
    expect([s.A, s.B]).toEqual([a, b]);
  });
});

describe('FIX(B7) 5400: a trap that kills everyone ends the game at once', () => {
  it('ends with dead before stepping off the site', async () => {
    const { q, s, rng } = await newGame(13, [...num(16), 'S']);
    for (const row of s.O) row[1] = 0; // short list: no 8904 page break
    s.Z = 1;
    s.AL = 3;
    s.O[16][1] = 1;
    s.M = 1;
    rng.push(...filler(DRAW_ROLLS)); // 5100 redraws the map
    rng.push(roll(1, 100), roll(1, 100), roll(95, 100), roll(2, 2)); // no ambush, chest, trap, 2 die
    const B = s.B;
    await expect(use(q)).rejects.toEqual(new GameEnd('dead'));
    expect(s.M).toBe(-1);
    expect(s.B).toBe(B); // 3500 never ran
  });
});

describe('FIX(B8) 2100: digits only, at most 5', () => {
  it('ignores signs and letters and stops at five digits', async () => {
    const { q, s, screen } = await newGame(1, ['-', '1', 'A', '2', '.', '3', '4', '5', '6', '7', '\r']);
    expect(await inputNumber(q)).toBe(12345);
    expect(s.Q).toBe(12345);
    expect(screen.rowText(15).startsWith('12345 ')).toBe(true);
  });
  it('backspace still restarts', async () => {
    const { q } = await newGame(1, ['9', '9', '\b', '4', '\r']);
    expect(await inputNumber(q)).toBe(4);
  });
});

describe('FIX(B9) 5600/8710: no CR after the message', () => {
  it('5600 YOU SAVED THEM does not scroll', async () => {
    const { q, s, rng, screen } = await newGame(17, [...num(7)]);
    for (const row of s.O) row[1] = 0; // short list: no 8904 page break
    s.DF = 1;
    s.O[7][1] = 1;
    s.M = 6;
    rng.push(roll(90, 100)); // not < 80: saved
    const before = screen.newlines;
    await use(q);
    expect(s.M).toBe(8);
    expect(s.DF).toBe(0);
    // 5000 lists the inventory (CRs from 3010); count only what follows the item number
    const idx = screen.log.lastIndexOf('YOU SAVED THEM');
    expect(idx).toBeGreaterThan(-1);
    expect(screen.newlines - before).toBe(countListingCrs(s));
  });
  it('8710 DON\'T HAVE ANY! does not scroll', async () => {
    const { q, s, screen } = await newGame(17, ['Y', ...num(5)]);
    s.O[5][1] = 0;
    await expect(sell(q)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(screen.newlines).toBe(0);
    expect(screen.log).toContain("DON'T HAVE ANY!");
    expect(screen.cursor).toBe(480 + "WANT TO SELL ANYTHING?".length); // 8700 again, same row
  });
});

/** CRs printed by 3010-3060 for the current inventory (header + one per item + two). */
function countListingCrs(s: { O: number[][] }): number {
  let n = 1;
  for (let i = 1; i <= 17; i++) if (s.O[i][1] !== 0) n++;
  return n + 2;
}

describe('FIX(B10) 8760: the raised offer is capped at your ask', () => {
  it('pays what you asked, not more', async () => {
    const { q, s, rng } = await newGame(19, ['Y', ...num(12), 'N', ...num(11), ...num(1)]);
    s.O[12][1] = 5;
    s.O[17][1] = 0;
    // 8710: V=INT(50/(RND(3)+2))=10, OL=5+RND(5); 8720 message; 8750 RND(20)=20 -> ZZ=3 -> V=13
    rng.push(roll(3, 3), roll(1, 5), roll(1, 100), roll(20, 20));
    await sell(q);
    expect(s.V).toBe(11);
    expect(s.O[17][1]).toBe(11);
    expect(s.O[12][1]).toBe(4);
  });
});
