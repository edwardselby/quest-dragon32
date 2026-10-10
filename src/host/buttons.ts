// T2 owns this file. InputMode -> on-screen buttons.
import type { InputMode } from '../contract';

export interface ButtonSpec {
  key: string;
  label: string;
}

export function buttonsFor(mode: InputMode): ButtonSpec[] {
  switch (mode.kind) {
    case 'choice':
      return [...mode.keys].map((key, i) => ({ key, label: mode.labels[i] ?? key }));
    case 'yesno':
      return [
        { key: 'Y', label: 'YES' },
        { key: 'N', label: 'NO' },
      ];
    case 'continue': {
      const out: ButtonSpec[] = [{ key: '\r', label: mode.label }];
      if (mode.alt) out.push({ key: mode.alt.key, label: mode.alt.label });
      return out;
    }
    case 'number':
      return [
        ...[...'0123456789'].map((d) => ({ key: d, label: d })),
        { key: '\b', label: '⌫' },
        { key: '\r', label: 'ENTER' },
      ];
    case 'stop':
      return [{ key: ' ', label: 'STOP' }];
    case 'none':
      return [];
  }
}

/** Keycap legend: the big legend on the cap and the small secondary text beneath it. */
export interface Legend {
  legend: string;
  sub?: string;
}

const ARROWS: Record<string, { arrow: string; word: string }> = {
  N: { arrow: '\u2191', word: 'NORTH' },
  W: { arrow: '\u2190', word: 'WEST' },
  S: { arrow: '\u2193', word: 'SOUTH' },
  E: { arrow: '\u2192', word: 'EAST' },
};

/** The two-level legend for a button. `dpad` marks the N/S/E/W keys of the direction pad. */
export function legendFor(spec: ButtonSpec, dpad = false): Legend {
  const { key, label } = spec;
  if (dpad && ARROWS[key]) return { legend: ARROWS[key].arrow, sub: `${key} ${ARROWS[key].word}` };
  if (key === '\r') return label === 'ENTER' || label === 'CONTINUE' ? { legend: 'ENTER' } : { legend: 'ENTER', sub: label };
  if (key === '\b') return { legend: '\u232B', sub: 'BACK' };
  if (key === ' ') return { legend: 'SPACE', sub: label };
  if (/^[A-Z0-9]$/.test(key)) {
    if (label === key) return { legend: key };
    if (/^[A-Z]$/.test(key) && label.toUpperCase().startsWith(key)) return { legend: key, sub: label };
  }
  return { legend: label };
}

/** No longer used by the renderer (keycaps use legendFor); kept with its tests. Shows the keyboard shortcut in the label: key 'F' + 'FIGHT' -> '[F]IGHT'; 'ENTER' and the like unchanged. */
export function hotkeyLabel(key: string, label: string): string {
  if (!/^[A-Z0-9]$/.test(key)) return label;
  if (label === key) return label;
  if (label.toUpperCase().startsWith(key)) return `[${label[0]}]${label.slice(1)}`;
  return `${label} [${key}]`;
}
