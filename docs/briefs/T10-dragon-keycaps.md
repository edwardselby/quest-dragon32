# T10 — Dragon 32 keycap styling for the on-screen controls

Tier: Sonnet. Worktree: `.worktrees/t10` (branch `t10`). Do not commit. Do not push.

## Why
The stock web buttons under the faux Dragon screen break the illusion. The controls should
look like keys on a Dragon 32 keyboard: pale grey keycaps with black legends on a cream
case. You cannot see the page; design it carefully in CSS and describe it. The user will
tune colours, so every colour is a CSS variable.

## Read first, in this order
1. `CLAUDE.md`
2. `src/style.css`, `src/host/browser-io.ts` (`setInput`: the d-pad, keypad and row
   layouts; `make()`), `src/host/buttons.ts` (`buttonsFor`, `hotkeyLabel`),
   `src/host/main.ts` (`startGame`: toolbar, PLAY AGAIN, `.side`, `fit()`, `SIDE_W`).
3. `test/host/buttons.test.ts`, `test/host/hotkey.test.ts` — keep green; you may change
   `hotkeyLabel`'s callers but keep the function and its tests.
4. `README.md` Controls section.

## You own
`src/host/browser-io.ts`, `src/host/buttons.ts`, `src/host/main.ts`, `src/style.css`,
`index.html`, `README.md`, `test/host/**`. Nothing else. No new dependencies, no web fonts
(system fonts only; prefer a geometric sans stack like
`"Helvetica Neue", Arial, "Liberation Sans", sans-serif`).

## Design

### Keycap
Every `button` inside `.side` (game buttons, toolbar toggles, PLAY AGAIN) is a keycap:
- Variables on `:root`: `--case` (cream case, e.g. `#d9d2c0`), `--well` (the darker
  recess the keys sit in, e.g. `#8d8577`), `--cap` (keycap top, e.g. `#dcdad2`),
  `--cap-side` (lower edge, e.g. `#9c9a92`), `--cap-legend` (`#1a1a1a`),
  `--cap-sub` (secondary legend, `#444`), `--cap-pressed` (`#cfcdc5`).
- Cap: `background: var(--cap)`, `border-radius: 6px`, a 1 px darker border, and depth
  from `box-shadow: 0 4px 0 var(--cap-side), 0 5px 6px rgba(0,0,0,.35)`. A faint top
  highlight (`inset 0 1px 0 rgba(255,255,255,.7)`).
- Pressed (`:active` and a `.down` class the JS adds on pointerdown and removes on
  pointerup/leave/cancel): translate down 3 px, shadow reduced to `0 1px 0 var(--cap-side)`,
  background `var(--cap-pressed)`.
- Focus ring: `outline: 2px solid #2b6` on `:focus-visible` only.
- Legend font: the geometric sans stack, uppercase, `letter-spacing: .04em`.

### Two-level legends
Replace the `[F]IGHT` text with a real keycap legend. In `make()` build:
```html
<button class="cap" data-key="F" aria-label="FIGHT">
  <span class="legend">F</span><span class="sub">FIGHT</span>
</button>
```
Rules (put them in a pure function `legendFor(spec: ButtonSpec): { legend: string; sub?: string }`
in `buttons.ts`, unit-tested):
- key is a letter and the label starts with it (FIGHT, YES, LEAVE…): legend = the letter,
  sub = the label.
- label equals the key (digits): legend = the digit, no sub.
- `\r`: legend `ENTER`, sub = the label if it is not already ENTER/CONTINUE (e.g. the
  `continue` mode's label). `\b`: legend `⌫`, sub `BACK`. ` `: legend `SPACE`, sub = the
  label (e.g. BUY, STOP).
- d-pad keys: legend = the arrow glyph, sub = the letter and word (`N NORTH`). Keep the
  `aria-label`.
- anything else: legend = label, no sub.
Keep `hotkeyLabel` exported and tested (it is no longer used by the renderer; say so in a
comment) or delete it along with its test; your choice, state it in the report.

### Key shapes and sizes
- Letter/digit caps: 56×56 px, legend 1.25 rem, sub 0.6 rem beneath.
- Wide caps (ENTER, SPACE, PLAY AGAIN, toolbar toggles): same height, min-width 96 px;
  PLAY AGAIN min-width 180 px.
- The d-pad stays a 3×3 grid; the keypad stays 3 columns. Everything still fits at 360 px
  wide (compute it: 3×56 + 2×8 = 184 for the pad plus the side column of two wide caps
  = 96 + 16 gap → 296 px; fine).

### The keyboard case
- `.side` gets the case: `background: var(--case)`, `border-radius: 10px`, padding 12 px,
  and an inner well behind the buttons area: `.buttons` has `background: var(--well)`,
  `border-radius: 8px`, padding 12 px, `box-shadow: inset 0 2px 6px rgba(0,0,0,.4)`.
- A thin dark strip under the canvas and the case (`#app` stays dark `#111`) so it reads
  as a monitor above a keyboard.
- The toolbar sits on the case below the well, left-aligned caps and the seed label in
  `--cap-sub` colour, monospace.
- The error line stays red on the case.
- Landscape: the same, inside the 300 px column (`SIDE_W` in `main.ts` must still match
  the CSS width; include the new padding in the arithmetic and update `SIDE_W`).

### Light/dark
The case and caps are the same in both schemes; only the page background is dark. Remove
`color-scheme: dark` if it makes the caps render oddly; otherwise keep it.

## Tests
- `test/host/legend.test.ts` for `legendFor` covering every rule above.
- Existing host tests stay green.

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0.

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t10/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- An ASCII sketch of the IUNSEW control area and the keypad with the legends.
- The full list of CSS variables with their default values.
- The 360 px and landscape width arithmetic.
- Anything you did not do.
