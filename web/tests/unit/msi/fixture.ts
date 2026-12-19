// A synthetic installer shaped like the real one: File table + embedded Data1.cab.
// Contains only fake data built here.
import { fakeDat, bytes } from '../helpers';
import { buildCab } from './build-cab';
import { buildMsi, FILE_COLUMNS, fileRow } from './build-msi';

export function syntheticMsi(opts: { compression?: 0 | 1 | 3; withFileTable?: boolean } = {}): Uint8Array {
  const cab = buildCab([
    {
      compression: opts.compression ?? 1,
      files: [
        { name: 'pinball.dat', data: fakeDat() },
        { name: 'snd1', data: bytes('wave') },
        { name: 'pinball.exe', data: bytes('MZ') },
      ],
    },
  ]);
  const tables = opts.withFileTable === false ? [] : [{ name: 'File', columns: FILE_COLUMNS, rows: [fileRow('pinball.dat', 'PINBALL.DAT', 1), fileRow('snd1', 'SOUND1~1.WAV|SOUND1.WAV', 2), fileRow('pinball.exe', 'PINBALL.EXE', 3)] }];
  return buildMsi(tables, [{ name: 'Data1.cab', data: cab }]);
}
