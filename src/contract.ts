// The contract between the game logic (src/game), the BASIC runtime (src/basic)
// and the browser host (src/host). Frozen after Wave 0: builders implement it,
// they do not change it. Additions need a note to the orchestrator.

export const SCREEN_BASE = 1024;
export const SCREEN_END = 1535;
export const COLS = 32;
export const ROWS = 16;
export const SCREEN_SIZE = COLS * ROWS; // 512

/** PRINT items: a string, a number (Dragon number formatting applies), or TAB(n). */
export type PrintItem = string | number | { tab: number };
export const tab = (n: number): { tab: number } => ({ tab: n });

/**
 * The Dragon's 32x16 text screen. One implementation (src/basic/screen.ts) is used
 * by the browser and by tests. The map lives in this memory: the game PEEKs it.
 */
export interface Screen {
  /** 512 VDG codes, index = addr - 1024. */
  readonly mem: Uint8Array;
  /** Bumped on every change; the renderer redraws when it changes. */
  readonly version: number;
  /** PRINT cursor, 0..511. */
  cursor: number;
  /** CLS -> fill 96; CLS(0) -> 128; CLS(n) -> 128 + 16*(n-1) + 15. Cursor to 0. */
  cls(colour?: number): void;
  /** POKE addr,code with addr in 1024..1535. Throws outside that range. */
  poke(addr: number, code: number): void;
  /** PEEK(addr) with addr in 1024..1535. */
  peek(addr: number): number;
  /** PRINT@pos,items;  (no trailing CR). pos 0..511. */
  printAt(pos: number, ...items: PrintItem[]): void;
  /** PRINT items;  (no trailing CR) from the current cursor. */
  print(...items: PrintItem[]): void;
  /** The CR that ends a PRINT without a trailing ';': fill rest of row with 96, move down. */
  newline(): void;
  /** For tests: the row as ASCII text; semigraphics (>=128) render as '#'. */
  rowText(row: number): string;
}

/** A random source in [0, 1). The Dragon RND(x) wrapper lives in src/basic/rnd.ts. */
export interface Rng {
  next(): number;
}

/** What the host should offer as on-screen buttons for the current prompt. */
export type InputMode =
  | { kind: 'choice'; keys: string; labels: string[] } // e.g. keys 'IUNSEW'
  | { kind: 'yesno' } // any key; 'Y' means yes
  | { kind: 'continue'; label: string; alt?: { key: string; label: string } } // ENTER (+ SPACE at 8900)
  | { kind: 'number' } // digits, Enter, Backspace
  | { kind: 'stop' } // the luck roll at 7480: any key stops it
  | { kind: 'none' };

export interface Io {
  /** INKEY$: '' or one key (uppercase letter, digit, '\r' Enter, '\b' backspace, ' ' space). Consumes the latch. */
  inkey(): string;
  /** The `IF INKEY$="" THEN loop` idiom: resolves with the next key. */
  waitKey(): Promise<string>;
  /** Tells the host which buttons to show. Called by the game before each wait. */
  setInput(mode: InputMode): void;
  /** A BASIC delay loop. ms is at 1x (Classic) speed; the host applies its speed factor. */
  delay(ms: number): Promise<void>;
  /** SOUND tone,dur. Resolves when the sound has finished (dur * ~60 ms at 1x). */
  sound(tone: number, dur: number): Promise<void>;
  /**
   * A wall-clock wait the host must NOT scale by its speed factor: for reaction-time loops
   * (7480), whose pace is part of the game. Runs alongside any sound of the same pass.
   */
  tick(ms: number): Promise<void>;
}

export interface GameEnv {
  screen: Screen;
  io: Io;
  rng: Rng;
}

export interface GameResult {
  /** 'error': Classic mode reproduced a BASIC run-time error (the program stopped). */
  outcome: 'dead' | 'won' | 'error';
  /** Set when outcome is 'error': the Dragon's two-letter code and the line, e.g. RG / 5130. */
  error?: { code: string; line: number };
  turns: number;
}

/** FOR WT=1 TO 1000:NEXT (lines 10000/10005/10006) at 1x speed. */
export const DELAY_MSG = 1500;
/** FOR WT=1 TO 25:NEXT (line 20000) at 1x speed. */
export const DELAY_TICK = 40;
/** One SOUND duration unit at 1x speed. */
export const SOUND_UNIT_MS = 60;
/**
 * One pass of the luck loop (7480) on the Dragon: SOUND 250,1 (~62 ms) plus the interpreter's
 * two RNDs, a PRINT@ of two numbers and INKEY$ (~20-30 ms). Wall clock, in every mode.
 */
export const DELAY_LUCK = 85;

/** Screen codes the game relies on. */
export const CODE = {
  SPACE: 96,
  PLAYER: 207, // buff block
  EMPTY: 223, // BQ: CLS(6) cyan block, empty terrain
  RIVER: 175, // blue block
  SWAMP: 125, // '='
  MOUNTAIN_L: 111, // '/'
  MOUNTAIN_R: 92, // '\'
  TOWER_L: 216,
  TOWER_C: 220, // stepping here starts the endgame
  TOWER_R: 212,
  GREEN: 143, // POKE 1535,143
  CASTLE: 212,
  RUIN: 214,
  CAVE: 99, // '#'
  TOWER: 94, // '^'
  CITY: 107, // '+'
  PILGRIMS: 80,
  WIZARDS: 87,
  OGRES: 79,
  SOLDIERS: 83,
} as const;
