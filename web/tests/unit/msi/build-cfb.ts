// Test-only writer for compound files (CFB v3, 512-byte sectors): enough to build
// synthetic .msi files without any real installer content.
const SECTOR = 512;
const MINI = 64;
const CUTOFF = 4096;
const FREE = 0xffffffff;
const END = 0xfffffffe;
const FATSECT = 0xfffffffd;

export interface CfbStream {
  name: string;
  data: Uint8Array;
}

const sectorsFor = (n: number, size: number) => Math.ceil(n / size);

export function buildCfb(streams: CfbStream[]): Uint8Array {
  const big = streams.filter((s) => s.data.length >= CUTOFF);
  const small = streams.filter((s) => s.data.length < CUTOFF);

  // Mini stream and its FAT.
  const miniFat: number[] = [];
  const miniStart = new Map<CfbStream, number>();
  const miniParts: Uint8Array[] = [];
  for (const s of small) {
    const n = sectorsFor(s.data.length, MINI);
    if (n === 0) continue;
    miniStart.set(s, miniFat.length);
    for (let i = 0; i < n; i++) miniFat.push(i === n - 1 ? END : miniFat.length + 1);
    const padded = new Uint8Array(n * MINI);
    padded.set(s.data);
    miniParts.push(padded);
  }
  const miniStream = concat(miniParts);

  // Sector layout: big streams, mini stream, mini FAT, directory, FAT.
  const fat: number[] = [];
  const chain = (count: number): number => {
    if (count === 0) return END;
    const start = fat.length;
    for (let i = 0; i < count; i++) fat.push(i === count - 1 ? END : fat.length + 1);
    return start;
  };
  const body: Uint8Array[] = [];
  const pushData = (d: Uint8Array) => {
    const n = sectorsFor(d.length, SECTOR);
    const padded = new Uint8Array(n * SECTOR);
    padded.set(d);
    body.push(padded);
    return chain(n);
  };
  const bigStart = new Map<CfbStream, number>();
  for (const s of big) bigStart.set(s, pushData(s.data));
  const miniStreamStart = miniStream.length ? pushData(miniStream) : END;
  const miniFatBytes = u32array(miniFat);
  const miniFatStart = miniFat.length ? pushData(miniFatBytes) : END;
  const miniFatSectors = sectorsFor(miniFatBytes.length, SECTOR);

  const entries = [{ name: 'Root Entry', type: 5, start: miniStreamStart, size: miniStream.length }];
  for (const s of streams) {
    const start = s.data.length >= CUTOFF ? bigStart.get(s)! : (miniStart.get(s) ?? END);
    entries.push({ name: s.name, type: 2, start, size: s.data.length });
  }
  const dir = new Uint8Array(sectorsFor(entries.length * 128, SECTOR) * SECTOR);
  const dv = new DataView(dir.buffer);
  for (let i = 0; i < dir.length / 128; i++) {
    const o = i * 128;
    dv.setUint32(o + 68, FREE, true);
    dv.setUint32(o + 72, FREE, true);
    dv.setUint32(o + 76, FREE, true);
  }
  entries.forEach((e, i) => {
    const o = i * 128;
    for (let c = 0; c < e.name.length; c++) dv.setUint16(o + c * 2, e.name.charCodeAt(c), true);
    dv.setUint16(o + 64, (e.name.length + 1) * 2, true);
    dir[o + 66] = e.type;
    dir[o + 67] = 1; // black
    // Root's child is entry 1; the streams form a chain of right siblings.
    if (i === 0) dv.setUint32(o + 76, entries.length > 1 ? 1 : FREE, true);
    else dv.setUint32(o + 72, i + 1 < entries.length ? i + 1 : FREE, true);
    dv.setUint32(o + 116, e.start, true);
    dv.setUint32(o + 120, e.size, true);
  });
  const dirStart = pushData(dir);

  // FAT sectors go last; they describe themselves too.
  let fatSectors = 1;
  while (sectorsFor((fat.length + fatSectors) * 4, SECTOR) > fatSectors) fatSectors++;
  if (fatSectors > 109) throw new Error('test CFB too large');
  const fatStart = fat.length;
  for (let i = 0; i < fatSectors; i++) fat.push(FATSECT);
  const fatBytes = new Uint8Array(fatSectors * SECTOR).fill(0xff);
  fatBytes.set(u32array(fat));

  const header = new Uint8Array(SECTOR);
  const hv = new DataView(header.buffer);
  header.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  hv.setUint16(24, 0x3e, true);
  hv.setUint16(26, 3, true);
  hv.setUint16(28, 0xfffe, true);
  hv.setUint16(30, 9, true);
  hv.setUint16(32, 6, true);
  hv.setUint32(44, fatSectors, true);
  hv.setUint32(48, dirStart, true);
  hv.setUint32(56, CUTOFF, true);
  hv.setUint32(60, miniFatStart, true);
  hv.setUint32(64, miniFatSectors, true);
  hv.setUint32(68, END, true);
  hv.setUint32(72, 0, true);
  for (let i = 0; i < 109; i++) hv.setUint32(76 + i * 4, i < fatSectors ? fatStart + i : FREE, true);

  return concat([header, ...body, fatBytes]);
}

function u32array(values: number[]): Uint8Array {
  const out = new Uint8Array(values.length * 4);
  const v = new DataView(out.buffer);
  values.forEach((x, i) => v.setUint32(i * 4, x, true));
  return out;
}

export function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function pseudoRandom(n: number, seed = 1): Uint8Array {
  const out = new Uint8Array(n);
  let x = seed;
  for (let i = 0; i < n; i++) {
    x = (x * 1103515245 + 12345) >>> 0;
    out[i] = x >>> 24;
  }
  return out;
}
