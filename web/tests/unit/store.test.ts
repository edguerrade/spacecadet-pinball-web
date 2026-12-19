import { describe, it, expect, vi } from 'vitest';
import { writeDataSet, clearDataSet, createSyncer } from '../../src/data/store';
import type { DetectOk } from '../../src/data/detect';
import { createMemFs } from './memfs';
import { bytes } from './helpers';

function setup() {
  const fs = createMemFs();
  fs.mkdir('/data');
  fs.mkdir('/libsdl');
  fs.writeFile('/libsdl/imgui_pb.ini', 'x');
  return fs;
}
const ft: DetectOk = {
  ok: true,
  kind: 'fulltilt',
  warnings: [],
  files: [
    { target: 'CADET.DAT', data: bytes('dat') },
    { target: 'SOUND/SOUND1.WAV', data: bytes('wav') },
  ],
};
const pb3d: DetectOk = { ok: true, kind: '3dpb', warnings: [], files: [{ target: 'PINBALL.DAT', data: bytes('dat') }] };

describe('data store', () => {
  it('writes Full Tilt files keeping the SOUND folder', () => {
    const fs = setup();
    writeDataSet(fs, ft);
    expect(fs.files.has('/data/CADET.DAT')).toBe(true);
    expect(fs.files.get('/data/SOUND/SOUND1.WAV')).toEqual(bytes('wav'));
  });

  it('replaces a previous data set completely', () => {
    const fs = setup();
    writeDataSet(fs, ft);
    writeDataSet(fs, pb3d);
    expect(fs.readdir('/data').filter((n) => !n.startsWith('.'))).toEqual(['PINBALL.DAT']);
  });

  it('clearing data empties /data but keeps settings', () => {
    const fs = setup();
    writeDataSet(fs, ft);
    clearDataSet(fs);
    expect(fs.readdir('/data')).toEqual(['.', '..']);
    expect(fs.files.has('/libsdl/imgui_pb.ini')).toBe(true);
  });
});

describe('createSyncer', () => {
  it('runs one sync at a time and coalesces requests made meanwhile into a single follow-up', async () => {
    const releases: (() => void)[] = [];
    const syncFs = vi.fn(() => new Promise<void>((r) => releases.push(r)));
    const sync = createSyncer(syncFs);
    const first = sync();
    sync();
    const third = sync();
    expect(syncFs).toHaveBeenCalledTimes(1);
    releases[0]();
    await first;
    await Promise.resolve();
    expect(syncFs).toHaveBeenCalledTimes(2);
    releases[1]();
    await third;
    expect(syncFs).toHaveBeenCalledTimes(2);
  });

  it('a later request after everything settled syncs again', async () => {
    const syncFs = vi.fn(() => Promise.resolve());
    const sync = createSyncer(syncFs);
    await sync();
    await sync();
    expect(syncFs).toHaveBeenCalledTimes(2);
  });
});
