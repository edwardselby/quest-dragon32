// T3 owns this file. The port of QUEST.bas. See docs/porting-notes.md.
import type { GameEnv, GameResult } from '../contract';

export class Quest {
  constructor(public readonly env: GameEnv) {}
  /** Lines 10-15 and 13000-14200. */
  async title(): Promise<void> {
    throw new Error('not implemented');
  }
  /** Lines 20-120: new game. */
  async init(): Promise<void> {
    throw new Error('not implemented');
  }
  /** Lines 9000-9120. */
  drawMap(): void {
    throw new Error('not implemented');
  }
  /** The main GOTO state machine from label pc (default 1000). */
  async loop(pc = 1000): Promise<GameResult> {
    void pc;
    throw new Error('not implemented');
  }
  /** title + init + loop; catches GameEnd. */
  async run(): Promise<GameResult> {
    throw new Error('not implemented');
  }
}
