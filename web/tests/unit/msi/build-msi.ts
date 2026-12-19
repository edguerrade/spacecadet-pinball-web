// Test-only builders for the MSI database pieces stored in a compound file.
import { buildCfb, type CfbStream } from './build-cfb';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz._';

export function encodeMsiName(name: string, table = false): string {
  let out = table ? String.fromCharCode(0x4840) : '';
  const idx = [...name].map((c) => ALPHABET.indexOf(c));
  if (idx.some((i) => i < 0)) return out + name;
  for (let i = 0; i < idx.length; i += 2) {
    out += i + 1 < idx.length ? String.fromCharCode(0x3800 + idx[i] + (idx[i + 1] << 6)) : String.fromCharCode(0x4800 + idx[i]);
  }
  return out;
}

export class StringPool {
  strings: string[] = [''];
  constructor(public longRefs = false) {}
  ref(s: string): number {
    let i = this.strings.indexOf(s);
    if (i < 0) i = this.strings.push(s) - 1;
    return i;
  }
  streams(): CfbStream[] {
    const enc = new TextEncoder();
    const datas = this.strings.slice(1).map((s) => enc.encode(s));
    const pool = new Uint8Array(4 + datas.length * 4);
    const v = new DataView(pool.buffer);
    v.setUint16(0, 1252, true);
    v.setUint16(2, this.longRefs ? 0x8000 : 0, true);
    datas.forEach((d, i) => {
      v.setUint16(4 + i * 4, d.length, true);
      v.setUint16(6 + i * 4, 1, true);
    });
    const data = new Uint8Array(datas.reduce((n, d) => n + d.length, 0));
    let o = 0;
    for (const d of datas) {
      data.set(d, o);
      o += d.length;
    }
    return [
      { name: encodeMsiName('_StringPool', true), data: pool },
      { name: encodeMsiName('_StringData', true), data },
    ];
  }
}

export type Col = 's' | 'i2' | 'i4';

// Column-major table data, as MSI stores it. Strings become pool refs; integers are biased.
export function buildTable(pool: StringPool, cols: Col[], rows: (string | number)[][]): Uint8Array {
  const strBytes = pool.longRefs ? 3 : 2;
  const size = (c: Col) => (c === 's' ? strBytes : c === 'i2' ? 2 : 4);
  const out = new Uint8Array(cols.reduce((n, c) => n + size(c), 0) * rows.length);
  const v = new DataView(out.buffer);
  let o = 0;
  cols.forEach((c, ci) => {
    for (const row of rows) {
      const val = row[ci];
      if (c === 's') {
        const r = pool.ref(String(val));
        v.setUint16(o, r & 0xffff, true);
        if (strBytes === 3) out[o + 2] = r >> 16;
      } else if (c === 'i2') v.setUint16(o, ((val as number) + 0x8000) & 0xffff, true);
      else v.setUint32(o, ((val as number) + 0x80000000) >>> 0, true);
      o += size(c);
    }
  });
  return out;
}

const TYPE = { s: 0x0d48, i2: 0x0502, i4: 0x0104 } as const; // string(72), short, long

export interface MsiTableSpec {
  name: string;
  columns: { name: string; type: Col }[];
  rows: (string | number)[][];
}

export function buildMsi(tables: MsiTableSpec[], extraStreams: { name: string; data: Uint8Array }[] = [], opts: { longRefs?: boolean; withColumns?: boolean } = {}): Uint8Array {
  const pool = new StringPool(opts.longRefs);
  const streams: CfbStream[] = [];
  for (const t of tables) {
    streams.push({ name: encodeMsiName(t.name, true), data: buildTable(pool, t.columns.map((c) => c.type), t.rows) });
  }
  if (opts.withColumns !== false) {
    const colRows = tables.flatMap((t) => t.columns.map((c, i) => [t.name, i + 1, c.name, TYPE[c.type]]));
    streams.push({ name: encodeMsiName('_Columns', true), data: buildTable(pool, ['s', 'i2', 's', 'i2'], colRows) });
  }
  streams.push(...pool.streams());
  for (const s of extraStreams) streams.push({ name: encodeMsiName(s.name), data: s.data });
  return buildCfb(streams);
}

export const FILE_COLUMNS: MsiTableSpec['columns'] = [
  { name: 'File', type: 's' },
  { name: 'Component_', type: 's' },
  { name: 'FileName', type: 's' },
  { name: 'FileSize', type: 'i4' },
  { name: 'Version', type: 's' },
  { name: 'Language', type: 's' },
  { name: 'Attributes', type: 'i2' },
  { name: 'Sequence', type: 'i2' },
];

export const fileRow = (key: string, fileName: string, seq: number) => [key, 'C', fileName, 1, '', '', 0, seq];
