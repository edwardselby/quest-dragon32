// T3 owns this file. Lines 2000, 2100, 10000-10010, 20000; the END exception.

/** Thrown by END (5900, 9500); caught by Quest.run(). */
export class GameEnd extends Error {
  constructor(public readonly outcome: 'dead' | 'won') {
    super(`game over: ${outcome}`);
    this.name = 'GameEnd';
  }
}
