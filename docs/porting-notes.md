# Porting notes: QUEST.bas → TypeScript

Status: current. The spec for the port. `DragonData/source/QUEST.bas` is the source of truth;
when this document and the listing disagree, the listing wins and this document gets fixed.

The game: *Quest*, Dragon Data A0502, by R. J. Retelle / Aardvark Technical Services, 1981.
233 lines of Dragon BASIC. The manual (pages 3 and 4; scans kept locally, not in the repository, see README) covers the rules;
screenshots `DragonData/docs/Quest_Screenshot_01..04.png`.

## 1. Shape of the program

- The 15×32 map is held **in screen memory** (addresses 1024..1535 = 32 cols × 16 rows).
  Row 15 is the message line (`PL=480`). Player row `A` 1..15, column `B` 1..32, address
  `N = C + B + A*L` with `C=991, L=32`, i.e. `1024 + (A-1)*32 + (B-1)`.
- Row 8 (1248..1279) is the river (code 175, blue block); crossing needs a Small Boat.
  Mountains `/\` (codes 111/92) in rows 0..6, cols 18..31; swamp `=` (125) in an 11×4 patch
  at `SL`. The Morlock's tower is codes 216,220,212 at 1497..1499; stepping on 220 starts
  the endgame. Terrain under the player is read back with `PEEK` (`S1`).
- 28 places `D(i,1..4)`: code/type (212 castle, 214 ruin, 99 cave, 94 tower, 107 city,
  80/87/79/83 bands P/W/O/S), row, col, flag (1 hidden, 0 seen, −1 looted). 1..2 cities,
  3..22 sites, 23..28 roaming bands.
- 17 items `O(i,1..6)`: qty, weight, base price, combat value, market stock, market price.
  1 siege towers, 2 small boat, 3 grappling hooks, 4 oil lamps, 5 axes, 6 shovels, 7 rope,
  8 leather jerkins, 9 chain mail, 10 plate armor, 11 shields, 12 broad swords, 13 long
  bows, 14 crossbows, 15 rations, 16 large key, 17 gold coins.

## 2. Routines by line range

- **10-15, 13000-14200: title screen.** Line 13100 prints 32 characters at position 480 ending with `;`. The cursor passes 511 and the whole screen scrolls up one row (screenshot 1: border on row 0, row 15 blank). Line 15 waits for any key while churning RND; in the port that is just `waitKey()`.
- **20-30: new-game values.** Gold = RND(155)+100. SP, ST, CH random. M=10, MC=6, PL=480, L=32, BQ=223, S1=BQ. C=991. Message strings D$ ("WANT TO"), W$, E$, H$, M$, Y$, R$.
- **40-80: DATA.** `D$(1..9)`: "212CASTLE", "214RUIN", "99 CAVE", "94 TOWER", "107CITY", "80 PILGRIMS", "87 WIZARDS", "79 OGRES", "83 SOLDIERS" (`VAL` = code, `MID$(…,4)` = name). `O$(1..17)` item names. `O(I,2..4)` from line 60 in groups of three (weight, price, value); empty fields are 0. Line 80: D(3..28,1) = five rounds of 212,94,99,214 then 80,80,87,79,83,83.
- **83-120: world generation.** 85: cities, D(1) rows 1-6, D(2) rows 9-14, col RND(30)+1, visible. 85-100: twenty sites and six bands hidden (D(,4)=1); row RND(14) re-rolled if 8; col RND(30)+1; coordinates unique (95 retries at 90). 100-110: items 8-14 each 50% chance of RND(8); rations RND(25)+15. Player A=RND(7), B=RND(32). SL=RND(384)+1024. GOSUB 9000 draws; N set. 120: totals (3030) and speed (6100).
- **1000-1009: start of turn.** 5900 death check; EG+1. If DF skip weight check, else recompute TW, WV, SP; if TW > M*100: "CARRYING TOO MUCH!", forced inventory (3000), redraw, back to 1000. Prompt "WHAT NOW SIRE?" keys IUNSEW.
- **1020-1067: commands.** ON Q GOSUB 3000, 5000; Q=1/2 redraw map. N: A−1, S: A+1 (≤15), E: B+1 (≤32), W: B−1. 1065-1067: on row 8 without a boat: "YOUR MEN CAN'T SWIM!", A=A−1 (A+2 if moving north).
- **1070-1080: food.** F+1 per turn; at 10, F=0 and rations −= M/2. Below M: "FOOD LOW!". Below M/2: RND(M/3) men die.
- **1084: site detection.** MC+1. If (A,B) matches any D(I): POKE N,S1 (N is still the old address) and go to 7000.
- **1090: terrain.** POKE N,S1; compute new N; S1=PEEK(N) unless already 207.
- **1100-1170: terrain report.** Clear DF, SWF, MF. "YOU ARE IN THE " + WILDERNESS / RIVER (A=8) / MOUNTAINS (B>18, A<8; MF=1, F+=.5) / SWAMP (S1=125; SWF=1). S1=220: "SHADOW OF" / "THE DREADED MORLOCK'S TOWER!" → 6000. 1150 step sound (three SOUNDs). Print, POKE N,207, GOSUB 9100.
- **1200-1291: reveal nearby.** Every D within 2 on both axes: if hidden, make visible; if band, BT=Y; print "<NAME> NEAR". A>12 and B>22: "CITADEL NEAR".
- **1300-1305: hazards.** Swamp: 50% "2 MEN ARE STUCK IN QUICKSAND!", M−2, DF=1, skip 1305. Mountains: 50% "2 MEN FELL INTO A DEEP RAVINE!", M−2, DF=1.
- **1319-1370: bands move.** Not while BT. BC counts to 3. 1330-1360: every visible band hidden and its cell set to BQ; new random spot (row 1-15 not 8, any col, no clash). 1360: if EX>0, 20% chance a random band lands on the player → GOTO 1084 (encounter). 1370 redraw player, GOTO 1000.
- **2000-2010 `getChoice(keys)`:** waits for a key; returns 1-based index in A$ or 0. Uses I.
- **2100-2140 `inputNumber()`:** clears status line, collects and echoes keys at PL; Enter returns VAL(A$); ASC 8 restarts.
- **3000-3185: inventory.** 3000-3010 title/header, F1=0. 3030-3058 totals (TW = Σ qty*weight; WV = Σ min(qty,M)*value); when F1=0 list items, pausing every 7 rows (8904). 3070: Q=3 (from USE) returns. 3080 weight and capacity. 3085: Z=5 (city) → selling 8700. 3090-3160 drop dialogue.
- **3500-3510: step off a site.** Z=0, BC=3, BT=0, B±1 at random, recompute N.
- **5000-5060: USE.** List inventory, "WHICH ITEM?". 5020: key(16)+castle(Z=1), shovels(6)+ruin(2), lamps(4)+cave(3), hooks(3)+tower(4) → 5100. 5030: rope(7) with DF → 5600. Else "<ITEM> - NO EFFECT", "SOMETHING ELSE?".
- **5100-5400: exploring.** Redraw, "YOU'RE IN A <NAME>", J=0. "SEARCH OR LEAVE?" S searches, else leave. Each search J+=10. 10% ambush: SF=Z, SU=1, Z=9 → 7300. Else chest chance J%. Chest: 10% trap kills RND(2) (RND(5) if M>20). D(AL,4)=−1 already: "IT'S EMPTY!". Else set −1; LARGE KEY (20%, only if none) or RND(500)+50 gold. 5350 "BETTER LEAVE NOW!", Q=0, → 5130 (step off, RETURN).
- **5600-5610: rope.** 80% breaks (lose one rope); 20% "YOU SAVED THEM", M+2.
- **5900: death check.** "ALL YOUR MEN ARE DEAD!" END.
- **6000-6050: tower.** Warn if TW<2400 or no siege towers. "WANT TO" then "ATTACK OR LEAVE?". Leave (6040): 30% arrow volley kills RND(M/10); A−1; → 1084. Attack (6050): FA=1, BM=RND(40)+160, IW=20, SU=0 → 7470.
- **6100-6120: speed.** SP = 10 − (smallest k in 1..9 with 10k ≥ TW/M); none → 0.
- **7000-7090: arriving.** AL=I. Z from code. Z>5 → encounter. Else "YOU'VE COME TO A <NAME>" + blocking message → 1000.
- **7100-7220: city.** Restock if MC≥6: items 1-14 each 50% stocked (no siege towers if A>8); qty RND(20) (siege towers 1), price base − RND(base/4); rations always, qty RND(100)+M. Keys LBMI: L leaves (3500, redraw, 1000); I inventory → selling; B/M market.
- **7300-7340: encounter intro.** BM = RND(M+M/4)+INT(EG/10); BS, BX, SB random; BI=BM. Pilgrims/wizards: "THEY HAVE AN ESCORT!". IW=RND(8)+10 if EX>2; LIGHTLY (<6) / WELL (6-14) / HEAVILY (15+) armed. SU set → 7450.
- **7400-7450: choice.** A: 50% surprise for the player (SU=−1). R → 7800. F → 7900. 7450 prints surprise.
- **7470-7510: round.** CLS; table MEN/WEAPONS/EXPERIENCE/LUCK; luck numbers flash until a key (7480). TW = WV+I+ST*5+EX*5 (÷5 at tower without siege towers). WT = BW+J+SB*2+BX*2. Losses via −1/0 booleans (7500). "SURVIVORS". BM=0 → 7950. BM<BI/4: 50% surrender (7901). Else "FIGHT, RUN OR TERMS?".
- **7800-7830: run / terms.** Run: away if SP>BS (fix B3), or 10%, or at tower; else "THEY CAUGHT YOU!" surprise round. Terms: win if TW*RND(10)*CH > WT*RND(100) (never at tower) → RND(BM) join; else "THEY ATTACKED ANYWAY!".
- **7900-7930: friendly / aftermath.** Friendly if RND(10) ≤ CH → RND(BM) join. 7901-7920 join + loot items 8-15 + gold unless 10% "NO GOLD". 7930: EX+1, "READY TO GO ON?"; SF → back to site; else redraw → 1330.
- **7950-7960: won.** Tower → 9500. Else "YOU WON!", BM=2, salvage via 7910.
- **8000-8090: market list**, paged by 8900 (SPACE → buy).
- **8100-8430: buy/haggle.** V = price − RND(price/4); OL = 3+RND(4) (+5 if V>150). Offer ≥ V: done. 1/30 accept anyway; 1/20 OL+10; 1/100 V doubles. < V/3: "NOT INTERESTED!". Lower than last offer or same offer thrice: "YOU'RE WASTING MY TIME!", price +25%. Else V cut 6-20% (not below offer), counter-offer; rejected counters count OC up to OL. "HOW MANY?" with stock/gold checks.
- **8700-8810: sell.** Offer base/(3..5). Refuse → name a price; he raises 11-30% until it meets; asking more than previous ask (HB starts base+1) ends it.
- **8990:** V −= RND(V/4).
- **9000-9120: draw map.** CLS(6) → 223. Swamp 11×4 at SL (each cell 50%). River 1248-1279 (175). Mountains rows 0-6, cols 18-31 (each pair 40%). Tower 1497-1499 (216/220/212). 9100 player (207). 9110 every D with flag<1.
- **9500: victory.** Fanfare, messages, END.
- **10000/10005/10006 long delays (`DELAY_MSG`); 10010 clear status line (31 spaces at PL then POKE 1535,143); 20000 short delay (`DELAY_TICK`); 12000 unused.**

### Variables

M men · MC turns since restock (start 6) · EG elapsed turns · EX experience (+1 per encounter, even after running) · F food clock · TW carried weight, overwritten with battle total at 7490 · WV weapon value · SP speed 0-9 · ST strength RND(10) · CH charisma RND(6) · A,B row/col · N screen address (not updated while on a site) · C,L,PL = 991,32,480 · S1 saved code under player · BQ 223 · SL swamp origin · Z location type 1-9 (0 after leaving) · AL D() index of current site · BT band nearby · BC band-move counter · DF men in danger (rope; skips weight check) · SWF,MF swamp/mountain flags · SU surprise (1 you, −1 them) · FA final assault · BM,BI band men now/at start · BW,IW band weapon total/level · BX,SB,BS band experience/strength/speed · V price/offer · HB,HC best offer / repeat count · OC,OL rejected counters / patience · Q choice index, typed number, flag (3 = from USE) · F1 compute-only · ZL rows on page (99 = stop and buy) · VF unused · SF site saved during ambush · WT delay counter and enemy battle total · P,QT,I,J,K,X,Y,ZZ temporaries · D$ scalar ("WANT TO") vs D$() array; O vs O() separate.

O(I,c): 1 qty, 2 weight, 3 base price, 4 combat value, 5 market stock, 6 market price (row 0 exists, zeros). D(I,c): 1 code, 2 row, 3 col, 4 flag; rows 1-2 cities, 3-22 sites, 23-28 bands (P,P,W,O,S,S).

Port style: keep the BASIC names (`s.M`, `s.TW`, `s.O[i][c]` with index 0 present) and a
`// 1084` comment on each block. Loop temporaries (I, J, K, X, Y, ZZ, P, QT) can be locals,
except: `AL = I` at 7000 takes I from the 1084 loop; 5100 resets `J = 0` after the map
redraw clobbers it; `WT` from 7500 is read at 7820 before the delay clobbers it. Don't tidy
variable reuse.

