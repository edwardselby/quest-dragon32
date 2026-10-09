// T2 owns this file. InputMode -> on-screen buttons.
import type { InputMode } from '../contract';

export interface ButtonSpec {
  key: string;
  label: string;
}

export function buttonsFor(mode: InputMode): ButtonSpec[] {
  void mode;
  throw new Error('not implemented');
}
