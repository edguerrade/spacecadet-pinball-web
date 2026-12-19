import { describe, it, expect } from 'vitest';
import { readCfb } from '../../../src/data/msi/cfb';
import { decodeMsiStreamName, readMsiFileNames, findCabinets } from '../../../src/data/msi/tables';
import { buildMsi, encodeMsiName, FILE_COLUMNS, fileRow } from './build-msi';

const fileTable = (rows: (string | number)[][], columns = FILE_COLUMNS) => ({ name: 'File', columns, rows });

describe('decodeMsiStreamName', () => {
  it('decodes table and stream names', () => {
    expect(decodeMsiStreamName(encodeMsiName('File', true))).toBe('!File');
    expect(decodeMsiStreamName(encodeMsiName('_StringPool', true))).toBe('!_StringPool');
    expect(decodeMsiStreamName(encodeMsiName('Data1.cab'))).toBe('Data1.cab');
    expect(decodeMsiStreamName('\u0005SummaryInformation')).toBe('\u0005SummaryInformation');
  });
});

describe('readMsiFileNames', () => {
  it('maps File keys to long names', () => {
    const msi = buildMsi([fileTable([fileRow('pinball.dat', 'PINBALL.DAT', 1), fileRow('snd1', 'SOUND1~1.WAV|Sound1.wav', 2)])]);
    const names = readMsiFileNames(readCfb(msi));
    expect(names.get('pinball.dat')).toBe('PINBALL.DAT');
    expect(names.get('snd1')).toBe('Sound1.wav');
  });

  it('reads string references of 3 bytes (large string pools)', () => {
    const msi = buildMsi([fileTable([fileRow('k1', 'A.DAT', 1)])], [], { longRefs: true });
    expect(readMsiFileNames(readCfb(msi)).get('k1')).toBe('A.DAT');
  });

  it('follows the column types in _Columns (Sequence as a long integer)', () => {
    const cols = FILE_COLUMNS.map((c) => (c.name === 'Sequence' ? { ...c, type: 'i4' as const } : c));
    const msi = buildMsi([fileTable([fileRow('a', 'A.WAV', 1), fileRow('b', 'B.WAV', 2)], cols)]);
    const names = readMsiFileNames(readCfb(msi));
    expect(names.get('a')).toBe('A.WAV');
    expect(names.get('b')).toBe('B.WAV');
  });

  it('uses the standard File layout when _Columns is missing', () => {
    const msi = buildMsi([fileTable([fileRow('a', 'X|Long.dat', 1)])], [], { withColumns: false });
    expect(readMsiFileNames(readCfb(msi)).get('a')).toBe('Long.dat');
  });

  it('returns an empty map when there is no File table', () => {
    expect(readMsiFileNames(readCfb(buildMsi([])))).toEqual(new Map());
  });
});

describe('findCabinets', () => {
  it('finds embedded cabinets by their signature', () => {
    const cab = new Uint8Array([0x4d, 0x53, 0x43, 0x46, 1, 2, 3]);
    const msi = buildMsi([fileTable([])], [{ name: 'Data1.cab', data: cab }, { name: 'Other', data: new Uint8Array([1, 2, 3, 4]) }]);
    expect(findCabinets(readCfb(msi))).toEqual([cab]);
  });
});
