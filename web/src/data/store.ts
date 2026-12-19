// Persists the user's game files in /data (IndexedDB-backed via IDBFS).
import type { EmscriptenFS } from '../emscripten';
import type { DetectOk } from './detect';
import { DATA_DIR } from '../engine-paths';

function removeTree(fs: EmscriptenFS, dir: string): void {
  for (const name of fs.readdir(dir)) {
    if (name === '.' || name === '..') continue;
    const p = `${dir}/${name}`;
    if (fs.isDir(fs.stat(p).mode)) {
      removeTree(fs, p);
      fs.rmdir(p);
    } else fs.unlink(p);
  }
}

export function clearDataSet(fs: EmscriptenFS): void {
  removeTree(fs, DATA_DIR);
}

export function writeDataSet(fs: EmscriptenFS, r: DetectOk): void {
  clearDataSet(fs);
  for (const f of r.files) {
    const parts = f.target.split('/');
    let dir = DATA_DIR;
    for (const p of parts.slice(0, -1)) {
      dir += '/' + p;
      if (!fs.analyzePath(dir).exists) fs.mkdir(dir);
    }
    fs.writeFile(`${DATA_DIR}/${f.target}`, f.data);
  }
}

export interface Persistable {
  syncFs(): Promise<void>;
  bridge: { save(): void };
}

// Flushes options/high scores from the engine to MEMFS, then MEMFS to IndexedDB.
export async function persistAll(engine: Persistable): Promise<void> {
  engine.bridge.save();
  await engine.syncFs();
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

// Serializes IndexedDB syncs: the engine asks for one on every option change (a slider
// drag sends many), and overlapping FS.syncfs calls are unsafe. While one runs, any
// number of new requests become a single follow-up sync, which every caller awaits.
export function createSyncer(syncFs: () => Promise<void>): () => Promise<void> {
  let running: Promise<void> | null = null;
  let queued: Promise<void> | null = null;
  const run = (): Promise<void> => {
    running = syncFs().finally(() => {
      running = null;
    });
    return running;
  };
  return () => {
    if (!running) return run();
    if (!queued) {
      queued = running
        .catch(() => {})
        .then(() => {
          queued = null;
          return run();
        });
    }
    return queued;
  };
}
