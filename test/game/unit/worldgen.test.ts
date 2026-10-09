import { describe, expect, it } from 'vitest';
import { VdgScreen } from '../../../src/basic/screen';
import { Mulberry32 } from '../../../src/basic/rnd';
import { ScriptedIo } from '../../../src/testing/fake-io';
import { Quest } from '../../../src/game/quest';

describe('world generation (83-120)', () => {
  it('holds its invariants over 100 seeds', async () => {
    for (let seed = 1; seed <= 100; seed++) {
      const screen = new VdgScreen();
      const q = new Quest({ screen, io: new ScriptedIo(['\r']), rng: new Mulberry32(seed) });
      await q.title();
      await q.init();
      const s = q.state;
      const coords = new Set<string>();
      for (let i = 1; i <= 28; i++) {
        expect(s.D[i][2], `seed ${seed} site ${i}`).not.toBe(8);
        expect(s.D[i][2]).toBeGreaterThanOrEqual(1);
        expect(s.D[i][2]).toBeLessThanOrEqual(14);
        expect(s.D[i][3]).toBeGreaterThanOrEqual(2);
        expect(s.D[i][3]).toBeLessThanOrEqual(31);
        coords.add(`${s.D[i][2]},${s.D[i][3]}`);
        expect(s.D[i][4], `seed ${seed} flag ${i}`).toBe(i <= 2 ? 0 : 1);
      }
      expect(coords.size, `seed ${seed}`).toBe(28);
      expect(s.D[1][1]).toBe(107);
      expect(s.D[2][1]).toBe(107);
      expect(s.D[1][2]).toBeGreaterThanOrEqual(1);
      expect(s.D[1][2]).toBeLessThanOrEqual(6);
      expect(s.D[2][2]).toBeGreaterThanOrEqual(9);
      expect(s.D[2][2]).toBeLessThanOrEqual(14);
      expect(s.A).toBeGreaterThanOrEqual(1);
      expect(s.A).toBeLessThanOrEqual(7);
      expect(s.B).toBeGreaterThanOrEqual(1);
      expect(s.B).toBeLessThanOrEqual(32);
      expect(s.O[15][1]).toBeGreaterThanOrEqual(16);
      expect(s.O[15][1]).toBeLessThanOrEqual(40);
      expect(s.O[17][1]).toBeGreaterThanOrEqual(101);
      expect(s.O[17][1]).toBeLessThanOrEqual(255);
      expect(s.M).toBe(10);
      expect(s.N).toBe(s.C + s.B + s.A * s.L);
      expect(screen.peek(s.N)).toBe(207);
    }
  });
});
