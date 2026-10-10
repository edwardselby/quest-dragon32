// T3 owns this file. Lines 30-80 of QUEST.bas: messages and DATA tables.
import type { InputMode } from '../contract';

// 30
export const MSG = {
  D$: 'WANT TO',
  W$: 'WHICH ITEM?',
  E$: "DON'T HAVE ANY!",
  H$: 'HOW MANY?',
  M$: "DON'T HAVE THAT MANY!",
  Y$: "YOU'RE WASTING MY TIME!",
  R$: 'THEY ATTACKED ANYWAY!',
} as const;

// 40  D$(1..9): VAL() is the screen code, MID$(...,4) the name. Index 0 is the unused element.
export const D$: readonly string[] = [
  '',
  '212CASTLE',
  '214RUIN',
  '99 CAVE',
  '94 TOWER',
  '107CITY',
  '80 PILGRIMS',
  '87 WIZARDS',
  '79 OGRES',
  '83 SOLDIERS',
];

// 50  O$(1..17)
export const O$: readonly string[] = [
  '',
  'SIEGE TOWERS',
  'SMALL BOAT',
  'GRAPPLING HOOKS',
  'OIL LAMPS',
  'AXES',
  'SHOVELS',
  'ROPE',
  'LEATHER JERKINS',
  'CHAIN MAIL',
  'PLATE ARMOR',
  'SHIELDS',
  'BROAD SWORDS',
  'LONG BOWS',
  'CROSSBOWS',
  'RATIONS',
  'LARGE KEY',
  'GOLD COINS',
];

// 60  O(I,2..4) for I=1..17: [weight, base price, combat value]; empty DATA fields read as 0.
export const O_DATA: readonly (readonly [number, number, number])[] = [
  [0, 0, 0],
  [1500, 2500, 0],
  [150, 255, 0],
  [15, 30, 0],
  [5, 20, 0],
  [10, 30, 0],
  [10, 20, 0],
  [15, 25, 0],
  [15, 40, 2],
  [25, 60, 4],
  [50, 100, 8],
  [3, 20, 2],
  [10, 50, 5],
  [11, 50, 5],
  [18, 40, 4],
  [4, 15, 0],
  [1, 5, 0],
  [0.25, 1, 0],
];

// 80  D(3..28,1): five rounds of castle, tower, cave, ruin, then the six bands.
export const D_CODES: readonly number[] = [
  212, 94, 99, 214, 212, 94, 99, 214, 212, 94, 99, 214, 212, 94, 99, 214, 212, 94, 99, 214,
  80, 80, 87, 79, 83, 83,
];

// Key sets passed to 2000 in A$, with the button labels the host shows.
export const IUNSEW = 'IUNSEW';
export const LA = 'LA';
export const LBMI = 'LBMI';
export const ARF = 'ARF';
export const FRT = 'FRT';
export const A = 'A';

export const CHOICE: Record<string, InputMode> = {
  IUNSEW: { kind: 'choice', keys: IUNSEW, labels: ['INVENTORY', 'USE', 'NORTH', 'SOUTH', 'EAST', 'WEST'] },
  LA: { kind: 'choice', keys: LA, labels: ['LEAVE', 'ATTACK'] },
  LBMI: { kind: 'choice', keys: LBMI, labels: ['LEAVE', 'BUY', 'MARKET', 'INVENTORY'] },
  ARF: { kind: 'choice', keys: ARF, labels: ['ATTACK', 'RUN', 'FRIENDLY'] },
  FRT: { kind: 'choice', keys: FRT, labels: ['FIGHT', 'RUN', 'TERMS'] },
  // 7930 "READY TO GO ON?": any key continues.
  A: { kind: 'continue', label: 'GO ON' },
};

/** 5115 SEARCH OR LEAVE?: S searches, any other key leaves. */
export const SEARCH_MODE: InputMode = { kind: 'choice', keys: 'SL', labels: ['SEARCH', 'LEAVE'] };
export const YESNO: InputMode = { kind: 'yesno' };
/** FIX(B22): Y / N / L=LIST at the drop and sell prompts when the list ran to more than one page. */
export const YESNO_LIST: InputMode = { kind: 'choice', keys: 'YNL', labels: ['YES', 'NO', 'LIST'] };
export const NUMBER: InputMode = { kind: 'number' };
