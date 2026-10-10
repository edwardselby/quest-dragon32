// Classic mode (q.fixed = false): one test per row of docs/porting-notes.md §4 B1-B10 and
// B22, asserting the listing's behaviour, with the setups fixes.test.ts uses for Fixed.
import { describe, expect, it } from 'vitest';
import { Mulberry32, roll, rndNegative } from '../../../src/basic/rnd';
import { battle, tower } from '../../../src/game/battle';
import { BasicError, GameEnd, inputNumber } from '../../../src/game/io-helpers';
import { inventory, sell, use } from '../../../src/game/inventory';
import { market } from '../../../src/game/market';
import { ScriptExhausted } from '../../../src/testing/fake-io';
import { arena, feed, rows, runUntilExhausted, said } from '../scenarios/_setup';
import { DRAW_ROLLS, filler, newGame, num } from './helpers';

/** newGame in Classic mode. */
async function classic(seed: number, script: string[] = []) {
  const g = await newGame(seed, script);
  g.q.fixed = false;
  return g;
}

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

/** The whole screen as one string, rows joined by '|'. */
const screenText = (screen: Parameters<typeof rows>[0]): string => rows(screen).join('|');

describe('Classic B1 6030: IF2THEN6050', () => {
  it('L attacks anyway', async () => {
    const { q, s } = await classic(3, ['L']);
    s.A = 15;
    s.B = 27;
    s.TW = 3000;
    s.O[1][1] = 1;
    await expect(tower(q)).rejects.toBeInstanceOf(ScriptExhausted); // stops in the luck loop
    expect(s.FA).toBe(1);
    expect(s.IW).toBe(20);
    expect(s.A).toBe(15);
  });
});

