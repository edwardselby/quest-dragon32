// Dragon number semantics: see docs/porting-notes.md §3.4-3.5.

/** Body of a number without sign or padding: up to 9 significant digits, no leading zero. */
function body(a: number): string {
  if (a === 0) return '0';
  if (a >= 1e9 || a < 0.01) {
    const [m, e] = a.toExponential(8).split('e');
    const mant = m.includes('.') ? m.replace(/0+$/, '').replace(/\.$/, '') : m;
    const exp = Number(e);
    return `${mant}E${exp < 0 ? '-' : '+'}${String(Math.abs(exp)).padStart(2, '0')}`;
  }
  let s = String(Number(a.toPrecision(9)));
  if (s.includes('e')) s = a.toFixed(9).replace(/0+$/, '').replace(/\.$/, '');
  return s.startsWith('0.') ? s.slice(1) : s;
}

/** What PRINT shows for a number: leading space (or '-'), digits, trailing space. e.g. " 12 ", "-3 ", ".25 " */
export function printNum(n: number): string {
  return str$(n) + ' ';
}

/** STR$(n): like printNum without the trailing space. e.g. " 12", "-3" */
export function str$(n: number): string {
  return (n < 0 ? '-' : ' ') + body(Math.abs(n));
}

/** The digits only, no spaces: what MID$(STR$(n),2) gives for n >= 0. */
export function digits(n: number): string {
  return body(Math.abs(n));
}

/** VAL(s): leading number of the string, skipping spaces; 0 if none. VAL("99 CAVE") = 99. */
export function val(s: string): number {
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/.exec(s);
  return m ? Number(m[1]) : 0;
}

/** INT(x): floor. */
export function int(x: number): number {
  return Math.floor(x);
}

/** A BASIC comparison result: -1 for true, 0 for false. */
export function bool(b: boolean): -1 | 0 {
  return b ? -1 : 0;
}
