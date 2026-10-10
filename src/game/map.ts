// T3 owns this file. Lines 83-120 (world generation), 9000-9120 (draw), 3500, 6100.
import { D_CODES } from './data';
import { R } from './io-helpers';
import type { G } from './state';

/** 83-110: place cities, sites and bands; items, rations, player, swamp; draw. */
export function generateWorld(g: G): void {
  const s = g.s;
  const sc = g.env.screen;
  const D = s.D;
  // 83
  sc.cls();
  sc.printAt(234, 'PLEASE WAIT');
  sc.newline();
  // 85
  D[1][1] = 107;
  D[2][1] = 107;
  D[1][2] = R(g, 6);
  D[2][2] = R(g, 6) + 8;
  D[1][3] = R(g, 30) + 1;
  D[2][3] = R(g, 30) + 1;
  let data = 0; // the DATA pointer into line 80
  for (s.I = 3; s.I <= 28; s.I++) {
    D[s.I][4] = 1;
    D[s.I][1] = D_CODES[data++];
    place: for (;;) {
      // 90
      D[s.I][2] = R(g, 14);
      D[s.I][3] = R(g, 30) + 1;
      if (D[s.I][2] === 8) continue place;
      // 95
      for (s.J = 1; s.J <= s.I; s.J++) {
        if (D[s.I][2] === D[s.J][2]) if (D[s.I][3] === D[s.J][3]) if (s.J !== s.I) continue place;
      }
      // 100
      break;
    }
  }
  for (s.I = 8; s.I <= 14; s.I++) {
    if (R(g, 10) > 5) s.O[s.I][1] = R(g, 8);
  }
  // 110
  s.O[15][1] = R(g, 25) + 15;
  s.A = R(g, 7);
  s.B = R(g, 32);
  s.SL = R(g, 384) + 1024;
  drawMap(g);
  s.N = s.C + s.B + s.A * s.L;
}

/** 9000-9120: CLS(6), swamp, river, mountains, tower, then 9100. */
export function drawMap(g: G): void {
  const s = g.s;
  const sc = g.env.screen;
  // 9000
  sc.cls(6);
  for (s.I = 0; s.I <= 10; s.I++) {
    for (s.J = 0; s.J <= 3; s.J++) {
      if (R(g, 10) > 5) sc.poke(s.SL + s.I + s.J * s.L, 125);
    }
  }
  // 9010
  for (s.I = 0; s.I <= 31; s.I++) sc.poke(1248 + s.I, 175);
  for (s.I = 1; s.I <= 14; s.I += 2) {
    for (s.J = 0; s.J <= 6; s.J++) {
      if (R(g, 10) > 6) {
        sc.poke(1041 + s.I + s.J * s.L, 111);
        sc.poke(1041 + s.I + 1 + s.J * s.L, 92);
      }
    }
  }
  // 9030
  sc.poke(1497, 216);
  sc.poke(1498, 220);
  sc.poke(1499, 212);
  drawPlayerAndSites(g);
}

/** 9100-9120: the player, then every site not hidden. */
export function drawPlayerAndSites(g: G): void {
  const s = g.s;
  const sc = g.env.screen;
  // 9100
  poke(g, s.C + s.B + s.A * s.L, 207);
  // 9110
  for (s.X = 1; s.X <= 28; s.X++) {
    if (s.D[s.X][4] < 1) sc.poke(s.C + s.D[s.X][2] * s.L + s.D[s.X][3], s.D[s.X][1]);
  }
}

/**
 * POKE / PEEK at the player's address N. Only Classic mode can take B outside 1..32 (B5:
 * USE the key away from a site, then 3500 steps off to B=0 or B=33...); in row 1 that puts
 * N below the screen. The Dragon would touch the RAM there; the port ignores the POKE and
 * PEEKs 0. Inside the screen these are plain POKE / PEEK.
 */
export function poke(g: G, addr: number, code: number): void {
  if (addr >= 1024 && addr <= 1535) g.env.screen.poke(addr, code);
}
export function peek(g: G, addr: number): number {
  return addr >= 1024 && addr <= 1535 ? g.env.screen.peek(addr) : 0;
}

/** 3500-3510: step off a site, left or right at random. */
export function stepOff(g: G): void {
  const s = g.s;
  // 3500
  s.Z = 0;
  s.BC = 3;
  s.BT = 0;
  s.B = s.B - 1;
  if (R(g, 10) > 5) s.B = s.B + 2;
  // 3510
  s.N = s.C + s.B + s.A * s.L;
}

/** 6100-6120: speed from weight per man. */
export function speed(g: G): void {
  const s = g.s;
  // 6100
  s.I = s.TW / s.M;
  for (s.SP = 1; s.SP <= 9; s.SP++) {
    if (10 * s.SP >= s.I) break;
  }
  // 6120
  s.SP = 10 - s.SP;
}
