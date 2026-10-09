# Quest (Dragon 32) — Dragon Data, 1982

Text/strategy adventure by R. J. Retelle / Aardvark Technical Services, licensed to
Dragon Data Ltd (catalogue A0502). Copyright string in the program says 1981.

## Layout

- `DragonData/Quest_1982_DragonData_cas/Quest (1981)(Dragon Data).zip` — TOSEC cassette image,
  from the archive.org mirror `netmanyagi_dragon-data-dragon` of the "Dragon Data Dragon - Games - [CAS]"
  TOSEC set. The `extracted/` folder holds the unzipped `.cas` (12053 bytes).
  sha256 of the .cas: ee6e8a0b44e1e349034f1a5e5fc2dc2358d12041c650d856d883c913c49a3cee
- `DragonData/docs/` — manual scans (6 pages), tape inlay photo and 4 screenshots from
  https://archive.worldofdragon.org/index.php?title=Quest
- `DragonData/source/QUEST.bas` — the BASIC program detokenised from the tape (233 lines).
  No published listing of this game exists; this was recovered from the tokenised BASIC on the tape.
- `tools/cas2bas.py` — the Dragon .cas parser / BASIC detokeniser used to produce QUEST.bas.
  The dump has bit-slips between blocks, so it scans bit by bit for sync bytes and accepts a
  block only when its checksum validates. All 47 blocks validated.

The Dragon Archive's own download (`Quest (1982)(Dragon Data)[!].zip`) was returning HTTP 500
on 2026-10-09; the TOSEC file is a different dump and has not been compared against it.
