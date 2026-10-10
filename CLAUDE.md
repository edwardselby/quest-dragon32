# Quest (Dragon 32) browser port

A hand port of the 1981 Dragon 32 BASIC game *Quest* to the browser. The recovered
listing is `DragonData/source/QUEST.bas`; the spec for the port is `docs/porting-notes.md`.
Plain TypeScript + Vite + Vitest, no framework.

## Where things are

- `src/contract.ts` — the interface between game logic, BASIC runtime and browser host.
  Frozen; do not change it without telling the orchestrator.
- `src/basic/` — Dragon BASIC runtime: `RND`, number formatting, the 32×16 VDG screen.
- `src/game/` — the port, one function per BASIC routine, `// 1084` style line comments.
- `src/host/` — the browser: canvas renderer, keyboard/buttons, WebAudio, `main.ts`.
- `src/testing/` — `ScriptedIo` for deterministic tests.
- `test/` — Vitest; `test/smoke.test.ts` holds the invariants.
- `docs/briefs/` — one brief per delegated task. `docs/porting-notes.md` — the spec.
- `DragonData/` — the recovered listing and the Dragon Archive screenshots (the tape image and manual scans stay local, gitignored). **Never edit.**
- `tools/cas2bas.py` — the tape parser / detokeniser that produced `QUEST.bas`.

## Gates

| Scope | Gate |
|---|---|
| Everything | `npm run build && npm test` |

A gate is a command that exits 0. Run it before reporting a task done.

## Invariants

- Game logic (`src/game`, `src/basic`, `src/testing`) never touches the DOM and never
  imports from `src/host`. The smoke test enforces it.
- The screen is a single `Uint8Array(512)` shared by PRINT and PEEK/POKE. The map lives in
  it. The renderer only reads it.
- Every deliberate deviation from the listing carries a `// FIX(Bn)` comment and a row in
  `docs/porting-notes.md` §4, plus a regression test. Anything not in that table is ported
  as-is, quirks included.
- Keep the BASIC variable names in game state (`s.M`, `s.TW`, `s.O[i][c]`, index 0 present).
- No new runtime dependencies. Dev dependencies only with a reason in the brief.

## Delegation

Follows `~/Projects/CLAUDE.md`. Builders work in their own worktree under `.worktrees/`,
own only the files their brief lists, never commit, and report back with the gate output.
The orchestrator runs the gate, reads the diff, merges and commits.

## Ask first

- Any change to `src/contract.ts`.
- Any new dependency.
- Anything that touches `DragonData/`.
