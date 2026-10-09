// T7: the autosave format. Pure: no DOM, no storage; main.ts does the localStorage part.
import { newState, type GameState } from '../game/state';

export interface SaveData {
  v: 1;
  seed: number;
  rng: number;
  savedAt: number;
  state: GameState;
  /** 512 screen codes, 0..255. */
  mem: number[];
}

export const SAVE_KEY = 'quest.save';

export function serialize(d: Omit<SaveData, 'v'>): string {
  const out: SaveData = { v: 1, seed: d.seed, rng: d.rng, savedAt: d.savedAt, state: d.state, mem: d.mem };
  return JSON.stringify(out);
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function sameGrid(x: unknown, ref: number[][]): boolean {
  if (!Array.isArray(x) || x.length !== ref.length) return false;
  return ref.every((row, i) => {
    const r: unknown = x[i];
    return Array.isArray(r) && r.length === row.length && r.every(isNum);
  });
}

function validState(x: unknown): x is GameState {
  if (!isObj(x)) return false;
  const ref = newState() as unknown as Record<string, unknown>;
  const keys = Object.keys(ref);
  const own = Object.keys(x);
  if (own.length !== keys.length) return false;
  for (const k of keys) {
    if (!Object.prototype.hasOwnProperty.call(x, k)) return false;
    const want = ref[k];
    const got = x[k];
    if (Array.isArray(want)) {
      if (!sameGrid(got, want as number[][])) return false;
    } else if (typeof want === 'number') {
      if (!isNum(got)) return false;
    } else if (typeof want === 'string') {
      if (typeof got !== 'string') return false;
    } else return false;
  }
  return true;
}

/** A SaveData from stored text, or null if it is missing or invalid in any way. Never throws. */
export function parse(text: string | null): SaveData | null {
  if (text === null) return null;
  let d: unknown;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(d)) return null;
  if (d.v !== 1) return null;
  if (!isNum(d.seed) || !isNum(d.rng) || !isNum(d.savedAt)) return null;
  const mem = d.mem;
  if (!Array.isArray(mem) || mem.length !== 512) return null;
  if (!mem.every((c) => Number.isInteger(c) && (c as number) >= 0 && (c as number) <= 255)) return null;
  if (!validState(d.state)) return null;
  return { v: 1, seed: d.seed, rng: d.rng, savedAt: d.savedAt, state: d.state, mem: mem as number[] };
}
