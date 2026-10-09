import { describe, expect, it } from 'vitest';
import { city } from '../../../src/game/market';
import { arena, type ArenaOpts, num, roll, runUntilExhausted, said } from './_setup';

const NEUTRAL = [roll(1, 30), roll(1, 20), roll(1, 100)]; // 8305-8307: no special price events

/** City D[1] at (5,10), player at (5,11); a market with a few cheap things in stock. */
async function atCity(script: ArenaOpts = {}) {
  const g = await arena({ a: 5, b: 11, sites: { 1: [5, 10] }, ...script });
  const { s } = g;
  for (let i = 1; i <= 15; i++) s.O[i][5] = 0;
  s.O[4][5] = 10; // oil lamps
  s.O[4][6] = 20;
  return g;
}

describe('arriving', () => {
  it("YOU'VE COME TO A CITY, then LEAVE,BUY AT MARKET,INVENTORY?", async () => {
    const { q, s, screen, io } = await atCity({ script: ['W'] });
    await runUntilExhausted(q);
    expect(said(screen)).toContain("YOU'VE COME TO A CITY");
    expect(s.Z).toBe(5);
    expect(s.AL).toBe(1);
    expect(io.snaps.at(-1)![15].startsWith('LEAVE,BUY AT MARKET,INVENTORY?')).toBe(true);
    expect(io.inputs.at(-1)).toMatchObject({ kind: 'choice', keys: 'LBMI' });
  });

  it('an unrecognised key is ignored; L steps off the city and redraws the map', async () => {
    const { q, s, screen, io } = await atCity({ script: ['W', 'X', 'L'] });
    await runUntilExhausted(q);
    expect(s.Z).toBe(0);
    expect(Math.abs(s.B - 10)).toBe(1);
    expect(s.A).toBe(5);
    expect(s.BC).toBeGreaterThanOrEqual(3);
    expect(screen.peek(991 + 10 + 5 * 32)).toBe(107); // the city is on the map
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });
});

describe('the market list', () => {
  async function stocked(script: ArenaOpts['script']) {
    const g = await atCity({ script });
    for (let i = 1; i <= 9; i++) {
      g.s.O[i][5] = 3;
      g.s.O[i][6] = 50;
    }
    return g;
  }

  it('shows 7 rows then PRESS ENTER TO CONTINUE, OR / SPACE BAR TO BUY', async () => {
    const { q, io, screen } = await stocked(['W', 'M', '\r']);
    await runUntilExhausted(q);
    const pager = io.snaps.find((r) => r.some((t) => t.startsWith('PRESS ENTER TO CONTINUE, OR')))!;
    expect(pager).toBeDefined();
    expect(pager.some((t) => t.startsWith('SPACE BAR TO BUY'))).toBe(true);
    expect(pager[0].startsWith('ITEM      PRICE   WT. QUANTITY')).toBe(true);
    expect(pager.some((t) => t.startsWith('7  ')) || pager.some((t) => t.startsWith('7 '))).toBe(true);
    expect(pager.some((t) => t.startsWith('8 '))).toBe(false);
    expect(io.inputs.some((m) => m.kind === 'continue' && m.alt?.key === ' ')).toBe(true);
    // Enter continues: the 8th and 9th rows follow
    expect(said(screen)).toContain('LEATHER JERKINS');
    expect(said(screen)).toContain('CHAIN MAIL');
    expect(said(screen)).toContain('WHICH ITEM?');
    expect(io.inputs.at(-1)).toEqual({ kind: 'number' });
  });

  it('SPACE at the pager jumps straight to WHICH ITEM? without listing the rest', async () => {
    const { q, io, screen } = await stocked(['W', 'M', ' ']);
    await runUntilExhausted(q);
    expect(said(screen)).not.toContain('LEATHER JERKINS');
    expect(said(screen)).toContain('WHICH ITEM?');
    expect(io.inputs.at(-1)).toEqual({ kind: 'number' });
    expect(io.inputs.at(-1)).toEqual({ kind: 'number' });
  });

  it('a short list has no pager and ends with the gold and load lines', async () => {
    const { q, screen, io } = await atCity({ script: ['W', 'M'] });
    await runUntilExhausted(q);
    expect(said(screen)).not.toContain('PRESS ENTER');
    expect(said(screen)).toContain('YOU HAVE');
    expect(said(screen)).toContain('GOLD COINS');
    expect(said(screen)).toContain('MEN ARE CARRYING');
    expect(said(screen)).toContain('WHICH ITEM?');
    expect(io.inputs.at(-1)).toEqual({ kind: 'number' });
  });
});

