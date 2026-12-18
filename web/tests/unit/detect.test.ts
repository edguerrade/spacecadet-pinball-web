import { describe, it, expect } from 'vitest';
import { detectDataSet, type DetectOk } from '../../src/data/detect';
import { fakeDat, bytes } from './helpers';

const targets = (r: ReturnType<typeof detectDataSet>) => (r as DetectOk).files.map((f) => f.target).sort();

describe('detectDataSet', () => {
  it('detects a complete 3D Pinball folder', () => {
    const r = detectDataSet([
      { path: 'Pinball/PINBALL.DAT', data: fakeDat() },
      { path: 'Pinball/SOUND1.WAV', data: bytes() },
      { path: 'Pinball/PINBALL.MID', data: bytes() },
    ]);
    expect(r.ok).toBe(true);
    expect((r as DetectOk).kind).toBe('3dpb');
    expect(targets(r)).toEqual(['PINBALL.DAT', 'PINBALL.MID', 'SOUND1.WAV']);
    expect((r as DetectOk).warnings).toEqual([]);
  });

  it('handles nested folders and mixed case, warning when music is missing', () => {
    const r = detectDataSet([
      { path: 'a/b/pinball/Pinball.dat', data: fakeDat() },
      { path: 'a/b/pinball/sound1.wav', data: bytes() },
    ]);
    expect(r.ok).toBe(true);
    expect(targets(r)).toEqual(['Pinball.dat', 'sound1.wav']);
    expect((r as DetectOk).warnings).toEqual(['no-music']);
  });

  it('keeps the SOUND subfolder for Full Tilt data', () => {
    const r = detectDataSet([
      { path: 'FT/CADET.DAT', data: fakeDat() },
      { path: 'FT/SOUND/SOUND1.WAV', data: bytes() },
      { path: 'FT/SOUND/TABA1.MDS', data: bytes() },
    ]);
    expect((r as DetectOk).kind).toBe('fulltilt');
    expect(targets(r)).toEqual(['CADET.DAT', 'SOUND/SOUND1.WAV', 'SOUND/TABA1.MDS']);
  });

  it('accepts Full Tilt sound folder in lower case', () => {
    const r = detectDataSet([
      { path: 'CADET.DAT', data: fakeDat() },
      { path: 'sound/sound1.wav', data: bytes() },
    ]);
    expect(targets(r)).toEqual(['CADET.DAT', 'sound/sound1.wav']);
  });

  it('detects the Full Tilt demo and warns about missing audio', () => {
    const r = detectDataSet([{ path: 'DEMO.DAT', data: fakeDat() }]);
    expect((r as DetectOk).kind).toBe('fulltilt-demo');
    expect((r as DetectOk).warnings).toEqual(['no-sounds', 'no-music']);
  });

  it('prefers CADET.DAT over PINBALL.DAT like the engine', () => {
    const r = detectDataSet([
      { path: 'x/CADET.DAT', data: fakeDat() },
      { path: 'x/PINBALL.DAT', data: fakeDat() },
    ]);
    expect((r as DetectOk).kind).toBe('fulltilt');
  });

  it('rejects a .dat with a wrong header', () => {
    expect(detectDataSet([{ path: 'PINBALL.DAT', data: bytes('XXXXXXXXXXXXXXXXXXXXXXXXXX') }])).toEqual({
      ok: false,
      error: 'bad-dat-header',
    });
  });

  it('rejects a set without any .dat', () => {
    expect(detectDataSet([{ path: 'SOUND1.WAV', data: bytes() }])).toEqual({ ok: false, error: 'no-dat' });
  });

  it('ignores files outside the folder that holds the .dat', () => {
    const r = detectDataSet([
      { path: 'x/PINBALL.DAT', data: fakeDat() },
      { path: 'y/SOUND1.WAV', data: bytes() },
    ]);
    expect(targets(r)).toEqual(['PINBALL.DAT']);
  });

  it('ignores files that are not game data', () => {
    const r = detectDataSet([
      { path: 'PINBALL.DAT', data: fakeDat() },
      { path: 'desktop.ini', data: bytes() },
      { path: 'PINBALL.EXE', data: bytes() },
    ]);
    expect(targets(r)).toEqual(['PINBALL.DAT']);
  });
});
