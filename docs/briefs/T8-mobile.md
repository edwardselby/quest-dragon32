# T8 — Mobile pass

Tier: Sonnet. Worktree: `.worktrees/t8` (branch `t8`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `index.html`, `src/style.css`, `src/host/main.ts` (`fit()`, `startGame`, `offer`,
   PLAY AGAIN), `src/host/browser-io.ts` (`setInput` layouts), `src/host/audio.ts`
   (`Beeper.unlock`), `src/host/renderer.ts` (`PIXEL_W`, `PIXEL_H`).
3. `README.md` (Run, Controls, checklist).
4. `test/host/*` — keep green.

## You own

`index.html`, `public/**` (new), `src/host/**`, `src/style.css`, `README.md`,
`test/host/**`. Nothing else. No new dependencies.

## What to build

The page already has on-screen buttons, width-fill scaling below 2x, and 44 px targets.
Make it behave like a proper phone page.

### 1. Touch behaviour
- `button { touch-action: manipulation; user-select: none; -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent; }` and the same `user-select` on the canvas.
- `html { overscroll-behavior: none; }` so a drag does not pull-to-refresh mid-turn.
- Give pressed buttons visible feedback with `:active` (already there) and make sure the
  d-pad and keypad buttons do not trigger text selection or the magnifier on long press
  (`-webkit-touch-callout: none`).
- Viewport meta: `width=device-width, initial-scale=1, viewport-fit=cover`. Pad `#app`
  with `env(safe-area-inset-*)` on each side in addition to the 16 px.
- Add `<meta name="theme-color" content="#111">` and `<meta name="apple-mobile-web-app-capable" content="yes">`.

### 2. Landscape phones
With `(orientation: landscape) and (max-height: 520px)`:
- `#app` becomes a row: canvas on the left, a column on the right holding the buttons,
  then PLAY AGAIN, then the toolbar, then the error line. Vertically centred, 12 px gap.
- `fit()` must know which layout is active. Detect it with
  `matchMedia('(orientation: landscape) and (max-height: 520px)').matches`. In row
  layout: `availH = innerHeight - paddings - 8`; `availW = innerWidth - paddings -
  (width of the right column) - gap - 16`. Same scale rule as now (integer if >= 2, else
  fractional, never below 1). Re-run `fit()` when that media query changes
  (`addEventListener('change', fit)`).
- The right column has a fixed width that fits the d-pad plus side column (about 300 px
  at the current sizes); the toolbar wraps inside it.
- Verify by arithmetic for 740×360 (a phone in landscape): expect the canvas about
  (740 - 32 - 300 - 28) / 256 ≈ 1.48 by width and (360 - 32 - 8) / 192 ≈ 1.67 by height,
  so ≈ 1.48 → about 379×284. Write the numbers down in your report.

### 3. Install to home screen (no service worker)
- `public/manifest.webmanifest`: name "Quest", short_name "Quest", `start_url: "./"`,
  `display: "standalone"`, `background_color` and `theme_color` `#111`, `orientation:
  "any"`, icons: one 192×192 and one 512×512 PNG.
- Generate the icons yourself: write a small Node script in your scratch dir that draws
  a green 32×32-style block "Q" pixel glyph onto a dark background and writes PNGs with
  no dependencies (encode the PNG by hand: zlib via `node:zlib`, CRC via a table). Put them
  in `public/icon-192.png` and `public/icon-512.png`. Keep each under 10 KB.
- `<link rel="manifest" href="./manifest.webmanifest">` and
  `<link rel="apple-touch-icon" href="./icon-192.png">` in `index.html`. Use relative
  paths; `vite.config.ts` sets `base: './'`.
- Confirm `npm run build` copies `public/` into `dist/` and that `dist/index.html`
  references the manifest relatively.

### 4. Playing from a phone on the LAN
- `package.json` is not yours, so document the command instead: in README "Run", add
  "On your phone: `npm run dev -- --host`, then open the Network URL Vite prints
  (e.g. `http://192.168.1.84:5173/`) on the phone; both devices must be on the same
  Wi-Fi."
- Add checklist items: portrait at 360 px wide (no horizontal scroll, buttons reachable
  with a thumb), landscape (canvas and buttons side by side), add to home screen and open
  it (standalone, no browser chrome), sound after the first tap.

### 5. Sound on iOS
`Beeper.unlock()` is called from button clicks and key presses. Check it resumes a
suspended `AudioContext` (iOS suspends it until a user gesture) and that it is also called
on `touchstart`/`pointerdown` of the button area, not only `click`, so the first tap
unlocks audio before the game's first `sound()`.

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0. Also `ls -la dist/` after the build and confirm the
manifest and both icons are there.

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t8/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`, `ls dist`.
- The landscape `fit()` arithmetic for 740×360 and 915×412.
- Anything you did not do.