describe('buying', () => {
  /** V=20 list price: the 8000 haggle rolls OL=3+RND(4), then 8990 cuts V by RND(V/4). */
  const START = [roll(2, 4), roll(1, 5)]; // OL=5, V=19

  it('typing with a backspace, then an offer at the list price is accepted', async () => {
    const { q, s, rng, io, screen } = await atCity({
      script: ['W', 'M', ...num(4), '2', '5', '\b', '2', '0', '\r', ...num(2)],
    });
    rng.push(...START);
    await runUntilExhausted(q);
    expect(said(screen)).toContain('YOUR OFFER?');
    expect(said(screen)).toContain('HOW MANY?');
    expect(io.snaps.some((r) => r[15].startsWith('25 '))).toBe(true); // 25 shown before the backspace
    expect(io.snaps.some((r) => r[15].startsWith('20 '))).toBe(true); // then 20
    expect(s.O[17][1]).toBe(500 - 2 * 20);
    expect(s.O[4][1]).toBe(2);
    expect(s.O[4][5]).toBe(8);
    expect(s.O[4][6]).toBe(20); // the price is unchanged
  });

  it("asking for an item that isn't stocked is DON'T HAVE ANY!", async () => {
    const { q, s, rng, screen } = await atCity({ script: ['W', 'M', ...num(5)] });
    rng.push(...START);
    await runUntilExhausted(q);
    expect(said(screen)).toContain("DON'T HAVE ANY!");
    expect(s.O[5][1]).toBe(0);
  });

  it('more than the stock is DON\'T HAVE THAT MANY!, more than the gold is NOT ENOUGH GOLD!', async () => {
    const { q, s, rng, screen } = await atCity({
      script: ['W', 'M', ...num(4), ...num(20), ...num(11), ...num(10)],
      gold: 150,
    });
    rng.push(...START);
    await runUntilExhausted(q);
    expect(said(screen)).toContain("DON'T HAVE THAT MANY!"); // 11 > 10 in stock
    expect(said(screen)).toContain('NOT ENOUGH GOLD!'); // 10 * 20 = 200 > 150
    expect(s.O[17][1]).toBe(150);
    expect(s.O[4][1]).toBe(0);
  });

  it('a low offer (< V/3) is NOT INTERESTED! and the price rises 25%', async () => {
    const { q, s, rng, screen } = await atCity({ script: ['W', 'M', ...num(4), ...num(3)] });
    rng.push(...START, ...NEUTRAL);
    await runUntilExhausted(q);
    expect(said(screen)).toContain('NOT INTERESTED!');
    expect(s.O[4][6]).toBe(25);
    expect(s.O[4][1]).toBe(0);
    expect(s.O[17][1]).toBe(500);
  });

  it('a counter-offer accepted with Y is bought at the counter price', async () => {
    // offer 12 vs V=19: ZZ = INT(19*15/100) = 2 -> counter 17
    const { q, s, rng, screen } = await atCity({
      script: ['W', 'M', ...num(4), ...num(12), 'Y', ...num(2)],
    });
    rng.push(...START, ...NEUTRAL, roll(10, 15), roll(80, 100));
    await runUntilExhausted(q);
    expect(said(screen)).toContain("TELL YOU WHAT I'M GOING TO DO--");
    expect(said(screen)).toContain("FOR YOU I'LL MAKE IT");
    expect(s.V).toBe(17);
    expect(s.O[17][1]).toBe(500 - 2 * 17);
    expect(s.O[4][1]).toBe(2);
    expect(s.O[4][5]).toBe(8);
  });

  it('the other counter-offer wording appears when the roll is <= 50', async () => {
    const { q, rng, screen } = await atCity({ script: ['W', 'M', ...num(4), ...num(12), 'N'] });
    rng.push(...START, ...NEUTRAL, roll(10, 15), roll(10, 100));
    await runUntilExhausted(q);
    expect(said(screen)).toContain('WHAT DO YOU SAY TO');
  });

  it("the same offer three times: YOU'RE WASTING MY TIME! and the price rises 25%", async () => {
    const { q, s, rng, screen } = await atCity({
      script: ['W', 'M', ...num(4), ...num(12), 'N', ...num(12), 'N', ...num(12)],
    });
    const counter = [...NEUTRAL, roll(10, 15), roll(90, 100)];
    rng.push(...START, ...counter, ...counter, ...NEUTRAL);
    await runUntilExhausted(q);
    expect(said(screen)).toContain("YOU'RE WASTING MY TIME!");
    expect(s.HC).toBe(2);
    expect(s.O[4][6]).toBe(25);
    expect(s.O[4][1]).toBe(0);
    expect(s.O[17][1]).toBe(500);
  });
});

