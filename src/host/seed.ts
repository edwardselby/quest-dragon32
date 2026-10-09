// T5: pure helpers for the ?seed= parameter.

/** Parse `?seed=<non-negative integer>` from a query string. Anything else gives undefined. */
export function parseSeed(search: string): number | undefined {
  const raw = new URLSearchParams(search).get('seed');
  if (raw === null || !/^\d+$/.test(raw.trim())) return undefined;
  const n = Number(raw.trim());
  return Number.isSafeInteger(n) && n <= 0xffffffff ? n : undefined;
}