describe('Classic B2 7450: the message only when SU=1', () => {
  it('attacking with surprise prints nothing', async () => {
    const { q, s, rng, screen } = await classic(5, ['A']);
    s.Z = 8;
    s.SU = 0;
    rng.push(0.5, 0.5, 0.5, 0.5, 0.5, roll(1, 100));
    await expect(battle(q, 7300)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(s.SU).toBe(-1);
    expect(said(screen)).not.toContain('SURPRISED');
  });
  it('YOU WERE SURPRISED! still prints for SU=1', async () => {
    const { q, s, screen } = await classic(5, []);
    s.SU = 1;
    await expect(battle(q, 7450)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(said(screen)).toContain('YOU WERE SURPRISED!');
  });
});

describe('Classic B3 7800: SP>B compares speed with the column', () => {
  it('a fast party in column 32 is caught', async () => {
    const { q, s, rng, screen } = await classic(5, []);
    s.SP = 9;
    s.BS = 1;
    s.B = 32;
    s.FA = 0;
    rng.push(roll(1, 100));
    await expect(battle(q, 7800)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(said(screen)).toContain('THEY CAUGHT YOU!');
  });
  it('a slow party in column 1 gets away', async () => {
    const { q, s, rng, screen } = await classic(5, ['A']);
    s.SP = 2;
    s.BS = 9;
    s.B = 1;
    s.FA = 0;
    s.SF = 0;
    rng.push(roll(1, 100));
    expect(await battle(q, 7800)).toBe(1330);
    expect(said(screen)).toContain('YOU GOT AWAY!');
  });
});

describe('Classic B4 7930: SF is never cleared', () => {
  it('every later encounter goes back into the site', async () => {
    const { q, s } = await classic(5, ['A', 'A']);
    s.SF = 2;
    s.Z = 9;
    expect(await battle(q, 7930)).toBe(5100);
    expect(s.SF).toBe(2);
    s.Z = 6;
    expect(await battle(q, 7930)).toBe(5100);
    expect(s.Z).toBe(2);
  });

  /** A band (D[23], pilgrims) on the player's cell, SF stale from an earlier ambush. */
  async function staleSf(fixed: boolean) {
    const g = await arena({ seed: 7, script: ['R', 'A', 'L'], sites: { 23: [5, 11] } });
    g.q.fixed = fixed;
    g.s.SF = 2;
    g.s.SP = 1;
    // 7310 four rolls (RND(0) for BX), 7330 RND(8); 7800 RND(100)=95: you get away
    g.rng.push(0.5, 0.5, 0.5, 0.5, 0.5, roll(95, 100));
    return g;
  }

  it('an encounter from the main loop, then leaving the site: ?RG ERROR IN 5130', async () => {
    const { q, s, screen } = await staleSf(false);
    const result = await q.loop(1084);
    expect(result).toEqual({ outcome: 'error', error: { code: 'RG', line: 5130 }, turns: s.EG });
    expect(said(screen)).toContain("YOU'RE IN A RUIN");
    const text = rows(screen);
    expect(text[13].startsWith('?RG ERROR IN 5130 ')).toBe(true);
    expect(text[14].startsWith('OK ')).toBe(true);
    expect(text[15].trim()).toBe('');
  });

  it('BasicError is a GameEnd: anything catching END also stops on it', () => {
    const e = new BasicError('RG', 5130);
    expect(e).toBeInstanceOf(GameEnd);
    expect(e.outcome).toBe('error');
    expect(e.message).toBe('?RG ERROR IN 5130');
  });

  it('Fixed after a flip: the stale SF is used once and the game goes on', async () => {
    const { q, s, screen } = await staleSf(true);
    expect(await runUntilExhausted(q, 1084)).toBe('exhausted');
    expect(said(screen)).toContain("YOU'RE IN A RUIN");
    expect(said(screen)).not.toContain('ERROR');
    expect(s.SF).toBe(0);
  });
});

describe('Classic B5 1100: Z is kept when you move onto open ground', () => {
  it('Z stays 1 after a move off a site', async () => {
    const { q, s } = await classic(9, []);
    placeClear(s, 3);
    s.Z = 1;
    s.BC = 0;
    await expect(q.loop(1084)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(s.Z).toBe(1);
  });
  it('so the key opens the castle anywhere', async () => {
    const { q, s, screen } = await classic(9, ['U', ...num(16)]);
    placeClear(s, 3);
    for (const row of s.O) row[1] = 0; // short list: no 8904 page break
    s.Z = 1;
    s.O[16][1] = 1;
    await expect(q.loop(1008)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(said(screen)).toContain("YOU'RE IN A CASTLE");
  });
});

describe('Classic B6 1020: Q after USE moves you', () => {
  it('using item 3 (hooks) with no effect moves you north', async () => {
    const { q, s } = await classic(11, ['U', ...num(3), 'N']);
    placeClear(s, 4);
    for (const row of s.O) row[1] = 0; // short list: no 8904 page break
    s.Z = 0;
    s.O[3][1] = 2;
    s.O[2][1] = 1;
    s.DF = 0;
    const [a, b] = [s.A, s.B];
    await expect(q.loop(1008)).rejects.toBeInstanceOf(ScriptExhausted);
    expect([s.A, s.B]).toEqual([a - 1, b]);
  });
});

describe('Classic B7 5400: no death check until 1000', () => {
  it('the trap leaves M=-1 and you step off the site', async () => {
    const { q, s, rng } = await classic(13, [...num(16), 'S']);
    for (const row of s.O) row[1] = 0;
    s.Z = 1;
    s.AL = 3;
    s.O[16][1] = 1;
    s.M = 1;
    rng.push(...filler(DRAW_ROLLS));
    rng.push(roll(1, 100), roll(1, 100), roll(95, 100), roll(2, 2));
    const B = s.B;
    await use(q);
    expect(s.M).toBe(-1);
    expect(Math.abs(s.B - B)).toBe(1); // 3500 ran
  });
  it('RND of a negative (RND(M+M/4)) does not stop an encounter', async () => {
    const { q, s } = await classic(13, []);
    s.M = -1;
    s.Z = 8;
    await expect(battle(q, 7300)).rejects.toBeInstanceOf(ScriptExhausted); // waiting at 7400
    expect(Number.isFinite(s.BM)).toBe(true);
  });
  it('1000 then ends the game', async () => {
    const { q, s } = await classic(13, []);
    s.M = -1;
    expect(await q.loop(1000)).toMatchObject({ outcome: 'dead' });
  });
  it('rndNegative reseeds a Mulberry32 from the argument', () => {
    const a = new Mulberry32(1);
    const b = new Mulberry32(99);
    const v = rndNegative(-2.5, a);
    expect(rndNegative(-2.5, b)).toBe(v); // same reseed, same draw
    expect(v).toBeGreaterThanOrEqual(-2);
    expect(v).toBeLessThanOrEqual(1);
  });
});

describe('Classic B8 2100: every key goes into A$', () => {
  it('signs, letters and points are echoed; VAL reads the result', async () => {
    const { q, screen } = await classic(1, ['-', '1', 'A', '\r']);
    expect(await inputNumber(q)).toBe(-1);
    expect(screen.rowText(15).startsWith('-1A ')).toBe(true);
  });
  it('no five-digit limit', async () => {
    const { q } = await classic(1, [...num(1234567)]);
    expect(await inputNumber(q)).toBe(1234567);
  });
  it('-3 at the drop prompt: ?FC ERROR IN 3110', async () => {
    const { q, s, screen } = await classic(1, ['I', 'Y', '-', '3', '\r']);
    for (const row of s.O) row[1] = 0;
    s.O[15][1] = 100;
    s.Z = 0;
    const result = await q.loop(1008);
    expect(result).toMatchObject({ outcome: 'error', error: { code: 'FC', line: 3110 } });
    expect(screenText(screen)).toContain('?FC ERROR IN 3110');
    expect(screenText(screen)).toContain('|OK ');
  });
  it('2.7 at the drop prompt acts on item 2', async () => {
    const { q, s } = await classic(1, ['Y', '2', '.', '7', '\r', ...num(1)]);
    for (const row of s.O) row[1] = 0;
    s.O[2][1] = 3;
    s.Z = 0;
    await expect(inventory(q, 3090)).rejects.toBeInstanceOf(ScriptExhausted); // back at 3090
    expect(s.O[2][1]).toBe(2);
  });
  it('a negative quantity passes 3140 and adds items', async () => {
    const { q, s } = await classic(1, ['Y', ...num(2), '-', '4', '\r']);
    for (const row of s.O) row[1] = 0;
    s.O[2][1] = 1;
    s.Z = 0;
    await expect(inventory(q, 3090)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(s.O[2][1]).toBe(5);
  });
});

describe('Classic B9 5600/8710: the CR scrolls', () => {
  it('5600 YOU SAVED THEM prints a CR', async () => {
    const { q, s, rng, screen } = await classic(17, [...num(7)]);
    for (const row of s.O) row[1] = 0;
    s.DF = 1;
    s.O[7][1] = 1;
    s.M = 6;
    rng.push(roll(90, 100));
    const before = screen.newlines;
    await use(q);
    expect(s.M).toBe(8);
    expect(screen.newlines - before).toBe(countListingCrs(s) + 1);
  });
  it("8710 DON'T HAVE ANY! prints a CR", async () => {
    const { q, s, screen } = await classic(17, ['Y', ...num(5)]);
    s.O[5][1] = 0;
    await expect(sell(q)).rejects.toBeInstanceOf(ScriptExhausted);
    expect(screen.newlines).toBe(1);
    expect(screen.rowText(14).startsWith("DON'T HAVE ANY!")).toBe(true); // scrolled up a row
  });
});

/** CRs printed by 3010-3060 for the current inventory (header + one per item + two). */
function countListingCrs(s: { O: number[][] }): number {
  let n = 1;
  for (let i = 1; i <= 17; i++) if (s.O[i][1] !== 0) n++;
  return n + 2;
}

describe('Classic B10 8760: the raised offer can exceed your ask', () => {
  it('pays the higher offer', async () => {
    const { q, s, rng } = await classic(19, ['Y', ...num(12), 'N', ...num(11), ...num(1)]);
    s.O[12][1] = 5;
    s.O[17][1] = 0;
    rng.push(roll(3, 3), roll(1, 5), roll(1, 100), roll(20, 20));
    await sell(q);
    expect(s.V).toBe(13);
    expect(s.O[17][1]).toBe(13);
    expect(s.O[12][1]).toBe(4);
  });
});

describe('B22 3040/8020: the second page of a list', () => {
  /** Inventory of items 1..10, one each; Enter at the page pause, N at DROP ANYTHING?. */
  async function inventoryPage2(fixed: boolean) {
    const { q, s } = await newGame(21);
    q.fixed = fixed;
    for (const row of s.O) row[1] = 0;
    for (let i = 1; i <= 10; i++) s.O[i][1] = 1;
    s.Z = 0;
    const io = feed(q, ['\r', 'N']);
    await inventory(q, 3000);
    return io.snaps[1]; // the screen at 3095
  }
  /** Market of items 1..10 in stock; Enter at the page pause, then the 8280 prompt. */
  async function marketPage2(fixed: boolean) {
    const { q, s } = await newGame(21);
    q.fixed = fixed;
    for (let i = 1; i <= 15; i++) s.O[i][5] = i <= 10 ? 3 : 0;
    const io = feed(q, ['\r']);
    await expect(market(q)).rejects.toBeInstanceOf(ScriptExhausted);
    return io.snaps[1]; // the screen at the 8280 number prompt
  }

  it('Fixed inventory: page 2 starts with the header on row 0', async () => {
    const r = await inventoryPage2(true);
    expect(r[0].trim()).toBe('INVENTORY');
    expect(r[0].indexOf('INVENTORY')).toBe(11);
    expect(r[1].trim()).toBe('');
    expect(r[2].startsWith('ITEM         QUANTITY  WT. TOTAL')).toBe(true);
    expect(r[3].trim()).toBe(''); // the 32-column header wraps, so its CR is a blank row (as on page 1)
    expect(r[4].startsWith('8 ')).toBe(true);
    expect(r.join('|')).not.toContain('PRESS ENTER');
  });
  it('Classic inventory: the screen scrolls and the header is gone', async () => {
    const r = await inventoryPage2(false);
    expect(r[0].trim()).not.toBe('INVENTORY');
    expect(r.join('|')).toContain('PRESS ENTER TO CONTINUE');
    expect(r.join('|')).toContain('TOTAL WEIGHT');
  });
  it('Fixed market: page 2 starts with the header on row 0', async () => {
    const r = await marketPage2(true);
    expect(r[0].startsWith('ITEM      PRICE   WT. QUANTITY')).toBe(true);
    expect(r[1].trim()).toBe('');
    expect(r[2].startsWith('8 ')).toBe(true);
  });
  it('Classic market: the header has scrolled off', async () => {
    const r = await marketPage2(false);
    expect(r[0].startsWith('ITEM      PRICE')).toBe(false);
    expect(r.join('|')).toContain('SPACE BAR TO BUY');
  });
});
