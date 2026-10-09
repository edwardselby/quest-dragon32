import { describe, expect, it } from 'vitest';
import { parseSeed } from '../../src/host/seed';

describe('parseSeed', () => {
  it('reads an integer', () => {
    expect(parseSeed('?seed=42')).toBe(42);
    expect(parseSeed('?demo&seed=0')).toBe(0);
  });
  it('missing gives undefined', () => {
    expect(parseSeed('')).toBeUndefined();
    expect(parseSeed('?demo')).toBeUndefined();
    expect(parseSeed('?seed=')).toBeUndefined();
  });
  it('garbage gives undefined', () => {
    for (const s of ['?seed=abc', '?seed=12x', '?seed=NaN', '?seed=1e3']) expect(parseSeed(s)).toBeUndefined();
  });
  it('negative or float gives undefined', () => {
    for (const s of ['?seed=-5', '?seed=1.5', '?seed=99999999999']) expect(parseSeed(s)).toBeUndefined();
  });
});
