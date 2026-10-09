// T2 owns this file. SOUND tone,dur via WebAudio.

/** Dragon SOUND tone (1..255) -> Hz. Fit: tone 89 ~ 262 Hz (middle C), 176 ~ 523 Hz. */
export function toneToHz(tone: number): number {
  void tone;
  throw new Error('not implemented');
}

export class Beeper {
  /** Must be called from a user gesture to unlock audio. */
  unlock(): void {
    throw new Error('not implemented');
  }
  muted = false;
  play(tone: number, ms: number): Promise<void> {
    void tone;
    void ms;
    throw new Error('not implemented');
  }
}
