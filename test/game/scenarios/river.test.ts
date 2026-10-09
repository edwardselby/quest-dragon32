import { describe, expect, it } from 'vitest';
import { arena, runUntilExhausted, said } from './_setup';

describe('the river (row 8)', () => {
  it.each([
    ['S', 7],
    ['N', 9],
  ])("without a boat, %s from row %i: YOUR MEN CAN'T SWIM!", async (key, a) => {
    const { q, s, screen } = await arena({ script: [key], a, b: 10 });
    await runUntilExhausted(q);
    expect(said(screen)).toContain("YOUR MEN CAN'T SWIM!");
    expect(s.A).toBe(a);
    expect(s.B).toBe(10);
    expect(s.F).toBe(0); // the turn is not spent on food
    expect(screen.peek(s.N)).toBe(207);
    expect(s.N).toBe(991 + 10 + a * 32);
  });

  it.each([
    ['S', 7],
    ['N', 9],
  ])('with a boat, %s from row %i reaches the river', async (key, a) => {
    const { q, s, screen } = await arena({ script: [key], a, b: 10, items: { 2: 1 } });
    await runUntilExhausted(q);
    expect(s.A).toBe(8);
    expect(said(screen)).toContain('YOU ARE IN THE RIVER');
    expect(said(screen)).not.toContain("CAN'T SWIM");
    expect(s.S1).toBe(175);
  });

  it('a boat lets you cross to the far bank and the river is then behind you', async () => {
    const { q, s } = await arena({ script: ['S', 'S'], a: 7, b: 10, items: { 2: 1 } });
    await runUntilExhausted(q);
    expect(s.A).toBe(9);
    expect(s.S1).toBe(223);
  });

  it('walking along the bank (row 7) is fine without a boat', async () => {
    const { q, s, screen } = await arena({ script: ['E', 'E'], a: 7, b: 10 });
    await runUntilExhausted(q);
    expect([s.A, s.B]).toEqual([7, 12]);
    expect(said(screen)).not.toContain("CAN'T SWIM");
  });
});
