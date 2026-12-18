// Before the engine starts: find the songs in /data and fetch the instruments they use.
import type { EmscriptenFS } from '../emscripten';
import { DATA_DIR } from '../engine-paths';
import { mergeInstruments, scanMds, scanSmf } from './midi-scan';
import { ensurePatches, type PatchResult } from './patches';

function listFiles(fs: EmscriptenFS, dir: string): string[] {
  const out: string[] = [];
  for (const name of fs.readdir(dir)) {
    if (name === '.' || name === '..') continue;
    const p = `${dir}/${name}`;
    if (fs.isDir(fs.stat(p).mode)) out.push(...listFiles(fs, p));
    else out.push(p);
  }
  return out;
}

/** Returns null when the data set has no music at all. */
export async function prepareMusic(fs: EmscriptenFS, fetchFn: typeof fetch = fetch): Promise<PatchResult | null> {
  const songs = listFiles(fs, DATA_DIR).filter((p) => /\.(mid|mds)$/i.test(p));
  if (songs.length === 0) return null;
  const needed = mergeInstruments(songs.map((p) => (/\.mds$/i.test(p) ? scanMds(fs.readFile(p)) : scanSmf(fs.readFile(p)))));
  return ensurePatches(fs, needed, fetchFn);
}
