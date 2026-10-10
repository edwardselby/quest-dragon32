import { describe, expect, it } from 'vitest';
import { arena, type ArenaOpts, cell, DRAW_ROLLS, feed, filler, num, roll, runUntilExhausted, said } from './_setup';

/** Band D[23] (code 80 unless given) on (5,10); the player at (5,11) steps W onto it. */
async function meet(script: ArenaOpts['script'], o: { code?: number; ex?: number } = {}) {
  const g = await arena({ a: 5, b: 11, sites: { 23: [5, 10] }, script, items: { 15: 10 }, gold: 0 });
  g.s.D[23][1] = o.code ?? 80;
  g.s.D[23][4] = 0;
  g.s.EX = o.ex ?? 0;
  g.s.ST = 1; // weak luck bonus so TW vs WT is under the test's control
  g.s.CH = 5;
  return g;
}

/** 7310 and 7330: BM = RND(M+M/4), BS, BX = RND(0), SB, IW. */
const band = (bm: number, bs = 5, sb = 1, iw = 1): number[] => [roll(bm, 12.5), roll(bs, 10), 0.5, roll(sb, 10), roll(iw, 8)];
/** 7480: one luck iteration. */
const luck = (i: number, j: number): number[] => [roll(i, 100), roll(j, 100)];
const FOUR = [0.5, 0.5, 0.5, 0.5]; // 7500: the four RNDs, all drawn
const ATTACK_NO_SURPRISE = roll(80, 100);
const ATTACK_SURPRISE = roll(10, 100);
const NO_ITEMS = Array(8).fill(roll(1, 100));
const LOOT_NONE = [...NO_ITEMS, roll(50, 100), roll(3, 5)]; // 7910: nothing but 3*RND-gold
const LOOT_JERKINS = [roll(80, 100), roll(2, 2), ...Array(7).fill(roll(1, 100)), roll(50, 100), roll(3, 5)];

const row = (r: string[], i: number, from: number, to: number): string => r[i].slice(from, to).trim();

describe('the message sequence', () => {
  it.each([
    [80, 'PILGRIMS', true],
    [87, 'WIZARDS', true],
    [79, 'OGRES', false],
    [83, 'SOLDIERS', false],
  ])('code %i: BAND OF %s (escort: %s)', async (code, name, escort) => {
    const { q, s, rng, screen, io } = await meet(['W'], { code });
    rng.push(...band(4));
    await runUntilExhausted(q);
    expect(said(screen)).toContain("YOU'VE ENCOUNTERED A BAND OF");
    expect(said(screen)).toContain(name);
    expect(said(screen).includes('THEY HAVE AN ESCORT!')).toBe(escort);
    expect(said(screen)).toContain('THERE ARE 4 ,');
    expect(said(screen)).toContain(' ARMED');
    expect(s.BM).toBe(4);
    expect(s.Z).toBe([80, 87, 79, 83].indexOf(code) + 6);
    expect(io.snaps.at(-1)![15].startsWith('ATTACK, RUN OR BE FRIENDLY?')).toBe(true);
    expect(io.inputs.at(-1)).toMatchObject({ kind: 'choice', keys: 'ARF' });
  });

  it.each([
    [0, 1, 'LIGHTLY'],
    [0, 5, 'LIGHTLY'],
    [0, 6, 'WELL'],
    [0, 8, 'WELL'],
    [3, 1, 'WELL'], // EX > 2 adds 10 to the armament roll
    [3, 4, 'WELL'],
    [3, 5, 'HEAVILY'],
    [3, 8, 'HEAVILY'],
  ])('EX=%i, RND(8)=%i: %s ARMED', async (ex, r, word) => {
    const { q, s, rng, screen } = await meet(['W'], { ex });
    rng.push(...band(2, 5, 1, r));
    await runUntilExhausted(q);
    const words = ['LIGHTLY', 'WELL', 'HEAVILY'].filter((w) => said(screen).includes(` ${w}`));
    expect(words).toEqual([word]);
    expect(s.IW).toBe(r + (ex > 2 ? 10 : 0));
    expect(s.BW).toBe(s.BM * s.IW);
  });

  it('BM grows with elapsed turns (EG/10) and BX is the band\'s experience', async () => {
    const { q, s, rng } = await meet(['W']);
    s.EG = 40; // 1000 adds one: INT(41/10) = 4
    rng.push(roll(3, 12.5), roll(5, 10), roll(3, 4), roll(1, 10), roll(1, 8));
    await runUntilExhausted(q);
    expect(s.BM).toBe(3 + 4);
    expect(s.BX).toBe(3);
    expect(s.BI).toBe(7);
  });
});

