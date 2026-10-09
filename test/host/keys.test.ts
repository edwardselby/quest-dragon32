import { describe, expect, it } from 'vitest';
import { KeyLatch, mapKey } from '../../src/host/keys';
import type { InputMode } from '../../src/contract';

const choice: InputMode = { kind: 'choice', keys: 'NSEWI', labels: [] };
const nodir: InputMode = { kind: 'choice', keys: 'IU', labels: [] };
const none: InputMode = { kind: 'none' };

describe('mapKey', () => {
  it.each([
    ['a', 'A'], ['Z', 'Z'], ['5', '5'], ['Enter', '\r'], ['Backspace', '\b'], [' ', ' '],
  ])('%s -> %j', (key, want) => expect(mapKey({ key }, none)).toBe(want));
  it('arrows only in choice modes with the direction', () => {
    expect(mapKey({ key: 'ArrowUp' }, choice)).toBe('N');
    expect(mapKey({ key: 'ArrowDown' }, choice)).toBe('S');
    expect(mapKey({ key: 'ArrowRight' }, choice)).toBe('E');
    expect(mapKey({ key: 'ArrowLeft' }, choice)).toBe('W');
    expect(mapKey({ key: 'ArrowUp' }, nodir)).toBeNull();
    expect(mapKey({ key: 'ArrowUp' }, none)).toBeNull();
  });
  it('everything else is null', () => {
    for (const key of ['Shift', 'F1', 'Tab', '!', 'Escape']) expect(mapKey({ key }, choice)).toBeNull();
  });
});

describe('KeyLatch', () => {
  it('newest wins and take clears', () => {
    const l = new KeyLatch();
    expect(l.take()).toBe('');
    l.put('A');
    l.put('B');
    expect(l.take()).toBe('B');
    expect(l.take()).toBe('');
  });
  it('wait resolves at once if latched, and takes it', async () => {
    const l = new KeyLatch();
    l.put('X');
    expect(await l.wait()).toBe('X');
    expect(l.take()).toBe('');
  });
  it('wait resolves with the next key and does not leave it latched', async () => {
    const l = new KeyLatch();
    const p = l.wait();
    l.put('Q');
    expect(await p).toBe('Q');
    expect(l.take()).toBe('');
  });
});
