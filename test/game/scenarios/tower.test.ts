import { describe, expect, it } from 'vitest';
import { arena, type ArenaOpts, roll, runUntilExhausted, said } from './_setup';

const FOUR = [0.5, 0.5, 0.5, 0.5]; // 7500: the four RNDs, all drawn
const luck = (i: number, j: number): number[] => [roll(i, 100), roll(j, 100)];

/** Next to the tower's door (screen 1498 = A 15, B 27); E steps onto it. */
function atTower(o: Omit<ArenaOpts, 'a' | 'b'> = {}) {
  return arena({ ...o, a: 15, b: 26 });
}

describe('stepping onto the tower', () => {
  it("SHADOW OF / THE DREADED MORLOCK'S TOWER!", async () => {
    const { q, s, screen } = await atTower({ script: ['E'] });
    await runUntilExhausted(q);
    expect(s.N).toBe(1498);
    expect(s.S1).toBe(220);
    expect(said(screen)).toContain('YOU ARE IN THE SHADOW OF');
    expect(said(screen)).toContain("THE DREADED MORLOCK'S TOWER!");
  });

  it('a weak army without siege towers gets both warnings, then ATTACK OR LEAVE?', async () => {
    const { q, s, screen, io } = await atTower({ script: ['E'] });
    await runUntilExhausted(q);
    expect(s.TW).toBeLessThan(2400);
    for (const line of [
      'YOUR ARMY IS NOT STRONG ENOUGH',
      'TO MAKE SUCCESS LIKELY!',
      'THE WALLS ARE TOO HIGH',
      'FOR YOU TO BESIEGE THE TOWER!',
    ])
      expect(said(screen)).toContain(line);
    expect(io.snaps.at(-1)![15].startsWith('ATTACK OR LEAVE?')).toBe(true);
    expect(io.inputs.at(-1)).toMatchObject({ kind: 'choice', keys: 'LA' });
  });

  it('a strong army with siege towers gets no warning', async () => {
    // 1500 + 250 rations * 4 = 2500 lb, carried by 30 men
    const { q, s, screen } = await atTower({ script: ['E'], m: 30, items: { 1: 1, 15: 250 }, gold: 0 });
    await runUntilExhausted(q);
    expect(s.TW).toBeGreaterThanOrEqual(2400);
    expect(said(screen)).toContain("THE DREADED MORLOCK'S TOWER!");
    expect(said(screen)).not.toContain('NOT STRONG ENOUGH');
    expect(said(screen)).not.toContain('WALLS ARE TOO HIGH');
    expect(said(screen)).toContain('ATTACK OR LEAVE?');
  });

  it('only the walls warning without siege towers when the army is strong', async () => {
    const { q, screen } = await atTower({ script: ['E'], m: 30, items: { 15: 500 }, gold: 1600 }); // 2000 + 400 lb = 2400, not < 2400
    await runUntilExhausted(q);
    expect(said(screen)).not.toContain('NOT STRONG ENOUGH');
    expect(said(screen)).toContain('WALLS ARE TOO HIGH');
  });
});

describe('B1: L leaves', () => {
  it('without a volley: back to A-1 and the map, no battle', async () => {
    const { q, s, rng, screen, io } = await atTower({ script: ['E', 'L'] });
    rng.push(roll(50, 100)); // 6040: no volley
    await runUntilExhausted(q);
    expect(s.FA).toBe(0);
    expect([s.A, s.B]).toEqual([14, 27]);
    expect(s.M).toBe(10);
    expect(said(screen)).not.toContain('LUCK');
    expect(said(screen)).not.toContain('VOLLEY');
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(screen.peek(1498)).toBe(220); // the door is back on the map
    expect(screen.peek(991 + 27 + 14 * 32)).toBe(207);
  });

  it('the 30% volley kills RND(M/10) men', async () => {
    const { q, s, rng, screen } = await atTower({ script: ['E', 'L'], m: 40, items: { 15: 20 }, gold: 0 });
    rng.push(roll(71, 100), roll(3, 4)); // > 70, then RND(4) = 3 killed
    await runUntilExhausted(q);
    expect(said(screen)).toContain('A VOLLEY OF ARROWS');
    expect(said(screen)).toContain('FROM THE TOWER HAS KILLED');
    expect(said(screen)).toContain(' 3 OF YOUR MEN!');
    expect(s.M).toBe(37);
    expect([s.A, s.B]).toEqual([14, 27]);
    expect(s.FA).toBe(0);
  });

  it('exactly 70 is no volley', async () => {
    const { q, s, rng } = await atTower({ script: ['E', 'L'] });
    rng.push(roll(70, 100));
    await runUntilExhausted(q);
    expect(s.M).toBe(10);
  });

  it('an unrecognised key is ignored and asks again', async () => {
    const { q, s, rng } = await atTower({ script: ['E', 'X', 'Q', 'L'] });
    rng.push(roll(50, 100));
    await runUntilExhausted(q);
    expect(s.A).toBe(14);
  });
});

