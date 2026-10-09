import { describe, expect, it } from 'vitest';
import { bool, digits, int, printNum, str$, val } from '../../src/basic/num';

describe('printNum', () => {
  it.each([
    [0, ' 0 '],
    [12, ' 12 '],
    [-3, '-3 '],
    [0.25, ' .25 '],
    [37.5, ' 37.5 '],
    [123456789, ' 123456789 '],
    [1e9, ' 1E+09 '],
    [0.001, ' 1E-03 '],
    [1.5, ' 1.5 '],
    [-0.5, '-.5 '],
    [1 / 3, ' .333333333 '],
    [1.5e12, ' 1.5E+12 '],
  ])('%s', (n, s) => {
    expect(printNum(n)).toBe(s);
  });
});

describe('str$ / digits / val', () => {
  it('str$', () => {
    expect(str$(12)).toBe(' 12');
    expect(str$(-3)).toBe('-3');
    expect(str$(0.25)).toBe(' .25');
  });
  it('digits', () => {
    expect(digits(2)).toBe('2');
    expect(digits(150)).toBe('150');
    expect(digits(0.25)).toBe('.25');
  });
  it('val', () => {
    expect(val('99 CAVE')).toBe(99);
    expect(val('')).toBe(0);
    expect(val('ABC')).toBe(0);
    expect(val('12.5')).toBe(12.5);
    expect(val('  7X')).toBe(7);
    expect(val('-4')).toBe(-4);
    expect(val('.5')).toBe(0.5);
  });
  it('int and bool', () => {
    expect(int(-1.5)).toBe(-2);
    expect(int(2.9)).toBe(2);
    expect(bool(true)).toBe(-1);
    expect(bool(false)).toBe(0);
  });
});
