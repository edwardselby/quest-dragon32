// T2 owns this file. The browser Io: latch + delays (scaled by speed) + beeper + buttons.
import { SOUND_UNIT_MS } from '../contract';
import type { InputMode, Io } from '../contract';
import { Beeper } from './audio';
import { buttonsFor, legendFor, type ButtonSpec } from './buttons';
import { KeyLatch } from './keys';

export interface BrowserIoOptions {
  latch?: KeyLatch;
  beeper?: Beeper;
  /** Where on-screen buttons are rendered. */
  buttonsEl?: HTMLElement;
  /** Called with every key accepted from a button (for UIs that show it). */
  onButton?: (key: string) => void;
}

/** Adds/removes the `.down` class while a pointer holds the key (the keycap pressed look). */
export function trackDown(b: HTMLElement): void {
  const on = (): void => b.classList.add('down');
  const off = (): void => b.classList.remove('down');
  b.addEventListener('pointerdown', on);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, off);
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
    const make = (spec: ButtonSpec, cls?: string, dpad = false): HTMLButtonElement => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = cls ? `cap ${cls}` : 'cap';
      const { legend, sub } = legendFor(spec, dpad);
      const l = document.createElement('span');
      l.className = legend.length > 1 && legend !== '\u232B' ? 'legend word' : 'legend';
      l.textContent = legend;
      b.appendChild(l);
      if (sub) {
        const t = document.createElement('span');
        t.className = 'sub';
        t.textContent = sub;
        b.appendChild(t);
      }
      b.setAttribute('aria-label', spec.key === '\b' ? 'BACKSPACE' : spec.label);
      b.dataset.key = spec.key;
      trackDown(b);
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
      const dirs: Record<string, { word: string; cell: string }> = {
        N: { word: 'North', cell: 'n' },
        W: { word: 'West', cell: 'w' },
        S: { word: 'South', cell: 's' },
        E: { word: 'East', cell: 'e' },
      };
      const actions = div('actions');
      const pad = div('dpad');
      for (const spec of specs) {
        const d = dirs[spec.key];
        if (d) {
          const b = make(spec, `pad pad-${d.cell}`, true);
          b.setAttribute('aria-label', d.word);
          pad.appendChild(b);
        } else {
          actions.appendChild(make(spec, 'wide'));
        }
      }
      el.className = 'buttons layout-dpad';
      el.append(actions, pad);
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
  /** Wall clock: the speed factor does not apply (the luck loop's pace is gameplay). */
  tick(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
