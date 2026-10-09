import { describe, expect, it } from 'vitest';
import { VdgScreen } from '../../../src/basic/screen';
import { Mulberry32 } from '../../../src/basic/rnd';
import { ScriptedIo, ScriptExhausted } from '../../../src/testing/fake-io';
import { Quest } from '../../../src/game/quest';

describe('title, init, first turn', () => {
  it('draws the title, the map, and reaches WHAT NOW SIRE?', async () => {
    const screen = new VdgScreen();
    // '\r' answers the title. 'X' is not in IUNSEW, so 1009 waits again and the script ends.
    const io = new ScriptedIo(['\r', 'X'], screen);
    const q = new Quest({ screen, io, rng: new Mulberry32(42) });
    await q.title();
    // 13100 scrolled the screen: the border is on row 0, row 15 is blank.
    expect(screen.rowText(0)).toBe('*'.repeat(32));
    expect(screen.rowText(15).trim()).toBe('');
    expect(screen.rowText(1)).toContain('*');
    await q.init();
    const s = q.state;
    for (let a = 1248; a <= 1279; a++) expect(screen.peek(a)).toBe(175);
    expect([screen.peek(1497), screen.peek(1498), screen.peek(1499)]).toEqual([216, 220, 212]);
    expect(screen.peek(s.C + s.B + s.A * s.L)).toBe(207);
    for (const i of [1, 2]) expect(screen.peek(s.C + s.D[i][2] * s.L + s.D[i][3])).toBe(107);
    await expect(q.loop()).rejects.toBeInstanceOf(ScriptExhausted);
    // statusAtWait[0] is the title wait; [1] is the first prompt of the game.
    expect(io.statusAtWait[1].startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(screen.rowText(15).startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(io.inputs.at(-1)).toEqual({
      kind: 'choice',
      keys: 'IUNSEW',
      labels: ['INVENTORY', 'USE', 'NORTH', 'SOUTH', 'EAST', 'WEST'],
    });
    expect(s.EG).toBe(1);
  });
});
