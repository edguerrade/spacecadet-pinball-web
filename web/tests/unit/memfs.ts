// In-memory stand-in for the parts of the Emscripten FS the shell uses.
import type { EmscriptenFS } from '../../src/emscripten';

const DIR_MODE = 0o040000;

export function createMemFs(): EmscriptenFS & { files: Map<string, Uint8Array>; dirs: Set<string> } {
  const files = new Map<string, Uint8Array>();
  const dirs = new Set<string>(['/']);
  const parent = (p: string) => p.slice(0, p.lastIndexOf('/')) || '/';
  const fs = {
    files,
    dirs,
    mkdir(p: string) {
      if (dirs.has(p) || files.has(p)) throw new Error('EEXIST ' + p);
      if (!dirs.has(parent(p))) throw new Error('ENOENT ' + p);
      dirs.add(p);
    },
    mount() {},
    syncfs(_p: boolean, cb: (e: unknown) => void) {
      cb(null);
    },
    readdir(p: string) {
      if (!dirs.has(p)) throw new Error('ENOENT ' + p);
      const names = [...dirs, ...files.keys()].filter((x) => x !== p && parent(x) === p).map((x) => x.slice(x.lastIndexOf('/') + 1));
      return ['.', '..', ...names];
    },
    writeFile(p: string, d: Uint8Array | string) {
      if (!dirs.has(parent(p))) throw new Error('ENOENT ' + p);
      files.set(p, typeof d === 'string' ? new TextEncoder().encode(d) : d);
    },
    readFile(p: string) {
      const f = files.get(p);
      if (!f) throw new Error('ENOENT ' + p);
      return f;
    },
    unlink(p: string) {
      if (!files.delete(p)) throw new Error('ENOENT ' + p);
    },
    rmdir(p: string) {
      if (fs.readdir(p).length > 2) throw new Error('ENOTEMPTY ' + p);
      dirs.delete(p);
    },
    stat(p: string) {
      if (dirs.has(p)) return { mode: DIR_MODE };
      if (files.has(p)) return { mode: 0o100644 };
      throw new Error('ENOENT ' + p);
    },
    isDir: (mode: number) => (mode & 0o170000) === DIR_MODE,
    analyzePath: (p: string) => ({ exists: dirs.has(p) || files.has(p) }),
  };
  return fs;
}
