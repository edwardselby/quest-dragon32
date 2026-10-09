// T7: a game resumed from a checkpoint plays on exactly as the uninterrupted one.
import { describe, expect, it } from 'vitest';
import { VdgScreen } from '../../src/basic/screen';
import { Mulberry32 } from '../../src/basic/rnd';
import { ScriptedIo, ScriptExhausted, type ScriptItem } from '../../src/testing/fake-io';
import { Quest } from '../../src/game/quest';
import type { GameState } from '../../src/game/state';

/** ScriptedIo that counts the keys it has handed out. */
class CountingIo extends ScriptedIo {
  consumed = 0;
  override inkey(): string {
    const k = super.inkey();
    if (k !== '') this.consumed++;
    return k;
  }
  override async waitKey(): Promise<string> {
    const k = await super.waitKey();
    this.consumed++;
    return k;
  }
}

// '\r' gets through the title (init asks nothing); then moves at WHAT NOW SIRE?.
const MOVES = ['N', 'E', 'S', 'W', 'E', 'E', 'N', 'N', 'S', 'W', 'E', 'N'];
const SCRIPT: ScriptItem[] = ['\r', ...MOVES];

async function runToEnd(q: Quest): Promise<void> {
  await expect(q.loop(1008)).rejects.toBeInstanceOf(ScriptExhausted);
}

describe('save and resume', () => {
  it('resuming at the 3rd checkpoint reaches the same final state and screen', async () => {
    // Run A: the whole script in one go.
    const screenA = new VdgScreen();
    const ioA = new CountingIo(SCRIPT, screenA);
    const rngA = new Mulberry32(7);
    const a = new Quest({ screen: screenA, io: ioA, rng: rngA });
    let checkpoints = 0;
    let saved: { state: GameState; mem: number[]; rng: number; consumed: number } | undefined;
    a.onCheckpoint = () => {
      checkpoints++;
      if (checkpoints === 3)
        saved = {
          state: structuredClone(a.state),
          mem: Array.from(screenA.mem),
          rng: rngA.getState(),
          consumed: ioA.consumed,
        };
    };
    await expect(a.run()).rejects.toBeInstanceOf(ScriptExhausted);
    expect(checkpoints).toBeGreaterThan(3);
    expect(saved).toBeDefined();
    const finalState = JSON.stringify(a.state);
    const finalMem = Array.from(screenA.mem);

    // Run B: fresh machine, restored from the checkpoint, fed the keys A used after it.
    const cp = saved!;
    const rest = SCRIPT.slice(cp.consumed);
    expect(rest.length).toBeGreaterThan(0);
    const screenB = new VdgScreen();
    const ioB = new CountingIo(rest, screenB);
    const rngB = new Mulberry32(7);
    rngB.setState(cp.rng);
    const b = new Quest({ screen: screenB, io: ioB, rng: rngB });
    const v0 = screenB.version;
    b.restore(cp.state, cp.mem);
    expect(screenB.version).toBeGreaterThan(v0);
    expect(Array.from(screenB.mem)).toEqual(cp.mem);
    await runToEnd(b);

    expect(JSON.stringify(b.state)).toBe(finalState);
    expect(Array.from(screenB.mem)).toEqual(finalMem);
    expect(rngB.getState()).toBe(rngA.getState());
  });

  it('restore throws RangeError on a screen of 511 bytes', () => {
    const q = new Quest({ screen: new VdgScreen(), io: new ScriptedIo([]), rng: new Mulberry32(1) });
    expect(() => q.restore(q.state, new Array<number>(511).fill(96))).toThrow(RangeError);
  });

  it('Mulberry32 getState/setState continues the same sequence', () => {
    const r = new Mulberry32(7);
    r.next();
    r.next();
    const st = r.getState();
    const want = [r.next(), r.next(), r.next()];
    const r2 = new Mulberry32(999);
    r2.setState(st);
    expect([r2.next(), r2.next(), r2.next()]).toEqual(want);
  });
});
