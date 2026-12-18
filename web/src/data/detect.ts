// Detects and validates a set of original game files chosen by the user.
export interface ImportedFile {
  path: string; // relative, '/'-separated
  data: Uint8Array;
}
export type DataKind = '3dpb' | 'fulltilt' | 'fulltilt-demo';
export type DetectWarning = 'no-sounds' | 'no-music';
export interface DetectOk {
  ok: true;
  kind: DataKind;
  files: { target: string; data: Uint8Array }[];
  warnings: DetectWarning[];
}
export interface DetectErr {
  ok: false;
  error: 'no-dat' | 'bad-dat-header';
}

const DAT_PRIORITY: [string, DataKind][] = [
  ['cadet.dat', 'fulltilt'],
  ['pinball.dat', '3dpb'],
  ['demo.dat', 'fulltilt-demo'],
];
const SIGNATURE = 'PARTOUT(4.0)RESOURCE';
const GAME_FILE = /\.(dat|wav|mid|mds)$/i;

const baseName = (p: string) => p.slice(p.lastIndexOf('/') + 1);
const dirName = (p: string) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

export function hasDatSignature(data: Uint8Array): boolean {
  if (data.length < SIGNATURE.length + 1) return false;
  for (let i = 0; i < SIGNATURE.length; i++) if (data[i] !== SIGNATURE.charCodeAt(i)) return false;
  return data[SIGNATURE.length] === 0;
}

export function detectDataSet(input: ImportedFile[]): DetectOk | DetectErr {
  const files = input.map((f) => ({ ...f, path: f.path.replace(/\\/g, '/').replace(/^\/+/, '') }));

  let dat: (typeof files)[number] | undefined;
  let kind: DataKind = '3dpb';
  for (const [name, k] of DAT_PRIORITY) {
    dat = files.find((f) => baseName(f.path).toLowerCase() === name);
    if (dat) {
      kind = k;
      break;
    }
  }
  if (!dat) return { ok: false, error: 'no-dat' };
  if (!hasDatSignature(dat.data)) return { ok: false, error: 'bad-dat-header' };

  const base = dirName(dat.path);
  const prefix = base ? base + '/' : '';
  const out: DetectOk['files'] = [{ target: baseName(dat.path), data: dat.data }];

  for (const f of files) {
    if (f === dat || !f.path.startsWith(prefix)) continue;
    const rel = f.path.slice(prefix.length);
    const name = baseName(rel);
    if (!GAME_FILE.test(name) || /\.dat$/i.test(name)) continue;
    const parts = rel.split('/');
    if (parts.length === 1) out.push({ target: name, data: f.data });
    else if (parts.length === 2 && parts[0].toLowerCase() === 'sound') out.push({ target: rel, data: f.data });
  }

  const warnings: DetectWarning[] = [];
  if (!out.some((f) => /\.wav$/i.test(f.target))) warnings.push('no-sounds');
  if (!out.some((f) => /\.(mid|mds)$/i.test(f.target))) warnings.push('no-music');
  return { ok: true, kind, files: out, warnings };
}