## 3. Dragon BASIC semantics to replicate

1. **RND(x).** x=0 → float in [0,1). x>0 → `INT(r × INT(x)) + 1`; because INT is taken first, **0<x<1 returns 1**, and RND(12.5) gives 1..12. x<0 reseeds; only Classic mode reaches it (B7), see §6. Fractional/zero arguments at 1080, 6040, 7310, 7500 (M/10, M/20, BM/10, BM/20), 8990, and 8280 when the item is 0.
2. **Booleans are −1/0** and used arithmetically: 7330, 7500, 8280, 8710. AND/OR are bitwise (5260 ORs a key count with a comparison). Any non-zero IF is true: 1000, 1300, 1305, 1319, 3058, 7340, 7490, 7930, 7950.
3. **AND/OR don't short-circuit; nested `IF … THEN IF` does.** RND is always called at 5260, 7110, 7505, 7800; only when the outer test passes at 95, 1300, 1305, 1360.
4. **INT floors** (`Math.floor`): 7310, 7500, 7920, 8300, 8330, 8610, 8710, 8750. Write `x*.01` as `x/100`.
5. **Number printing.** PRINT n → " 12 " or "-3 ". STR$ → " 12". `MID$(STR$(x),2)` strips the space (3180, 3185, 8005). Decimals have no leading zero (".25", "37.5"). Up to 9 significant digits; E-notation (1E+09) at or above 1e9 or below .01. Fractions occur: rations drop by M/2 (1070), gold weighs .25. Adjacent items in a PRINT act like `;` (e.g. `P"MEN DIED!"`).
6. **PRINT@ and the cursor.** PRINT@ sets the cursor; text wraps at column 32. Advancing past 511 scrolls the screen up one row immediately (row 15 refills with 96; cursor to 480): the title effect at 13100. A CR fills the rest of the row with 96 and moves down; at column 0 it still produces a whole blank row (screenshot 3: a market row fills all 32 columns and a blank green row follows). 10010 stops at 511 deliberately. Lines without `;` that scroll: 5600, 5900, 8710, 9500, 7901.
7. **TAB(n)** pads with spaces to column `cursor % 32`; does nothing if already past. 3000, 3185, 7470, 7505, 8010 (screenshot 4: luck row " 96 " at column 12, J at column 24).
8. **CLS / CLS(n).** CLS → 96; CLS(0) → 128; CLS(n) → 128+16(n−1)+15. Lines 10, 20, 83, 3000, 5000, 7470, 8000, 9000 (CLS(6) = 223 = BQ). Cursor home.
9. **PRINT converts ASCII to VDG codes.** 64–95 stored as-is; 32–63 add 64. Codes 0–63 are inverse video (unused). Semigraphics ≥128: colour `(c>>4)&7`; pattern bits 8/4/2/1 = TL/TR/BL/BR.
10. **The screen is game state.** 1090 reads S1 with PEEK; 1130 detects swamp (125), 1140 the tower (220). 1084/1090 write S1 back; 1170 draws the player; 1330 erases bands with BQ; 9000-9110 build the map. Text printed or scrolled over the map really changes the terrain.
11. **D$ vs D$(), O vs O()** are separate variables. VAL skips spaces ("99 CAVE" → 99). Arrays have index 0. Fractional subscripts truncate.
12. **1150 FOR without NEXT.** Runs `SOUND 10,1 : SOUND 10,1 : SOUND 7,2` once. Port as three sounds.
13. **6030 `IF2THEN6050`** is always true: bug B1.
14. **`THEN NEXT : GOTO` idiom (7000, 6100).** If the test fails, NEXT continues the loop; only when the loop runs out does the GOTO run. If the test passes, it falls to the next line with the loop variable set. On exhaustion the variable is final+1 (6100: SP=10 → SP becomes 0). 2000 RETURNs from inside a FOR.
15. **ON … GOTO/GOSUB out of range falls through**: 1020 (Q=3..6), 7020, 7400 (Q=0 → back to 7400).
16. **ELSE binds to nested IFs**: 8360 (Y → 8400), 7220, 7505, 7510, 8710.
17. **INKEY$ busy loops:** 15, 2000, 2110, 3095, 5045, 5115, 8355, 8700 (reprints the prompt each poll; printing once is equivalent), 8725, 8910. 7480 is a real polling loop paced by SOUND 250,1: use `inkey()` plus `await sound()`. On the hardware one pass is the SOUND (~62 ms) plus the interpreter's two RNDs, PRINT@ and INKEY$ (~20-30 ms), about 11-12 updates a second; the port paces each pass with a wall-clock `io.tick(DELAY_LUCK)` (85 ms) alongside the sound, in both modes, because the host's 2x speed factor would turn the numbers into a blur.
18. **Subroutines clobber globals:** 2000 and 6100 → I. 3030 → I, J, K, X. 9000 → I, J. 9110 → X. Delays → WT. 2100 → Q (B6) and A$.
19. **CLEAR32 zeroes everything.** EG, EX, F, BC, DF, Z, SF, FA, SU start at 0. Empty DATA fields are 0.
20. **Keys** are uppercase. Any key other than Y means no (3100, 5050, 8360, 8700, 8725). Any key other than S means leave (5120).

