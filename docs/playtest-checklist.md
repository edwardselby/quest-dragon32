# Manual playtest checklist

Run through this in a browser after any change to `src/host/` or the page.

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
19. Toggle Classic, walk to the tower and press L at ATTACK OR LEAVE?: it attacks (B1);
    toggle back to Fixed.
20. Carry more than 100 lb per man: the forced drop pages the inventory; L=LIST at the
    DROP ANYTHING? prompt shows the pages again.
21. USE with exactly 7 items listed: no pause, no empty page.
22. In a fight, the LUCK numbers are readable as they tick (about 12 a second) in both modes.
