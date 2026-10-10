# T9 — Classic / Fixed toggle

Tier: Opus. Worktree: `.worktrees/t9` (branch `t9`). Do not commit. Do not push.

## Decision (user, 2026-10-10)

One toggle, **Classic** / **Fixed**, replaces Snappy/Classic.
- **Classic** = the 1981 program exactly, bugs and all, at 1x timing. Where the original
  would have stopped with a BASIC run-time error, the port prints that error the way the
  Dragon ROM did and the game ends with `outcome: 'error'`.
- **Fixed** (default) = every `FIX(Bn)` applied, plus the new paging fix B22, at 2x timing.
- Flipping the toggle takes effect immediately in the running game (each fix site reads
  the flag when it runs). A resumed save uses the current toggle.

## Read first, in this order

1. `CLAUDE.md`, `src/contract.ts` (`GameResult` now has `outcome: 'error'` and `error`).
2. `docs/porting-notes.md` §3 (semantics) and §4 (the bug table: B1–B10 are fixed,
   B11–B21 kept). Every fix site in `src/game` has a `// FIX(Bn)` comment:
   `grep -n "FIX(B" src/game/*.ts`.
3. `src/game/state.ts` (`G`), `src/game/quest.ts`, `io-helpers.ts` (`GameEnd`,
   `inputNumber`, `deathCheck`), `inventory.ts`, `market.ts`, `battle.ts`, `map.ts`.
4. `src/basic/rnd.ts`, `src/basic/num.ts` (`val`), `src/basic/screen.ts`.
5. `src/host/main.ts` (toolbar, `play`, `offer`), `src/host/browser-io.ts` (`speed`).
6. `test/game/unit/fixes.test.ts`, `test/game/scenarios/_setup.ts`, `test/game/fuzz.test.ts`.
7. `DragonData/source/QUEST.bas` for every line you touch.

## You own

`src/game/**`, `src/basic/rnd.ts`, `src/host/**`, `README.md`, `docs/porting-notes.md`
(§4 only, plus one short §6 "Classic mode" section), `test/game/**`, `test/host/**`.
Not yours: `src/contract.ts` (already changed for you), `src/basic/num.ts`,
`src/basic/screen.ts`, `src/testing`, `test/basic`, `test/smoke.test.ts`, `DragonData/`.
No new dependencies.

## Game side

### The flag
`Quest` gets a public `fixed = true` field and `G` gets `fixed: boolean` (the `Quest`
instance is the `G`, so the getter/field is shared). Every fix site becomes
`if (g.fixed) { fixed behaviour } else { listing behaviour }` with the existing `// FIX(Bn)`
comment kept and the Classic branch commented with the listing line.

