// Reads the bits of an MSI database the importer needs: the File table (CAB entry key →
// real file name) and the embedded cabinets. Formats as documented by Wine and msitools.
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz._';

export function decodeMsiStreamName(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const c = ch.charCodeAt(0);
    if (c >= 0x3800 && c < 0x4800) out += ALPHABET[(c - 0x3800) & 0x3f] + ALPHABET[((c - 0x3800) >> 6) & 0x3f];
    else if (c >= 0x4800 && c < 0x4840) out += ALPHABET[c - 0x4800];
    else if (c === 0x4840) out += '!';
    else out += ch;
  }
  return out;
}

const STRING_TYPE = 0x0800;

interface StringTable {
  strings: string[];
  refBytes: 2 | 3;
}

function readStrings(pool: Uint8Array, data: Uint8Array): StringTable {
  const v = new DataView(pool.buffer, pool.byteOffset, pool.byteLength);
  const codepage = v.getUint16(0, true);
  const refBytes = v.getUint16(2, true) & 0x8000 ? 3 : 2;
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(codepage === 65001 ? 'utf-8' : codepage ? `windows-${codepage}` : 'windows-1252');
  } catch {
    decoder = new TextDecoder('windows-1252');
  }
  const strings = [''];
  let offset = 0;
  const count = Math.floor(pool.length / 4);
  for (let i = 1; i < count; i++) {
    let len = v.getUint16(i * 4, true);
    const refs = v.getUint16(i * 4 + 2, true);
    if (len === 0 && refs !== 0 && i + 1 < count) {
      // Strings of 64 KiB or more: this entry holds the high word, the next one the rest.
      len = (refs << 16) + v.getUint16((i + 1) * 4, true);
      i++;
    }
    strings.push(decoder.decode(data.subarray(offset, offset + len)));
    offset += len;
  }
  return { strings, refBytes };
}

type ColumnType = 'str' | 2 | 4;

function readTable(bytes: Uint8Array, types: ColumnType[], st: StringTable): (string | number)[][] {
  const size = (t: ColumnType) => (t === 'str' ? st.refBytes : t);
  const rowSize = types.reduce((n: number, t) => n + size(t), 0);
  const rows = rowSize ? Math.floor(bytes.length / rowSize) : 0;
  const out: (string | number)[][] = Array.from({ length: rows }, () => []);
  let o = 0;
  for (const t of types) {
    for (let r = 0; r < rows; r++) {
      if (t === 'str') {
        const ref = bytes[o] | (bytes[o + 1] << 8) | (st.refBytes === 3 ? bytes[o + 2] << 16 : 0);
        out[r].push(st.strings[ref] ?? '');
      } else if (t === 2) out[r].push(((bytes[o] | (bytes[o + 1] << 8)) - 0x8000) | 0);
      else out[r].push(((bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) - 0x80000000) | 0);
      o += size(t);
    }
  }
  return out;
}

const typeOf = (t: number): ColumnType => (t & STRING_TYPE ? 'str' : (t & 0xff) === 2 ? 2 : 4);

// Standard layout of the File table, for databases without a readable _Columns table.
const DEFAULT_FILE_TYPES: ColumnType[] = ['str', 'str', 'str', 4, 'str', 'str', 2, 2];

function byDecodedName(streams: Map<string, Uint8Array>): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  for (const [k, v] of streams) out.set(decodeMsiStreamName(k), v);
  return out;
}

export function readMsiFileNames(streams: Map<string, Uint8Array>): Map<string, string> {
  const names = new Map<string, string>();
  try {
    const s = byDecodedName(streams);
    const pool = s.get('!_StringPool');
    const data = s.get('!_StringData');
    const file = s.get('!File');
    if (!pool || !data || !file) return names;
    const st = readStrings(pool, data);
    let types = DEFAULT_FILE_TYPES;
    const cols = s.get('!_Columns');
    if (cols) {
      const fileCols = readTable(cols, ['str', 2, 'str', 2], st)
        .filter((r) => r[0] === 'File')
        .sort((a, b) => (a[1] as number) - (b[1] as number));
      if (fileCols.length >= 3) types = fileCols.map((r) => typeOf((r[3] as number) & 0xffff));
    }
    for (const row of readTable(file, types, st)) {
      const key = String(row[0]);
      const fileName = String(row[2]);
      if (key && fileName) names.set(key, fileName.includes('|') ? fileName.slice(fileName.indexOf('|') + 1) : fileName);
    }
  } catch {
    names.clear();
  }
  return names;
}

export function findCabinets(streams: Map<string, Uint8Array>): Uint8Array[] {
  return [...streams.values()].filter((d) => d.length >= 4 && d[0] === 0x4d && d[1] === 0x53 && d[2] === 0x43 && d[3] === 0x46);
}
