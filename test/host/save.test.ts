import { describe, expect, it } from 'vitest';
import { newState } from '../../src/game/state';
import { parse, SAVE_KEY, serialize } from '../../src/host/save';

function sample() {
  const state = newState();
  state.M = 10;
  state.A = 5;
  state.B = 7;
  state.B$ = 'WILDERNESS';
  state.O[15][1] = 120;
  state.D[3][2] = 9;
  const mem = Array.from({ length: 512 }, (_, i) => i % 256);
  return { seed: 7, rng: 123456789, savedAt: 1760000000000, state, mem };
}

/** Serialize the sample, let `mutate` break the parsed JSON, and parse the result. */
function broken(mutate: (d: Record<string, any>) => void) {
  const d = JSON.parse(serialize(sample())) as Record<string, any>;
  mutate(d);
  return parse(JSON.stringify(d));
}

describe('save format', () => {
  it('uses the quest.save key', () => {
    expect(SAVE_KEY).toBe('quest.save');
  });
  it('round trips through serialize and parse', () => {
    const d = sample();
    const p = parse(serialize(d));
    expect(p).toEqual({ v: 1, ...d });
  });
  it('parse(null) and garbage give null', () => {
    expect(parse(null)).toBeNull();
    expect(parse('')).toBeNull();
    expect(parse('{not json')).toBeNull();
    expect(parse('null')).toBeNull();
    expect(parse('[]')).toBeNull();
    expect(parse('42')).toBeNull();
  });
  it('wrong version gives null', () => {
    expect(broken((d) => (d.v = 2))).toBeNull();
    expect(broken((d) => delete d.v)).toBeNull();
  });
  it('a screen of 511 or a bad code gives null', () => {
    expect(broken((d) => d.mem.pop())).toBeNull();
    expect(broken((d) => (d.mem[3] = 256))).toBeNull();
    expect(broken((d) => (d.mem[3] = 1.5))).toBeNull();
    expect(broken((d) => (d.mem[3] = '1'))).toBeNull();
  });
  it('a non-finite number gives null', () => {
    // JSON.stringify turns Infinity/NaN into null; a hand-edited 1e999 parses as Infinity.
    expect(parse(serialize(sample()).replace('"seed":7', '"seed":1e999'))).toBeNull();
    expect(broken((d) => (d.rng = null))).toBeNull();
    expect(broken((d) => (d.state.M = null))).toBeNull();
    expect(parse(serialize(sample()).replace('"M":10', '"M":1e999'))).toBeNull();
    expect(broken((d) => (d.state.O[1][1] = null))).toBeNull();
  });
  it('an extra or missing state key gives null', () => {
    expect(broken((d) => (d.state.ZQ = 0))).toBeNull();
    expect(broken((d) => delete d.state.TW)).toBeNull();
  });
  it('a scalar of the wrong type gives null', () => {
    expect(broken((d) => (d.state.M = '10'))).toBeNull();
    expect(broken((d) => (d.state.B$ = 0))).toBeNull();
  });
  it('a wrong D or O shape gives null', () => {
    expect(broken((d) => d.state.D.pop())).toBeNull();
    expect(broken((d) => d.state.D[4].pop())).toBeNull();
    expect(broken((d) => (d.state.D = 0))).toBeNull();
    expect(broken((d) => d.state.O[17].push(0))).toBeNull();
  });
});
