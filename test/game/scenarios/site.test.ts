import { describe, expect, it } from 'vitest';
import { arena, type ArenaOpts, cell, DRAW_ROLLS, feed, filler, num, roll, runUntilExhausted, said } from './_setup';

// D() code per site type and the item that opens it (5020)
const SITES = [
  { z: 1, code: 212, name: 'CASTLE', item: 16 },
  { z: 2, code: 214, name: 'RUIN', item: 6 },
  { z: 3, code: 99, name: 'CAVE', item: 4 },
  { z: 4, code: 94, name: 'TOWER', item: 3 },
];

/** Site D[3] with the given code at (5,10); player at (5,11) about to step W onto it. */
async function atSite(code: number, script: ArenaOpts['script'], items: Record<number, number> = {}) {
  const g = await arena({ a: 5, b: 11, sites: { 3: [5, 10] }, script, items });
  g.s.D[3][1] = code;
  return g;
}

const USE = (item: number) => ['U', ...num(item)];
const NO_AMBUSH = roll(1, 100);
const CHEST = roll(5, 100); // <= J (10 after one S)
const NOTHING = roll(50, 100); // > J
const NO_TRAP = roll(50, 100);

describe('arriving at a site', () => {
  it.each([
    [212, "YOU'VE COME TO A CASTLE", 'THE WAY IS BARRED BY A STOUT,'],
    [214, "YOU'VE COME TO A RUIN", 'THE ENTRANCE IS FILLED WITH'],
    [99, "YOU'VE COME TO A CAVE", "IT'S TOO DARK TO SEE!"],
    [94, "YOU'VE COME TO A TOWER", "THERE'S NO VISIBLE ENTRANCE!"],
  ])('code %i: %s / %s', async (code, first, second) => {
    const { q, s, screen, io } = await atSite(code, ['W']);
    await runUntilExhausted(q);
    expect(said(screen)).toContain(first);
    expect(said(screen)).toContain(second);
    expect(s.AL).toBe(3);
    expect([s.A, s.B]).toEqual([5, 10]);
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });

  it('the castle also says DOOR WITH AN IRON LOCK!', async () => {
    const { q, screen } = await atSite(212, ['W']);
    await runUntilExhausted(q);
    expect(said(screen)).toContain('DOOR WITH AN IRON LOCK!');
  });
});

describe('USE opens a site only with the right item', () => {
  it.each(SITES)('$name + item $item: YOU\'RE IN A $name, SEARCH OR LEAVE?', async ({ code, name, item }) => {
    const { q, s, screen, io } = await atSite(code, ['W', ...USE(item)], { [item]: 1 });
    await runUntilExhausted(q);
    expect(s.Z).toBe(SITES.find((x) => x.code === code)!.z);
    expect(said(screen)).toContain("YOU'RE IN A ");
    expect(said(screen)).toContain(name);
    expect(io.snaps.at(-1)![15].startsWith('SEARCH OR LEAVE?')).toBe(true);
    expect(io.inputs.at(-1)).toMatchObject({ kind: 'choice', keys: 'SL' });
  });

  it('a mismatched item is NO EFFECT and you stay outside', async () => {
    // axes at the castle; shovels at the castle; the key at a ruin; lamps at a tower
    const cases: Array<[number, number, string]> = [
      [212, 5, 'AXES'],
      [212, 6, 'SHOVELS'],
      [214, 16, 'LARGE KEY'],
      [94, 4, 'OIL LAMPS'],
      [99, 3, 'GRAPPLING HOOKS'],
    ];
    for (const [code, item, name] of cases) {
      const { q, screen } = await atSite(code, ['W', ...USE(item), 'N'], { [item]: 1 });
      await runUntilExhausted(q);
      expect(said(screen)).toContain(`${name} - NO EFFECT`);
      expect(said(screen)).not.toContain("YOU'RE IN A");
    }
  });

  it("an item you don't have is DON'T HAVE ANY!", async () => {
    const { q, screen } = await atSite(212, ['W', ...USE(16), 'N']);
    await runUntilExhausted(q);
    expect(said(screen)).toContain("DON'T HAVE ANY!");
    expect(said(screen)).not.toContain("YOU'RE IN A");
  });

  it('USE of an item number above 17 asks again (5010)', async () => {
    const { q, io } = await atSite(212, ['W', ...USE(18)], { 16: 1 });
    await runUntilExhausted(q);
    // the inventory list and WHICH ITEM? come round again: two number prompts
    expect(io.inputs.filter((m) => m.kind === 'number').length).toBeGreaterThanOrEqual(2);
  });
});

