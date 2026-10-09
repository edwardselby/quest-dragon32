# T4 — End-to-end scenario tests and fuzz

Tier: Sonnet. Worktree: `.worktrees/t4` (branch `t4`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `docs/porting-notes.md` §2 (routines), §4 (bugs), §5 (test harness).
3. `src/contract.ts`, `src/basic/rnd.ts` (`QueuedRng`, `roll`), `src/testing/fake-io.ts`
   (`ScriptedIo`, `ScriptExhausted`).
4. `src/game/state.ts`, `src/game/quest.ts` (`Quest.title/init/drawMap/loop/state`),
   then skim `map.ts`, `inventory.ts`, `market.ts`, `battle.ts` to see the labels you can
   enter at and the `InputMode`s each prompt sets.
5. The existing unit tests in `test/game/unit/` — especially `helpers.ts` and
   `fixes.test.ts` — for the house style of setting up a `Quest` with a `ScriptedIo` and a
   `QueuedRng`, injecting state and running `loop()`.
6. `DragonData/source/QUEST.bas` for any line you need to be sure about.

## You own

`test/game/scenarios/**` and `test/game/fuzz.test.ts`. **You never edit `src/game`** or
any other source. If a scenario exposes a logic bug, write the test so it documents the
expected behaviour with a comment citing the BASIC line, mark it `it.fails(...)`, and
list it in your report. The orchestrator will route the fix.

## Approach

Build on `test/game/unit/helpers.ts` if it has what you need (import it, do not copy it;
if it lacks something, add a `test/game/scenarios/_setup.ts` of your own). Prefer injecting
state and forcing rolls with `rng.push(roll(v, x))` over hunting seeds. Every test asserts
on state (`q.state`), screen text (`screen.rowText(row)`), screen codes (`screen.peek`)
and/or the status line recorded at each wait (`io.statusAtWait`). Keep scripts short; the
`ScriptExhausted` rejection ends a run cleanly — catch it with a helper like
`runUntilExhausted(q, pc)`.

## Scenarios (one file per group)

1. **`start.test.ts`** — `title()` then `init()` with `['\r']`: title rows match
   screenshot 01 layout; after `init()` the river codes at 1248..1279 are 175, the tower
   codes 216/220/212 sit at 1497..1499, the player cell `N` is 207, both cities are drawn
   (code 107 at their coordinates), hidden sites are not drawn; the first prompt is
   "WHAT NOW SIRE?" on row 15.
2. **`movement.test.ts`** — N/S/E/W update A/B; edges (A=1 north, A=15 south, B=1, B=32)
   do not move; "YOU ARE IN THE WILDERNESS" / "MOUNTAINS" (B>18, A<8; F gains .5) /
   "SWAMP" (S1=125 set by placing the player next to a swamp cell you poke yourself);
   "<NAME> NEAR" when within 2 cells of a site, and the site becomes visible; "CITADEL
   NEAR" at A>12, B>22; quicksand and ravine with forced rolls (M−2, DF=1); then USE rope
   (item 7) with DF=1: forced 80% branch loses a rope, forced 20% branch "YOU SAVED THEM"
   and M+2.
3. **`river.test.ts`** — from row 7 pressing S and from row 9 pressing N without a boat:
   "YOUR MEN CAN'T SWIM!" and A unchanged; with `O[2][1]=1` the player reaches row 8 and
   sees "RIVER".
4. **`food.test.ts`** — F=9 and rations just below M: next move prints "FOOD LOW!";
   rations below M/2 prints "<n> MEN DIED!" with the forced roll and M drops; rations never
   go negative.
5. **`overload.test.ts`** — TW > M*100: "CARRYING TOO MUCH!", the inventory screen is
   forced, the drop dialogue (`Y`, item, quantity via digits + Enter) reduces the item and
   the game returns to the prompt.
6. **`city.test.ts`** — place the player next to a city (D[1]) and step onto it: "YOU'VE
   COME TO A CITY"; market list paging (more than 7 stocked rows → "PRESS ENTER TO
   CONTINUE, OR / SPACE BAR TO BUY"); SPACE; "WHICH ITEM?"; a typed number with a
   backspace; offer at the list price accepted → "HOW MANY?" → gold and stock update; a
   low offer (< V/3) → "NOT INTERESTED!" and the price rises 25%; a counter-offer accepted
   with `Y`; the same offer three times → "YOU'RE WASTING MY TIME!"; the sell flow via `I`
   → "WANT TO SELL ANYTHING?" → `Y` → item → accept offer → gold up, item down; the
   southern city (A>8) never stocks siege towers (check over several restocks with MC≥6).
7. **`site.test.ts`** — castle (D[3] or any code-212 site): "THE WAY IS BARRED…"; USE
   item 16 with Z=1 → "YOU'RE IN A CASTLE" → `S` search with forced rolls: nothing /
   chest with gold / chest with the key (only when none held) / trap kills men / "IT'S
   EMPTY!" on the second chest; "BETTER LEAVE NOW!" and B changes by ±1; leaving with
   `L`. Also: ruin + shovels, cave + lamps, tower + hooks each enter; a mismatched item is
   "NO EFFECT". Regressions: USE the key after walking one cell away → "NO EFFECT" (B5);
   USE item 5 (axes) → A and B unchanged afterwards (B6); trap leaving M ≤ 0 → outcome
   `dead` (B7).
8. **`encounter.test.ts`** — put a band (D[23], code 80) on the cell the player steps
   onto: "YOU'VE ENCOUNTERED A BAND OF" / "PILGRIMS" / "THEY HAVE AN ESCORT!" / "THERE
   ARE n, LIGHTLY|WELL|HEAVILY ARMED"; `A` attack → battle screen rows: row 0 "YOU"
   at col 12 and "THEM" at col 22, rows 1–3 MEN/WEAPONS/EXPERIENCE, "LUCK" at 128, the
   luck numbers at 140 after `{idle:2}` then a key; `SURVIVORS` row; forced rolls so BM
   reaches 0 → "YOU WON!" and salvage lines; `R` run with B3 semantics (SP>BS escapes,
   else "THEY CAUGHT YOU!" and a surprise round); `T` terms both outcomes; `F` friendly
   both outcomes, men join and loot appears; after "READY TO GO ON?" the map is redrawn
   and the loop continues; the surprise message prints for SU=−1 too (B2); a search
   ambush (10% roll) returns to the site and a later normal encounter does not (B4).
9. **`tower.test.ts`** — place the player next to 1498 and step on it: "SHADOW OF" /
   "THE DREADED MORLOCK'S TOWER!"; both warnings when TW<2400 and no siege towers;
   "ATTACK OR LEAVE?"; `L` leaves (B1) to A−1, with the forced 30% volley killing men;
   `A` with siege towers and a huge WV and forced rolls → "YOU'VE CONQUERED THE FORCES
   OF" / "EVIL! ALL HAIL THE VICTOR!!!!" and `{outcome:'won'}`; a weak army →
   `{outcome:'dead'}` with "ALL YOUR MEN ARE DEAD!".
10. **`bands.test.ts`** — over 300 random valid moves with a seeded `Mulberry32`: band
    rows are never 8 except a band dropped on the player (1360), bands never share a cell
    with each other or a site, and bands relocate every third move while none is near.

## Fuzz (`test/game/fuzz.test.ts`)
Seeds 1–200. For each: `Quest` with `ScriptedIo` fed 500 keys drawn from
`IUNSEW` + `YNLBMARFTS` + digits + `'\r'` + `' '` + `{idle:1}` from a second seeded RNG,
`run()`; the only acceptable endings are `ScriptExhausted` or a `GameResult`. After each
run assert: `A` in 1..15, `B` in 1..32, every `O[i][1]` ≥ 0, `M` is an integer, no `NaN`
anywhere in `state` (walk the object), and every byte of `screen.mem` is 0..255 (trivially
true for a Uint8Array, but check no `poke` ever threw: wrap `screen.poke` to count calls
and ranges). Keep the whole file under 10 s; drop to 100 seeds if needed and say so.

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0 (tests marked `it.fails` count as passing).

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t4/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- Every `it.fails` test: file, what the game does, what the listing says it should do.
- Any helper you had to add and why.
- Anything you did not do.
