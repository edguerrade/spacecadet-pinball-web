// Reads the streams of a compound file (CFB / OLE2), the container format of .msi
// installers. Only what an .msi needs: the streams directly in the root storage.
const SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const END = 0xfffffffe;
const NOSTREAM = 0xffffffff;

export function readCfb(bytes: Uint8Array): Map<string, Uint8Array> {
  if (bytes.length < 512 || SIGNATURE.some((b, i) => bytes[i] !== b)) throw new Error('not-cfb');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (o: number) => view.getUint32(o, true);
  const sectorSize = 1 << view.getUint16(30, true);
  const miniSize = 1 << view.getUint16(32, true);
  const fatCount = u32(44);
  const dirStart = u32(48);
  const cutoff = u32(56);
  const miniFatStart = u32(60);
  let difatSector = u32(68);
  const sectorCount = Math.ceil((bytes.length - sectorSize) / sectorSize);
  const sectorOffset = (s: number) => sectorSize + s * sectorSize;

  // The FAT sectors are listed in the header (first 109) and then in the DIFAT chain.
  const fatSectors: number[] = [];
  for (let i = 0; i < 109 && fatSectors.length < fatCount; i++) fatSectors.push(u32(76 + i * 4));
  for (let guard = 0; fatSectors.length < fatCount && difatSector < sectorCount && guard <= sectorCount; guard++) {
    const o = sectorOffset(difatSector);
    const per = sectorSize / 4 - 1;
    for (let i = 0; i < per && fatSectors.length < fatCount; i++) fatSectors.push(u32(o + i * 4));
    difatSector = u32(o + per * 4);
  }
  const fat: number[] = [];
  for (const s of fatSectors) {
    if (s >= sectorCount) throw new Error('not-cfb');
    const o = sectorOffset(s);
    for (let i = 0; i < sectorSize / 4; i++) fat.push(u32(o + i * 4));
  }

  const chainOf = (table: number[], start: number, limit: number): number[] => {
    const out: number[] = [];
    for (let s = start; s !== END && s !== NOSTREAM; s = table[s]) {
      if (s >= limit || out.length > limit) throw new Error('not-cfb');
      out.push(s);
    }
    return out;
  };
  const readChain = (start: number, size?: number): Uint8Array => {
    const sectors = chainOf(fat, start, sectorCount);
    const out = new Uint8Array(sectors.length * sectorSize);
    sectors.forEach((s, i) => out.set(bytes.subarray(sectorOffset(s), sectorOffset(s) + sectorSize), i * sectorSize));
    return size === undefined ? out : out.subarray(0, size);
  };

  const dir = readChain(dirStart);
  const dv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
  const entryCount = dir.length / 128;
  const entry = (i: number) => {
    const o = i * 128;
    const nameLen = Math.max(0, dv.getUint16(o + 64, true) / 2 - 1);
    let name = '';
    for (let c = 0; c < Math.min(nameLen, 31); c++) name += String.fromCharCode(dv.getUint16(o + c * 2, true));
    return {
      name,
      type: dir[o + 66],
      left: dv.getUint32(o + 68, true),
      right: dv.getUint32(o + 72, true),
      child: dv.getUint32(o + 76, true),
      start: dv.getUint32(o + 116, true),
      size: dv.getUint32(o + 120, true),
    };
  };
  const root = entry(0);

  let mini: Uint8Array | null = null;
  let miniFat: number[] | null = null;
  const readMini = (start: number, size: number): Uint8Array => {
    if (!mini) {
      mini = readChain(root.start, root.size);
      const mf = readChain(miniFatStart);
      const mv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength);
      miniFat = Array.from({ length: mf.length / 4 }, (_, i) => mv.getUint32(i * 4, true));
    }
    const sectors = chainOf(miniFat!, start, mini.length / miniSize);
    const out = new Uint8Array(sectors.length * miniSize);
    sectors.forEach((s, i) => out.set(mini!.subarray(s * miniSize, (s + 1) * miniSize), i * miniSize));
    return out.subarray(0, size);
  };

  // Walk the root's children (a red-black tree of siblings).
  const streams = new Map<string, Uint8Array>();
  const stack = [root.child];
  const seen = new Set<number>();
  while (stack.length) {
    const i = stack.pop()!;
    if (i === NOSTREAM || i >= entryCount || seen.has(i)) continue;
    seen.add(i);
    const e = entry(i);
    stack.push(e.left, e.right);
    if (e.type !== 2) continue;
    streams.set(e.name, e.size === 0 ? new Uint8Array(0) : e.size < cutoff ? readMini(e.start, e.size) : readChain(e.start, e.size));
  }
  return streams;
}