## 4. Bugs in the original

Fixes apply in **Fixed** mode (the default) and are off in **Classic** mode (§6). Each fix carries `// FIX(Bn)` in the code, an `if (g.fixed)` with the listing's behaviour in the other branch, a regression test for each mode (`test/game/unit/fixes.test.ts`, `classic.test.ts`), and is listed here.

| ID | Lines | Bug | Action |
|---|---|---|---|
| B1 | 6030 | `IF2THEN6050` always true: you cannot leave the tower; L attacks | Fix: `Q=2`. *Fixed:* `tower()` in battle.ts tests `s.Q === 2`; L takes 6040. |
| B2 | 7450 | "THEY WERE SURPRISED!" never prints (PRINT inside `IF SU=1`) | Fix: always print B$. *Fixed:* 7450 in `battle()` prints `B$;" WERE SURPRISED!"` for SU=±1. |
| B3 | 7800 | Run check compares speed `SP` with column `B`; band speed `BS` (7310) never used | Fix: `SP>BS`. *Fixed:* 7800 in `battle()`; the RND(100) is still always rolled. |
| B4 | 5210/7930 | `SF` never cleared: after a search ambush, the next ordinary encounter sends you back "into" the site; leaving then RETURNs with no GOSUB (?RG ERROR) | Fix: `SF=0` when used at 7930. *Fixed:* 7930 sets `Z=SF:SF=0` before returning to 5100. |
| B5 | 7000/5020 | `Z` only reset by 3500: walk away from a castle and USE the key anywhere to enter it | Fix: `Z=0` at 1100. *Fixed:* first statement group of 1100 in `Quest.step()`. |
| B6 | 1030–1060 | USE leaves `Q` = item number; items 3–6 then move you N/S/E/W | Fix: keep the command in its own variable; USE never moves. *Fixed:* `cmd` holds Q from 1009; 1020's ON…GOSUB, the Q=1/2 redraw test and 1030-1066 all use `cmd`. |
| B7 | 5400 | A trap can take M ≤ 0 and 3500 can step onto a band before the death check (RND(M+M/4) with M ≤ 0) | Fix: death check after 5400. *Fixed:* `deathCheck()` (5900) at the start of 5350, after the first pause, so the trap message is seen before "ALL YOUR MEN ARE DEAD!". |
| B8 | 2100 | Any characters accepted; negatives create items and gold; long input scrolls | Fix: digits only, max 5. *Fixed:* 2130 in `inputNumber()` appends only `0-9` while LEN(A$)<5; other keys are ignored (Enter and backspace unchanged). |
| B9 | 5600/8710 | Missing `;` scrolls the map / inventory | Fix: add `;`. Leave 5900 and 9500. *Fixed:* no `newline()` after 5600 "YOU SAVED THEM" and 8710 E$. |
| B10 | 8760 | Selling: the raised offer can exceed your ask and you get the higher amount | Fix: cap V at J. *Fixed:* 8760 `IF V>J THEN V=J` after `V=V+ZZ`. |
| B22 | 3040/8020 | Paged lists: after PRESS ENTER the 16-row screen scrolls on, the list header goes off the top and the totals and prompts land among old rows | Fix: clean page. *Fixed:* the page break waits until an 8th row is about to print (a list of exactly 7 or 14 rows no longer pauses into an empty page); after each page pause, `CLS(0)` and the header again before the next page: inventory `TAB(11)"INVENTORY"`, blank, column header (only the column header when the list came from USE at 3010); market column header, blank. Once the list has paged, the DROP ANYTHING? / SELL ANYTHING? prompts also offer L=LIST, which shows the pages again (3000) and comes back to the prompt; Classic has no such key. |
| B11 | 8740 | OL never decreases while selling; `OL=0` never fires | Keep |
| B12 | 1150 | FOR without NEXT | Keep (three sounds) |
| B13 | 9000 | Every redraw re-randomises swamp and mountain cells; S1 goes stale | Keep; do not "fix" in the renderer |
| B14 | 20 | S1=BQ even if the start cell is swamp | Keep |
| B15 | 7901 | Join text prints over the map and scrolls it (redrawn at 7930) | Keep |
| B16 | 6050 | Tower battle reuses BX and SB from the last band | Keep |
| B17 | 1330–1360 | Bands erased with BQ whatever the terrain (holes in the river); a band can land on the tower cells | Keep |
| B18 | 1170/1220 | Newly seen sites appear one turn late | Keep |
| B19 | 3110, 5000, 8280, 8710 | Item 0 accepted; reads row O(0) of zeros | Keep (allocate row 0) |
| B20 | 7930 | EX rises even after running away | Keep |
| B21 | 13100 | Title screen scrolls | Keep (matches screenshot 1) |

