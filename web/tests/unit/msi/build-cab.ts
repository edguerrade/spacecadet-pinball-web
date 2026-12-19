// Test-only cabinet writer: MSZIP blocks (each "CK" + a deflate stream that may refer
// back into the previous 32 KiB of the folder) or stored blocks.
import { deflateSync } from 'fflate';
import { concat } from './build-cfb';

export interface CabFolderSpec {
  files: { name: string; data: Uint8Array }[];
  compression?: 0 | 1 | 3; // none, MSZIP, LZX
}

const BLOCK = 32768;

export function buildCab(folders: CabFolderSpec[]): Uint8Array {
  const files: { name: string; size: number; offset: number; folder: number }[] = [];
  const folderData: { blocks: Uint8Array[]; type: number }[] = [];
  folders.forEach((f, fi) => {
    let offset = 0;
    for (const file of f.files) {
      files.push({ name: file.name, size: file.data.length, offset, folder: fi });
      offset += file.data.length;
    }
    const all = concat(f.files.map((x) => x.data));
    const type = f.compression ?? 1;
    const blocks: Uint8Array[] = [];
    for (let o = 0; o < all.length; o += BLOCK) {
      const raw = all.subarray(o, o + BLOCK);
      let payload: Uint8Array;
      if (type === 1) {
        const dictionary = all.subarray(Math.max(0, o - BLOCK), o);
        payload = concat([new Uint8Array([0x43, 0x4b]), deflateSync(raw, o > 0 ? { dictionary } : {})]);
      } else payload = raw; // stored, or a stand-in for LZX (never decoded)
      const block = new Uint8Array(8 + payload.length);
      const v = new DataView(block.buffer);
      v.setUint16(4, payload.length, true);
      v.setUint16(6, raw.length, true);
      block.set(payload, 8);
      blocks.push(block);
    }
    folderData.push({ blocks, type });
  });

  const enc = new TextEncoder();
  const fileEntries = files.map((f) => {
    const name = enc.encode(f.name);
    const e = new Uint8Array(16 + name.length + 1);
    const v = new DataView(e.buffer);
    v.setUint32(0, f.size, true);
    v.setUint32(4, f.offset, true);
    v.setUint16(8, f.folder, true);
    e.set(name, 16);
    return e;
  });
  const headerSize = 36;
  const foldersSize = folders.length * 8;
  const filesSize = fileEntries.reduce((n, e) => n + e.length, 0);
  let dataOffset = headerSize + foldersSize + filesSize;
  const folderEntries = folderData.map((f) => {
    const e = new Uint8Array(8);
    const v = new DataView(e.buffer);
    v.setUint32(0, dataOffset, true);
    v.setUint16(4, f.blocks.length, true);
    v.setUint16(6, f.type, true);
    dataOffset += f.blocks.reduce((n, b) => n + b.length, 0);
    return e;
  });
  const header = new Uint8Array(headerSize);
  const hv = new DataView(header.buffer);
  header.set([0x4d, 0x53, 0x43, 0x46]);
  hv.setUint32(8, dataOffset, true);
  hv.setUint32(16, headerSize + foldersSize, true);
  header[24] = 3;
  header[25] = 1;
  hv.setUint16(26, folders.length, true);
  hv.setUint16(28, files.length, true);
  return concat([header, ...folderEntries, ...fileEntries, ...folderData.flatMap((f) => f.blocks)]);
}

// Data with long repeats, so deflate emits matches that reach into earlier blocks.
export function repetitive(n: number, seed = 7): Uint8Array {
  const out = new Uint8Array(n);
  let x = seed;
  for (let i = 0; i < n; i++) {
    if (i >= 4000 && i % 3000 < 1500) out[i] = out[i - 4000 + ((i * 7) % 3)];
    else {
      x = (x * 1103515245 + 12345) >>> 0;
      out[i] = x >>> 24;
    }
  }
  return out;
}
