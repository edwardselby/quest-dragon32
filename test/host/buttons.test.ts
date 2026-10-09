import { describe, expect, it } from 'vitest';
import { buttonsFor } from '../../src/host/buttons';

describe('buttonsFor', () => {
  it('choice', () =>
    expect(buttonsFor({ kind: 'choice', keys: 'IU', labels: ['INV', 'USE'] })).toEqual([
      { key: 'I', label: 'INV' },
      { key: 'U', label: 'USE' },
    ]));
  it('yesno', () =>
    expect(buttonsFor({ kind: 'yesno' })).toEqual([{ key: 'Y', label: 'YES' }, { key: 'N', label: 'NO' }]));
  it('continue', () => {
    expect(buttonsFor({ kind: 'continue', label: 'CONTINUE' })).toEqual([{ key: '\r', label: 'CONTINUE' }]);
    expect(buttonsFor({ kind: 'continue', label: 'GO', alt: { key: ' ', label: 'SPACE' } })).toEqual([
      { key: '\r', label: 'GO' },
      { key: ' ', label: 'SPACE' },
    ]);
  });
  it('number', () => {
    const b = buttonsFor({ kind: 'number' });
    expect(b.map((x) => x.key)).toEqual([...'0123456789', '\b', '\r']);
    expect(b[11].label).toBe('ENTER');
  });
  it('stop', () => expect(buttonsFor({ kind: 'stop' })).toEqual([{ key: ' ', label: 'STOP' }]));
  it('none', () => expect(buttonsFor({ kind: 'none' })).toEqual([]));
});
