// T2 owns this file. The browser Io: latch + delays (scaled by speed) + beeper + buttons.
import { SOUND_UNIT_MS } from '../contract';
import type { InputMode, Io } from '../contract';
import { Beeper } from './audio';
import { buttonsFor } from './buttons';
import { KeyLatch } from './keys';

export interface BrowserIoOptions {
  latch?: KeyLatch;
  beeper?: Beeper;
  /** Where on-screen buttons are rendered. */
  buttonsEl?: HTMLElement;
  /** Called with every key accepted from a button (for UIs that show it). */
  onButton?: (key: string) => void;
}

export class BrowserIo implements Io {
  /** 1 = Classic (Dragon timing), 4 = Snappy (default). */
  speed = 4;
  readonly latch: KeyLatch;
  readonly beeper: Beeper;
  mode: InputMode = { kind: 'none' };
  private buttonsEl?: HTMLElement;
  private onButton?: (key: string) => void;

  constructor(opts: BrowserIoOptions = {}) {
    this.latch = opts.latch ?? new KeyLatch();
    this.beeper = opts.beeper ?? new Beeper();
    this.buttonsEl = opts.buttonsEl;
    this.onButton = opts.onButton;
  }
  inkey(): string {
    return this.latch.take();
  }
  waitKey(): Promise<string> {
    return this.latch.wait();
  }
  setInput(mode: InputMode): void {
    this.mode = mode;
    const el = this.buttonsEl;
    if (!el) return;
    el.replaceChildren();
    for (const spec of buttonsFor(mode)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = spec.label;
      b.dataset.key = spec.key;
      b.addEventListener('click', () => {
        this.beeper.unlock();
        this.latch.put(spec.key);
        this.onButton?.(spec.key);
      });
      el.appendChild(b);
    }
  }
  delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms / this.speed));
  }
  sound(tone: number, dur: number): Promise<void> {
    return this.beeper.play(tone, (dur * SOUND_UNIT_MS) / this.speed);
  }
}
