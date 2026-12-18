// Fake game files for tests: only headers and names, never real data.
export function fakeDat(): Uint8Array {
  const b = new Uint8Array(200);
  b.set(new TextEncoder().encode('PARTOUT(4.0)RESOURCE'), 0);
  b[20] = 0;
  return b;
}
export const bytes = (s = 'x') => new TextEncoder().encode(s);
