# Quest (Dragon 32, 1981) in the browser

**Play it: https://edwardselby.github.io/quest-dragon32/**

A browser port of *Quest*, the 1981 Dragon 32 BASIC adventure by R. J. Retelle / Aardvark
Technical Services, published by Dragon Data (catalogue A0502). No published listing of the
game exists; this one was recovered from the cassette image, then ported by hand, line by
line, to TypeScript. It draws onto a 32x16 VDG-style text screen on a canvas, with the map
living in screen memory exactly as it did on the Dragon, and plays with a keyboard or with
on-screen Dragon 32 keycaps on a phone. Plain TypeScript + Vite + Vitest, no framework, no
BASIC interpreter.

<p align="center">
  <img src="docs/screenshots/title.png" width="384" alt="Title screen">
  <img src="docs/screenshots/map.png" width="384" alt="The map: river, mountains, swamp, the Morlock's tower">
</p>
<p align="center">
  <img src="docs/screenshots/market.png" width="384" alt="The city market">
  <img src="docs/screenshots/fight.png" width="384" alt="A fight: men, weapons, experience and luck">
</p>
<p align="center">
  <img src="docs/screenshots/desktop.png" width="600" alt="The page on a desktop: canvas and keycap controls">
</p>
<p align="center">
  <img src="docs/screenshots/phone.png" width="240" alt="On a phone, portrait">
  <img src="docs/screenshots/phone-landscape.png" width="520" alt="On a phone, landscape">
</p>

## The game

You lead ten men across a wilderness: a river that needs a boat, mountains, a swamp, two
cities with markets, castles, ruins, caves and towers to search for gold and the large key,
and bands of pilgrims, wizards, ogres and soldiers who may trade, join you or attack. The
object is the dreaded Morlock's tower in the south-east corner, which needs siege towers and a
large, well-fed, well-armed company. Feed your men every ten moves or they start dying.

## Run it locally

```
npm install
npm run dev      # dev server (Vite)
npm run build    # type-check and production build
npm test         # 315 unit, scenario and fuzz tests
```

On your phone: `npm run dev -- --host`, then open the Network URL Vite prints on the phone;
both devices must be on the same Wi-Fi. The page has a web manifest, so "Add to Home Screen"
opens it standalone.

## Controls

- **Keyboard**: letters, digits, Enter, Backspace and Space, exactly as the game asks for
  them. Arrow keys move N/S/E/W whenever the game is asking for a direction.
- **On-screen keycaps** follow whatever the game is asking for: a d-pad plus the other
  actions at the main prompt, a phone-style keypad for numbers, and a row for Y/N, Enter and
  other choices. Each cap shows the key and, beneath it, what it does.
- When a game ends (dead, won, or a Classic BASIC error) a PLAY AGAIN button appears; Enter
  works too.

## Saving

- The game autosaves at every WHAT NOW SIRE? prompt, in `localStorage`.
- Reloading the page with a save shows the saved screen with **RESUME** (or Enter) and
  **NEW GAME**. RESUME puts you back at that turn's prompt with the same dice.
- Nothing inside a turn is saved: a refresh mid-battle, mid-market or mid-search goes back to
  the start of that turn. The save is deleted when the game ends.

## Fixed and Classic

One toolbar toggle, remembered in `localStorage`, that takes effect at once:

- **Fixed** (default) plays with every bug fix listed in [`docs/porting-notes.md`](docs/porting-notes.md)
  §4: you can leave the Morlock's tower (the listing has `IF2THEN6050`, always true), USE
  never moves you, number entry takes digits only, paged lists start on a clean screen and
  offer L=LIST at the drop prompt, and so on. Delays and sounds run at 2x speed.
- **Classic** is the 1981 program exactly, bugs and all, at the original Dragon timing. It can
  end with a real 1981 BASIC error such as `?RG ERROR IN 5130`, printed the way the Dragon
  printed it.

The fight screen's LUCK numbers tick at the Dragon's own pace, about 12 a second, in both
modes: the original paced that loop with `SOUND 250,1`, and speeding it up made the numbers
unreadable.

Other toolbar items: **Sound on / Muted**, and the random **seed** of the current game.
`?seed=12345` on the URL replays the same game (same dice, same map); `?demo` shows the
renderer's character set.

## How the port works

- `DragonData/source/QUEST.bas` is the recovered listing, 233 lines. `docs/porting-notes.md`
  is the spec: a walk-through of every routine, the Dragon BASIC semantics the port has to
  honour (RND, −1/0 booleans, non-short-circuit AND/OR, PRINT@ scrolling, PEEK/POKE of the
  screen), the table of deliberate deviations and how Classic mode emulates ROM errors.
- `src/basic/`: the bits of the Dragon that matter. `RND`, number formatting, and the 32x16
  screen as one `Uint8Array(512)` shared by PRINT and PEEK/POKE. The map lives in it, the
  terrain under the player is read back with PEEK, and the renderer only reads it.
- `src/game/`: the port, one function per BASIC routine, with `// 1084` line comments and the
  original variable names (`s.M`, `s.TW`, `s.O[i][c]`). Top-level GOTO flow is a `switch (pc)`
  state machine over the listing's labels; `INKEY$` loops become `await io.waitKey()`.
- `src/host/`: the canvas renderer with a hand-drawn 5x7 font, the keycap controls, a
  one-slot key latch (a key pressed during a delay is kept for the next prompt, as on the
  hardware), a WebAudio beeper for SOUND, the save system and the page.
- `test/`: unit tests for the BASIC runtime, scenario tests that inject state and force dice
  through a scripted Io, a regression test for every fix in each mode, and a fuzz run of 100
  seeds x 500 random keys in both modes. `npm run shots` regenerates `docs/screenshots/` from
  the screen buffer with the same font and palette the canvas uses.
- `tools/cas2bas.py`: the Dragon `.cas` parser and BASIC detokeniser that produced the
  listing. The dump has bit-slips between blocks, so it scans bit by bit for sync bytes and
  accepts a block only when its checksum validates. All 47 blocks validated.

## Provenance and rights

The game is © 1981 R. J. Retelle / Aardvark Technical Services, licensed to Dragon Data Ltd.
This repository contains the recovered listing and four screenshots from the
[Dragon Archive](https://archive.worldofdragon.org/index.php?title=Quest) for study and
preservation; they are not covered by the MIT licence on the port (see [LICENSE](LICENSE)).
If you hold the rights and want them removed, open an issue.

The cassette image and the manual scans are deliberately not in the repository. The tape is
the TOSEC file `Quest (1981)(Dragon Data).cas` (12053 bytes, sha256
`ee6e8a0b44e1e349034f1a5e5fc2dc2358d12041c650d856d883c913c49a3cee`) from the
"Dragon Data Dragon - Games - [CAS]" set mirrored on archive.org; the manual is on the Dragon
Archive page above. Put the `.cas` under `DragonData/` and run `tools/cas2bas.py` on it to
reproduce `QUEST.bas`.

The port was written in a pair-programming session with Claude (Anthropic); the commit
trailers say which.