describe('attacking (A)', () => {
  it('draws the battle screen: columns, labels and the luck numbers', async () => {
    const { q, s, rng, io } = await meet(['W', 'A', { idle: 2 }, 'x', 'x']);
    rng.push(...band(1), ATTACK_NO_SURPRISE, ...luck(40, 41), ...luck(42, 43), ...luck(100, 1), ...FOUR, ...LOOT_NONE);
    await runUntilExhausted(q);
    expect(s.SU).toBe(0);
    const screen = io.snaps.find((r) => r[15].startsWith('READY TO GO ON?'))!;
    expect(screen[0].slice(12, 15)).toBe('YOU');
    expect(screen[0].slice(22, 26)).toBe('THEM');
    expect(screen[1].startsWith('MEN')).toBe(true);
    expect(screen[2].startsWith('WEAPONS')).toBe(true);
    expect(screen[3].startsWith('EXPERIENCE')).toBe(true);
    expect(row(screen, 1, 12, 20)).toBe('10');
    expect(row(screen, 1, 22, 30)).toBe('1');
    expect(row(screen, 2, 12, 20)).toBe('0');
    expect(row(screen, 2, 22, 30)).toBe('1'); // BW = BM * IW
    expect(row(screen, 3, 12, 20)).toBe('0');
    expect(screen[4].startsWith('LUCK')).toBe(true);
    // the luck numbers at 140 (row 4, col 12): the last iteration is what stays
    expect(screen[4].slice(12, 16).trim()).toBe('100');
    expect(screen[4].slice(24, 28).trim()).toBe('1');
    expect(screen[5].startsWith('SURVIVORS')).toBe(true);
    expect(row(screen, 5, 12, 20)).toBe('10');
    expect(row(screen, 5, 22, 30)).toBe('0');
  });

  it('the luck loop runs until a key arrives: {idle:2} then a key is three iterations', async () => {
    const { q, rng, io } = await meet(['W', 'A', { idle: 2 }, 'x']);
    rng.push(...band(5), ATTACK_NO_SURPRISE, ...luck(11, 12), ...luck(21, 22), ...luck(31, 32), ...FOUR, 0.01);
    await runUntilExhausted(q);
    expect(io.inputs.some((m) => m.kind === 'stop')).toBe(true);
    // 7510 is where it stops: the final luck numbers are the third pair
    const s5 = io.snaps.at(-1)!;
    expect(s5[4].slice(12, 16).trim()).toBe('31');
    expect(s5[4].slice(24, 28).trim()).toBe('32');
    expect(io.sounds.filter(([tone]) => tone === 250)).toHaveLength(3);
    // each pass is paced by a wall-clock tick (the Dragon's ~85 ms), not by the host's speed
    expect(io.ticks).toEqual([85, 85, 85]);
  });

  it('forced rolls take BM to 0: YOU WON!, the salvage, and the loot', async () => {
    const { q, s, rng, screen, io } = await meet(['W', 'A', 'x', 'x']);
    const gold0 = s.O[17][1];
    rng.push(...band(1), ATTACK_NO_SURPRISE, ...luck(100, 1), ...FOUR, ...LOOT_JERKINS);
    await runUntilExhausted(q);
    expect(said(screen)).toContain('YOU WON!');
    expect(said(screen)).toContain('YOU MANAGED TO SALVAGE:');
    expect(said(screen)).toContain(' 2 LEATHER JERKINS');
    expect(s.O[8][1]).toBe(2);
    const expectedGold = Math.floor(3 * (1 / 10 + 1) * 2); // EG was 1 at the encounter: INT(3*1.1*2)
    expect(said(screen)).toContain(` ${expectedGold} GOLD COINS`);
    expect(s.O[17][1]).toBe(gold0 + expectedGold);
    expect(s.BM).toBe(2); // 7960 resets BM to 2 for the salvage
    expect(s.EX).toBe(1);
    expect(s.M).toBe(10);
    // READY TO GO ON? then the map is redrawn and the loop continues
    expect(io.snaps.some((r) => r[15].startsWith('READY TO GO ON?'))).toBe(true);
    expect(io.inputs).toContainEqual({ kind: 'continue', label: 'GO ON' });
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(screen.peek(1248)).toBe(175);
    expect(screen.peek(cell(s.A, s.B))).toBe(207);
  });

  it('TOO BAD THEY HAD NO GOLD! on a 10% roll', async () => {
    const { q, s, rng, screen } = await meet(['W', 'A', 'x', 'x']);
    rng.push(...band(1), ATTACK_NO_SURPRISE, ...luck(100, 1), ...FOUR, ...NO_ITEMS, roll(95, 100));
    await runUntilExhausted(q);
    expect(said(screen)).toContain('TOO BAD THEY HAD NO GOLD!');
    expect(s.O[17][1]).toBe(0);
  });

  it('a lost round costs men and the fight goes on at FIGHT, RUN OR TERMS?', async () => {
    const { q, s, rng, screen, io } = await meet(['W', 'A', 'x']);
    // ST=1: TW = 10 + 5 = 15 < WT = 6 + 90 + 2 = 98
    rng.push(...band(3, 5, 1, 2), ATTACK_NO_SURPRISE, ...luck(10, 90), ...FOUR, 0.01);
    await runUntilExhausted(q);
    expect(s.TW).toBe(s.WV + 10 + s.ST * 5 + s.EX * 5);
    expect(s.WT).toBe(6 + 90 + 2 + 0);
    expect(s.M).toBe(9);
    expect(s.BM).toBe(3);
    expect(said(screen)).toContain('FIGHT, RUN OR TERMS?');
    expect(io.inputs.at(-1)).toMatchObject({ kind: 'choice', keys: 'FRT' });
  });

  it('F fights another round', async () => {
    const { q, rng, io } = await meet(['W', 'A', 'x', 'F', 'x']);
    rng.push(...band(3, 5, 1, 2), ATTACK_NO_SURPRISE, ...luck(10, 90), ...FOUR, 0.01, ...luck(20, 80));
    await runUntilExhausted(q);
    const luckRow = io.snaps.at(-1)![4];
    expect(luckRow.slice(12, 16).trim()).toBe('20');
  });

  it('death in the round ends the game', async () => {
    const { q, s, rng, screen } = await meet(['W', 'A', 'x']);
    s.M = 1;
    // M=1: the lose draw RND(0.1) is 1 -> the last man dies
    rng.push(...band(1, 5, 1, 8), ATTACK_NO_SURPRISE, ...luck(1, 100), ...FOUR);
    s.ST = 1;
    const r = await runUntilExhausted(q);
    expect(r).toMatchObject({ outcome: 'dead' });
    expect(said(screen)).toContain('ALL YOUR MEN ARE DEAD!');
  });
});

