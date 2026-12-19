// Turns an original .msi installer into the files inside it. Nothing is executed:
// the installer is only read as data (compound file → File table → embedded cabinets).
import type { ImportedFile } from '../detect';
import { readCfb } from './cfb';
import { readMsiFileNames, findCabinets } from './tables';
import { extractCab } from './cab';

export function filesFromMsi(bytes: Uint8Array): ImportedFile[] {
  let streams: Map<string, Uint8Array>;
  try {
    streams = readCfb(bytes);
  } catch {
    throw new Error('msi-read');
  }
  const cabinets = findCabinets(streams);
  if (cabinets.length === 0) throw new Error('msi-read');
  const names = readMsiFileNames(streams);
  const out: ImportedFile[] = [];
  for (const cab of cabinets) {
    let files;
    try {
      files = extractCab(cab);
    } catch (e) {
      if (e instanceof Error && e.message === 'unsupported-compression') throw e;
      throw new Error('msi-read');
    }
    for (const f of files) out.push({ path: names.get(f.name) ?? f.name, data: f.data });
  }
  return out;
}
