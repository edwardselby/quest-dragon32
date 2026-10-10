// Random-key fuzz: 200 seeded games, 500 random keys each. Whatever the keys do, the game
// must end only by running out of script or by a GameResult, and the state must stay sane.
import { describe, expect, it } from 'vitest';
import type { GameResult } from '../../src/contract';
import { Mulberry32 } from '../../src/basic/rnd';
import { VdgScreen } from '../../src/basic/screen';
import { ScriptedIo, ScriptExhausted, type ScriptItem } from '../../src/testing/fake-io';
import { Quest } from '../../src/game/quest';

const ALPHABET = [...'IUNSEW', ...'YNLBMARFTS', ...'0123456789', '\r', ' ', '\b'];
const SEEDS = 200;
const KEYS = 500;

/** A screen that counts every poke and flags any code that is not a byte. */
class CheckedScreen extends VdgScreen {
  pokes = 0;
  badPokes: string[] = [];
  override poke(addr: number, code: number): void {
    this.pokes++;
    if (!Number.isInteger(addr) || !Number.isInteger(code) || code < 0 || code > 255) this.badPokes.push(`${addr}:${code}`);
    super.poke(addr, code);
  }
}

function randomScript(seed: number): ScriptItem[] {
  const rng = new Mulberry32(seed + 1_000_003);
  const script: ScriptItem[] = [];
  for (let i = 0; i < KEYS; i++) {
    const k = Math.floor(rng.next() * (ALPHABET.length + 1));
    script.push(k === ALPHABET.length ? { idle: 1 } : ALPHABET[k]);
  }
  return script;
}

/** Paths of every NaN / non-finite number in a value. */
function nonFinite(v: unknown, path: string, out: string[]): void {
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) out.push(`${path}=${v}`);
  } else if (Array.isArray(v)) {
    v.forEach((x, i) => nonFinite(x, `${path}[${i}]`, out));
  } else if (v !== null && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) nonFinite(x, `${path}.${k}`, out);
  }
}

describe(`fuzz: ${SEEDS} seeds x ${KEYS} random keys`, () => {
  it('never crashes and never corrupts the state', async () => {
    const results = { exhausted: 0, dead: 0, won: 0, error: 0 };
    for (let seed = 1; seed <= SEEDS; seed++) {
      const screen = new CheckedScreen();
      const io = new ScriptedIo(randomScript(seed), screen);
      const q = new Quest({ screen, io, rng: new Mulberry32(seed) });
      let result: GameResult | 'exhausted';
      try {
        result = await q.run();
      } catch (e) {
        if (!(e instanceof ScriptExhausted)) throw new Error(`seed ${seed}: ${(e as Error).stack ?? e}`);
        result = 'exhausted';
      }
      if (result === 'exhausted') results.exhausted++;
      else results[result.outcome]++;

      const s = q.state;
      const where = `seed ${seed}`;
      expect(s.A, `${where}: A`).toBeGreaterThanOrEqual(1);
      expect(s.A, `${where}: A`).toBeLessThanOrEqual(15);
      expect(s.B, `${where}: B`).toBeGreaterThanOrEqual(1);
      expect(s.B, `${where}: B`).toBeLessThanOrEqual(32);
      for (let i = 1; i <= 17; i++) expect(s.O[i][1], `${where}: O[${i}][1]`).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(s.M), `${where}: M=${s.M}`).toBe(true);
      const bad: string[] = [];
      nonFinite(s, 'state', bad);
      expect(bad, `${where}: non-finite values`).toEqual([]);
      expect(screen.badPokes, `${where}: bad pokes`).toEqual([]);
      expect(screen.pokes).toBeGreaterThan(0);
      for (const byte of screen.mem) expect(byte).toBeLessThanOrEqual(255);
    }
    // the fuzz is only worth anything if it plays: most games reach the end of their script
    expect(results.exhausted + results.dead + results.won).toBe(SEEDS);
  });
});
