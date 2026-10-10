// FIX(B22): L=LIST at the drop prompt once the inventory has paged.
import { describe, expect, it } from 'vitest';
import { arena, runUntilExhausted } from '../scenarios/_setup';

function heavy() {
  const items: Record<number, number> = {};
  for (let i = 1; i <= 12; i++) items[i] = 3;
  return items;
}

describe('B22: L=LIST at DROP ANYTHING? after a paged list', () => {
  it('Fixed: L shows the pages again and returns to the prompt', async () => {
    const { q, s, io } = await arena({ m: 1, items: heavy(), script: ['\r', '\r', 'L', '\r', '\r', 'N'] });
    s.TW = 99999;
    await runUntilExhausted(q, 1000);
    const prompts = io.snaps.filter((snap) => snap[15].startsWith('WANT TO DROP ANYTHING? L=LIST'));
    expect(prompts.length).toBe(2);
    // after L: page 1 again (title row 0, item 1 on row 4), then page 2, then the prompt
    const afterL = io.snaps.slice(io.snaps.indexOf(prompts[0]) + 1);
    expect(afterL[0][0]).toContain('INVENTORY');
    expect(afterL[0][4]).toContain('1  SIEGE TOWERS');
    expect(afterL[0][11]).toBe('PRESS ENTER TO CONTINUE'.padEnd(32));
    expect(afterL[1][0]).toContain('INVENTORY');
    expect(afterL[1][4]).toContain('8  LEATHER JERKINS');
    expect(io.inputs.some((m) => m.kind === 'choice' && m.keys === 'YNL')).toBe(true);
  });
  it('Fixed: a single-page list keeps the plain yes/no prompt', async () => {
    const { q, s, io } = await arena({ m: 1, items: { 1: 3, 2: 3 }, script: ['N'] });
    s.TW = 99999;
    await runUntilExhausted(q, 1000);
    expect(io.snaps.some((snap) => snap[15].startsWith('WANT TO DROP ANYTHING?'))).toBe(true);
    expect(io.snaps.some((snap) => snap[15].includes('L=LIST'))).toBe(false);
  });
  it('Classic: no L key, any key but Y is no', async () => {
    const { q, s, io } = await arena({ m: 1, items: heavy(), script: ['\r', '\r', 'L', 'X'] });
    q.fixed = false;
    s.TW = 99999;
    await runUntilExhausted(q, 1000);
    expect(io.snaps.some((snap) => snap[15].includes('L=LIST'))).toBe(false);
    expect(io.inputs.some((m) => m.kind === 'choice' && m.keys === 'YNL')).toBe(false);
  });
});
