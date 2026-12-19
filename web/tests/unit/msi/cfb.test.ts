import { describe, it, expect } from 'vitest';
import { readCfb } from '../../../src/data/msi/cfb';
import { buildCfb, pseudoRandom } from './build-cfb';

describe('readCfb', () => {
  it('reads every root stream back byte-exact', () => {
    const streams = [
      { name: 'a', data: pseudoRandom(10, 1) },
      { name: 'big', data: pseudoRandom(5000, 2) },
      { name: 'bigger', data: pseudoRandom(70000, 3) },
    ];
    const out = readCfb(buildCfb(streams));
    for (const s of streams) expect(out.get(s.name)).toEqual(s.data);
    expect(out.size).toBe(3);
  });

  it('reads small streams from the mini stream', () => {
    const data = pseudoRandom(100, 4);
    const other = pseudoRandom(200, 5);
    const out = readCfb(buildCfb([{ name: 'x', data }, { name: 'y', data: other }]));
    expect(out.get('x')).toEqual(data);
    expect(out.get('y')).toEqual(other);
  });

  it('keeps names with any UTF-16 characters (MSI-encoded names)', () => {
    const name = String.fromCharCode(0x4840, 0x3f3f, 0x4577);
    const out = readCfb(buildCfb([{ name, data: pseudoRandom(20) }]));
    expect([...out.keys()]).toEqual([name]);
  });

  it('rejects a file without the CFB signature', () => {
    expect(() => readCfb(new Uint8Array(1024))).toThrow('not-cfb');
  });
});
