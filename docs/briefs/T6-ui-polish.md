# T6 — UI polish after the first play-test

Tier: Sonnet. Worktree: `.worktrees/t6` (branch `t6`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `src/contract.ts` (`InputMode`), `src/host/buttons.ts`, `src/host/browser-io.ts`
   (`setInput` renders the buttons; `speed` scales delays and sounds), `src/host/main.ts`
   (`fit()`, the toolbar), `src/style.css`, `src/host/renderer.ts` (`PIXEL_W`, `PIXEL_H`).
3. `test/host/*` — keep green.
4. `README.md` — the Toolbar and Controls sections you will update.

## You own

`src/host/**`, `src/style.css`, `index.html`, `README.md`, `test/host/**`. Nothing else.

## Three findings from the play-test, and what to do

### 1. The canvas renders at 1× on a desktop (should fill the space)

Cause: `#app` has `min-height: 100vh`, so in `fit()` `used = app.offsetHeight -
canvas.offsetHeight` is roughly the whole viewport and `avail` collapses to the canvas's own
height; `m` is always 1.

Do:
- Remove `min-height` from `#app`.
- Compute `used` from the actual siblings: sum of `offsetHeight` of every child of `#app`
  except the canvas, plus the flex gap between visible children, plus `#app` padding.
- Scale: `m = floor(min((innerWidth - 32) / PIXEL_W, avail / PIXEL_H))`. If `m >= 2` use the
  integer scale (crisp pixels). If `m < 2` (phones) use the fractional scale
  `min((innerWidth - 32) / PIXEL_W, avail / PIXEL_H)` instead, but never below 1, so the
  screen fills the width. Keep `image-rendering: pixelated`.
- Re-run `fit()` on resize, on orientation change, and whenever the button bar changes
  size (the existing `ResizeObserver`).
- Verify by reasoning: at 1920×1080 with ~200 px of buttons and toolbar, expect `m = 3`
  (768×576). At 360×740 expect fractional ≈ 1.28 (328 px wide).

### 2. The button bar is a flat wrapped list; directions are hard to use

Replace the flat list in `BrowserIo.setInput` with layouts per mode. Keep `buttonsFor()`
as the source of key/label pairs (its tests must stay green); the layout is in the renderer
of the buttons and in CSS.

- `choice` whose keys include all of `N`, `S`, `E`, `W` (the main prompt, `IUNSEW`):
  a d-pad plus the other keys.
  ```
  [INVENTORY]      [ N ]
  [   USE   ]  [ W ][ S ][ E ]
  ```
  Implement as a flex row: a column of the non-direction buttons (in key order), then a
  3×3 CSS grid with N at top-centre, W/S/E on the middle row (the other cells empty).
  Pad buttons are square, at least 56×56 px, labelled with the letter (`N`, `S`, `E`, `W`)
  and an arrow glyph above it (`↑ ← ↓ →`). Give each an `aria-label` with the full word.
- `number`: a phone keypad, 3 columns: `1 2 3 / 4 5 6 / 7 8 9 / ⌫ 0 ENTER`. Each key at
  least 56×56 px.
- `yesno`, `continue`, `stop`, and every other `choice` (e.g. `LA`, `LBMI`, `ARF`, `FRT`):
  a single centred row, wrapping if needed, buttons at least 44 px tall with horizontal
  padding so the labels read well. Where a choice label is a single letter and the game's
  prompt gives it a meaning, keep the label `buttonsFor` already provides.
- Everything must fit at 360 px wide without horizontal scroll.
- Each change of mode must not shift the canvas: the button area should keep a stable
  minimum height (`min-height` large enough for the d-pad, about 3 rows) so the canvas does
  not jump between prompts. `fit()` already reacts to size changes; with the min-height it
  should rarely need to.

### 3. Snappy is too fast to read

Decision: the original timing is the default now. Snappy becomes 2×, not 4×.

- `BrowserIo.speed` default `1`. In `main.ts` the toggle switches between `1` and `2`;
  stored value `'classic'` → 1, `'snappy'` → 2; default when nothing is stored: `'classic'`.
  Label the button `Classic` / `Snappy (2x)`.
- Update the README Toolbar section accordingly.
- If any test in `test/host` asserts the default speed or the factor 4, update it to the
  new values.

## Gate

```
npm run build && npm test
```
From your worktree. Must exit 0.

## Scratch

`/tmp/claude-1000/-home-edward-Projects-quest/t6/`.

## Report back

- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- The expected canvas size at 1920×1080 and at 360×740 from your `fit()`, with the arithmetic.
- A text sketch of the button area for the `IUNSEW` prompt and for `number`.
- Anything you did not do.