describe('B2: surprise', () => {
  it('SU=-1 (you attack and win the 50% roll): THEY WERE SURPRISED! and luck +10 / -10', async () => {
    const { q, s, rng, screen } = await meet(['W', 'A', 'x']);
    rng.push(...band(3, 5, 1, 2), ATTACK_SURPRISE, ...luck(50, 50), ...FOUR, 0.01);
    await runUntilExhausted(q);
    expect(s.SU).toBe(-1);
    expect(said(screen)).toContain('THEY WERE SURPRISED!');
    expect(s.I).toBe(60); // 7490: I - SU*10
    expect(s.J).toBe(40);
  });

  it('SU=0 prints no surprise at all', async () => {
    const { q, rng, screen } = await meet(['W', 'A', 'x']);
    rng.push(...band(3, 5, 1, 2), ATTACK_NO_SURPRISE, ...luck(50, 50), ...FOUR, 0.01);
    await runUntilExhausted(q);
    expect(said(screen)).not.toContain('SURPRISED');
  });
});

describe('running (R) with B3 semantics', () => {
  it('SP > BS: YOU GOT AWAY!, EX+1, READY TO GO ON?, the map and the loop go on', async () => {
    const { q, s, rng, screen, io } = await meet(['W', 'R', 'x']);
    rng.push(...band(4, 3), roll(1, 100));
    await runUntilExhausted(q);
    expect(s.SP).toBe(9);
    expect(s.BS).toBe(3);
    expect(said(screen)).toContain('YOU GOT AWAY!');
    expect(said(screen)).not.toContain('CAUGHT');
    expect(s.EX).toBe(1);
    expect(io.snaps.some((r) => r[15].startsWith('READY TO GO ON?'))).toBe(true);
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(screen.peek(1248)).toBe(175);
  });

  it('a fast party escapes even at the east edge (the original compared SP with B)', async () => {
    const { q, s, rng, screen } = await meet(['W', 'R', 'x']);
    rng.push(...band(4, 3), roll(1, 100));
    // the band is at column 10 here; B=10 > SP=9 in the original, so it would have failed
    await runUntilExhausted(q);
    expect(s.B).toBe(10);
    expect(said(screen)).toContain('YOU GOT AWAY!');
  });

  it('SP <= BS: THEY CAUGHT YOU! and a surprise round (SU=1: luck -10 / +10)', async () => {
    const { q, s, rng, screen } = await meet(['W', 'R', 'x']);
    rng.push(...band(3, 9, 1, 2), roll(1, 100), ...luck(50, 50), ...FOUR, 0.01);
    await runUntilExhausted(q);
    expect(said(screen)).toContain('THEY CAUGHT YOU!');
    expect(said(screen)).toContain('YOU WERE SURPRISED!');
    expect(s.SU).toBe(1);
    expect(s.I).toBe(40);
    expect(s.J).toBe(60);
    expect(s.EX).toBe(0);
  });

  it('SP <= BS but the 10% roll saves you', async () => {
    const { q, s, rng, screen } = await meet(['W', 'R', 'x']);
    rng.push(...band(3, 9), roll(95, 100));
    await runUntilExhausted(q);
    expect(said(screen)).toContain('YOU GOT AWAY!');
    expect(s.EX).toBe(1);
  });
});

