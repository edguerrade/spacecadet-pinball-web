import { describe, it, expect } from 'vitest';
import { extractCab } from '../../../src/data/msi/cab';
import { buildCab, repetitive } from './build-cab';
import { pseudoRandom } from './build-cfb';

describe('extractCab', () => {
  it('extracts files from several MSZIP blocks byte-exact, across folders', () => {
    const a = repetitive(50000, 1);
    const b = repetitive(20000, 2);
    const c = pseudoRandom(1000, 3);
    const out = extractCab(buildCab([{ files: [{ name: 'a.dat', data: a }, { name: 'b.wav', data: b }] }, { files: [{ name: 'c.mid', data: c }] }]));
    expect(out.map((f) => f.name)).toEqual(['a.dat', 'b.wav', 'c.mid']);
    expect(out[0].data).toEqual(a);
    expect(out[1].data).toEqual(b);
    expect(out[2].data).toEqual(c);
  });

  it('really needs the previous block as dictionary (the test data crosses blocks)', () => {
    // Guard for the test itself: without a dictionary the second block would not inflate the same.
    const a = repetitive(70000, 9);
    expect(extractCab(buildCab([{ files: [{ name: 'a', data: a }] }]))[0].data).toEqual(a);
  });

  it('extracts stored (uncompressed) folders', () => {
    const a = pseudoRandom(40000, 4);
    expect(extractCab(buildCab([{ files: [{ name: 'a', data: a }], compression: 0 }]))[0].data).toEqual(a);
  });

  it('rejects LZX', () => {
    expect(() => extractCab(buildCab([{ files: [{ name: 'a', data: pseudoRandom(10) }], compression: 3 }]))).toThrow('unsupported-compression');
  });

  it('rejects garbage', () => {
    expect(() => extractCab(new Uint8Array(100))).toThrow('bad-cab');
    const cab = buildCab([{ files: [{ name: 'a', data: repetitive(50000) }] }]);
    expect(() => extractCab(cab.subarray(0, cab.length - 100))).toThrow('bad-cab');
  });
});
