import { describe, expect, it } from 'vitest';
import { arena, cell, DRAW_ROLLS, filler, num, roll, runUntilExhausted, said } from './_setup';

describe('moving', () => {
  it.each([
    ['N', -1, 0],
    ['S', 1, 0],
    ['E', 0, 1],
    ['W', 0, -1],
  ])('%s moves the party and redraws the player', async (key, da, db) => {
    const { q, s, screen } = await arena({ script: [key], a: 5, b: 11 });
    expect(await runUntilExhausted(q)).toBe('exhausted');
    expect([s.A, s.B]).toEqual([5 + da, 11 + db]);
    expect(s.N).toBe(cell(s.A, s.B));
    expect(screen.peek(cell(s.A, s.B))).toBe(207);
    expect(screen.peek(cell(5, 11))).toBe(223); // the old cell is restored
    expect(said(screen)).toContain('YOU ARE IN THE WILDERNESS');
    expect(s.F).toBe(1);
  });

  it.each([
    ['N', 1, 24],
    ['S', 15, 24],
    ['W', 6, 1],
    ['E', 6, 32],
  ])('%s at the edge (A=%i, B=%i) does not move', async (key, a, b) => {
    const { q, s } = await arena({ script: [key], a, b });
    await runUntilExhausted(q);
    expect([s.A, s.B]).toEqual([a, b]);
  });

  it('the status line is WHAT NOW SIRE? again after a move', async () => {
    const { q, io } = await arena({ script: ['N', 'W'] });
    await runUntilExhausted(q);
    expect(io.statusAtWait.every((t) => t.startsWith('WHAT NOW SIRE?'))).toBe(true);
    expect(io.statusAtWait).toHaveLength(2);
  });
});

describe('terrain', () => {
  it('MOUNTAINS (B>18, A<8): food clock gains an extra half', async () => {
    const { q, s, screen, rng } = await arena({ script: ['W'], a: 5, b: 20 });
    rng.push(roll(90, 100)); // 1305: no ravine
    await runUntilExhausted(q);
    expect([s.A, s.B]).toEqual([5, 19]);
    expect(said(screen)).toContain('YOU ARE IN THE MOUNTAINS');
    expect(s.MF).toBe(1);
    expect(s.F).toBe(1.5);
    expect(s.M).toBe(10);
  });

  it('not mountains in the south or the west', async () => {
    const west = await arena({ script: ['W'], a: 5, b: 15 });
    await runUntilExhausted(west.q);
    expect(west.s.MF).toBe(0);
    expect(west.s.F).toBe(1);
    const south = await arena({ script: ['W'], a: 10, b: 25 });
    await runUntilExhausted(south.q);
    expect(south.s.MF).toBe(0);
  });

  it('SWAMP (code 125 under the player)', async () => {
    const { q, s, screen, rng } = await arena({ script: ['W'], a: 5, b: 11 });
    screen.poke(cell(5, 10), 125);
    rng.push(roll(60, 100)); // 1300: no quicksand
    await runUntilExhausted(q);
    expect(s.S1).toBe(125);
    expect(s.SWF).toBe(1);
    expect(said(screen)).toContain('YOU ARE IN THE SWAMP');
    expect(s.M).toBe(10);
    expect(s.DF).toBe(0);
  });

  it('quicksand (roll < 50): two men lost and in danger', async () => {
    const { q, s, screen, rng } = await arena({ script: ['W'], a: 5, b: 11 });
    screen.poke(cell(5, 10), 125);
    rng.push(roll(10, 100));
    await runUntilExhausted(q);
    expect(s.M).toBe(8);
    expect(s.DF).toBe(1);
    expect(said(screen)).toContain('2 MEN ARE STUCK IN QUICKSAND!');
  });

  it('ravine (roll < 50): two men lost and in danger', async () => {
    const { q, s, screen, rng } = await arena({ script: ['W'], a: 5, b: 20 });
    rng.push(roll(10, 100));
    await runUntilExhausted(q);
    expect(s.M).toBe(8);
    expect(s.DF).toBe(1);
    expect(said(screen)).toContain('2 MEN FELL INTO A DEEP RAVINE!');
  });

  it('a site within 2 cells says "<NAME> NEAR" and becomes visible', async () => {
    const { q, s, screen } = await arena({ script: ['W', 'W'], a: 5, b: 13, sites: { 3: [5, 10] } });
    expect(s.D[3][4]).toBe(1);
    await runUntilExhausted(q);
    expect([s.A, s.B]).toEqual([5, 11]);
    expect(said(screen)).toContain('CASTLE NEAR');
    expect(s.D[3][4]).toBe(0);
    // (5,12) was already within 2 of the castle; the second step's redraw shows it
    expect(screen.peek(cell(5, 10))).toBe(212);
  });

  it('a site 3 cells away is not near', async () => {
    const { q, s, screen } = await arena({ script: ['W'], a: 5, b: 14, sites: { 3: [5, 10] } });
    await runUntilExhausted(q);
    expect(said(screen)).not.toContain('NEAR');
    expect(s.D[3][4]).toBe(1);
  });

  it('a band nearby sets BT and skips the band clock', async () => {
    const { q, s, screen } = await arena({ script: ['W'], a: 5, b: 13, sites: { 23: [5, 10] } });
    await runUntilExhausted(q);
    expect(said(screen)).toContain('PILGRIMS NEAR');
    expect(s.BT).toBe(6);
    expect(s.BC).toBe(0);
  });

  it('CITADEL NEAR at A>12, B>22', async () => {
    const hit = await arena({ script: ['W'], a: 13, b: 25 });
    await runUntilExhausted(hit.q);
    expect(said(hit.screen)).toContain('CITADEL NEAR');
    const miss = await arena({ script: ['W'], a: 13, b: 23 }); // moves to B=22
    await runUntilExhausted(miss.q);
    expect(said(miss.screen)).not.toContain('CITADEL NEAR');
    const north = await arena({ script: ['W'], a: 12, b: 25 }); // A=12 is not >12
    await runUntilExhausted(north.q);
    expect(said(north.screen)).not.toContain('CITADEL NEAR');
  });
});

