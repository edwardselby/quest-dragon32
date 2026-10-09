# T1 — BASIC runtime: RND, numbers, VDG screen, ScriptedIo

Tier: Sonnet. Worktree: `.worktrees/t1` (branch `t1`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `src/contract.ts` — the interfaces you implement. Do not change it.
3. `docs/porting-notes.md` §3 (semantics 1, 4–9, 11) and §5 (test harness).
4. The stubs you replace: `src/basic/rnd.ts`, `src/basic/num.ts`, `src/basic/screen.ts`,
   `src/testing/fake-io.ts`. Keep every exported name and signature; you may add exports.
5. `DragonData/docs/Quest_Screenshot_01.png`, `_03.png`, `_04.png` (view them) and the lines
   of `DragonData/source/QUEST.bas` that produce them: 13000–14200 (title), 8000–8010
   (market row), 7470–7480 (luck row).

## You own

`src/basic/rnd.ts`, `src/basic/num.ts`, `src/basic/screen.ts`, `src/testing/fake-io.ts`,
`test/basic/**`. Nothing else. If you believe another file must change, stop and say so in
your report.

## What to build

### `rnd.ts`
- `Mulberry32(seed)`: standard mulberry32, `next()` in [0,1).
- `rnd(x, rng)`: Color BASIC semantics. `x === 0` → `rng.next()`. `x > 0` →
  `Math.floor(rng.next() * Math.floor(x)) + 1` (so `rnd(0.5)` is always 1, `rnd(12.5)` is
  1..12, `rnd(100)` is 1..100). `x < 0` → throw (Quest never does it).
- `QueuedRng(seed)`: `push(...floats)` queues values returned by `next()` before falling
  back to `Mulberry32(seed)`. `roll(v, x)` = `(v - 0.5) / Math.floor(x)`, the float that
  makes `rnd(x)` return `v`.

### `num.ts`
Dragon PRINT formatting of numbers:
- `printNum(n)`: `" 12 "`, `"-3 "`, `".25 "`, `"37.5 "`, `" 0 "`. Leading space for
  non-negative numbers, `-` for negative, trailing space always. No leading zero before a
  decimal point. Up to 9 significant digits, trailing zeros dropped. Scientific notation
  (`" 1E+09 "`) at or above 1e9 or below .01 (non-zero); Quest's values never get there, so
  a simple rule is fine but must be tested.
- `str$(n)`: same without the trailing space. `digits(n)`: no spaces at all (for n ≥ 0 this
  is `MID$(STR$(n),2)`).
- `val(s)`: leading number after optional spaces; `val("99 CAVE") === 99`, `val("") === 0`,
  `val("ABC") === 0`, `val("12.5") === 12.5`.
- `int`, `bool` as stubbed.

### `screen.ts` — `VdgScreen implements Screen`
The 32×16 text screen. `mem` is 512 bytes of VDG codes; `version` increments on every
mutating call; `cursor` is 0..511.
- `cls(colour?)`: `undefined` → fill 96; `0` → 128; `n` in 1..8 → `128 + 16*(n-1) + 15`.
  Cursor 0.
- `poke/peek`: addresses 1024..1535; throw `RangeError` outside.
- `printAt(pos, ...items)`: set cursor to `pos` (0..511) then print the items.
- `print(...items)`: for each item: a string is written char by char (ASCII→VDG: codes
  64–95 as-is; 32–63 add 64; lowercase a–z map like uppercase; anything else → 96), a
  number is written as `printNum(n)`, `{tab:n}` pads with spaces until `cursor % 32 === n`
  (no-op if already at or past n; n ≥ 32 is clamped to 31). The cursor advances one cell
  per character and wraps naturally. **When the cursor would reach 512 the screen scrolls
  immediately**: rows 1..15 move up, row 15 fills with 96, cursor = 480. This happens
  even if nothing more is printed (line 13100 relies on it: 32 chars at 480 scroll the
  title up one row; screenshot 01 shows the border on row 0 and row 15 blank).
- `newline()`: fill from the cursor to the end of the current row with 96 and move the
  cursor to the start of the next row (scrolling if that passes 511). At column 0 it still
  blanks the whole row (screenshot 03: the market row fills all 32 columns and is followed
  by a blank green row).
- `rowText(row)`: 32 chars; codes 64–127 → the ASCII char (64..95 → '@A..Z[\]^_', 96..127
  → ' !"#…?'); codes 0–63 → same chars as 64–127 (inverse); ≥128 → '#'.

### `fake-io.ts` — `ScriptedIo implements Io`
- Constructor takes the script and an optional `Screen`. Items: a string = one key;
  `{idle:n}` = answer the next `n` calls to `inkey()` with `''`.
- `inkey()`: if the head of the script is `{idle:n}` with n > 0, decrement and return `''`;
  else take the next key and return it; if the script is empty, return `''`? **No**: return
  `''` only for idle items; when the script is exhausted `inkey()` throws `ScriptExhausted`
  too, otherwise the luck loop at 7480 would spin forever.
- `waitKey()`: skips any `{idle}` items, returns the next key; throws `ScriptExhausted` if
  none. Before returning, if a screen was given, push `screen.rowText(15)` to
  `statusAtWait`.
- `setInput(mode)` pushes to `inputs`. `delay(ms)` pushes to `delays` and resolves at
  once. `sound(t, d)` pushes `[t, d]` and resolves at once.

## Tests (in `test/basic/`)
- `num.test.ts`: `printNum` for 0, 12, −3, .25, 37.5, 123456789, 1e9, .001, 1.5, −0.5;
  `str$`, `digits`, `val` cases above.
- `rnd.test.ts`: `rnd` ranges and distribution sanity for 0, .5, 2.9, 12.5, 100 over 1000
  draws from `Mulberry32(1)`; `QueuedRng`/`roll` round-trip for several (v, x).
- `screen.test.ts`:
  - CLS codes; poke/peek range errors; version bumps.
  - ASCII→VDG mapping for 'A', ' ', '?', '0', '@', '_', 'a'.
  - `{tab}` padding and no-op; wrap at column 32; scroll at 512 (a 32-char print at 480
    leaves row 15 blank and moves everything up).
  - `newline` at column 0 and mid-row.
  - **Title screen**: replay lines 13000–14200 literally (`printAt(32,'*'*32)`, …) and
    assert `rowText` for all 16 rows matches screenshot 01 (border on row 0, "QUEST" on
    the row that line 13500 puts it after the scroll, row 15 blank).
  - **Market row**: `print(digits(2), ' ', 'SMALL BOAT', tab(18), 209, tab(23), 150,
    tab(27), 13); newline()` reproduces `"2  SMALL BOAT      209  150  13 "` followed by
    a blank row (compare with screenshot 03 and line 8010).
  - **Luck row**: `printAt(140, 96, '        ', 42)` puts " 96 " starting at column 12 of
    row 4 (compare with screenshot 04 and line 7480).
- `fake-io.test.ts`: key order, idle handling, exhaustion throws, recording.

## Gate
```
npm run build && npm test
```
Run it from your worktree. It must exit 0 with your tests included.

## Scratch
Temporary files go in `/tmp/claude-1000/-home-edward-Projects-quest/t1/`, not in the repo.

## Report back
- The gate output (last 10 lines).
- `git -C .worktrees/t1 status --short` and `git diff --stat`.
- Any place where the semantics in `docs/porting-notes.md` seemed wrong or ambiguous, with
  your decision.
- Anything you did not do.
