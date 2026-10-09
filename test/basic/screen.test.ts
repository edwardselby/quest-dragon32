import { describe, expect, it } from 'vitest';
import { VdgScreen } from '../../src/basic/screen';
import { digits } from '../../src/basic/num';
import { tab } from '../../src/contract';

const blank = ' '.repeat(32);

describe('cls / poke / peek / version', () => {
  it('CLS codes', () => {
    const s = new VdgScreen();
    s.cursor = 77;
    s.cls();
    expect(s.mem.every((c) => c === 96)).toBe(true);
    expect(s.cursor).toBe(0);
    s.cls(0);
    expect(s.mem[0]).toBe(128);
    s.cls(1);
    expect(s.mem[511]).toBe(143);
    s.cls(6);
    expect(s.mem[100]).toBe(223);
    s.cls(8);
    expect(s.mem[0]).toBe(255);
  });
  it('poke/peek range', () => {
    const s = new VdgScreen();
    s.poke(1024, 5);
    s.poke(1535, 7);
    expect(s.peek(1024)).toBe(5);
    expect(s.mem[511]).toBe(7);
    expect(() => s.poke(1023, 0)).toThrow(RangeError);
    expect(() => s.poke(1536, 0)).toThrow(RangeError);
    expect(() => s.peek(1023)).toThrow(RangeError);
    expect(() => s.peek(1536)).toThrow(RangeError);
  });
  it('version bumps on every mutating call', () => {
    const s = new VdgScreen();
    let v = s.version;
    const bumped = () => {
      expect(s.version).toBeGreaterThan(v);
      v = s.version;
    };
    s.cls();
    bumped();
    s.poke(1024, 1);
    bumped();
    s.print('A');
    bumped();
    s.printAt(5, 'A');
    bumped();
    s.newline();
    bumped();
    s.peek(1024);
    expect(s.version).toBe(v);
  });
});

describe('print', () => {
  it('maps ASCII to VDG codes', () => {
    const s = new VdgScreen();
    s.cls();
    s.print('A', ' ', '?', '0', '@', '_', 'a', '~');
    expect([...s.mem.slice(0, 8)]).toEqual([65, 96, 127, 112, 64, 95, 65, 96]);
  });
  it('writes numbers with Dragon formatting', () => {
    const s = new VdgScreen();
    s.cls();
    s.print(12, -3);
    expect(s.rowText(0)).toBe(' 12 -3 ' + ' '.repeat(25));
  });
  it('rowText maps codes', () => {
    const s = new VdgScreen();
    s.cls();
    s.mem[0] = 1; // inverse A
    s.mem[1] = 200;
    s.mem[2] = 95;
    expect(s.rowText(0).slice(0, 4)).toBe('A#_ ');
  });
  it('tab pads and is a no-op when past', () => {
    const s = new VdgScreen();
    s.cls();
    s.print('AB', tab(5), 'C', tab(3), 'D', tab(99), 'E');
    expect(s.rowText(0)).toBe('AB   CD' + ' '.repeat(24) + 'E');
  });
  it('wraps at column 32', () => {
    const s = new VdgScreen();
    s.cls();
    s.print('X'.repeat(33));
    expect(s.cursor).toBe(33);
    expect(s.rowText(1).slice(0, 2)).toBe('X ');
  });
  it('scrolls immediately when the cursor reaches 512', () => {
    const s = new VdgScreen();
    s.cls();
    s.cls();
    s.printAt(0, 'TOP');
    s.printAt(32, 'ROW1');
    s.printAt(480, '*'.repeat(32));
    expect(s.cursor).toBe(480);
    expect(s.rowText(0).startsWith('ROW1')).toBe(true);
    expect(s.rowText(14)).toBe('*'.repeat(32));
    expect(s.rowText(15)).toBe(blank);
  });
  it('printAt rejects bad positions', () => {
    const s = new VdgScreen();
    expect(() => s.printAt(512, 'A')).toThrow(RangeError);
    expect(() => s.printAt(-1, 'A')).toThrow(RangeError);
  });
});

