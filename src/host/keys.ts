// T2 owns this file. Keyboard events -> a one-slot latch holding the newest unread key.
import type { InputMode } from '../contract';

/** Map a KeyboardEvent to a game key ('A'..'Z', '0'..'9', '\r', '\b', ' ') or null. Arrows map to N/S/E/W in a choice mode containing them. */
export function mapKey(ev: Pick<KeyboardEvent, 'key'>, mode: InputMode): string | null {
  void ev;
  void mode;
  throw new Error('not implemented');
}

export class KeyLatch {
  /** Store a key; the newest wins. */
  put(key: string): void {
    void key;
    throw new Error('not implemented');
  }
  /** Take the key out ('' if none). */
  take(): string {
    throw new Error('not implemented');
  }
  /** Resolve when a key is available (takes it). */
  wait(): Promise<string> {
    throw new Error('not implemented');
  }
}
