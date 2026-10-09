import { describe, expect, it } from 'vitest';
import { arena, num, runUntilExhausted, said } from './_setup';

describe('carrying too much (TW > M*100)', () => {
  it('forces the inventory; dropping the siege tower returns to the prompt', async () => {
    // 10 men carry 1000; a siege tower alone is 1500
    const { q, s, screen, io } = await arena({ script: ['Y', ...num(1), ...num(1), 'N'], items: { 1: 1 } });
    expect(await runUntilExhausted(q)).toBe('exhausted');
    expect(said(screen)).toContain('CARRYING TOO MUCH!');
    // first wait: the inventory screen with the drop question
    expect(io.snaps[0][0].startsWith('           INVENTORY')).toBe(true);
    expect(io.snaps[0].some((r) => r.startsWith('1  SIEGE TOWERS'))).toBe(true);
    expect(io.snaps[0][15].startsWith('WANT TO DROP ANYTHING?')).toBe(true);
    expect(io.inputs.some((m) => m.kind === 'yesno')).toBe(true);
    // the tower is gone, the weight is fine, and the prompt is back
    expect(s.O[1][1]).toBe(0);
    expect(s.TW).toBeLessThanOrEqual(s.M * 100);
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });

  it('a partial drop of rations', async () => {
    // 300 rations = 1200 lb, plus 125 lb of gold: over 1000
    const { q, s, io } = await arena({ script: ['Y', ...num(15), ...num(100), 'N'], items: { 15: 300 } });
    await runUntilExhausted(q);
    expect(s.O[15][1]).toBe(200);
    expect(s.TW).toBe(200 * 4 + 125);
    expect(io.snaps.at(-1)![15].startsWith('WHAT NOW SIRE?')).toBe(true);
  });

  it("dropping more than you have is DON'T HAVE THAT MANY!, then asks again", async () => {
    const { q, s, screen } = await arena({
      script: ['Y', ...num(15), ...num(999), 'Y', ...num(15), ...num(100), 'N'],
      items: { 15: 300 },
    });
    await runUntilExhausted(q);
    expect(said(screen)).toContain("DON'T HAVE THAT MANY!");
    expect(s.O[15][1]).toBe(200);
  });

  it("dropping an item you don't have is DON'T HAVE ANY!", async () => {
    const { q, s, screen } = await arena({
      script: ['Y', ...num(3), 'Y', ...num(15), ...num(100), 'N'],
      items: { 15: 300 },
    });
    await runUntilExhausted(q);
    expect(said(screen)).toContain("DON'T HAVE ANY!");
    expect(s.O[15][1]).toBe(200);
  });

  it('exactly M*100 is not too much', async () => {
    // rations 4 lb each: 200 rations = 800, gold 400 coins = 100 -> 900; add 100 lb = 25 rations = 1000
    const { q, screen, s } = await arena({ script: ['N'], items: { 15: 225 }, gold: 400 });
    await runUntilExhausted(q);
    expect(s.TW).toBe(1000);
    expect(said(screen)).not.toContain('CARRYING TOO MUCH!');
  });

  it('speed falls as the load grows (6100)', async () => {
    const light = await arena({ script: ['N'], items: { 15: 10 }, gold: 0 });
    await runUntilExhausted(light.q);
    const heavy = await arena({ script: ['N'], items: { 15: 225 }, gold: 400 });
    await runUntilExhausted(heavy.q);
    expect(light.s.SP).toBe(9);
    expect(heavy.s.SP).toBeLessThan(light.s.SP);
  });
});
