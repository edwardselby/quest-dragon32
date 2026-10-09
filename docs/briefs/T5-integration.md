# T5 — Wire the game into the page; polish

Tier: Sonnet. Worktree: `.worktrees/t5` (branch `t5`). Do not commit. Do not push.

## Read first, in this order

1. `CLAUDE.md`
2. `src/contract.ts`
3. `src/host/*.ts`, `index.html`, `src/style.css` — T2 built these; `main.ts` currently
   shows a demo screen. `browser-io.ts` has `BrowserIo` with `latch`, `beeper`, `mode`,
   `speed` and a `buttonsEl` option. `keys.ts` has `mapKey(ev, mode)` and `KeyLatch`.
4. `src/basic/screen.ts` (`VdgScreen`), `src/basic/rnd.ts` (`Mulberry32`),
   `src/game/quest.ts` (`Quest.run()` returns `GameResult`; `title()`, `init()`).
5. `test/host/*` for the existing tests you must keep green.

## You own

`src/host/**`, `index.html`, `src/style.css`, `README.md`, `test/host/**`. Nothing else.
Do not touch `src/game`, `src/basic`, `src/testing`, `src/contract.ts` or tests outside
`test/host`.

## What to build

### `main.ts`
- Build: `screen = new VdgScreen()`, `io = new BrowserIo({ buttonsEl })`, `rng = new
  Mulberry32(seed)`, `renderer = new Renderer(canvas, screen)`, and a
  `requestAnimationFrame` loop calling `renderer.frame()`.
- Seed: `?seed=<int>` from the URL if present, else `crypto.getRandomValues`. Show the
  seed in the toolbar as a small "seed 12345" label so a game can be replayed.
- Keyboard: one `keydown` listener on `window`; `mapKey(ev, io.mode)`; if non-null,
  `ev.preventDefault()`, `io.beeper.unlock()`, `io.latch.put(key)`. Ignore events with
  Ctrl/Meta held.
- Run: `new Quest({ screen, io, rng }).run()`. When it resolves (`dead` or `won`), show a
  PLAY AGAIN button (and accept Enter); on click create a fresh `Quest` with a new seed
  (keep `?seed` if it was given) and run again. Surface any unexpected exception as a
  visible red line under the canvas, not just the console.
- Keep `?demo` working (the T2 demo), but the default URL runs the game.

### Toolbar
- **Snappy / Classic** toggle: sets `io.speed` to 4 or 1. Default Snappy. Persist the
  choice in `localStorage` (wrapped in try/catch).
- **Mute** toggle: `io.beeper.muted`. Persisted the same way.
- The seed label.
- Remove the "Last key" debug line from the demo wiring in the game view (fine to keep it
  in `?demo`).

### Layout and mobile
- Dark page, canvas centred and scaled to the largest integer multiple that fits both the
  viewport width (minus 16 px gutters) and the height left over after the button bar.
  `image-rendering: pixelated`. No horizontal scroll at 360 px.
- Button bar under the canvas: `flex-wrap`, min 44×44 px targets, readable labels. The
  number pad (12 buttons) should wrap into rows of 4 or so on a phone.
- The canvas or page should not steal focus from the buttons; keyboard works without
  clicking anything first.

### README.md
Replace the current README with: what this is (one paragraph, credits: Dragon Data /
R. J. Retelle / Aardvark Technical Services, 1981), how to run (`npm install`, `npm run
dev`, `npm run build`), controls (keys and buttons, arrows), the toggles, `?seed=` and
`?demo`, where the original tape and listing live (`DragonData/`), a pointer to
`docs/porting-notes.md` for the bug fixes, and a **manual playtest checklist** (10–15
lines: title → map → move each direction → river without boat → inventory → city buy and
sell → castle with key → encounter attack/run/friendly → tower). Keep the provenance
details that are in the current README (archive sources, sha256) in a "Provenance"
section.

## Tests (`test/host/`)
Keep the existing ones green. Add `seed.test.ts` for the seed-parsing helper (export it
from a small pure module, e.g. `src/host/seed.ts`): `?seed=42` → 42, missing → undefined,
garbage → undefined, negative/float → undefined.

## Gate
```
npm run build && npm test
```
From your worktree. Must exit 0. Also start `npm run dev` on a free port, `curl` the root
to confirm it serves, and stop it. You cannot see the page; describe what it does.

## Scratch
`/tmp/claude-1000/-home-edward-Projects-quest/t5/`.

## Report back
- Gate output (last 10 lines), `git status --short`, `git diff --stat`.
- How the game is started and restarted, in three sentences.
- Anything in the host code from T2 you had to change and why.
- Anything you did not do.
