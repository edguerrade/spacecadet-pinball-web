// Converts a Timidity config (freepats.cfg) into the JSON manifest used by web/src/audio/patches.ts.
import fs from 'node:fs';

const cfg = fs.readFileSync(process.argv[2], 'utf8');
const manifest = { tone: {}, drum: {} };
let section = null;
for (const raw of cfg.split('\n')) {
  const line = raw.replace(/#.*/, '').trim();
  if (!line) continue;
  if (/^bank\s+0$/.test(line)) section = 'tone';
  else if (/^drumset\s+0$/.test(line)) section = 'drum';
  else if (/^(bank|drumset)\s+/.test(line)) section = null; // only bank/drumset 0 are used
  else if (section) {
    const m = line.match(/^(\d+)\s+(\S+)\s*(.*)$/);
    if (m) manifest[section][m[1]] = m[3] ? { file: m[2], opts: m[3] } : { file: m[2] };
  }
}
process.stdout.write(JSON.stringify(manifest, null, 1) + '\n');
