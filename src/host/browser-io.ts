// T2 owns this file. The browser Io: latch + delays (scaled by speed) + beeper + buttons.
import type { InputMode, Io } from '../contract';

export class BrowserIo implements Io {
  /** 1 = Classic (Dragon timing), 4 = Snappy (default). */
  speed = 4;
  inkey(): string {
    throw new Error('not implemented');
  }
  waitKey(): Promise<string> {
    throw new Error('not implemented');
  }
  setInput(mode: InputMode): void {
    void mode;
    throw new Error('not implemented');
  }
  delay(ms: number): Promise<void> {
    void ms;
    throw new Error('not implemented');
  }
  sound(tone: number, dur: number): Promise<void> {
    void tone;
    void dur;
    throw new Error('not implemented');
  }
}
