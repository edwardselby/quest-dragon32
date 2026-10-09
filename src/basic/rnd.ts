// T1 owns this file. Dragon RND semantics: see docs/porting-notes.md §3.1.
import type { Rng } from '../contract';

/** Deterministic PRNG (mulberry32). */
export class Mulberry32 implements Rng {
  constructor(seed: number) {
    void seed;
  }
  next(): number {
    throw new Error('not implemented');
  }
}

/**
 * Dragon/Color BASIC RND(x):
 *   x = 0        -> float in [0,1)
 *   x > 0        -> INT(r * INT(x)) + 1   (so 0 < x < 1 returns 1; RND(12.5) is 1..12)
 *   x < 0        -> not used by Quest; throw
 */
export function rnd(x: number, rng: Rng): number {
  void x;
  void rng;
  throw new Error('not implemented');
}

/** Test RNG: forced floats first (push), then falls back to Mulberry32(seed). */
export class QueuedRng implements Rng {
  constructor(seed: number) {
    void seed;
  }
  push(...floats: number[]): void {
    void floats;
    throw new Error('not implemented');
  }
  next(): number {
    throw new Error('not implemented');
  }
}

/** The float that makes rnd(x) return v (v in 1..INT(x)). */
export function roll(v: number, x: number): number {
  void v;
  void x;
  throw new Error('not implemented');
}
