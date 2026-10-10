// A scripted Io for tests: see docs/porting-notes.md "Test harness".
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
  /** Every tick(ms) requested, in order. */
  readonly ticks: number[] = [];
  /** Every setInput(mode), in order. */
  readonly inputs: InputMode[] = [];
  /** Row 15 of the screen at each waitKey(), if a screen was given. */
  readonly statusAtWait: string[] = [];

  private readonly script: ScriptItem[];
  private readonly screen?: Screen;

  constructor(script: ScriptItem[], screen?: Screen) {
    this.script = script.map((s) => (typeof s === 'string' ? s : { idle: s.idle }));
    this.screen = screen;
  }
  inkey(): string {
    const head = this.script[0];
    if (head === undefined) throw new ScriptExhausted();
    if (typeof head === 'string') {
      this.script.shift();
      return head;
    }
    if (head.idle > 0) {
      head.idle--;
      if (head.idle === 0) this.script.shift();
      return '';
    }
    this.script.shift();
    return this.inkey();
  }
  async waitKey(): Promise<string> {
    while (this.script.length > 0 && typeof this.script[0] !== 'string') this.script.shift();
    const key = this.script.shift();
    if (key === undefined || typeof key !== 'string') throw new ScriptExhausted();
    if (this.screen) this.statusAtWait.push(this.screen.rowText(15));
    return key;
  }
  setInput(mode: InputMode): void {
    this.inputs.push(mode);
  }
  delay(ms: number): Promise<void> {
    this.delays.push(ms);
    return Promise.resolve();
  }
  sound(tone: number, dur: number): Promise<void> {
    this.sounds.push([tone, dur]);
    return Promise.resolve();
  }
  tick(ms: number): Promise<void> {
    this.ticks.push(ms);
    return Promise.resolve();
  }
}
