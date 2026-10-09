import { describe, expect, it } from 'vitest';
import { hotkeyLabel } from '../../src/host/buttons';

describe('hotkeyLabel', () => {
  it('brackets the first letter when it is the key', () => {
    expect(hotkeyLabel('F', 'FIGHT')).toBe('[F]IGHT');
    expect(hotkeyLabel('Y', 'YES')).toBe('[Y]ES');
    expect(hotkeyLabel('I', 'INVENTORY')).toBe('[I]NVENTORY');
  });
  it('leaves non-letter keys and bare letters alone', () => {
    expect(hotkeyLabel('\r', 'ENTER')).toBe('ENTER');
    expect(hotkeyLabel(' ', 'STOP')).toBe('STOP');
    expect(hotkeyLabel('7', '7')).toBe('7');
  });
  it('appends the key when the label does not start with it', () => {
    expect(hotkeyLabel('S', 'LOOK')).toBe('LOOK [S]');
  });
});
