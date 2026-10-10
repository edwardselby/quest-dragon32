// Renders in-game screens to PNG straight from the 512-byte VDG buffer, with the same font
// and palette as the browser renderer, so the pictures in docs/screenshots/ are exactly what
// the canvas shows. Plays seeded games with seeded random keys until each wanted screen has
// been seen. No dependencies beyond Node.
//
//   npm run shots          (vite build --ssr tools/screenshots.ts, then node)
//
// Prints, for each picture, the seed and the keys that led to it, so tools/ui-shots.mjs can
// replay the same game in a real browser for the page-level pictures.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { COLS, ROWS, type InputMode } from '../src/contract';
import { VdgScreen } from '../src/basic/screen';
import { Mulberry32 } from '../src/basic/rnd';
import { Quest } from '../src/game/quest';
import { ScriptedIo } from '../src/testing/fake-io';
import { FONT, GLYPH_H, GLYPH_W } from '../src/host/font';
import { BLACK, PALETTE } from '../src/host/palette';

const OUT = process.argv[2] ?? 'docs/screenshots';
const SCALE = 3;
const MAX_FRAMES = 1500;

interface Frame {
  mem: Uint8Array;
  rows: string[];
  keys: string[];
}

class Stop extends Error {}

/** An Io that snapshots the screen at every wait and answers with a seeded random key. */
class ShotIo extends ScriptedIo {
  mode: InputMode = { kind: 'none' };
  /** Set once the game exists: the walk heads for the first city until it has been seen. */
  quest?: Quest;
  seenCity = false;
  readonly frames: Frame[] = [];
  readonly keys: string[] = [];
  constructor(
    private readonly scr: VdgScreen,
    private readonly dice: Mulberry32,
  ) {
    super([], scr);
  }
  private r(): number {
    return this.dice.next();
  }
  override setInput(mode: InputMode): void {
    this.mode = mode;
  }
  /** The luck loop polls: stop it after a few passes. */
  override inkey(): string {
    return this.r() < 0.3 ? 'X' : '';
  }
  override async waitKey(): Promise<string> {
    const rows = Array.from({ length: ROWS }, (_, i) => this.scr.rowText(i));
    if (rows[15].startsWith('LEAVE,BUY AT MARKET')) this.seenCity = true;
    this.frames.push({ mem: Uint8Array.from(this.scr.mem), rows, keys: [...this.keys] });
    if (this.frames.length > MAX_FRAMES) throw new Stop();
    const k = this.pick();
    this.keys.push(k);
    return k;
  }
  /** One step towards city D(1) (rows 1-6, the player's side of the river). */
  private towardsCity(): string {
    const s = this.quest!.state;
    const row = s.D[1][2];
    const col = s.D[1][3];
    if (s.A > row) return 'N';
    if (s.A < row) return 'S';
    if (s.B < col) return 'E';
    if (s.B > col) return 'W';
    return 'I';
  }
  private pick(): string {
    const m = this.mode;
    switch (m.kind) {
      case 'choice':
        if (m.keys === 'IUNSEW' && !this.seenCity && this.quest && this.r() < 0.8) return this.towardsCity();
        return m.keys[Math.floor(this.r() * m.keys.length)];
      case 'yesno':
        return this.r() < 0.5 ? 'Y' : 'N';
      case 'number':
        return this.r() < 0.4 ? '\r' : String(Math.floor(this.r() * 10));
      default:
        return '\r';
    }
  }
}

async function play(seed: number): Promise<Frame[]> {
  const screen = new VdgScreen();
  const io = new ShotIo(screen, new Mulberry32(seed ^ 0x5eed));
  const q = new Quest({ screen, io, rng: new Mulberry32(seed) });
  io.quest = q;
  try {
    await q.run();
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
  }
  return io.frames;
}

