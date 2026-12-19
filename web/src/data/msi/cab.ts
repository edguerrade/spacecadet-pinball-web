// Extracts a Microsoft cabinet (.cab) compressed with MSZIP or stored. Each MSZIP block is
// "CK" followed by a deflate stream that may refer back into the previous 32 KiB of the
// folder, so the folder's output so far is passed as the inflate dictionary.
import { inflateSync } from 'fflate';

const WINDOW = 32768;

export interface CabFile {
  name: string;
  data: Uint8Array;
}

export function extractCab(bytes: Uint8Array): CabFile[] {
  const fail = (): never => {
    throw new Error('bad-cab');
  };
  if (bytes.length < 36 || bytes[0] !== 0x4d || bytes[1] !== 0x53 || bytes[2] !== 0x43 || bytes[3] !== 0x46) fail();
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const need = (o: number, n: number) => (o + n <= bytes.length ? o : fail());
  const u16 = (o: number) => v.getUint16(need(o, 2), true);
  const u32 = (o: number) => v.getUint32(need(o, 4), true);

  const coffFiles = u32(16);
  const folderCount = u16(26);
  const fileCount = u16(28);
  const flags = u16(30);
  let o = 36;
  let folderReserve = 0;
  let dataReserve = 0;
  if (flags & 4) {
    const headerReserve = u16(36);
    folderReserve = bytes[need(38, 1)];
    dataReserve = bytes[need(39, 1)];
    o = 40 + headerReserve;
  }
  if (flags & 1) while (bytes[need(o++, 1)] !== 0); // previous cabinet name
  if (flags & 1) while (bytes[need(o++, 1)] !== 0); // previous disk name
  if (flags & 2) while (bytes[need(o++, 1)] !== 0); // next cabinet name
  if (flags & 2) while (bytes[need(o++, 1)] !== 0); // next disk name

  const folders: { start: number; blocks: number; type: number }[] = [];
  for (let i = 0; i < folderCount; i++, o += 8 + folderReserve) folders.push({ start: u32(o), blocks: u16(o + 4), type: u16(o + 6) & 0x0f });

  const latin1 = new TextDecoder('latin1');
  const utf8 = new TextDecoder('utf-8');
  const entries: { name: string; size: number; offset: number; folder: number }[] = [];
  o = coffFiles;
  for (let i = 0; i < fileCount; i++) {
    const size = u32(o);
    const offset = u32(o + 4);
    const folder = u16(o + 8);
    const attribs = u16(o + 14);
    let end = o + 16;
    while (bytes[need(end, 1)] !== 0) end++;
    const raw = bytes.subarray(o + 16, end);
    entries.push({ name: (attribs & 0x80 ? utf8 : latin1).decode(raw), size, offset, folder });
    o = end + 1;
  }

  const outputs = new Map<number, Uint8Array>();
  const folderOutput = (index: number): Uint8Array => {
    const cached = outputs.get(index);
    if (cached) return cached;
    const f = folders[index] ?? fail();
    if (f.type !== 0 && f.type !== 1) throw new Error('unsupported-compression');
    const parts: Uint8Array[] = [];
    let total = 0;
    let p = f.start;
    for (let b = 0; b < f.blocks; b++) {
      const compressed = u16(p + 4);
      const uncompressed = u16(p + 6);
      const start = p + 8 + dataReserve;
      const payload = bytes.subarray(need(start, compressed), start + compressed);
      let block: Uint8Array;
      if (f.type === 0) block = payload;
      else {
        if (payload[0] !== 0x43 || payload[1] !== 0x4b) fail();
        const joined = parts.length ? concatTail(parts, total, WINDOW) : undefined;
        try {
          block = inflateSync(payload.subarray(2), { out: new Uint8Array(uncompressed), ...(joined ? { dictionary: joined } : {}) });
        } catch {
          return fail();
        }
      }
      if (block.length !== uncompressed) fail();
      parts.push(block);
      total += block.length;
      p = start + compressed;
    }
    const out = concatTail(parts, total, total);
    outputs.set(index, out);
    return out;
  };

  return entries.map((e) => {
    const data = folderOutput(e.folder);
    if (e.offset + e.size > data.length) fail();
    return { name: e.name, data: data.slice(e.offset, e.offset + e.size) };
  });
}

// The last `keep` bytes of the concatenation of `parts` (whose total length is `total`).
function concatTail(parts: Uint8Array[], total: number, keep: number): Uint8Array {
  const n = Math.min(keep, total);
  const out = new Uint8Array(n);
  let skip = total - n;
  let o = 0;
  for (const part of parts) {
    if (skip >= part.length) {
      skip -= part.length;
      continue;
    }
    const piece = part.subarray(skip);
    skip = 0;
    out.set(piece, o);
    o += piece.length;
  }
  return out;
}
