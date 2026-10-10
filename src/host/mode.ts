// The Classic / Fixed toggle: which rules the game plays by, and the timing that goes with it.

/** 'classic': the 1981 listing, bugs and all, at 1x. 'fixed': every FIX(Bn), at 2x. */
export type Mode = 'classic' | 'fixed';

/** localStorage key for the toggle. */
export const MODE_KEY = 'quest.mode';

/** A stored value as a Mode; anything unknown (or nothing) is the default, 'fixed'. */
export function parseMode(v: string | null | undefined): Mode {
  return v === 'classic' ? 'classic' : 'fixed';
}

/** BrowserIo.speed for the mode. */
export function speedFor(mode: Mode): number {
  return mode === 'classic' ? 1 : 2;
}

/** The toolbar button's text. */
export function modeLabel(mode: Mode): string {
  return mode === 'classic' ? 'Classic' : 'Fixed';
}
