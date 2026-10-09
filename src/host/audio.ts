// T2 owns this file. SOUND tone,dur via WebAudio.

/** Dragon SOUND tone (1..255) -> Hz. Fit: tone 89 ~ 262 Hz (middle C), 176 ~ 523 Hz. */
export function toneToHz(tone: number): number {
  const t = Math.min(255, Math.max(1, tone));
  return 45670 / (263.3 - t);
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export class Beeper {
  private ctx: AudioContext | null = null;
  muted = false;

  /** Must be called from a user gesture to unlock audio. */
  unlock(): void {
    try {
      if (!this.ctx) {
        const Ctor =
          globalThis.AudioContext ??
          (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
      }
      // iOS may also report 'interrupted' after a call or lock; resume covers both.
      if ((this.ctx.state as string) !== 'running') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  /** Plays a soft square wave; resolves after ms whether or not it is audible. */
  play(tone: number, ms: number): Promise<void> {
    const ctx = this.ctx;
    if (!this.muted && ctx && ctx.state === 'running' && ms > 0) {
      const now = ctx.currentTime;
      const end = now + ms / 1000;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = toneToHz(tone);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.004);
      gain.gain.setValueAtTime(0.08, Math.max(now + 0.004, end - 0.004));
      gain.gain.linearRampToValueAtTime(0.0001, end);
      osc.connect(lp).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(end + 0.01);
    }
    return sleep(ms);
  }
}
