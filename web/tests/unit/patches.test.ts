import { describe, it, expect } from 'vitest';
import { ensurePatches, type PatchManifest } from '../../src/audio/patches';
import { createMemFs } from './memfs';

const manifest: PatchManifest = {
  tone: { '0': { file: 'Tone_000/000_Piano.pat' }, '21': { file: 'Tone_000/021_Accordion.pat', opts: 'amp=120' } },
  drum: { '36': { file: 'Drum_000/036_Kick.pat' } },
};

function fetchOk(fail: string[] = []) {
  const calls: string[] = [];
  const fn = async (url: string) => {
    calls.push(url);
    if (fail.some((f) => url.endsWith(f))) return new Response('', { status: 404 });
    if (url.endsWith('manifest.json')) return new Response(JSON.stringify(manifest));
    return new Response(new Uint8Array([1, 2, 3]));
  };
  return { fn: fn as unknown as typeof fetch, calls };
}

const cfg = (fs: ReturnType<typeof createMemFs>) => new TextDecoder().decode(fs.readFile('/etc/timidity/timidity.cfg'));

describe('ensurePatches', () => {
  it('downloads only the needed patches and writes a matching timidity.cfg', async () => {
    const fs = createMemFs();
    const { fn, calls } = fetchOk();
    const r = await ensurePatches(fs, { programs: new Set([21]), drums: new Set([36]) }, fn, 'base/');
    expect(r).toBe('ok');
    expect(calls).toEqual(['base/manifest.json', 'base/Tone_000/021_Accordion.pat', 'base/Drum_000/036_Kick.pat']);
    expect(fs.files.has('/etc/timidity/Tone_000/021_Accordion.pat')).toBe(true);
    expect(cfg(fs)).toContain('dir /etc/timidity');
    expect(cfg(fs)).toContain('21 Tone_000/021_Accordion.pat amp=120');
    expect(cfg(fs)).toContain('drumset 0');
    expect(cfg(fs)).toContain('36 Drum_000/036_Kick.pat');
  });

  it('reports partial and leaves failed patches out of the config', async () => {
    const fs = createMemFs();
    const r = await ensurePatches(fs, { programs: new Set([0, 21]), drums: new Set() }, fetchOk(['021_Accordion.pat']).fn, '');
    expect(r).toBe('partial');
    expect(cfg(fs)).not.toContain('021_Accordion');
    expect(cfg(fs)).toContain('0 Tone_000/000_Piano.pat');
  });

  it('never throws and reports failed when the network is down', async () => {
    const fs = createMemFs();
    const down = (async () => {
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    await expect(ensurePatches(fs, { programs: new Set([0]), drums: new Set() }, down, '')).resolves.toBe('failed');
  });

  it('ignores instruments the bank does not have', async () => {
    const fs = createMemFs();
    const { fn, calls } = fetchOk();
    expect(await ensurePatches(fs, { programs: new Set([99]), drums: new Set() }, fn, '')).toBe('ok');
    expect(calls).toEqual(['manifest.json']);
  });
});