// --- PNG -------------------------------------------------------------------------------

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  out.set(Buffer.from(type, 'ascii'), 4);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}
function png(width: number, height: number, rgb: Uint8Array): Buffer {
  const raw = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0; // filter: none
    raw.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

// --- VDG cell drawing, as src/host/renderer.ts does it ---------------------------------

const hex = (s: string): [number, number, number] => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
];
function render(mem: Uint8Array): Buffer {
  const W = COLS * GLYPH_W * SCALE;
  const H = ROWS * GLYPH_H * SCALE;
  const rgb = new Uint8Array(W * H * 3);
  const fill = (x: number, y: number, w: number, h: number, colour: string): void => {
    const [r, g, b] = hex(colour);
    for (let yy = y * SCALE; yy < (y + h) * SCALE; yy++)
      for (let xx = x * SCALE; xx < (x + w) * SCALE; xx++) {
        const i = (yy * W + xx) * 3;
        rgb[i] = r;
        rgb[i + 1] = g;
        rgb[i + 2] = b;
      }
  };
  for (let i = 0; i < COLS * ROWS; i++) {
    const code = mem[i];
    const x0 = (i % COLS) * GLYPH_W;
    const y0 = Math.floor(i / COLS) * GLYPH_H;
    if (code >= 128) {
      const colour = PALETTE[(code >> 4) & 7];
      const hw = GLYPH_W / 2;
      const hh = GLYPH_H / 2;
      fill(x0, y0, GLYPH_W, GLYPH_H, BLACK);
      if (code & 8) fill(x0, y0, hw, hh, colour);
      if (code & 4) fill(x0 + hw, y0, hw, hh, colour);
      if (code & 2) fill(x0, y0 + hh, hw, hh, colour);
      if (code & 1) fill(x0 + hw, y0 + hh, hw, hh, colour);
      continue;
    }
    const inverse = code < 64;
    const green = PALETTE[0];
    fill(x0, y0, GLYPH_W, GLYPH_H, inverse ? BLACK : green);
    const glyph = FONT[code & 63];
    for (let y = 0; y < GLYPH_H; y++) {
      const bits = glyph[y];
      if (!bits) continue;
      for (let x = 0; x < GLYPH_W; x++) if (bits & (0x80 >> x)) fill(x0 + x, y0 + y, 1, 1, inverse ? green : BLACK);
    }
  }
  return png(W, H, rgb);
}

// --- which screens ---------------------------------------------------------------------

const text = (f: Frame): string => f.rows.join('\n');
const WANTED: Record<string, (f: Frame, i: number, all: Frame[]) => boolean> = {
  title: (f) => f.rows.some((r) => r.includes('A DIFFERENT KIND OF')),
  // a map with some of the world revealed: the 25th turn prompt of a game
  map: (f, i, all) => f.rows[15].startsWith('WHAT NOW SIRE?') && all.slice(0, i).filter((g) => g.rows[15].startsWith('WHAT NOW SIRE?')).length === 24,
  encounter: (f) => f.rows[15].startsWith('ATTACK, RUN OR BE FRIENDLY?'),
  fight: (f) => f.rows.some((r) => r.startsWith('FIGHT, RUN OR TERMS?')),
  city: (f) => f.rows[15].startsWith('LEAVE,BUY AT MARKET,INVENTORY?'),
  market: (f) => text(f).includes('ITEM      PRICE'),
  inventory: (f) => text(f).includes('INVENTORY') && text(f).includes('DROP ANYTHING?'),
};

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const found = new Map<string, { seed: number; frame: Frame }>();
  for (let seed = 1; seed <= 40 && found.size < Object.keys(WANTED).length; seed++) {
    const frames = await play(seed);
    frames.forEach((f, i) => {
      for (const [name, test] of Object.entries(WANTED)) {
        if (!found.has(name) && test(f, i, frames)) found.set(name, { seed, frame: f });
      }
    });
  }
  for (const [name, { seed, frame }] of found) {
    writeFileSync(join(OUT, `${name}.png`), render(frame.mem));
    const keys = frame.keys.map((k) => (k === '\r' ? 'Enter' : k)).join(' ');
    console.log(`${name}.png  seed=${seed}  keys(${frame.keys.length}): ${keys}`);
  }
  const missing = Object.keys(WANTED).filter((n) => !found.has(n));
  if (missing.length) console.log('not found:', missing.join(', '));
}

await main();