describe('terms (T)', () => {
  /** Attack, lose a round, then T at FIGHT, RUN OR TERMS?. */
  async function terms(r10: number, r100: number) {
    const g = await meet(['W', 'A', 'x', 'T', 'x']);
    g.rng.push(
      ...band(3, 5, 1, 2),
      ATTACK_NO_SURPRISE,
      ...luck(10, 90),
      ...FOUR,
      0.01,
      roll(r100, 100), // 7820: I = WT * RND(100)
      roll(r10, 10), // J = TW * RND(10) * CH
    );
    return g;
  }

  it('accepted: the band (RND(BM) of them) joins and brings loot', async () => {
    const g = await terms(10, 1);
    g.rng.push(roll(2, 3), ...NO_ITEMS, roll(50, 100), roll(3, 5)); // 7830 BM=RND(BM), then 7910
    await runUntilExhausted(g.q);
    expect(said(g.screen)).toContain(' 2 WILL JOIN YOU!');
    expect(said(g.screen)).toContain('THEY HAVE:');
    expect(g.s.M).toBe(9 + 2);
    expect(g.s.EX).toBe(1);
    expect(g.io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });

  it('refused: THEY ATTACKED ANYWAY! and you are surprised', async () => {
    const g = await terms(1, 100);
    g.rng.push(...luck(30, 30));
    await runUntilExhausted(g.q);
    expect(said(g.screen)).toContain('THEY ATTACKED ANYWAY!');
    expect(said(g.screen)).toContain('YOU WERE SURPRISED!');
    expect(g.s.SU).toBe(1);
    expect(g.s.M).toBe(8); // one man lost in each of the two rounds
  });
});

describe('friendly (F)', () => {
  it('accepted (RND(10) <= CH): men join and loot appears', async () => {
    const g = await meet(['W', 'F', 'x']);
    g.rng.push(...band(3), roll(5, 10), roll(2, 3), ...LOOT_JERKINS);
    await runUntilExhausted(g.q);
    expect(said(g.screen)).toContain(' 2 WILL JOIN YOU!');
    expect(said(g.screen)).toContain('THEY HAVE:');
    expect(said(g.screen)).toContain(' 2 LEATHER JERKINS');
    expect(g.s.M).toBe(12);
    expect(g.s.O[8][1]).toBe(2);
    expect(g.s.O[17][1]).toBeGreaterThan(0);
    expect(g.s.EX).toBe(1);
    expect(g.io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });

  it('refused (RND(10) > CH): THEY ATTACKED ANYWAY!', async () => {
    const g = await meet(['W', 'F', 'x']);
    g.rng.push(...band(3, 5, 1, 2), roll(6, 10), ...luck(50, 50), ...FOUR, 0.01);
    await runUntilExhausted(g.q);
    expect(said(g.screen)).toContain('THEY ATTACKED ANYWAY!');
    expect(said(g.screen)).toContain('YOU WERE SURPRISED!');
    expect(g.s.SU).toBe(1);
    expect(g.s.M).toBe(9);
  });
});

describe('B4: an ambush while searching returns to the site, once', () => {
  it('the site is re-entered after the fight; a later band fight goes back to the map', async () => {
    const g = await arena({
      a: 5,
      b: 11,
      sites: { 3: [5, 10] },
      script: ['W', 'U', ...num(16), 'S', 'x', 'x', 'L'],
      items: { 16: 1, 15: 10 },
      gold: 0,
    });
    const { s } = g;
    s.ST = 1;
    g.rng.push(
      ...filler(DRAW_ROLLS), // 5100
      roll(95, 100), // 5210: ambush
      ...band(1), // soldiers; SU=1 so no attack/run prompt
      ...luck(100, 1),
      ...FOUR,
      ...LOOT_NONE,
      ...filler(DRAW_ROLLS), // back at 5100 once
      roll(1, 10), // L: 3500 steps off to the west
    );
    await runUntilExhausted(g.q);
    expect(said(g.screen)).toContain('YOU WERE SURPRISED!');
    expect(said(g.screen)).toContain('YOU WON!');
    expect(said(g.screen).match(/YOU'RE IN A /g)!.length).toBeGreaterThanOrEqual(2); // 5100 ran twice
    expect(s.SF).toBe(0);
    expect(s.Z).toBe(0);
    expect(s.B).toBe(9);
    expect(g.io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);

    // now an ordinary encounter: no return to the site
    s.D[24][1] = 80;
    s.D[24][2] = 5;
    s.D[24][3] = 8;
    s.D[24][4] = 0;
    feed(g.q, ['W', 'F', 'x']);
    g.rng.push(...band(3), roll(5, 10), roll(2, 3), ...LOOT_NONE);
    g.screen.log.length = 0;
    expect(await runUntilExhausted(g.q, 1008)).toBe('exhausted'); // 5100 outside a GOSUB would throw
    expect(said(g.screen)).toContain('WILL JOIN YOU!');
    expect(said(g.screen)).not.toContain("YOU'RE IN A");
    expect(g.io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });
});
