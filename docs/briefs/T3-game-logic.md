# T3 — The game logic: port QUEST.bas to `src/game/`

Tier: Opus. Worktree: `.worktrees/t3` (branch `t3`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `docs/porting-notes.md` — all of it. It is the spec: the routine map (§2), the Dragon
   BASIC semantics (§3), the bug table with what to fix and what to keep (§4), the test
   harness (§5).
3. `DragonData/source/QUEST.bas` — all 233 lines. The source of truth. Where the notes
   and the listing disagree, the listing wins; tell me in the report.
4. `src/contract.ts` — `Screen`, `Io`, `InputMode`, `GameEnv`, `GameResult`, `CODE`,
   `DELAY_MSG`, `DELAY_TICK`. Do not change it.
5. The stubs: `src/game/*.ts` (yours to fill), `src/basic/rnd.ts`, `src/basic/num.ts`,
   `src/basic/screen.ts`, `src/testing/fake-io.ts` (T1 is implementing these in parallel;
   their exported signatures are fixed, code against them).
6. `DragonData/docs/Quest_Manual_03.jpg`, `_04.jpg` (view) for the rules in prose.

## You own

`src/game/**`, `test/game/unit/**`, and the `FIX(Bn)` rows of `docs/porting-notes.md` §4
(append a short "how fixed" note to each row you fix). Nothing else.

## What to build

A faithful port, routine by routine, into:

| File | Lines |
|---|---|
| `data.ts` | 40–80: the DATA tables as typed constants (`D$`, `O$`, the O(I,2..4) triples, the D(3..28,1) codes), the message strings from line 30, the key sets (`IUNSEW`, `LA`, `LBMI`, `ARF`, `FRT`, `A`) |
| `state.ts` | `GameState` with every global from §2 "Variables" using the BASIC names, `O: number[][]` (18×7, index 0 present), `D: number[][]` (29×5), and `newState()` |
| `io-helpers.ts` | 2000 `getChoice`, 2100 `inputNumber` (with B8), 10000/10005/10006 `pause`, 10010 `clearStatus`, 20000 `tick`, `GameEnd` |
| `map.ts` | 83–120 world generation, 9000–9120 draw, 3500, 6100 |
| `inventory.ts` | 3000–3185, 5000–5610, 8700–8810, 8904 |
| `market.ts` | 7100–7220, 8000–8610, 8900, 8990 |
| `battle.ts` | 6000–6050, 7300–7960, 9500 |
| `quest.ts` | `class Quest`: `title()` (10–15, 13000–14200), `init()` (20–120), `drawMap()`, `loop(pc)` (1000–1370 and 7000–7090 as a `switch(pc)` state machine over labels 1000, 1004, 1008, 1084, 1330, 7000), `run()` |

Rules of the port:
- One `async` function per GOSUB target; GOTO chains become the `switch(pc)` loop or a
  return value saying where to go next. `END` throws `GameEnd('dead' | 'won')`; `run()`
  catches it and returns `{ outcome, turns: s.EG }`.
- A `// NNNN` comment at the start of each block naming the BASIC line. Keep statement
  order inside a line, including the order of `rnd()` calls (it matters for tests that force
  rolls). Note §3.3: `AND`/`OR` evaluate both sides, nested `IF…THEN IF` does not.
- Every screen write goes through `env.screen` exactly as the BASIC does it (`printAt`,
  `print`, `newline`, `poke`, `cls`). The map **is** the screen: `S1 = peek(N)` etc. Do not
  keep a separate terrain array.
- Before every `waitKey()`/`inkey()` loop call `io.setInput(mode)` with the right
  `InputMode` (`choice` with keys and labels e.g. `['INVENTORY','USE','NORTH','SOUTH',
  'EAST','WEST']`; `yesno` for the "Y or anything" prompts; `continue` for "PRESS ENTER"
  with the SPACE/"BUY" alt at 8900; `number` inside `inputNumber`; `stop` for the luck
  loop; `none` otherwise).
- Delays: `await io.delay(DELAY_MSG)` for 10000/10005/10006; `DELAY_TICK` for 20000.
  Sounds: `await io.sound(t, d)`. The luck loop at 7480 is: set `stop` input, then
  `do { roll I, J; print them; await io.sound(250,1) } while (io.inkey() === '')`.
- Fix exactly B1–B10 as the table says, with `// FIX(Bn)` at the spot. Port B11–B21 as-is.
- Numbers print through the screen's number formatting (pass numbers, not strings, to
  `print`), and `MID$(STR$(x),2)` is `digits(x)`.
- Any BASIC behaviour you are unsure of: do what the listing says literally and flag it in
  the report. Do not invent gameplay.

## Working in parallel with T1

T1 is implementing `src/basic/*` and `src/testing/fake-io.ts` in another worktree. Port
the logic first (the bulk of the work). When you reach tests, run `git merge main` in your
worktree; if `src/basic/screen.ts` still throws `not implemented`, T1 has not landed yet:
write your tests anyway, run the gate, and list in the report which tests are blocked on
T1. I will message you when T1 is on `main`.

## Tests (`test/game/unit/`)
- `data.test.ts`: tables match the DATA lines (spot-check names, codes, the O triples,
  the 26 D codes).
- `worldgen.test.ts`: over 100 seeds via `Mulberry32`, after `init()`: no site on row 8,
  all 28 coordinates unique, D(1) in rows 1–6, D(2) in rows 9–14, player in rows 1–7,
  rations 16..40, every hidden flag 1 except cities 0.
- `totals.test.ts`: 3030 with F1=1 for a hand-built inventory (TW, WV with the M cap);
  6100 speed table for TW/M = 5, 10, 11, 50, 95, 1000.
- `haggle.test.ts`: 8280–8430 arithmetic with forced rolls: offer ≥ V accepted; offer <
  V/3 "NOT INTERESTED" and price +25%; same offer thrice "WASTING MY TIME"; counter-offer
  cut 6–20% and not below the offer.
- `smoke.test.ts`: `title()` then `init()` with `ScriptedIo(['\r'])` draws the map
  (river codes at 1248..1279 are 175, tower codes at 1497..1499, player cell 207, both
  cities visible) and `loop()` reaches the first "WHAT NOW SIRE?" (`statusAtWait[0]`
  starts with it) before `ScriptExhausted`.
- One regression test per fix B1–B10 (small, state-injected).

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0 (minus tests you report as blocked on T1).

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t3/`.

## Report back
- Gate output (last 15 lines), `git status --short`, `git diff --stat`.
- Every place the notes and the listing disagreed, and what you did.
- Every behaviour you were unsure of, with the line number.
- Tests blocked on T1, if any.
- Anything you did not do.
