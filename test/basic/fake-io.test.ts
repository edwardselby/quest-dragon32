import { describe, expect, it } from 'vitest';
import { VdgScreen } from '../../src/basic/screen';
import { ScriptExhausted, ScriptedIo } from '../../src/testing/fake-io';

describe('ScriptedIo', () => {
  it('returns keys in order via inkey and waitKey', async () => {
    const io = new ScriptedIo(['A', 'B', 'C']);
    expect(io.inkey()).toBe('A');
    expect(await io.waitKey()).toBe('B');
    expect(io.inkey()).toBe('C');
  });
  it('idle answers n empty polls', () => {
    const io = new ScriptedIo([{ idle: 2 }, 'X']);
    expect(io.inkey()).toBe('');
    expect(io.inkey()).toBe('');
    expect(io.inkey()).toBe('X');
  });
  it('inkey throws when exhausted, also after idle', () => {
    const io = new ScriptedIo([{ idle: 1 }]);
    expect(io.inkey()).toBe('');
    expect(() => io.inkey()).toThrow(ScriptExhausted);
    expect(() => new ScriptedIo([]).inkey()).toThrow(ScriptExhausted);
  });
  it('waitKey skips idle and rejects when exhausted', async () => {
    const io = new ScriptedIo([{ idle: 3 }, 'Y']);
    expect(await io.waitKey()).toBe('Y');
    await expect(io.waitKey()).rejects.toBeInstanceOf(ScriptExhausted);
  });
  it('does not mutate the caller script', () => {
    const script = [{ idle: 1 }, 'Q'];
    const io = new ScriptedIo(script);
    io.inkey();
    expect(script[0]).toEqual({ idle: 1 });
  });
  it('records inputs, delays, sounds and status rows', async () => {
    const scr = new VdgScreen();
    scr.cls();
    scr.printAt(480, 'READY');
    const io = new ScriptedIo(['K'], scr);
    io.setInput({ kind: 'yesno' });
    await io.delay(40);
    await io.sound(10, 1);
    await io.waitKey();
    expect(io.inputs).toEqual([{ kind: 'yesno' }]);
    expect(io.delays).toEqual([40]);
    expect(io.sounds).toEqual([[10, 1]]);
    expect(io.statusAtWait).toEqual(['READY'.padEnd(32)]);
  });
});
