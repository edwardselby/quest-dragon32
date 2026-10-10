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
    const { q, s, io } = await arena({ m: 1, items: heavy(), script: ['\r', 'L', '\r', 'N'] });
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

describe('B22: a list of exactly 7 rows does not page into an empty screen', () => {
  it('Fixed USE list with 7 items: no pause, all rows visible at WHICH ITEM?', async () => {
    const items: Record<number, number> = {};
    for (let i = 3; i <= 7; i++) items[i] = 1; // light items; + rations + gold = 7 rows
    const { q, io } = await arena({ items, script: ['U', '\r'] });
    await runUntilExhausted(q, 1000);
    const last = io.snaps[io.snaps.length - 1];
    expect(last[0]).toContain('ITEM');
    expect(last.join('\n')).not.toContain('PRESS ENTER TO CONTINUE');
    expect(last[2]).toContain('3  GRAPPLING HOOKS');
    expect(last[8]).toContain('17 GOLD COINS');
  });
  it('Fixed inventory with 8 items pauses once, then page 2 has the header and the 8th row', async () => {
    const items: Record<number, number> = {};
    for (let i = 3; i <= 8; i++) items[i] = 1; // light items; + rations + gold = 8 rows
    const { q, io } = await arena({ items, script: ['I', '\r', '\r'] });
    await runUntilExhausted(q, 1000);
    const pause = io.snaps.find((snap) => snap.some((r) => r.startsWith('PRESS ENTER TO CONTINUE')));
    expect(pause).toBeDefined();
    const page2 = io.snaps[io.snaps.indexOf(pause!) + 1];
    expect(page2[0]).toContain('INVENTORY');
    expect(page2[4]).toContain('17 GOLD COINS');
  });
});
