import { describe, expect, it } from 'vitest';
import { VdgScreen } from '../../../src/basic/screen';
import { Mulberry32 } from '../../../src/basic/rnd';
import { ScriptedIo, ScriptExhausted } from '../../../src/testing/fake-io';
import { Quest } from '../../../src/game/quest';

async function started(seed: number) {
  const screen = new VdgScreen();
  const io = new ScriptedIo(['\r', 'X'], screen);
  const q = new Quest({ screen, io, rng: new Mulberry32(seed) });
  await q.title();
  const afterTitle = Array.from({ length: 16 }, (_, r) => screen.rowText(r));
  await q.init();
  return { q, s: q.state, screen, afterTitle, io };
}

describe('title screen (screenshot 01)', () => {
  it('has the border, the title and the credits at the listed positions', async () => {
    const { afterTitle: rows } = await started(1);
    // 13100 prints 32 stars ending at 511, so the screen scrolls one row (B21)
    expect(rows[0]).toBe('*'.repeat(32));
    expect(rows[15].trim()).toBe('');
    // 13400 (224 -> row 7) scrolled up with everything else; 14150 is the last line before the bottom border
    expect(rows[7]).toBe('*'.repeat(32));
    expect(rows[14]).toBe('*'.repeat(32));
    for (const r of [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13]) {
      expect(rows[r][0]).toBe('*');
      expect(rows[r][31]).toBe('*');
    }
    // 13500 QUEST at 77, 13600 at 108, 13700 at 134, 13800 at 171: each one row up after the scroll
    expect(rows[2].slice(13, 18)).toBe('QUEST');
    expect(rows[3].slice(12, 19)).toBe('*******');
    expect(rows[4].slice(6, 25)).toBe('A DIFFERENT KIND OF');
    expect(rows[5].slice(11, 20)).toBe('ADVENTURE');
    expect(rows[9].slice(2, 29)).toBe('COPYRIGHT 1981 R.J.RETELLE/');
    expect(rows[10].slice(2, 29)).toBe('AARDVARK TECHNICAL SERVICES');
    expect(rows[11].slice(2, 25)).toBe('LICENSED TO DRAGON DATA');
    expect(rows[13].slice(9, 22)).toBe('-PRESS ENTER-');
  });
});

describe('init() world', () => {
  it('draws river, tower, player and both cities, and hides every other site', async () => {
    for (const seed of [1, 2, 3, 7, 42]) {
      const { s, screen } = await started(seed);
      for (let a = 1248; a <= 1279; a++) expect(screen.peek(a)).toBe(175);
      expect([screen.peek(1497), screen.peek(1498), screen.peek(1499)]).toEqual([216, 220, 212]);
      expect(screen.peek(s.C + s.B + s.A * s.L)).toBe(207);
      expect(s.N).toBe(s.C + s.B + s.A * s.L);
      for (const i of [1, 2]) expect(screen.peek(s.C + s.D[i][2] * s.L + s.D[i][3])).toBe(107);
      for (let i = 3; i <= 28; i++) {
        expect(s.D[i][4]).toBe(1);
        const code = screen.peek(s.C + s.D[i][2] * s.L + s.D[i][3]);
        // a hidden site is not drawn (unless terrain or the player happens to share the glyph)
        expect(code === s.D[i][1] && s.D[i][1] !== 175 && s.D[i][1] !== 207).toBe(false);
      }
      // the cities are one in the north and one in the south
      expect(s.D[1][2]).toBeLessThanOrEqual(6);
      expect(s.D[2][2]).toBeGreaterThanOrEqual(9);
      expect(s.A).toBeGreaterThanOrEqual(1);
      expect(s.A).toBeLessThanOrEqual(7);
    }
  });

  it('starts with 10 men, 6 on the market clock, and sane stats', async () => {
    const { s } = await started(5);
    expect(s.M).toBe(10);
    expect(s.MC).toBe(6);
    expect(s.O[17][1]).toBeGreaterThanOrEqual(101);
    expect(s.O[17][1]).toBeLessThanOrEqual(255);
    expect(s.SP).toBeGreaterThanOrEqual(1);
    expect(s.CH).toBeGreaterThanOrEqual(1);
  });

  it('first prompt is WHAT NOW SIRE? on row 15', async () => {
    const { q, screen, io } = await started(11);
    await expect(q.loop()).rejects.toBeInstanceOf(ScriptExhausted);
    expect(screen.rowText(15).startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(io.statusAtWait[1].startsWith('WHAT NOW SIRE?')).toBe(true);
    expect(io.inputs.at(-1)).toMatchObject({ kind: 'choice', keys: 'IUNSEW' });
  });
});
