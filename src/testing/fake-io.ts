// T1 owns this file. A scripted Io for tests: see docs/porting-notes.md "Test harness".
import type { InputMode, Io, Screen } from '../contract';

/** A key ('N', '\r', ' ', '5' ...) or {idle:n}: answer the next n inkey() polls with ''. */
export type ScriptItem = string | { idle: number };

/** Thrown when the script runs out, so a test can never hang on waitKey(). */
export class ScriptExhausted extends Error {
  constructor() {
    super('script exhausted');
    this.name = 'ScriptExhausted';
  }
}

export class ScriptedIo implements Io {
  /** Every delay(ms) requested, in order. */
  readonly delays: number[] = [];
  /** Every sound(tone, dur) requested, in order. */
  readonly sounds: Array<[number, number]> = [];
  /** Every setInput(mode), in order. */
  readonly inputs: InputMode[] = [];
  /** Row 15 of the screen at each waitKey(), if a screen was given. */
  readonly statusAtWait: string[] = [];

  constructor(script: ScriptItem[], screen?: Screen) {
    void script;
    void screen;
  }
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
