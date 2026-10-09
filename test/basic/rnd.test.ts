import { describe, expect, it } from 'vitest';
import { Mulberry32, QueuedRng, rnd, roll } from '../../src/basic/rnd';

describe('Mulberry32', () => {
  it('is deterministic and in [0,1)', () => {
    const a = new Mulberry32(1);
    const b = new Mulberry32(1);
    for (let i = 0; i < 100; i++) {
      const v = a.next();
      expect(v).toBe(b.next());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(new Mulberry32(2).next()).not.toBe(new Mulberry32(1).next());
  });
});

describe('rnd', () => {
  it('RND(0) is a float in [0,1)', () => {
    const r = new Mulberry32(1);
    for (let i = 0; i < 1000; i++) {
      const v = rnd(0, r);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it.each([
    [0.5, 1],
    [2.9, 2],
    [12.5, 12],
    [100, 100],
  ])('RND(%s) is in 1..%s and covers it', (x, max) => {
    const r = new Mulberry32(1);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const v = rnd(x, r);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(max);
      seen.add(v);
    }
    if (max <= 12) expect(seen.size).toBe(max);
    else expect(seen.size).toBeGreaterThan(60);
  });
  it('throws for negative', () => {
    expect(() => rnd(-1, new Mulberry32(1))).toThrow();
  });
});

describe('QueuedRng / roll', () => {
  it('round-trips', () => {
    const q = new QueuedRng(5);
    const cases: Array<[number, number]> = [[1, 1], [3, 10], [10, 10], [1, 100], [100, 100], [12, 12.5], [2, 2.9]];
    q.push(...cases.map(([v, x]) => roll(v, x)));
    for (const [v, x] of cases) expect(rnd(x, q)).toBe(v);
  });
  it('falls back to Mulberry32 after the queue', () => {
    const q = new QueuedRng(9);
    q.push(0.25);
    const m = new Mulberry32(9);
    expect(q.next()).toBe(0.25);
    expect(q.next()).toBe(m.next());
    expect(q.next()).toBe(m.next());
  });
  it('roll formula', () => {
    expect(roll(4, 10)).toBeCloseTo(0.35);
  });
});
