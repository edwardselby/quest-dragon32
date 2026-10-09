import { describe, expect, it } from 'vitest';
import { inventory } from '../../../src/game/inventory';
import { speed } from '../../../src/game/map';
import { newGame } from './helpers';

describe('3030 totals', () => {
  it('TW sums qty*weight; WV counts at most M of each item', async () => {
    const { q, s } = await newGame();
    for (const row of s.O) row[1] = 0;
    s.M = 10;
    s.O[12][1] = 15; // broad swords: wt 10, value 5 -> only 10 count
    s.O[9][1] = 4; // chain mail: wt 25, value 4
    s.O[15][1] = 30; // rations: wt 4, value 0
    s.O[17][1] = 100; // gold: wt .25
    s.F1 = 1;
    await inventory(q, 3030);
    expect(s.TW).toBe(15 * 10 + 4 * 25 + 30 * 4 + 100 * 0.25);
    expect(s.WV).toBe(10 * 5 + 4 * 4);
  });
});

describe('6100 speed', () => {
  it.each([
    [5, 9],
    [10, 9],
    [11, 8],
    [50, 5],
    [95, 0],
    [1000, 0],
  ])('TW/M = %d gives SP %d', async (ratio, sp) => {
    const { q, s } = await newGame();
    s.M = 10;
    s.TW = ratio * 10;
    speed(q);
    expect(s.SP).toBe(sp);
  });
});
