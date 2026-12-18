import { describe, it, expect } from 'vitest';
import { zipSync } from 'fflate';
import { filesFromZip, expandZips, filesFromFileList } from '../../src/data/sources';
import { fakeDat, bytes } from './helpers';

const zipFile = (entries: Record<string, Uint8Array>, name = 'pinball.zip') =>
  new File([zipSync(entries)], name, { type: 'application/zip' });

describe('import sources', () => {
  it('unzips nested paths and drops directory entries', async () => {
    const z = zipFile({ 'Pinball/PINBALL.DAT': fakeDat(), 'Pinball/SOUND1.WAV': bytes(), 'Pinball/empty/': new Uint8Array() });
    const files = await filesFromZip(z);
    expect(files.map((f) => f.path).sort()).toEqual(['Pinball/PINBALL.DAT', 'Pinball/SOUND1.WAV']);
    expect(files.find((f) => f.path.endsWith('.DAT'))!.data.slice(0, 7)).toEqual(fakeDat().slice(0, 7));
  });

  it('expands zips mixed with loose files', async () => {
    const z = zipFile({ 'a/PINBALL.DAT': fakeDat(), 'a/SOUND1.WAV': bytes() });
    const out = await expandZips([
      { path: 'pinball.zip', data: new Uint8Array(await z.arrayBuffer()) },
      { path: 'loose.wav', data: bytes() },
    ]);
    expect(out.map((f) => f.path).sort()).toEqual(['a/PINBALL.DAT', 'a/SOUND1.WAV', 'loose.wav']);
  });

  it('uses webkitRelativePath when picking a folder', async () => {
    const f = new File([bytes()], 'SOUND1.WAV');
    Object.defineProperty(f, 'webkitRelativePath', { value: 'Pinball/SOUND1.WAV' });
    const out = await filesFromFileList([f, new File([bytes()], 'PINBALL.MID')]);
    expect(out.map((x) => x.path)).toEqual(['Pinball/SOUND1.WAV', 'PINBALL.MID']);
  });
});
