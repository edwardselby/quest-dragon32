import { describe, expect, it } from 'vitest';
import { arena, feed, roll, runUntilExhausted, said } from './_setup';

/** F=9 so that the next move is the tenth and the ration check at 1070 runs. */
async function tenthMove(rations: number, m = 10) {
  const g = await arena({ script: ['W'], m, items: { 15: rations } });
  g.s.F = 9;
  return g;
}

describe('rations (every 10th move)', () => {
  it('plenty of food: just eaten, nothing said', async () => {
    const { q, s, screen } = await tenthMove(50);
    await runUntilExhausted(q);
    expect(s.F).toBe(0);
    expect(s.O[15][1]).toBe(45); // 50 - M/2
    expect(said(screen)).not.toContain('FOOD LOW!');
    expect(s.M).toBe(10);
  });

  it('fewer rations than men afterwards: FOOD LOW!', async () => {
    // P = 12 - 5 = 7 < M = 10, but not below M/2
    const { q, s, screen } = await tenthMove(12);
    await runUntilExhausted(q);
    expect(said(screen)).toContain('FOOD LOW!');
    expect(s.O[15][1]).toBe(7);
    expect(said(screen)).not.toContain('MEN DIED!');
    expect(s.M).toBe(10);
  });

  it('only on the tenth move: nothing before', async () => {
    const { q, s, screen } = await arena({ script: ['W'], items: { 15: 3 } });
    s.F = 8;
    await runUntilExhausted(q);
    expect(s.F).toBe(9);
    expect(s.O[15][1]).toBe(3);
    expect(said(screen)).not.toContain('FOOD LOW!');
  });

  it('far too few: <n> MEN DIED!, and rations are clamped to 0', async () => {
    // P = 3 - 5 = -2: FOOD LOW!, rations 0, and P < M/2 -> RND(10/3) men die
    const { q, s, screen, rng } = await tenthMove(3);
    rng.push(roll(2, 10 / 3));
    await runUntilExhausted(q);
    expect(said(screen)).toContain('FOOD LOW!');
    expect(said(screen)).toContain(' 2 MEN DIED!');
    expect(s.M).toBe(8);
    expect(s.O[15][1]).toBe(0);
  });

  it('a larger forced roll kills more men', async () => {
    const { q, s, rng } = await tenthMove(0);
    rng.push(roll(3, 10 / 3));
    await runUntilExhausted(q);
    expect(s.M).toBe(7);
  });

  it('rations never go negative over many starving turns', async () => {
    // (the band clock at 1330 eats forced rolls, so the death rolls here are the seeded ones)
    const { q, s } = await arena({ m: 2000, a: 5, b: 16, items: { 15: 0 } });
    const seen: number[] = [];
    let men = s.M;
    for (let i = 0; i < 60; i++) {
      feed(q, [i % 2 ? 'E' : 'W']);
      await runUntilExhausted(q, i === 0 ? 1000 : 1008);
      seen.push(s.O[15][1]);
      // men only die on every tenth move
      if (i % 10 === 9) expect(s.M).toBeLessThan(men);
      else expect(s.M).toBe(men);
      men = s.M;
    }
    expect(seen.every((r) => r === 0)).toBe(true);
    expect(s.M).toBeGreaterThan(0);
  });
});