describe('searching (S)', () => {
  /** In the castle with a key, rolls queued from the 5100 redraw onwards. */
  async function search(rolls: number[], script: string[] = ['S'], items: Record<number, number> = { 16: 1 }, code = 212) {
    const item = SITES.find((x) => x.code === code)!.item;
    const g = await atSite(code, ['W', ...USE(item), ...script], items);
    g.rng.push(...filler(DRAW_ROLLS), ...rolls);
    await runUntilExhausted(g.q);
    return g;
  }

  it('nothing found: THERE\'S NOTHING HERE! and the question again', async () => {
    const { s, screen, io } = await search([NO_AMBUSH, NOTHING]);
    expect(said(screen)).toContain("THERE'S NOTHING HERE!");
    expect(s.J).toBe(10);
    expect(s.Z).toBe(1);
    expect(io.snaps.at(-1)![15].startsWith('SEARCH OR LEAVE?')).toBe(true);
  });

  it('every search raises the chance of a chest by 10 points', async () => {
    const two = await search([NO_AMBUSH, NOTHING, NO_AMBUSH, NOTHING], ['S', 'S']);
    expect(two.s.J).toBe(20);
    // a roll of 15 misses after one search (J=10) but hits after two (J=20)
    const one = await search([NO_AMBUSH, roll(15, 100)], ['S']);
    expect(said(one.screen)).toContain("THERE'S NOTHING HERE!");
    const hit = await search([NO_AMBUSH, roll(15, 100), NO_AMBUSH, roll(15, 100)], ['S', 'S']);
    expect(said(hit.screen)).toContain("THERE'S A CHEST HERE!");
  });

  it('a chest with gold; then BETTER LEAVE NOW! and you are put one cell aside (west)', async () => {
    const { s, screen } = await search([NO_AMBUSH, CHEST, NO_TRAP, roll(50, 100), roll(100, 500), roll(1, 10)]);
    expect(said(screen)).toContain("THERE'S A CHEST HERE!");
    expect(said(screen)).toContain('CONTAINING');
    expect(said(screen)).toContain('GOLD COINS');
    expect(s.O[17][1]).toBe(500 + 150);
    expect(s.D[3][4]).toBe(-1);
    expect(said(screen)).toContain('BETTER LEAVE NOW!');
    expect(s.B).toBe(9);
    expect(s.Z).toBe(0);
    expect(s.O[16][1]).toBe(1);
  });

  it('and east when the step-off roll is high', async () => {
    const { s } = await search([NO_AMBUSH, CHEST, NO_TRAP, roll(50, 100), roll(100, 500), roll(10, 10)]);
    expect(s.B).toBe(11);
  });

  it('a chest with the key, only when no key is held (a ruin)', async () => {
    const { s, screen } = await search(
      [NO_AMBUSH, CHEST, NO_TRAP, roll(10, 100), roll(1, 10)],
      ['S'],
      { 6: 1 },
      214,
    );
    expect(said(screen)).toContain('CONTAINING A LARGE KEY');
    expect(s.O[16][1]).toBe(1);
    expect(s.O[17][1]).toBe(500);
  });

  it('with a key already in the pack the chest holds gold even on a low roll', async () => {
    const { s, screen } = await search(
      [NO_AMBUSH, CHEST, NO_TRAP, roll(10, 100), roll(10, 500), roll(1, 10)],
      ['S'],
      { 6: 1, 16: 1 },
      214,
    );
    expect(said(screen)).not.toContain('A LARGE KEY');
    expect(s.O[16][1]).toBe(1);
    expect(s.O[17][1]).toBe(500 + 10 + 50); // J = RND(500) + 50
  });

  it('a trap kills men: IT\'S A TRAP! n MEN ARE KILLED', async () => {
    const { s, screen } = await search([NO_AMBUSH, CHEST, roll(95, 100), roll(2, 2), roll(1, 10)]);
    expect(said(screen)).toContain("IT'S A TRAP!");
    expect(said(screen)).toContain('MEN ARE KILLED');
    expect(s.M).toBe(8);
    expect(said(screen)).toContain('BETTER LEAVE NOW!');
    expect(s.B).toBe(9);
    expect(s.D[3][4]).not.toBe(-1); // the chest was never looted
  });

  it('a trap kills only 1 man at a time when the roll is low', async () => {
    const { s } = await search([NO_AMBUSH, CHEST, roll(95, 100), roll(1, 2), roll(1, 10)]);
    expect(s.M).toBe(9);
  });

  it('with more than 20 men a trap can kill up to 5', async () => {
    const g = await atSite(212, ['W', ...USE(16), 'S'], { 16: 1 });
    g.s.M = 30;
    g.s.O[15][1] = 10;
    g.rng.push(...filler(DRAW_ROLLS), NO_AMBUSH, CHEST, roll(95, 100), roll(1, 2), roll(5, 5), roll(1, 10)); // RND(2) is always drawn, then RND(5)
    await runUntilExhausted(g.q);
    expect(g.s.M).toBe(25);
  });

  it('B7: a trap that kills the last man ends the game as dead, before stepping aside', async () => {
    const g = await atSite(212, ['W', ...USE(16), 'S'], { 16: 1 });
    g.s.M = 2;
    g.s.O[15][1] = 10;
    g.rng.push(...filler(DRAW_ROLLS), NO_AMBUSH, CHEST, roll(95, 100), roll(2, 2));
    const result = await runUntilExhausted(g.q);
    expect(result).toEqual({ outcome: 'dead', turns: g.s.EG });
    expect(g.s.M).toBeLessThanOrEqual(0);
    expect(said(g.screen)).toContain('ALL YOUR MEN ARE DEAD!');
    expect(g.s.B).toBe(10); // 3500 never ran
  });

  it('the second chest of the same site is empty: IT\'S EMPTY!', async () => {
    const g = await search([NO_AMBUSH, CHEST, NO_TRAP, roll(50, 100), roll(100, 500), roll(1, 10)]);
    expect(g.s.B).toBe(9);
    // walk back onto the castle and search again: the first chest was emptied
    feed(g.q, ['E', ...USE(16), 'S']);
    g.screen.log.length = 0;
    g.rng.push(...filler(DRAW_ROLLS), NO_AMBUSH, CHEST, NO_TRAP, roll(1, 10));
    await runUntilExhausted(g.q, 1008);
    expect(said(g.screen)).toContain("IT'S EMPTY!");
    expect(said(g.screen)).toContain('BETTER LEAVE NOW!');
    expect(g.s.O[17][1]).toBe(650); // no second payout
  });
});

