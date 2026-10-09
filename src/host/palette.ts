// T2 owns this file. VDG colours 0..7: green, yellow, blue, red, buff, cyan, magenta, orange.
// Green, blue, cyan and buff are sampled from DragonData/docs/Quest_Screenshot_02.png
// (the capture's cyan is a teal-green, its buff block is white). Yellow, red, magenta and
// orange are not on screen in any screenshot; they are typical MC6847 NTSC values.
export const PALETTE: readonly string[] = [
  '#00ff00', // 0 green (text cells, sampled)
  '#ffff00', // 1 yellow
  '#1008a5', // 2 blue (river, sampled)
  '#d00000', // 3 red
  '#ffffff', // 4 buff (player block, sampled: white in the capture)
  '#00cb5a', // 5 cyan (CLS(6) board, sampled)
  '#ff00ff', // 6 magenta
  '#ff8000', // 7 orange
];
export const BLACK = '#000000';
