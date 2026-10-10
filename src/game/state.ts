// T3 owns this file. Every global of QUEST.bas, by its BASIC name (CLEAR32 zeroes them).
import type { GameEnv } from '../contract';

export interface GameState {
  // party
  M: number; // men
  MC: number; // turns since market restock
  EG: number; // elapsed turns
  EX: number; // experience
  F: number; // food clock
  TW: number; // carried weight (battle total at 7490)
  WV: number; // weapon value
  SP: number; // speed
  ST: number; // strength
  CH: number; // charisma
  // position and map
  A: number; // row 1..15
  B: number; // col 1..32
  N: number; // screen address of the player
  C: number; // 991
  L: number; // 32
  PL: number; // 480
  S1: number; // code under the player
  BQ: number; // 223
  SL: number; // swamp origin
  // locations
  Z: number; // location type 1..9
  AL: number; // D() index of the current site
  BT: number; // band nearby
  BC: number; // band move counter
  DF: number; // men in danger
  SWF: number;
  MF: number;
  // battle
  SU: number;
  FA: number;
  BM: number;
  BI: number;
  BW: number;
  IW: number;
  BX: number;
  SB: number;
  BS: number;
  SF: number;
  // market
  V: number;
  HB: number;
  HC: number;
  OC: number;
  OL: number;
  ZL: number;
  VF: number;
  // general
  Q: number;
  F1: number;
  WT: number;
  P: number;
  QT: number;
  I: number;
  J: number;
  K: number;
  X: number;
  Y: number;
  ZZ: number;
  // strings
  A$: string;
  B$: string;
  D$: string; // the scalar "WANT TO" (the D$() table is in data.ts)
  W$: string;
  E$: string;
  H$: string;
  M$: string;
  Y$: string;
  R$: string;
  /** O(17,6): 1 qty, 2 weight, 3 base price, 4 value, 5 market stock, 6 market price. Row 0 exists. */
  O: number[][];
  /** D(28,4): 1 code, 2 row, 3 col, 4 flag (1 hidden, 0 seen, -1 looted). Row 0 exists. */
  D: number[][];
}

export function newState(): GameState {
  return {
    M: 0, MC: 0, EG: 0, EX: 0, F: 0, TW: 0, WV: 0, SP: 0, ST: 0, CH: 0,
    A: 0, B: 0, N: 0, C: 0, L: 0, PL: 0, S1: 0, BQ: 0, SL: 0,
    Z: 0, AL: 0, BT: 0, BC: 0, DF: 0, SWF: 0, MF: 0,
    SU: 0, FA: 0, BM: 0, BI: 0, BW: 0, IW: 0, BX: 0, SB: 0, BS: 0, SF: 0,
    V: 0, HB: 0, HC: 0, OC: 0, OL: 0, ZL: 0, VF: 0,
    Q: 0, F1: 0, WT: 0, P: 0, QT: 0, I: 0, J: 0, K: 0, X: 0, Y: 0, ZZ: 0,
    A$: '', B$: '', D$: '', W$: '', E$: '', H$: '', M$: '', Y$: '', R$: '',
    O: Array.from({ length: 18 }, () => new Array<number>(7).fill(0)),
    D: Array.from({ length: 29 }, () => new Array<number>(5).fill(0)),
  };
}

/** What every routine works on: the state and the machine. */
export interface G {
  s: GameState;
  env: GameEnv;
  /** Fixed (true) applies every FIX(Bn); Classic (false) is the listing. Read at each fix site. */
  fixed: boolean;
}