describe('the rope (USE item 7 while men are in danger)', () => {
  /** W into a ravine (forced), then U 7: rolls for the rest are forced too. */
  async function ropeRun(ropeRoll: number) {
    const g = await arena({ script: ['W', 'U', ...num(7)], a: 5, b: 20, items: { 7: 1 } });
    g.rng.push(roll(10, 100)); // 1305: ravine
    g.rng.push(roll(ropeRoll, 100)); // 5600
    g.rng.push(...filler(DRAW_ROLLS), ...filler(DRAW_ROLLS)); // 5610 and 1020 redraw the map
    g.rng.push(roll(90, 100)); // the turn is processed again (1084): no second ravine
    await runUntilExhausted(g.q);
    return g;
  }

  it('80%: the rope breaks, one rope lost, the men are still lost', async () => {
    const { s, screen } = await ropeRun(50);
    expect(said(screen)).toContain("THE ROPE BROKE-IT'S USELESS NOW");
    expect(s.O[7][1]).toBe(0);
    expect(s.DF).toBe(0);
    expect(s.M).toBe(8);
  });

  it('20%: YOU SAVED THEM and two men come back', async () => {
    const { s, screen } = await ropeRun(90);
    expect(said(screen)).toContain('YOU SAVED THEM');
    expect(s.O[7][1]).toBe(1);
    expect(s.DF).toBe(0);
    expect(s.M).toBe(10);
  });

  it('the rope has no effect when nobody is in danger', async () => {
    const { q, s, screen } = await arena({ script: ['U', ...num(7), 'N'], items: { 7: 1 } });
    await runUntilExhausted(q);
    expect(said(screen)).toContain('ROPE');
    expect(said(screen)).toContain(' - NO EFFECT');
    expect(s.O[7][1]).toBe(1);
  });
});
