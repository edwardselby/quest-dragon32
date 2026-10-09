import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { A, ARF, CHOICE, D$, D_CODES, FRT, IUNSEW, LA, LBMI, MSG, O$, O_DATA } from '../../../src/game/data';
import { val } from '../../../src/basic/num';

const listing = readFileSync('DragonData/source/QUEST.bas', 'latin1').split(/\r?\n/);
const dataLine = (n: number) => listing.find((l) => l.startsWith(`${n} DATA`))!.slice(`${n} DATA`.length).split(',');

describe('DATA tables (lines 40-80)', () => {
  it('D$() matches line 40', () => {
    expect(D$.slice(1)).toEqual(dataLine(40));
    expect(val(D$[3])).toBe(99);
    expect(D$[3].slice(3)).toBe('CAVE');
    expect(val(D$[5])).toBe(107);
    expect(D$[9].slice(3)).toBe('SOLDIERS');
  });
  it('O$() matches line 50', () => {
    expect(O$.slice(1)).toEqual(dataLine(50));
    expect(O$[2]).toBe('SMALL BOAT');
    expect(O$[17]).toBe('GOLD COINS');
  });
  it('O(I,2..4) triples match line 60, empty fields 0', () => {
    const flat = dataLine(60).map((f) => (f === '' ? 0 : Number(f)));
    expect(flat).toHaveLength(51);
    expect(O_DATA.slice(1).flat()).toEqual(flat);
    expect(O_DATA[1]).toEqual([1500, 2500, 0]);
    expect(O_DATA[10]).toEqual([50, 100, 8]);
    expect(O_DATA[14]).toEqual([18, 40, 4]);
    expect(O_DATA[17]).toEqual([0.25, 1, 0]);
    expect(O_DATA[0]).toEqual([0, 0, 0]);
  });
  it('D(3..28,1) match line 80: 26 codes', () => {
    expect(D_CODES).toHaveLength(26);
    expect(D_CODES).toEqual(dataLine(80).map(Number));
    expect(D_CODES.slice(0, 4)).toEqual([212, 94, 99, 214]);
    expect(D_CODES.slice(20)).toEqual([80, 80, 87, 79, 83, 83]);
  });
  it('messages match line 30', () => {
    const l30 = listing.find((l) => l.startsWith('30 '))!;
    for (const [k, v] of Object.entries(MSG)) expect(l30, k).toContain(`${k}="${v}`);
  });
  it('key sets', () => {
    expect([IUNSEW, LA, LBMI, ARF, FRT, A]).toEqual(['IUNSEW', 'LA', 'LBMI', 'ARF', 'FRT', 'A']);
    for (const k of [IUNSEW, LA, LBMI, ARF, FRT]) {
      const m = CHOICE[k];
      expect(m.kind).toBe('choice');
      if (m.kind === 'choice') expect(m.labels).toHaveLength(k.length);
    }
  });
});
