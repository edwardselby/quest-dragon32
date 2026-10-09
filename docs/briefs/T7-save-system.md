# T7 — Save and resume

Tier: Opus (spans game, runtime and host). Worktree: `.worktrees/t7` (branch `t7`).
Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`, `src/contract.ts` (frozen: do not change it).
2. `src/game/quest.ts` — `Quest`: `s`, `state`, `loop(pc)`, `run()`, `step()`; the
   `case 1008` block prints "WHAT NOW SIRE?".
3. `src/game/state.ts` (`GameState`, `newState()`), `src/basic/rnd.ts` (`Mulberry32`),
   `src/basic/screen.ts` (`VdgScreen.mem`, `poke`, `version`).
4. `src/host/main.ts` (`startGame`, `play()`, PLAY AGAIN loop, `load`/`save` helpers),
   `src/host/seed.ts`, `src/style.css`, `README.md`.
5. `test/game/unit/helpers.ts`, `test/game/unit/smoke.test.ts`, `test/host/seed.test.ts`
   for house style.

## You own

- `src/basic/rnd.ts` (one addition), `src/game/quest.ts` (two additions, nothing else in
  `src/game`), `src/host/**`, `src/style.css`, `README.md`,
  `test/host/save.test.ts`, `test/game/save.test.ts`.
- Not yours: `src/contract.ts`, every other file in `src/game`, `src/testing`, `DragonData/`,
  existing tests (keep them green). No new dependencies.

## Design (decided; do not redesign)

A checkpoint is taken at every "WHAT NOW SIRE?" prompt. Resuming puts the game back at
that prompt. Nothing inside a prompt sequence (market, battle, search) is saved; a refresh
mid-battle resumes at the turn's start, which is the last checkpoint.

### Runtime: `Mulberry32`
Add `getState(): number` and `setState(n: number): void` (the raw 32-bit state). Nothing
else changes.

### Game: `Quest`
1. `onCheckpoint?: () => void` — a public optional field. Call it at the **top of
   `case 1008`**, before `clearStatus`. Nowhere else.
2. `restore(state: GameState, mem: ArrayLike<number>): void` — replaces `this.s` with
   `state` and writes `mem` (512 codes) into the screen with `poke` so `version` bumps.
   Throws `RangeError` if `mem.length !== 512`. After `restore` the host calls
   `loop(1008)`, which reprints the prompt and continues normally.

Both carry a `// save system (T7)` comment. No other change in `src/game`.

### Host: `src/host/save.ts` (pure, no DOM, unit-tested)
```ts
export interface SaveData { v: 1; seed: number; rng: number; savedAt: number;
  state: GameState; mem: number[] }   // mem: 512 ints 0..255
export const SAVE_KEY = 'quest.save';
export function serialize(d: Omit<SaveData, 'v'>): string;        // JSON
export function parse(text: string | null): SaveData | null;       // null on anything invalid
```
`parse` validates: `v === 1`; `seed`, `rng`, `savedAt` finite numbers; `mem` an array of
exactly 512 integers in 0..255; `state` an object whose own keys are exactly the keys of
`newState()` (import it), every scalar a finite number or string matching the type in
`newState()`, and `D`/`O` arrays with the same dimensions as `newState()`'s. Anything
else returns null (never throws).

### Host: `main.ts`
- Autosave: in `play()`, set `quest.onCheckpoint` to write
  `serialize({ seed, rng: rng.getState(), savedAt: Date.now(), state: quest.state,
  mem: Array.from(screen.mem) })` to `localStorage[SAVE_KEY]` through the existing
  try/catch `save` helper. (`JSON.stringify` of `state` is fine; it is plain data.)
- On game end (`dead` or `won`) or on an exception from `run`, delete the save.
- On page load with a valid save: render the saved screen on the canvas (build the
  `VdgScreen`, `restore` into it so the player sees where they were), show the seed label,
  and in the button area show two buttons: **RESUME** and **NEW GAME**. Also accept Enter
  for RESUME. No title screen in this path.
  - RESUME: `rng = new Mulberry32(save.seed); rng.setState(save.rng)`; build the `Quest`,
    `restore`, wire `onCheckpoint`, then `await quest.loop(1008)`; everything after that is
    the same as a normal game (PLAY AGAIN etc.).
  - NEW GAME: delete the save and run the normal `play()`.
- `?seed=` with a save present: the save wins for RESUME; NEW GAME uses the URL seed.
- PLAY AGAIN after a finished game is unchanged.
- A small "Saved" indicator is not needed. Keep the toolbar as it is.

### README
Add a short "Saving" section (autosave at each turn prompt, RESUME / NEW GAME on reload,
stored in localStorage, a refresh mid-battle goes back to the turn's start) and a line in
the manual checklist: move a few turns, refresh, RESUME, state is as it was.

## Tests

- `test/host/save.test.ts`: round trip through `serialize`/`parse`; `parse(null)`,
  garbage JSON, wrong version, `mem` of 511, a non-finite number, an extra state key, a
  missing state key, a wrong `D` shape → all `null`.
- `test/game/save.test.ts` (deterministic, no DOM): seed 7, `Mulberry32`, `ScriptedIo`
  with a script that gets through the title and set-up and then makes ~8 moves
  (`'\r'`, then `'N','E','S','W',...`; look at `test/game/unit/smoke.test.ts` for how far
  `'\r'` gets you). Run A: the whole script in one go, recording on the 3rd checkpoint a
  deep copy of `state`, `Array.from(mem)` and `rng.getState()`, and at the end the final
  `state` JSON and `mem`. Run B: a fresh `Quest`/`VdgScreen`/`Mulberry32(7)` with
  `setState(recorded)`, `restore(...)`, then `loop(1008)` with the script keys that run A
  consumed after that checkpoint (count them with `io.inputs` or equivalent). Assert run B's
  final `state` JSON and `mem` equal run A's. Also assert `restore` throws on 511 bytes.
  If the ScriptedIo API makes "keys consumed after checkpoint" awkward, record
  `io.inputs.length` inside `onCheckpoint`.

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0.

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t7/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- The exact lines you added to `src/game/quest.ts` and `src/basic/rnd.ts`.
- How a resumed game differs from an uninterrupted one, if at all (think about `EG`,
  the prompt text, the latch, the band counter).
- Anything you did not do.