Not a bug: 3500 (`B=B-1`, maybe `+2`) never clamps, but it only runs while standing on a site, and 85/90 put every site in columns 2..31, so B stays in 1..32. Reachable only with injected test state (`test/game/scenarios/site.test.ts` documents it).


## 5. Test harness

- `Mulberry32(seed)`: the production PRNG.
- `QueuedRng(seed)`: `push(...floats)` forces the next rolls, then falls back to Mulberry32.
  `roll(v, x)` returns the float that makes `rnd(x)` give `v`.
- `ScriptedIo(script, screen?)`: script items are keys (`'N'`, `'\r'`, `' '`, `'5'`) or
  `{idle:n}` (answer the next n `inkey()` polls with `''`). Records `delays`, `sounds`,
  `inputs`, and `statusAtWait` (row 15 at each `waitKey()`). Throws `ScriptExhausted` when
  the script runs out so no test can hang.
- A test: `new Quest(env)`, `await title()`, `await init()`, mutate `state` directly (place
  the player, give items, put a band next door), `drawMap()`, `await loop(1000)` until it
  throws `ScriptExhausted` or returns a `GameResult`; assert on state, `screen.rowText()`,
  `screen.peek()`. Prefer injecting state and forcing rolls over hunting seeds.

## 6. Classic mode

