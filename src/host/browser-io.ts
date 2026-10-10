// T2 owns this file. The browser Io: latch + delays (scaled by speed) + beeper + buttons.
import { SOUND_UNIT_MS } from '../contract';
import type { InputMode, Io } from '../contract';
import { Beeper } from './audio';
import { buttonsFor, hotkeyLabel, type ButtonSpec } from './buttons';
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
  /** Delay/sound speed factor, set by the host: 1 = Classic (Dragon timing), 2 = Fixed. */
  speed = 1;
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
    // iOS only unlocks audio inside a gesture: do it on the first touch, before click.
    const unlock = (): void => this.beeper.unlock();
    this.buttonsEl?.addEventListener('pointerdown', unlock, { passive: true });
    this.buttonsEl?.addEventListener('touchstart', unlock, { passive: true });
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
    const specs = buttonsFor(mode);
    const make = (spec: ButtonSpec, cls?: string, label = spec.label): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      if (cls) b.className = cls;
      b.textContent = hotkeyLabel(spec.key, label);
      b.dataset.key = spec.key;
      b.addEventListener('click', () => {
        this.beeper.unlock();
        this.latch.put(spec.key);
        this.onButton?.(spec.key);
      });
      return b;
    };
    const div = (cls: string): HTMLDivElement => {
      const d = document.createElement('div');
      d.className = cls;
      return d;
    };
    const keys = specs.map((x) => x.key);
    if (mode.kind === 'choice' && ['N', 'S', 'E', 'W'].every((k) => keys.includes(k))) {
      const dirs: Record<string, { arrow: string; word: string; cell: string }> = {
        N: { arrow: '\u2191', word: 'North', cell: 'n' },
        W: { arrow: '\u2190', word: 'West', cell: 'w' },
        S: { arrow: '\u2193', word: 'South', cell: 's' },
        E: { arrow: '\u2192', word: 'East', cell: 'e' },
      };
      const side = div('side');
      const pad = div('dpad');
      for (const spec of specs) {
        const d = dirs[spec.key];
        if (d) {
          const b = make(spec, `pad pad-${d.cell}`);
          b.textContent = `${d.arrow}\n${spec.key}`;
          b.setAttribute('aria-label', d.word);
          pad.appendChild(b);
        } else {
          side.appendChild(make(spec, 'wide'));
        }
      }
      el.className = 'buttons layout-dpad';
      el.append(side, pad);
    } else if (mode.kind === 'number') {
      const byKey = new Map(specs.map((x) => [x.key, x]));
      const pad = div('keypad');
      for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '\b', '0', '\r']) {
        const spec = byKey.get(k);
        if (spec) pad.appendChild(make(spec, 'key'));
      }
      el.className = 'buttons layout-number';
      el.appendChild(pad);
    } else {
      el.className = 'buttons layout-row';
      const row = div('row');
      for (const spec of specs) row.appendChild(make(spec, 'wide'));
      el.appendChild(row);
    }
  }
  delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms / this.speed));
  }
  sound(tone: number, dur: number): Promise<void> {
    return this.beeper.play(tone, (dur * SOUND_UNIT_MS) / this.speed);
  }
}
