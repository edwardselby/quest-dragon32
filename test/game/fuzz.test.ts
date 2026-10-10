// Random-key fuzz: 100 seeded games, 500 random keys each, played in Fixed mode and again
// in Classic mode. Whatever the keys do, the game must end only by running out of script or
// by a GameResult (in Classic, an emulated BASIC error is one), and the state must stay sane.
import { describe, expect, it } from 'vitest';
import type { GameResult } from '../../src/contract';
import { Mulberry32 } from '../../src/basic/rnd';
import { VdgScreen } from '../../src/basic/screen';
import { ScriptedIo, ScriptExhausted, type ScriptItem } from '../../src/testing/fake-io';
import { Quest } from '../../src/game/quest';

// '-' and '.' cannot come from the browser keyboard; they exercise Classic 2130 (B8).
const ALPHABET = [...'IUNSEW', ...'YNLBMARFTS', ...'0123456789', '-', '.', '\r', ' ', '\b'];
const SEEDS = 100;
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

type Mode = 'fixed' | 'classic';
type Tally = { exhausted: number; dead: number; won: number; error: number };

/** Plays every seed in one mode; returns the tally and the distinct BASIC errors seen. */
async function fuzz(mode: Mode): Promise<{ results: Tally; errors: Set<string> }> {
  const results: Tally = { exhausted: 0, dead: 0, won: 0, error: 0 };
  const errors = new Set<string>();
  for (let seed = 1; seed <= SEEDS; seed++) {
    const where = `${mode} seed ${seed}`;
    const screen = new CheckedScreen();
    const io = new ScriptedIo(randomScript(seed), screen);
    const q = new Quest({ screen, io, rng: new Mulberry32(seed) });
    q.fixed = mode === 'fixed';
    let result: GameResult | 'exhausted';
    try {
      result = await q.run();
    } catch (e) {
      if (!(e instanceof ScriptExhausted)) throw new Error(`${where}: ${(e as Error).stack ?? e}`);
      result = 'exhausted';
    }
    if (result === 'exhausted') results.exhausted++;
    else results[result.outcome]++;
    if (result !== 'exhausted' && result.outcome === 'error') {
      expect(result.error, `${where}: error detail`).toBeDefined();
      errors.add(`${result.error!.code} ${result.error!.line}`);
      expect(mode, `${where}: a BASIC error in Fixed mode`).toBe('classic');
    }

    const s = q.state;
    if (mode === 'fixed') {
      // Classic keeps the listing's quirks: negative items, B outside 1..32 (B5), ...
      expect(s.A, `${where}: A`).toBeGreaterThanOrEqual(1);
      expect(s.A, `${where}: A`).toBeLessThanOrEqual(15);
      expect(s.B, `${where}: B`).toBeGreaterThanOrEqual(1);
      expect(s.B, `${where}: B`).toBeLessThanOrEqual(32);
      for (let i = 1; i <= 17; i++) expect(s.O[i][1], `${where}: O[${i}][1]`).toBeGreaterThanOrEqual(0);
      expect(Number.isInteger(s.M), `${where}: M=${s.M}`).toBe(true);
    }
    const bad: string[] = [];
    nonFinite(s, 'state', bad);
    expect(bad, `${where}: non-finite values`).toEqual([]);
    expect(screen.badPokes, `${where}: bad pokes`).toEqual([]);
    expect(screen.pokes).toBeGreaterThan(0);
    for (const byte of screen.mem) expect(byte).toBeLessThanOrEqual(255);
  }
  return { results, errors };
}

describe(`fuzz: ${SEEDS} seeds x ${KEYS} random keys, in each mode`, () => {
  it('Fixed: never crashes and never corrupts the state', async () => {
    const { results } = await fuzz('fixed');
    console.log(`fuzz fixed: ${JSON.stringify(results)}`);
    // the fuzz is only worth anything if it plays: most games reach the end of their script
    expect(results.error).toBe(0);
    expect(results.exhausted + results.dead + results.won).toBe(SEEDS);
  });
  it('Classic: ends only by running out of keys or with a GameResult (errors included)', async () => {
    const { results, errors } = await fuzz('classic');
    console.log(`fuzz classic: ${JSON.stringify(results)} errors: ${[...errors].sort().join(', ') || 'none'}`);
    expect(results.exhausted + results.dead + results.won + results.error).toBe(SEEDS);
  });
});