describe('attacking the tower (A)', () => {
  it('with siege towers and a huge weapon value: YOU\'VE CONQUERED THE FORCES OF EVIL, outcome won', async () => {
    // 300 men: plate armour, broad swords, long bows and shields = 6000 weapon value; 23700 lb of 30000
    const g = await atTower({
      script: ['E', 'A', 'x'],
      m: 300,
      items: { 1: 1, 10: 300, 12: 300, 13: 300, 11: 300 },
      gold: 0,
    });
    const { s, rng, io, screen } = g;
    // 6050: BM = 160 + RND(40), IW = 20, BW = 2000. The test then shrinks the tower's army in
    // the luck loop so one round finishes it (a real fight takes dozens of rounds).
    rng.push(roll(1, 40), ...luck(100, 1), ...FOUR);
    io.onInkey = () => {
      expect(s.FA).toBe(1);
      expect(s.BM).toBe(161);
      s.BM = 1;
    };
    const result = await runUntilExhausted(g.q);
    expect(result).toEqual({ outcome: 'won', turns: s.EG });
    expect(s.WV).toBe(6000);
    expect(s.IW).toBe(20);
    expect(said(screen)).toContain("YOU'VE CONQUERED THE FORCES OF");
    expect(said(screen)).toMatch(/EVIL! {4}ALL HAIL THE VICTOR!!!!/);
    expect(said(screen)).not.toContain('YOU WON!');
    expect(s.M).toBe(300 - 7); // 7500: the winner loses RND(M/20) - 1 = 8 - 1 men
  });

  it('the battle screen shows the tower army (160 + RND(40)) and its weapons (BM * IW)', async () => {
    const g = await atTower({ script: ['E', 'A', 'x'], m: 300, items: { 1: 1, 10: 300, 12: 300, 13: 300, 11: 300 }, gold: 0 });
    g.rng.push(roll(40, 40), ...luck(50, 50), ...FOUR, 0.01);
    await runUntilExhausted(g.q);
    const rows = g.io.snaps.at(-1)!;
    expect(rows[1].slice(22, 30).trim()).toBe('200');
    expect(rows[2].slice(22, 30).trim()).toBe('4000'); // 7470 recomputes BW = BM * IW with IW = 20
    expect(rows[1].slice(12, 20).trim()).toBe('300');
  });

  it('a weak army is wiped out: ALL YOUR MEN ARE DEAD!, outcome dead', async () => {
    const g = await atTower({ script: ['E', 'A', 'x'], m: 1, items: { 15: 5 }, gold: 0 });
    g.rng.push(roll(1, 40), ...luck(1, 100), ...FOUR);
    const result = await runUntilExhausted(g.q);
    expect(result).toEqual({ outcome: 'dead', turns: g.s.EG });
    expect(g.s.M).toBeLessThanOrEqual(0);
    expect(g.s.FA).toBe(1);
    expect(said(g.screen)).toContain('ALL YOUR MEN ARE DEAD!');
  });

  it('without siege towers the attack counts only a fifth of your strength (7490)', async () => {
    const g = await atTower({ script: ['E', 'A', 'x'], m: 300, items: { 10: 300, 12: 300, 13: 300, 11: 300 }, gold: 0 });
    g.rng.push(roll(1, 40), ...luck(100, 1), ...FOUR, 0.01);
    await runUntilExhausted(g.q);
    expect(g.s.TW).toBe((g.s.WV + 100 + g.s.ST * 5 + g.s.EX * 5) / 5);
  });
});
