// Dragon RND semantics: see docs/porting-notes.md §3.1.
import type { Rng } from '../contract';

/** Deterministic PRNG (mulberry32). */
export class Mulberry32 implements Rng {
  private state: number;
  constructor(seed: number) {
    this.state = seed >>> 0;
  }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  /** The raw 32-bit state, for saving (T7). */
  getState(): number {
    return this.state;
  }
  /** Restores a state from getState() (T7). */
  setState(n: number): void {
    this.state = n >>> 0;
  }
}

/**
 * Dragon/Color BASIC RND(x):
 *   x = 0        -> float in [0,1)
 *   x > 0        -> INT(r * INT(x)) + 1   (so 0 < x < 1 returns 1; RND(12.5) is 1..12)
 *   x < 0        -> see rndNegative(); rnd() itself still throws (test/basic pins that)
 */
export function rnd(x: number, rng: Rng): number {
  if (x === 0) return rng.next();
  if (x > 0) return Math.floor(rng.next() * Math.floor(x)) + 1;
  throw new RangeError('RND of a negative number is not supported');
}

/**
 * RND(x) for x < 0: reseeds the generator from x, then INT(r * INT(x)) + 1 as for x > 0.
 * Only reached in Classic mode (B7: RND(M+M/4), RND(M/10) ... with M <= 0). The Dragon's
 * exact reseeding is not reproduced; the program just keeps running.
 */
export function rndNegative(x: number, rng: Rng): number {
  if (!(x < 0)) return rnd(x, rng);
  if (rng instanceof Mulberry32) rng.setState(Math.floor(x) >>> 0);
  return Math.floor(rng.next() * Math.floor(x)) + 1;
}

/** Test RNG: forced floats first (push), then falls back to Mulberry32(seed). */
export class QueuedRng implements Rng {
  private readonly queue: number[] = [];
  private readonly fallback: Mulberry32;
  constructor(seed: number) {
    this.fallback = new Mulberry32(seed);
  }
  push(...floats: number[]): void {
    this.queue.push(...floats);
  }
  next(): number {
    const v = this.queue.shift();
    return v === undefined ? this.fallback.next() : v;
  }
}

/** The float that makes rnd(x) return v (v in 1..INT(x)). */
export function roll(v: number, x: number): number {
  return (v - 0.5) / Math.floor(x);
}
