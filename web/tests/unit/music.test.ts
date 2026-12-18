import { describe, it, expect } from 'vitest';
import { prepareMusic } from '../../src/audio/music';
import { createMemFs } from './memfs';

describe('prepareMusic', () => {
  it('returns null when there are no songs', async () => {
    const fs = createMemFs();
    fs.mkdir('/data');
    fs.writeFile('/data/PINBALL.DAT', 'x');
    expect(await prepareMusic(fs)).toBeNull();
  });

  it('reports failed (and does not throw) when instruments cannot be downloaded', async () => {
    const fs = createMemFs();
    fs.mkdir('/data');
    fs.mkdir('/data/SOUND');
    fs.writeFile('/data/SOUND/TABA1.MID', 'not really midi');
    const offline = (async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    expect(await prepareMusic(fs, offline)).toBe('failed');
  });
});
