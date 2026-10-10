import { describe, expect, it } from 'vitest';
import { MODE_KEY, modeLabel, parseMode, speedFor } from '../../src/host/mode';

describe('Classic / Fixed mode', () => {
  it('is stored under quest.mode', () => {
    expect(MODE_KEY).toBe('quest.mode');
  });
  it('defaults to fixed', () => {
    expect(parseMode(null)).toBe('fixed');
    expect(parseMode('')).toBe('fixed');
    expect(parseMode('snappy')).toBe('fixed');
    expect(parseMode('fixed')).toBe('fixed');
    expect(parseMode('classic')).toBe('classic');
  });
  it('Classic runs at 1x, Fixed at 2x', () => {
    expect(speedFor('classic')).toBe(1);
    expect(speedFor('fixed')).toBe(2);
  });
  it('labels the button', () => {
    expect(modeLabel('classic')).toBe('Classic');
    expect(modeLabel('fixed')).toBe('Fixed');
  });
});
