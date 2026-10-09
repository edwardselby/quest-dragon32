// T1 owns this file. Dragon number semantics: see docs/porting-notes.md §3.4-3.5.

/** What PRINT shows for a number: leading space (or '-'), digits, trailing space. e.g. " 12 ", "-3 ", ".25 " */
export function printNum(n: number): string {
  void n;
  throw new Error('not implemented');
}

/** STR$(n): like printNum without the trailing space. e.g. " 12", "-3" */
export function str$(n: number): string {
  void n;
  throw new Error('not implemented');
}

/** The digits only, no spaces: what MID$(STR$(n),2) gives for n >= 0. */
export function digits(n: number): string {
  void n;
  throw new Error('not implemented');
}

/** VAL(s): leading number of the string, skipping spaces; 0 if none. VAL("99 CAVE") = 99. */
export function val(s: string): number {
  void s;
  throw new Error('not implemented');
}

/** INT(x): floor. */
export function int(x: number): number {
  return Math.floor(x);
}

/** A BASIC comparison result: -1 for true, 0 for false. */
export function bool(b: boolean): -1 | 0 {
  return b ? -1 : 0;
}
