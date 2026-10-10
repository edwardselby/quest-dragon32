import { describe, expect, it } from 'vitest';
import { legendFor } from '../../src/host/buttons';

describe('legendFor', () => {
  it('letter key whose label starts with it: letter + label', () => {
    expect(legendFor({ key: 'F', label: 'FIGHT' })).toEqual({ legend: 'F', sub: 'FIGHT' });
    expect(legendFor({ key: 'Y', label: 'YES' })).toEqual({ legend: 'Y', sub: 'YES' });
    expect(legendFor({ key: 'L', label: 'LEAVE' })).toEqual({ legend: 'L', sub: 'LEAVE' });
  });
  it('label equal to the key (digits, bare letters): no sub', () => {
    expect(legendFor({ key: '7', label: '7' })).toEqual({ legend: '7' });
    expect(legendFor({ key: 'N', label: 'N' })).toEqual({ legend: 'N' });
  });
  it('enter', () => {
    expect(legendFor({ key: '\r', label: 'ENTER' })).toEqual({ legend: 'ENTER' });
    expect(legendFor({ key: '\r', label: 'CONTINUE' })).toEqual({ legend: 'ENTER' });
    expect(legendFor({ key: '\r', label: 'PRESS ANY KEY' })).toEqual({ legend: 'ENTER', sub: 'PRESS ANY KEY' });
  });
  it('backspace and space', () => {
    expect(legendFor({ key: '\b', label: '⌫' })).toEqual({ legend: '⌫', sub: 'BACK' });
    expect(legendFor({ key: ' ', label: 'BUY' })).toEqual({ legend: 'SPACE', sub: 'BUY' });
    expect(legendFor({ key: ' ', label: 'STOP' })).toEqual({ legend: 'SPACE', sub: 'STOP' });
  });
  it('d-pad keys get arrows and the letter and word', () => {
    expect(legendFor({ key: 'N', label: 'NORTH' }, true)).toEqual({ legend: '↑', sub: 'N NORTH' });
    expect(legendFor({ key: 'W', label: 'W' }, true)).toEqual({ legend: '←', sub: 'W WEST' });
    expect(legendFor({ key: 'S', label: 'S' }, true)).toEqual({ legend: '↓', sub: 'S SOUTH' });
    expect(legendFor({ key: 'E', label: 'E' }, true)).toEqual({ legend: '→', sub: 'E EAST' });
  });
  it('anything else: the label', () => {
    expect(legendFor({ key: 'S', label: 'LOOK' })).toEqual({ legend: 'LOOK' });
    expect(legendFor({ key: 'R', label: 'NEW GAME' })).toEqual({ legend: 'NEW GAME' });
  });
});
