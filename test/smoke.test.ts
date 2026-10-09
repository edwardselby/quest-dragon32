import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COLS, ROWS, SCREEN_SIZE, tab } from '../src/contract';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

describe('contract', () => {
  it('describes a 32x16 screen', () => {
    expect(COLS * ROWS).toBe(SCREEN_SIZE);
    expect(tab(5)).toEqual({ tab: 5 });
  });
});

describe('invariants', () => {
  it('game logic and BASIC runtime never touch the DOM', () => {
    for (const dir of ['src/game', 'src/basic', 'src/testing']) {
      for (const file of walk(dir)) {
        const src = readFileSync(file, 'utf8');
        expect(src, file).not.toMatch(/\b(document|window|HTMLElement|requestAnimationFrame)\b/);
        expect(src, file).not.toMatch(/from '\.\.\/host/);
      }
    }
  });
});
