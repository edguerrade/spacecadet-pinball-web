import { describe, it, expect } from 'vitest';
import { writeDataSet, clearDataSet } from '../../src/data/store';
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