### Each fix, both branches
| ID | Fixed (today's code) | Classic (the listing) |
|---|---|---|
| B1 6030 | `Q=2` leaves | `IF 2 THEN 6050`: pressing L attacks anyway |
| B2 7450 | always prints the surprise message | only when `SU=1` |
| B3 7800 | `SP>BS` | `SP>B` (column) |
| B4 7930 | `SF=0` after the encounter | `SF` persists; see "RG error" below |
| B5 1100 | `Z=0` on walking away | `Z` persists: USE key anywhere enters a castle |
| B6 1020 | command in its own variable | `Q` = item number after USE; items 3–6 then move the player N/S/E/W at 1030–1066 |
| B7 5400 | death check at 5350 | no death check until 1000; see "RND of a negative" |
| B8 2100 | digits only, max 5 | every key appended and echoed, `VAL(A$)` (use `val` from `num.ts`); see "BS error" |
| B9 5600/8710 | `;` added | no `;`: the CR scrolls the map/inventory |
| B10 8760 | capped at the ask | the merchant's raised offer can exceed your ask |
| **B22** 3040/8020 (new) | after each page pause, `CLS(0)` and reprint the list header (inventory: `TAB(11)"INVENTORY"`, blank, column header; market: column header, blank) before the next page; totals and prompts then land on a clean screen | as today: the 16-row screen scrolls and the header goes off the top |

Add the B22 row to §4 with the usual "*Fixed:* …" note.

### Emulated BASIC errors (Classic only)
Add to `io-helpers.ts`:
```ts
export class BasicError extends GameEnd { constructor(public code: string, public line: number) }
export function basicError(g: G, code: string, line: number): never
```
`basicError` prints what the ROM prints: a newline, then `?<code> ERROR IN <line>`, a
newline, `OK`, a newline (each through the screen so it scrolls like the real thing), then
throws. `Quest.run()`/`loop()` catch it like `GameEnd` and resolve
`{ outcome: 'error', error: { code, line }, turns }`.

- **RG error (B4).** In the listing, the search code is reached by GOSUB from 1020 (via USE)
  and ends at 5130 with `GOSUB3500:RETURN`. After a search ambush, `SF` stays set. A later
  encounter entered from 1084 (`GOTO 7000`, no GOSUB) reaches 7930, sees `SF`, jumps to
  5100, and when the player leaves, 5130's RETURN has no GOSUB: `?RG ERROR IN 5130`.
  Implement: the search routine takes a `viaGosub: boolean`; the loop-level 7000 path
  (when `battle` returns 5100 in Classic mode) runs it with `false`, and at 5130 with
  `false` call `basicError(g, 'RG', 5130)`. If the player searches again from that second
  visit and gets another ambush, the same rule applies on the eventual leave.
- **BS error (B8).** In Classic mode, `inputNumber` can return a negative or non-integer
  number. Dragon arrays truncate fractional subscripts and raise `?BS ERROR` for a
  subscript outside 0..17 (items) at the line of the subscript. Add
  `sub(g, i, line)` → `Math.trunc(i)` or `basicError(g, 'BS', line)` when out of range, and
  use it at every subscript that takes a typed number: 3110 (`O(I,1)` for the drop),
  the USE item at 5020, the market item at 8100 (check the listing for the line that
  first subscripts with the typed number), and the sell item at 8710. A typed 0 is a valid
  subscript (row 0 exists, all zeros) and must behave as the listing does.
  A negative quantity at 3140/8400 passes the checks and makes items or gold go up;
  that is the listing, keep it.
- **RND of a negative (B7).** With M ≤ 0 the next encounter does `RND(M+M/4)`. Change
  `rnd()` in `src/basic/rnd.ts` so x<0 no longer throws: reseed the generator from the
  argument (`Mulberry32.setState(Math.floor(x) >>> 0)` when the rng is a `Mulberry32`;
  otherwise just draw) and return `INT(r * INT(x)) + 1` as for x>0. Note in §6 that the
  Dragon's exact reseeding is not reproduced; only that the program keeps running.
  Then make sure nothing else in the Classic path with M ≤ 0 throws or produces NaN; the
  fuzz below will tell you.

### Timing
`BrowserIo.speed` is set by the host: Classic 1, Fixed 2. The game does not know.

## Host side
- Toolbar: the first button reads **Classic** or **Fixed** and toggles both
  `quest.fixed` and `io.speed`. Stored under `quest.mode` (`'classic' | 'fixed'`), default
  `'fixed'`. Remove `quest.speed` handling. The `?demo` screen can keep its own simple
  speed toggle; just relabel it.
- Because the `Quest` instance changes per game, keep the mode in a variable in
  `startGame` and apply it when each `Quest` is built and on each toggle click.
- An `'error'` outcome: the screen already shows the error text; show PLAY AGAIN as for
  `'dead'`. Save is removed as for any ending.
- README: replace the Snappy/Classic text with Classic/Fixed, one paragraph each, and a
  sentence that Classic can end with a real 1981 BASIC error. Checklist: one line to
  toggle Classic, trigger B1 at the tower (L attacks), toggle back.

## Tests
- `test/game/unit/classic.test.ts`: one test per row of the table above asserting the
  Classic behaviour (set `q.fixed = false`), using the same setups `fixes.test.ts` uses
  for the Fixed behaviour. For B4 the test ends with `outcome: 'error'`,
  `error: { code: 'RG', line: 5130 }` and the screen containing `?RG ERROR IN 5130` and
  `OK`. For B8, a typed `-3` at the drop prompt ends with `?BS ERROR IN 3110`; a typed
  `2.7` acts on item 2. For B22 check both modes: the Fixed second page starts with the
  header on row 0 (inventory) / row 0 (market); Classic as today.
- Existing tests must stay green with the default `fixed = true`.
- `test/game/fuzz.test.ts`: run the same seeds in both modes (100 seeds × 500 keys each
  mode is fine; say so). In Classic the acceptable endings are `ScriptExhausted`, a
  `GameResult` of any outcome; anything else fails with the seed and mode.
  Keep the whole file under 10 s.

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0.

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t9/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- The fuzz counts per mode (exhausted / dead / won / error) and the distinct error
  codes+lines seen in Classic.
- Any place where you were unsure what the listing does; cite the line.
- Anything you did not do.