The toolbar's **Classic / Fixed** toggle sets `Quest.fixed` (every fix site reads it when it
runs, so a flip takes effect at once; a resumed save uses the current toggle) and the host
timing (Classic 1x, Fixed 2x; the game does not know). The one wait that is not scaled is the
luck loop's tick (7480, `io.tick`): its pace is gameplay, so it runs at the Dragon's ~85 ms per
pass in both modes. Classic is the listing, bugs and all.
Where the 1981 program would stop with a BASIC run-time error, `basicError()` prints what
the ROM prints (CR, `?XX ERROR IN n`, CR, `OK`, CR) and throws `BasicError` (a `GameEnd`);
`run()`/`loop()` resolve `{ outcome: 'error', error: { code, line } }`.

- **?RG ERROR IN 5130 (B4).** After a search ambush SF stays set; a later encounter entered
  by GOTO (1084 -> 7000, or the tower) reaches 7930, GOTOs 5100, and leaving the site RETURNs
  with no GOSUB. `search(g, viaGosub)` takes the entry kind; the main loop's 5100 runs it with
  `false`. In Fixed mode that entry only happens after a Classic-to-Fixed flip with a stale
  SF: the site visit runs once and the game goes on at 1000.
- **?FC / ?BS ERROR (B8).** Classic `inputNumber` appends every key (2130) and returns `VAL(A$)`,
  so a typed number can be negative or fractional. `sub(g, i, line)` truncates the subscript
  and raises ?FC for a negative one and ?BS past 17, at the first line that subscripts the typed number: 3110
  (drop), 5000 (USE), 8280 (buy), 8710 (sell). Row 0 is valid. Negative quantities at
  3140/8400/8800 pass the checks and add items or gold: kept. The browser keyboard has no
  `-` or `.`, so in practice only tests (and the fuzz) type them.
- **?LS ERROR IN 2130 / ?OV ERROR IN 2110 (B8).** A$ longer than 255 characters, or a VAL
  beyond about 1.7E+38.
- **RND of a negative (B7).** With M <= 0 the game runs on to 1000, and an encounter on the way
  does `RND(M+M/4)`. `R()` sends x < 0 to `rndNegative()`, which reseeds a `Mulberry32` from
  `INT(x)` and returns `INT(r*INT(x))+1`. The Dragon's exact reseeding is not reproduced; only
  that the program keeps running. (`rnd()` itself still throws for x < 0.)
- **B outside 1..32 (B5).** With Z kept, USE with the key away from a site and 3500 can step
  to B=0 or B=33. In row 1 that puts N below the screen; the port ignores a POKE there and
  PEEKs 0 (`poke`/`peek` in map.ts) where the Dragon would touch the RAM below 1024.