describe('selling (I -> WANT TO SELL ANYTHING?)', () => {
  it('Y, item, accept the offer: gold up, item down', async () => {
    // broad swords (base 50): V = INT(50/(RND(3)+2)) = 10
    const { q, s, rng, io, screen } = await atCity({
      script: ['W', 'I', 'Y', ...num(12), 'Y', ...num(2)],
      items: { 12: 5 },
    });
    rng.push(roll(3, 3), roll(1, 5), roll(80, 100));
    await runUntilExhausted(q);
    expect(io.snaps.some((r) => r[15].startsWith('WANT TO SELL ANYTHING?'))).toBe(true);
    expect(said(screen)).toContain("I'LL GIVE YOU");
    expect(s.O[17][1]).toBe(500 + 2 * 10);
    expect(s.O[12][1]).toBe(3);
    // back at the city prompt
    expect(io.snaps.at(-1)![15].startsWith('LEAVE,BUY AT MARKET,INVENTORY?')).toBe(true);
  });

  it('N declines and nothing changes', async () => {
    const { q, s } = await atCity({ script: ['W', 'I', 'N'], items: { 12: 5 } });
    await runUntilExhausted(q);
    expect(s.O[12][1]).toBe(5);
    expect(s.O[17][1]).toBe(500);
  });

  it("selling more than you have is DON'T HAVE THAT MANY!", async () => {
    const { q, s, rng, screen } = await atCity({
      script: ['W', 'I', 'Y', ...num(12), 'Y', ...num(9), ...num(1)],
      items: { 12: 5 },
    });
    rng.push(roll(3, 3), roll(1, 5), roll(1, 100));
    await runUntilExhausted(q);
    expect(said(screen)).toContain("DON'T HAVE THAT MANY!");
    expect(s.O[12][1]).toBe(4);
    expect(s.O[17][1]).toBe(510);
  });
});

describe('restocking (MC >= 6 on arrival)', () => {
  async function restock(seed: number, a: number) {
    const g = await arena({ seed, script: ['L'], m: 10 });
    g.s.A = a;
    g.s.MC = 6;
    await city(g.q);
    return g;
  }

  it('resets MC and restocks rations with at least M+1', async () => {
    const { s } = await restock(3, 3);
    expect(s.MC).toBe(0);
    expect(s.O[15][5]).toBeGreaterThanOrEqual(s.M + 1);
    expect(s.O[15][5]).toBeLessThanOrEqual(100 + s.M);
    for (let i = 1; i <= 15; i++) if (s.O[i][5] > 0) expect(s.O[i][6]).toBeGreaterThan(0);
  });

  it('no restock while MC < 6', async () => {
    const g = await arena({ script: ['L'] });
    g.s.O[4][5] = 7;
    g.s.MC = 5;
    await city(g.q);
    expect(g.s.O[4][5]).toBe(7);
    expect(g.s.MC).toBe(5);
  });

  it('the southern city (A>8) never stocks siege towers; the northern one sometimes does', async () => {
    let north = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const south = await restock(seed, 12);
      expect(south.s.O[1][5]).toBe(0);
      const n = await restock(seed, 3);
      if (n.s.O[1][5] > 0) {
        north++;
        expect(n.s.O[1][5]).toBe(1);
      }
    }
    expect(north).toBeGreaterThan(0);
  });
});
