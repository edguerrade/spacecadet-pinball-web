// Downloads the GUS patches a song needs into /etc/timidity and writes /etc/timidity.cfg.
// Timidity (inside SDL_mixer) reads that config when the engine opens audio; SDL_mixer
// only looks for /etc/timidity.cfg or /etc/timidity/freepats.cfg, so the path matters.
import type { EmscriptenFS } from '../emscripten';
import type { Instruments } from './midi-scan';

export interface PatchEntry {
  file: string;
  opts?: string;
}
export interface PatchManifest {
  tone: Record<string, PatchEntry>;
  drum: Record<string, PatchEntry>;
}
export type PatchResult = 'ok' | 'partial' | 'failed';

export const TIMIDITY_DIR = '/etc/timidity';
export const TIMIDITY_CFG = '/etc/timidity.cfg';

function mkdirp(fs: EmscriptenFS, path: string) {
  let dir = '';
  for (const part of path.split('/').filter(Boolean)) {
    dir += '/' + part;
    if (!fs.analyzePath(dir).exists) fs.mkdir(dir);
  }
}

export async function ensurePatches(
  fs: EmscriptenFS,
  needed: Instruments,
  fetchFn: typeof fetch = fetch,
  baseUrl = new URL('timidity/', document.baseURI).href,
): Promise<PatchResult> {
  let manifest: PatchManifest;
  try {
    const res = await fetchFn(baseUrl + 'manifest.json');
    if (!res.ok) return 'failed';
    manifest = await res.json();
  } catch {
    return 'failed';
  }

  const wanted: { section: 'tone' | 'drum'; key: number; entry: PatchEntry }[] = [];
  for (const p of [...needed.programs].sort((a, b) => a - b))
    if (manifest.tone[p]) wanted.push({ section: 'tone', key: p, entry: manifest.tone[p] });
  for (const d of [...needed.drums].sort((a, b) => a - b))
    if (manifest.drum[d]) wanted.push({ section: 'drum', key: d, entry: manifest.drum[d] });

  const loaded: typeof wanted = [];
  for (const w of wanted) {
    try {
      const res = await fetchFn(baseUrl + w.entry.file);
      if (!res.ok) continue;
      const data = new Uint8Array(await res.arrayBuffer());
      const target = `${TIMIDITY_DIR}/${w.entry.file}`;
      mkdirp(fs, target.slice(0, target.lastIndexOf('/')));
      fs.writeFile(target, data);
      loaded.push(w);
    } catch {
      /* skip this instrument */
    }
  }

  const line = (w: (typeof wanted)[number]) => `${w.key} ${w.entry.file}${w.entry.opts ? ' ' + w.entry.opts : ''}`;
  const cfg = [
    `dir ${TIMIDITY_DIR}`,
    'bank 0',
    ...loaded.filter((w) => w.section === 'tone').map(line),
    'drumset 0',
    ...loaded.filter((w) => w.section === 'drum').map(line),
    '',
  ].join('\n');
  mkdirp(fs, TIMIDITY_DIR);
  fs.writeFile(TIMIDITY_CFG, cfg);

  if (wanted.length > 0 && loaded.length === 0) return 'failed';
  return loaded.length === wanted.length ? 'ok' : 'partial';
}
