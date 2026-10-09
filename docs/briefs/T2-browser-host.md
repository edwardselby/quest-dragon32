# T2 — Browser host: VDG renderer, keys, buttons, audio

Tier: Sonnet. Worktree: `.worktrees/t2` (branch `t2`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `src/contract.ts` — `Screen`, `Io`, `InputMode`, `CODE`, the delay constants. Do not
   change it.
3. `docs/porting-notes.md` §3 items 8–9 (CLS codes, ASCII→VDG, semigraphics).
4. The stubs you replace in `src/host/` (`palette.ts`, `font.ts`, `renderer.ts`,
   `keys.ts`, `buttons.ts`, `audio.ts`, `browser-io.ts`, `main.ts`), `index.html`,
   `src/style.css`. Keep every exported name and signature; you may add exports.
5. View `DragonData/docs/Quest_Screenshot_01.png` … `_04.png`. They are the look you are
   reproducing: a 256×192 picture, 32×16 cells of 8×12 pixels.

## You own

`src/host/**`, `index.html`, `src/style.css`, `test/host/**`. Nothing else. The game logic
(`src/game`) and the screen implementation (`src/basic/screen.ts`) are being built by
others in parallel; `src/basic/screen.ts` currently throws. For your demo page build a
`Uint8Array(512)` by hand (or a tiny local `Screen` fake inside `src/host/demo.ts`) rather
than depending on it.

## The VDG picture

- Cell = 8×12 pixels. Screen = 256×192. Draw to a canvas of that size and let CSS scale it
  with `image-rendering: pixelated` to the largest integer multiple that fits the viewport
  (width-limited on phones).
- Codes 64–127: text. 64–95 are `@ A–Z [ \ ] ^ _`, 96–127 are `space ! " # $ % & ' ( ) * +
  , - . / 0–9 : ; < = > ?`. Rendered **black glyph on a green cell**.
- Codes 0–63: the same glyphs inverse: green glyph on a black cell.
- Codes 128–255: semigraphics-4. Colour index `(c >> 4) & 7`, pattern `c & 15`, bits
  8/4/2/1 = top-left / top-right / bottom-left / bottom-right quadrant (each 4×6 pixels).
  Lit quadrants in the colour, unlit quadrants **black**.
- Palette, indices 0–7: green, yellow, blue, red, buff, cyan, magenta, orange. Sample the
  actual values from the screenshots (the board is CLS(6) = cyan; the river is blue
  blocks; the player is a buff block; text cells are the bright green). Export them from
  `palette.ts`.
- Font: hand-draw the 64 glyphs as 5×7 bitmaps placed in the 8×12 cell (1 px left margin,
  2 px top margin is close enough), in `font.ts` as 12 bytes per glyph, MSB = leftmost
  pixel. Uppercase-only, chunky, like the screenshots. Do not copy an emulator's ROM font.
- `Renderer.frame()`: redraw only when `screen.version` changed since the last frame.

## Input

- `KeyLatch`: a one-slot latch. `put(key)` replaces whatever is there (newest wins).
  `take()` returns and clears it, or `''`. `wait()` resolves with the next key (taking it);
  if a key is already latched it resolves at once.
- `mapKey(ev, mode)`: `KeyboardEvent.key` → game key. Letters uppercase; digits; `Enter` →
  `'\r'`; `Backspace` → `'\b'`; space → `' '`. In a `choice` mode whose keys include N/S/E/W,
  `ArrowUp/Down/Right/Left` map to N/S/E/W. Everything else → `null`.
- `buttonsFor(mode)`: `choice` → one button per key using the labels; `yesno` → YES ("Y")
  and NO ("N"); `continue` → the label ("\r") plus the alt if present; `number` → 0–9,
  ⌫ ("\b"), ENTER ("\r"); `stop` → STOP (" "); `none` → [].
- `BrowserIo`: wires the latch, `setInput` renders the buttons into a container, `delay(ms)`
  waits `ms / speed`, `sound(tone, dur)` plays via `Beeper` for `dur * SOUND_UNIT_MS /
  speed` ms and resolves when done. `speed` default 4 (Snappy); 1 is Classic.

## Audio
- `toneToHz(tone)`: `45670 / (263.3 - tone)` (tone 89 ≈ 262 Hz, 176 ≈ 523 Hz). Clamp tone
  to 1..255.
- `Beeper`: WebAudio square wave (or a soft square via a low-pass) at modest gain; `unlock()`
  creates/resumes the `AudioContext` from a user gesture; `muted` silences but still waits
  the duration.

## Page (`index.html`, `main.ts`, `style.css`)
- Dark page; the canvas centred; under it a button bar (flex-wrap, big tap targets, 44 px
  min) and a small toolbar: Classic/Snappy toggle, mute. Phone-width friendly: no horizontal
  scroll at 360 px wide.
- `main.ts`: if the URL has `?demo`, render a demo screen: all 256 codes in order (16 rows
  of 16 codes... use 32 columns: rows 0–7 show codes 0–255, rows 8–15 show a mock of
  screenshot 02's layout: a cyan board, a blue river row, a buff player block, "+", "=",
  "/\" cells, the three tower codes, and row 15 reading `WHAT NOW SIRE?` with code 143 at
  1535). Otherwise, for now, show the demo too (the game is not wired until T5). Wire a
  keyboard listener and the button bar to the latch and show the latched key somewhere
  visible so the input path can be checked by hand.

## Tests (`test/host/`, node environment, no DOM)
- `keys.test.ts`: `mapKey` table; latch newest-wins and `wait()` semantics.
- `buttons.test.ts`: every `InputMode` kind.
- `audio.test.ts`: `toneToHz(89)` ≈ 262 ±5, `toneToHz(176)` ≈ 523 ±10, clamping.
- `font.test.ts`: 64 glyphs, each 12 bytes, none blank except space, no bit set in column 0
  or beyond column 6 (the 5-wide glyph plus margin).
- `palette.test.ts`: 8 entries, valid hex.
Keep `renderer.ts` free of logic that needs a DOM to test; the drawing itself is checked by
eye on the demo page.

## Gate
```
npm run build && npm test
```
Run it from your worktree; must exit 0. Also run `npm run dev` once, open
`http://localhost:5173/?demo`, and describe what you see in the report (the orchestrator
will look too).

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t2/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- The palette values you chose and why.
- Anything in the contract that got in your way.
- Anything you did not do.