describe('newline', () => {
  it('blanks the rest of the row mid-row', () => {
    const s = new VdgScreen();
    s.cls();
    s.printAt(0, 'X'.repeat(32), 'ABCDEF');
    s.mem.fill(65, 38, 64);
    s.newline();
    expect(s.rowText(1)).toBe('ABCDEF' + ' '.repeat(26));
    expect(s.cursor).toBe(64);
  });
  it('at column 0 blanks the whole row', () => {
    const s = new VdgScreen();
    s.cls();
    s.mem.fill(65, 32, 64);
    s.cursor = 32;
    s.newline();
    expect(s.rowText(1)).toBe(blank);
    expect(s.cursor).toBe(64);
  });
  it('scrolls past the last row', () => {
    const s = new VdgScreen();
    s.cls();
    s.printAt(32, 'ONE');
    s.printAt(480, 'LAST');
    s.newline();
    expect(s.cursor).toBe(480);
    expect(s.rowText(0).startsWith('ONE')).toBe(true);
    expect(s.rowText(14).startsWith('LAST')).toBe(true);
    expect(s.rowText(15)).toBe(blank);
  });
});

describe('screens from the listing', () => {
  it('title screen (lines 13000-14200) matches screenshot 01', () => {
    const s = new VdgScreen();
    s.cls(0);
    s.cls(); // line 10 CLS
    const stars = '*'.repeat(32);
    s.printAt(32, stars); // 13000
    s.printAt(480, stars); // 13100: scrolls
    for (let x = 32; x <= 448; x += 32) {
      s.printAt(x, '*'); // 13300
      s.printAt(x + 31, '*');
    }
    s.printAt(224, stars); // 13400
    s.printAt(77, 'QUEST');
    s.printAt(108, '*******');
    s.printAt(134, 'A DIFFERENT KIND OF');
    s.printAt(171, 'ADVENTURE');
    s.printAt(290, 'COPYRIGHT 1981 R.J.RETELLE/');
    s.printAt(322, 'AARDVARK TECHNICAL SERVICES');
    s.printAt(354, 'LICENSED TO DRAGON DATA');
    s.printAt(425, '-PRESS ENTER-');
    const rows = [
      stars,
      '*' + ' '.repeat(30) + '*',
      '*' + ' '.repeat(12) + 'QUEST' + ' '.repeat(13) + '*',
      '*' + ' '.repeat(11) + '*******' + ' '.repeat(12) + '*',
      '*' + ' '.repeat(5) + 'A DIFFERENT KIND OF' + ' '.repeat(6) + '*',
      '*' + ' '.repeat(10) + 'ADVENTURE' + ' '.repeat(11) + '*',
      '*' + ' '.repeat(30) + '*',
      stars,
      '*' + ' '.repeat(30) + '*',
      '*' + ' '.repeat(1) + 'COPYRIGHT 1981 R.J.RETELLE/' + ' '.repeat(2) + '*',
      '*' + ' '.repeat(1) + 'AARDVARK TECHNICAL SERVICES' + ' '.repeat(2) + '*',
      '*' + ' '.repeat(1) + 'LICENSED TO DRAGON DATA' + ' '.repeat(6) + '*',
      '*' + ' '.repeat(30) + '*',
      '*' + ' '.repeat(8) + '-PRESS ENTER-' + ' '.repeat(9) + '*',
      stars,
      blank,
    ];
    for (let r = 0; r < 16; r++) expect(s.rowText(r), `row ${r}`).toBe(rows[r]);
  });

  it('market row (line 8010) matches screenshot 03', () => {
    const s = new VdgScreen();
    s.cls(0);
    s.print('ITEM      PRICE   WT. QUANTITY');
    s.newline();
    s.newline();
    s.print(digits(2), ' ', ' ', 'SMALL BOAT', tab(18), 209, tab(23), 150, tab(27), 13);
    s.newline();
    expect(s.rowText(0)).toBe('ITEM      PRICE   WT. QUANTITY'.padEnd(32));
    expect(s.rowText(1)).toBe(blank);
    expect(s.rowText(2)).toBe('2  SMALL BOAT      209  150  13 ');
    expect(s.rowText(3)).toBe(blank);
    expect(s.cursor).toBe(128);
  });

  it('luck row (line 7480) matches screenshot 04', () => {
    const s = new VdgScreen();
    s.cls();
    s.printAt(128, 'LUCK');
    s.printAt(140, 96, '        ', 42);
    expect(s.rowText(4)).toBe('LUCK' + ' '.repeat(8) + ' 96 ' + ' '.repeat(8) + ' 42 ' + ' '.repeat(4));
    expect(s.rowText(4).indexOf('96')).toBe(13);
  });
});
