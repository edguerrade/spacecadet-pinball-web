import fs from 'node:fs';
import path from 'node:path';

/** The user's own game files under `root`, as relative paths and bytes. */
export function listFiles(root: string): { rel: string; bytes: number[] }[] {
  const out: { rel: string; bytes: number[] }[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(dat|wav|mid|mds)$/i.test(e.name))
        out.push({ rel: path.relative(root, full).split(path.sep).join('/'), bytes: [...fs.readFileSync(full)] });
    }
  };
  walk(root);
  return out;
}