describe('leaving (L)', () => {
  it.each([
    [roll(1, 10), 9],
    [roll(10, 10), 11],
  ])('L steps off to the side (RND(10) roll %#)', async (r, expectedB) => {
    const g = await atSite(212, ['W', ...USE(16), 'L'], { 16: 1 });
    g.rng.push(...filler(DRAW_ROLLS), r);
    await runUntilExhausted(g.q);
    expect(g.s.B).toBe(expectedB);
    expect(g.s.A).toBe(5);
    expect(g.s.Z).toBe(0);
    expect(g.io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(g.screen.peek(cell(g.s.A, g.s.B))).toBe(207);
  });

  it('any key other than S leaves (5120)', async () => {
    const g = await atSite(212, ['W', ...USE(16), 'X'], { 16: 1 });
    g.rng.push(...filler(DRAW_ROLLS), roll(1, 10));
    await runUntilExhausted(g.q);
    expect(g.s.Z).toBe(0);
    expect(g.s.B).toBe(9);
  });
});

describe('listing quirk (ported as-is): 3500 does not clamp the step-off', () => {
  it('leaving a site in column 1 to the west puts B at 0 (3500: B=B-1)', async () => {
    const g = await arena({ a: 5, b: 2, sites: { 3: [5, 1] }, script: ['W', ...USE(16), 'L'], items: { 16: 1 } });
    g.s.D[3][1] = 212;
    g.rng.push(...filler(DRAW_ROLLS), roll(1, 10));
    await runUntilExhausted(g.q);
    expect(g.s.B).toBe(0);
  });
});

describe('regressions', () => {
  it('B5: USE the key after walking one cell away is NO EFFECT', async () => {
    const { q, s, screen } = await atSite(212, ['W', 'E', ...USE(16), 'N'], { 16: 1 });
    await runUntilExhausted(q);
    expect(s.Z).toBe(0);
    expect(said(screen)).toContain('LARGE KEY - NO EFFECT');
    expect(said(screen)).not.toContain("YOU'RE IN A");
    expect([s.A, s.B]).toEqual([5, 11]);
  });

  it('B6: USE of the axes leaves A and B alone', async () => {
    const { q, s } = await atSite(212, [...USE(5), 'N'], { 5: 2 });
    await runUntilExhausted(q);
    expect([s.A, s.B]).toEqual([5, 11]);
  });

  it('B6: USE of an item that works (the key) does not move you afterwards either', async () => {
    const g = await atSite(212, ['W', ...USE(16), 'L'], { 16: 1 });
    g.rng.push(...filler(DRAW_ROLLS), roll(10, 10));
    await runUntilExhausted(g.q);
    expect([g.s.A, g.s.B]).toEqual([5, 11]);
  });

  it('B7: one man, one death: M is exactly 0 and the outcome is dead', async () => {
    const g = await atSite(212, ['W', ...USE(16), 'S'], { 16: 1 });
    g.s.M = 1;
    g.s.O[15][1] = 10;
    g.s.O[17][1] = 0; // 100 lb is all one man carries
    g.rng.push(...filler(DRAW_ROLLS), NO_AMBUSH, CHEST, roll(95, 100), roll(1, 2));
    const result = await runUntilExhausted(g.q);
    expect(result).toMatchObject({ outcome: 'dead' });
    expect(g.s.M).toBe(0);
  });
});
