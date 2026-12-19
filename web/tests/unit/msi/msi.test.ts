import { describe, it, expect } from 'vitest';
import { filesFromMsi } from '../../../src/data/msi';
import { syntheticMsi } from './fixture';
import { fakeDat } from '../helpers';

describe('filesFromMsi', () => {
  it('extracts the files with the names from the File table', () => {
    const files = filesFromMsi(syntheticMsi());
    expect(files.map((f) => f.path)).toEqual(['PINBALL.DAT', 'SOUND1.WAV', 'PINBALL.EXE']);
    expect(files[0].data).toEqual(fakeDat());
  });

  it('falls back to the cabinet names when the File table is missing', () => {
    expect(filesFromMsi(syntheticMsi({ withFileTable: false })).map((f) => f.path)).toEqual(['pinball.dat', 'snd1', 'pinball.exe']);
  });

  it('reports unsupported compression', () => {
    expect(() => filesFromMsi(syntheticMsi({ compression: 3 }))).toThrow('unsupported-compression');
  });

  it('reports an unreadable installer', () => {
    expect(() => filesFromMsi(new Uint8Array(2048))).toThrow('msi-read');
  });
});
