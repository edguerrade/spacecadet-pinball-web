// Backup of the player's own progress: the engine's settings file (options and high
// scores) and the web options. Never the game files.
//
// Restoring happens on the next start, before the engine reads its settings, so the
// running engine cannot overwrite the restored file when the page reloads.
import type { EmscriptenFS } from '../emscripten';
import { PREFS_DIR } from '../engine-paths';

export interface Backup {
  format: 'scp-backup';
  version: 1;
  created: string;
  /** Paths relative to the engine's settings folder, base64 contents. */
  files: Record<string, string>;
  /** Web options (localStorage keys starting with "scp."). */
  local: Record<string, string>;
}

const PENDING_KEY = 'scp.pendingRestore';

const toBase64 = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join(''));
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function listFiles(fs: EmscriptenFS, dir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const name of fs.readdir(dir)) {
    if (name === '.' || name === '..') continue;
    const p = `${dir}/${name}`, r = rel ? `${rel}/${name}` : name;
    if (fs.isDir(fs.stat(p).mode)) out.push(...listFiles(fs, p, r));
    else out.push(r);
  }
  return out;
}

export function createBackup(fs: EmscriptenFS, storage: Storage = localStorage): Backup {
  const files: Record<string, string> = {};
  for (const rel of listFiles(fs, PREFS_DIR)) files[rel] = toBase64(fs.readFile(`${PREFS_DIR}/${rel}`));
  const local: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)!;
    if (k.startsWith('scp.') && k !== PENDING_KEY) local[k] = storage.getItem(k)!;
  }
  return { format: 'scp-backup', version: 1, created: new Date().toISOString(), files, local };
}

const safePath = (p: string) => p !== '' && !p.startsWith('/') && !p.split('/').some((s) => s === '..' || s === '' || s === '.');

export function parseBackup(text: string): Backup {
  let b: any;
  try {
    b = JSON.parse(text);
  } catch {
    throw new Error('invalid-backup');
  }
  const ok =
    b && b.format === 'scp-backup' && b.version === 1 &&
    b.files && typeof b.files === 'object' && Object.entries(b.files).every(([k, v]) => safePath(k) && typeof v === 'string') &&
    b.local && typeof b.local === 'object' && Object.entries(b.local).every(([k, v]) => k.startsWith('scp.') && typeof v === 'string');
  if (!ok) throw new Error('invalid-backup');
  return b as Backup;
}

/** Web options now; the engine files on the next start (see applyPendingRestore). */
export function stageRestore(b: Backup, storage: Storage = localStorage): void {
  for (const [k, v] of Object.entries(b.local)) if (k !== PENDING_KEY) storage.setItem(k, v);
  storage.setItem(PENDING_KEY, JSON.stringify(b.files));
}

/** Writes a staged restore into the settings folder. Returns true if there was one. */
export function applyPendingRestore(fs: EmscriptenFS, storage: Storage = localStorage): boolean {
  const pending = storage.getItem(PENDING_KEY);
  if (pending === null) return false;
  storage.removeItem(PENDING_KEY);
  let files: Record<string, string>;
  try {
    files = JSON.parse(pending);
  } catch {
    return false;
  }
  for (const [rel, data] of Object.entries(files)) {
    if (!safePath(rel)) continue;
    let dir = PREFS_DIR;
    for (const part of rel.split('/').slice(0, -1)) {
      dir += '/' + part;
      try {
        fs.mkdir(dir);
      } catch {
        // already there
      }
    }
    fs.writeFile(`${PREFS_DIR}/${rel}`, fromBase64(data));
  }
  return true;
}

/** Saves the backup as a file the player keeps. */
export function downloadBackup(b: Backup): void {
  const blob = new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `space-cadet-pinball-${b.created.slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
