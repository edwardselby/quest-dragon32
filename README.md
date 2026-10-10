# Quest (Dragon 32) in the browser

A browser port of *Quest*, the 1981 Dragon 32 BASIC adventure by R. J. Retelle / Aardvark
Technical Services, published by Dragon Data (catalogue A0502). The game logic is a line-by-line
TypeScript port of the BASIC recovered from the original tape; it draws onto a 32x16 VDG-style
text screen rendered to a canvas. Plain TypeScript + Vite + Vitest, no framework.

## Run

```
npm install
npm run dev      # dev server (Vite)
npm run build    # type-check and production build
npm test         # unit tests
```

On your phone: `npm run dev -- --host`, then open the Network URL Vite prints (e.g.
`http://192.168.1.84:5173/`) on the phone; both devices must be on the same Wi-Fi.
The page has a web manifest, so "Add to Home Screen" opens it standalone (no service worker,
so it needs the server or hosting to be reachable).

## Controls

- Keyboard: letters, digits, Enter, Backspace and Space, exactly as the game asks for them.
  Arrow keys move N/S/E/W whenever the game is asking for a direction.
- On-screen buttons under the canvas follow whatever the game is asking for: a d-pad plus
  the other actions at the main prompt, a phone-style keypad for numbers, and a centred row
  for Y/N, Enter and other choices, so it plays on a phone. The buttons are styled as Dragon 32 keycaps (pale grey caps, black
  legends, cream case); each shows the key and, beneath it, what it does. Colours are CSS
  variables on `:root` in `src/style.css`. The canvas scales to fill the
  window (whole-number scale when it can, fractional on small screens).
- When a game ends (dead, won, or a Classic BASIC error) a PLAY AGAIN button appears; Enter works too.

## Saving

- The game autosaves at every WHAT NOW SIRE? prompt, in `localStorage` (key `quest.save`).
- Reloading the page with a save shows the saved screen with **RESUME** (or Enter) and
  **NEW GAME** buttons. RESUME puts you back at that turn's prompt with the same dice;
  NEW GAME discards the save.
- Nothing inside a turn is saved: a refresh mid-battle, mid-market or mid-search goes back to
  the start of that turn.
- The save is deleted when the game ends (dead, won or error). With `?seed=` and a save, RESUME
  continues the saved game and NEW GAME uses the URL seed.

## Toolbar

- **Fixed / Classic**: one toggle for the rules and the timing, remembered in `localStorage`
  (`quest.mode`). It takes effect at once, in the running game too.

  **Fixed** (default) plays with every bug fix listed in `docs/porting-notes.md` §4 (you can
  leave the Morlock's tower, USE never moves you, number entry takes digits only, paged lists
  start on a clean screen, and so on), with delays and sounds at 2x speed. The fight screen's
  LUCK numbers are the exception: they tick at the Dragon's own pace (about 12 a second) in
  both modes.

  **Classic** is the 1981 program exactly, bugs and all, at the original Dragon timing. It can
  end with a real 1981 BASIC error such as `?RG ERROR IN 5130`, printed the way the Dragon
  printed it; PLAY AGAIN then starts a new game.
- **Sound on / Muted**: remembered in `localStorage`.
- **seed N**: the random seed of the current game.

## URL parameters

- `?seed=12345` replays the same game (same dice, same map). PLAY AGAIN keeps the seed. Must be
  a whole number from 0 to 4294967295; anything else is ignored and a random seed is used.
- `?demo` shows the renderer/keyboard demo screen instead of the game.

## Original material and notes

- `DragonData/` holds the original tape image, manual scans and the recovered listing
  (`DragonData/source/QUEST.bas`). Never edited.
- `docs/porting-notes.md` is the port spec, including the table of deliberate bug fixes.

## Manual playtest checklist

1. Load the page: title screen shows; any key (or button) continues.
2. Set-up prompts accept input; the map appears.
3. Move N, S, E and W with keys and with arrow keys; the player block moves.
4. Walk into a river without a boat: refused with a message.
5. Open the inventory (I) and leave it again.
6. Enter a city: buy an item, then sell one; gold changes correctly.
7. Reach a castle holding the key: entry works; without it, it does not.
8. Trigger an encounter: try attack, run, and a friendly meeting.
9. Reach the tower and play through to the end.
10. Die (or win): PLAY AGAIN appears; click it and Enter both start a fresh game.
11. Reload with `?seed=42` twice: the map is identical.
12. Toggle Fixed/Classic and Mute; reload and confirm they stick.
13. At 360 px width: no horizontal scroll, buttons wrap, all targets are easy to tap.
14. Move a few turns, refresh, press RESUME: the map, position, men and inventory are as
    they were. Refresh again and press NEW GAME: a fresh game starts.
15. Portrait at 360 px wide: no horizontal scroll, buttons reachable with a thumb.
16. Landscape phone (e.g. 740x360): canvas and buttons side by side, nothing scrolls.
17. Add to home screen and open it: standalone, no browser chrome.
18. Sound plays after the first tap (iOS Safari included).
19. Toggle Classic, walk to the tower and press L at ATTACK OR LEAVE?: it attacks (B1); toggle back to Fixed.

## Provenance

Text/strategy adventure by R. J. Retelle / Aardvark Technical Services, licensed to Dragon Data
Ltd (catalogue A0502). The copyright string in the program says 1981.

- `DragonData/Quest_1982_DragonData_cas/Quest (1981)(Dragon Data).zip`: TOSEC cassette image,
  from the archive.org mirror `netmanyagi_dragon-data-dragon` of the "Dragon Data Dragon - Games -
  [CAS]" TOSEC set. The `extracted/` folder holds the unzipped `.cas` (12053 bytes).
  sha256 of the .cas: `ee6e8a0b44e1e349034f1a5e5fc2dc2358d12041c650d856d883c913c49a3cee`
- `DragonData/docs/`: manual scans (6 pages), tape inlay photo and 4 screenshots from
  https://archive.worldofdragon.org/index.php?title=Quest
- `DragonData/source/QUEST.bas`: the BASIC program detokenised from the tape (233 lines). No
  published listing of this game exists; this was recovered from the tokenised BASIC on the tape.
- `tools/cas2bas.py`: the Dragon .cas parser / BASIC detokeniser used to produce QUEST.bas. The
  dump has bit-slips between blocks, so it scans bit by bit for sync bytes and accepts a block
  only when its checksum validates. All 47 blocks validated.

The Dragon Archive's own download (`Quest (1982)(Dragon Data)[!].zip`) was returning HTTP 500 on
2026-10-09; the TOSEC file is a different dump and has not been compared against it.
