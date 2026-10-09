import { describe, expect, it } from 'vitest';
import { roll } from '../../../src/basic/rnd';
import { haggle } from '../../../src/game/market';
import { newGame, num } from './helpers';

// Item 12 (broad swords) on sale: price 100, 5 in stock. 8280 rolls OL=3+RND(4) and
// V=100-RND(25); these tests force OL=4 and V=90.
async function market(script: string[]) {
  const g = await newGame(7, script);
  const { s, rng } = g;
  s.O[12][5] = 5;
  s.O[12][6] = 100;
  s.O[17][1] = 1000;
  s.O[12][1] = 0;
  s.HB = 0;
  s.HC = 0;
  s.OC = 0;
  rng.push(roll(1, 4), roll(10, 25));
  return g;
}
const NO_LUCK = [roll(1, 30), roll(1, 20), roll(1, 100)]; // 8305, 8306, 8307 do nothing

describe('8280-8430 haggling', () => {
  it('an offer at or above V is accepted at the offer', async () => {
    const { q, s } = await market([...num(12), ...num(90), ...num(2)]);
    await haggle(q);
    expect(s.OL).toBe(4);
    expect(s.O[12][1]).toBe(2);
    expect(s.O[17][1]).toBe(1000 - 180);
    expect(s.O[12][5]).toBe(3);
  });

  it('an offer below V/3 is NOT INTERESTED and the price rises 25%', async () => {
    const { q, s, rng, screen } = await market([...num(12), ...num(29)]);
    rng.push(...NO_LUCK);
    await haggle(q);
    expect(screen.log).toContain('NOT INTERESTED!');
    expect(s.O[12][6]).toBe(125);
    expect(s.O[12][1]).toBe(0);
  });

  it('the same offer three times wastes his time', async () => {
    const { q, s, rng, screen } = await market([...num(12), ...num(50), 'N', ...num(50), 'N', ...num(50)]);
    rng.push(...NO_LUCK, roll(1, 15), roll(1, 100)); // 1st: cut 6%, counter
    rng.push(...NO_LUCK, roll(1, 15), roll(1, 100)); // 2nd: HC=1, cut again
    rng.push(...NO_LUCK); // 3rd: HC=2 -> 8600
    await haggle(q);
    expect(s.HC).toBe(2);
    expect(screen.rowText(15)).toContain("YOU'RE WASTING MY TIME!");
    expect(s.O[12][6]).toBe(125);
  });

  it('a lower offer than the last one wastes his time', async () => {
    const { q, rng, screen } = await market([...num(12), ...num(50), 'N', ...num(40)]);
    rng.push(...NO_LUCK, roll(1, 15), roll(1, 100), ...NO_LUCK);
    await haggle(q);
    expect(screen.rowText(15)).toContain("YOU'RE WASTING MY TIME!");
  });

  it('the counter-offer cuts V by 6% (RND(15)=1)', async () => {
    const { q, s, rng, io } = await market([...num(12), ...num(50), 'Y', ...num(1)]);
    rng.push(...NO_LUCK, roll(1, 15), roll(60, 100));
    await haggle(q);
    // ZZ = INT(90*6/100) = 5
    expect(s.V).toBe(85);
    expect(io.statusAtWait.some((r) => r.startsWith("FOR YOU I'LL MAKE IT 85 OK?"))).toBe(true);
    expect(s.O[17][1]).toBe(1000 - 85);
  });

  it('the counter-offer cuts V by 20% (RND(15)=15) but never below the offer', async () => {
    const { q, s, rng } = await market([...num(12), ...num(80), ...num(1)]);
    rng.push(...NO_LUCK, roll(15, 15));
    await haggle(q);
    // ZZ = INT(90*20/100) = 18 -> 72 < HB=80 -> V=80 -> offer meets it
    expect(s.V).toBe(80);
    expect(s.O[17][1]).toBe(1000 - 80);
  });
});
