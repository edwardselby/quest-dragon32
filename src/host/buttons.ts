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
