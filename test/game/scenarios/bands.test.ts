import { describe, expect, it } from 'vitest';
import { Mulberry32 } from '../../../src/basic/rnd';
import { newGame } from '../unit/helpers';
import { arena, feed, roll, runUntilExhausted, said } from './_setup';

const KEYS = ['N', 'S', 'E', 'W'] as const;
const STEP = { N: [-1, 0], S: [1, 0], E: [0, 1], W: [0, -1] } as const;

describe('the wandering bands (1330-1370)', () => {
  it.each([1, 2, 3])('seed %i: 300 random moves keep the band invariants', async (seed) => {
    const { q, s } = await newGame(seed);
    const pick = new Mulberry32(seed * 1000 + 7);
    // a strong, well-fed party with a boat, so only the band logic decides what happens
    for (let i = 1; i <= 16; i++) s.O[i][1] = 0;
    s.O[2][1] = 1;
    s.O[15][1] = 4000;
    s.M = 200;
    s.EX = 0; // 1360 drops a band on the player only when EX > 0 (tested below)
    const occupied = (a: number, b: number) => s.D.some((d, i) => i >= 1 && d[2] === a && d[3] === b);

    let relocations = 0;
    for (let move = 0; move < 300; move++) {
      // choose a valid move: one that does not step onto a site (no city, castle or fight)
      let key: (typeof KEYS)[number] = 'N';
      for (let tries = 0; tries < 20; tries++) {
        key = KEYS[Math.floor(pick.next() * 4)];
        const a = Math.min(15, Math.max(1, s.A + STEP[key][0]));
        const b = Math.min(32, Math.max(1, s.B + STEP[key][1]));
        if (!occupied(a, b) && !(a === 15 && b === 27)) break;
      }
      const a = Math.min(15, Math.max(1, s.A + STEP[key][0]));
      const b = Math.min(32, Math.max(1, s.B + STEP[key][1]));
      if (occupied(a, b) || (a === 15 && b === 27)) continue;

      const before = s.D.slice(23, 29).map((d) => `${d[2]},${d[3]}`).join(';');
      const bc0 = s.BC;
      feed(q, [key]);
      const r = await runUntilExhausted(q, move === 0 ? 1000 : 1008);
      if (r !== 'exhausted') break; // everyone died: fine, nothing left to check
      const after = s.D.slice(23, 29).map((d) => `${d[2]},${d[3]}`).join(';');

      // band clock: BT (a band within 2 cells) freezes it, otherwise every third move relocates
      if (s.BT > 0) {
        expect(s.BC).toBe(bc0);
        expect(after).toBe(before);
      } else if (bc0 + 1 >= 3) {
        relocations++;
        expect(s.BC).toBe(0);
        expect(after).not.toBe(before);
      } else {
        expect(s.BC).toBe(bc0 + 1);
        expect(after).toBe(before);
      }

      // no band on the river row, no two sites on one cell
      for (let j = 23; j <= 28; j++) expect(s.D[j][2]).not.toBe(8);
      const seen = new Set<string>();
      for (let i = 1; i <= 28; i++) {
        const k = `${s.D[i][2]},${s.D[i][3]}`;
        expect(seen.has(k), `site ${i} shares cell ${k} (move ${move})`).toBe(false);
        seen.add(k);
      }
    }
    expect(relocations).toBeGreaterThan(20);
  });

  it('relocated bands are hidden again; their old cell is repainted as empty terrain', async () => {
    const { q, s, screen, rng } = await arena({ a: 5, b: 11, script: ['N'], sites: { 23: [3, 3] } });
    s.D[23][4] = 0;
    screen.poke(991 + 3 + 3 * 32, 80); // the visible band
    s.BC = 2; // the move makes it 3
    // 6 bands: RND(15) never 8, RND(32) distinct columns
    for (let j = 0; j < 6; j++) rng.push(roll(2 + j, 15), roll(20 + j, 32));
    await runUntilExhausted(q);
    expect(s.D[23].slice(2, 5)).toEqual([2, 20, 1]);
    expect(s.D[28].slice(2, 5)).toEqual([7, 25, 1]);
    expect(screen.peek(991 + 3 + 3 * 32)).toBe(223);
    expect(s.BC).toBe(0);
  });

  it('a row of 8 is rejected and drawn again', async () => {
    const { q, s, rng } = await arena({ a: 5, b: 11, script: ['N'] });
    s.BC = 2;
    rng.push(roll(8, 15), roll(10, 32)); // rejected: the river
    for (let j = 0; j < 6; j++) rng.push(roll(2 + j, 15), roll(20 + j, 32));
    await runUntilExhausted(q);
    expect(s.D[23][2]).toBe(2);
    for (let j = 23; j <= 28; j++) expect(s.D[j][2]).not.toBe(8);
  });

  it('a cell already held by another site is rejected and drawn again', async () => {
    const { q, s, rng } = await arena({ a: 5, b: 11, script: ['N'], sites: { 3: [4, 4] } });
    s.BC = 2;
    rng.push(roll(4, 15), roll(4, 32)); // site 3 is there
    for (let j = 0; j < 6; j++) rng.push(roll(2 + j, 15), roll(20 + j, 32));
    await runUntilExhausted(q);
    expect([s.D[23][2], s.D[23][3]]).toEqual([2, 20]);
  });

  it('1360: with experience, a band may be dropped on the player and attacks', async () => {
    const { q, s, rng, screen, io } = await arena({ a: 5, b: 11, script: ['N'] });
    s.EX = 1;
    s.BC = 2;
    for (let j = 0; j < 6; j++) rng.push(roll(2 + j, 15), roll(20 + j, 32));
    rng.push(roll(90, 100), roll(2, 6)); // > 80, then RND(6)+22 = 24
    await runUntilExhausted(q);
    expect([s.D[24][2], s.D[24][3]]).toEqual([s.A, s.B]); // row 4, col 11: a band on the player
    expect(said(screen)).toContain("YOU'VE ENCOUNTERED A BAND OF");
    expect(io.snaps.at(-1)![15].startsWith('ATTACK, RUN OR BE FRIENDLY?')).toBe(true);
  });

  it('1360 needs EX > 0: with none, no drop', async () => {
    const { q, s, rng, screen } = await arena({ a: 5, b: 11, script: ['N'] });
    s.BC = 2;
    for (let j = 0; j < 6; j++) rng.push(roll(2 + j, 15), roll(20 + j, 32));
    rng.push(roll(90, 100), roll(2, 6));
    await runUntilExhausted(q);
    expect(said(screen)).not.toContain('ENCOUNTERED');
  });
});
