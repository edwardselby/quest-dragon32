// T2 owns this file. Keyboard events -> a one-slot latch holding the newest unread key.
import type { InputMode } from '../contract';

const ARROWS: Record<string, string> = { ArrowUp: 'N', ArrowDown: 'S', ArrowRight: 'E', ArrowLeft: 'W' };

/** Map a KeyboardEvent to a game key ('A'..'Z', '0'..'9', '-', '.', '\r', '\b', ' ') or null. Arrows map to N/S/E/W in a choice mode containing them. */
export function mapKey(ev: Pick<KeyboardEvent, 'key'>, mode: InputMode): string | null {
  const k = ev.key;
  if (k === 'Enter') return '\r';
  if (k === 'Backspace') return '\b';
  if (k === ' ' || k === 'Spacebar') return ' ';
  if (k.length === 1) {
    const u = k.toUpperCase();
    if (/^[A-Z0-9.-]$/.test(u)) return u; // '-' and '.' only matter to Classic number entry
    return null;
  }
  const dir = ARROWS[k];
  if (dir && mode.kind === 'choice' && mode.keys.includes(dir)) return dir;
  return null;
}

export class KeyLatch {
  private key = '';
  private waiters: Array<(k: string) => void> = [];

  /** Store a key; the newest wins. */
  put(key: string): void {
    if (this.waiters.length > 0) {
      const ws = this.waiters;
      this.waiters = [];
      for (const w of ws) w(key);
      return;
    }
    this.key = key;
  }
  /** Take the key out ('' if none). */
  take(): string {
    const k = this.key;
    this.key = '';
    return k;
  }
  /** Resolve when a key is available (takes it). */
  wait(): Promise<string> {
    if (this.key !== '') return Promise.resolve(this.take());
    return new Promise((resolve) => this.waiters.push(resolve));
  }
}
