import { describe, it, expect } from 'vitest';
import { scanSmf, scanMds } from '../../src/audio/midi-scan';

// Builds a format-0 SMF with one track containing the given event bytes (delta 0 each).
function smf(events: number[]): Uint8Array {
  const track = [...events, 0x00, 0xff, 0x2f, 0x00];
  const len = track.length;
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96,
    0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255,
    ...track,
  ]);
}

// Builds a MIDS (Full Tilt) file with stream ids (dwFlags = 0) and the given short events.
function mds(events: number[]): Uint8Array {
  const u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const blockEvents = events.flatMap((e) => [...u32(0), ...u32(0), ...u32(e)]);
  const block = [...u32(0), ...u32(blockEvents.length), ...blockEvents];
  const data = [...ascii('data'), ...u32(4 + block.length), ...u32(1), ...block];
  const fmt = [...ascii('fmt '), ...u32(12), ...u32(96), ...u32(0x1000), ...u32(0)];
  const body = [...ascii('MIDS'), ...fmt, ...data];
  return new Uint8Array([...ascii('RIFF'), ...u32(body.length), ...body]);
}

describe('scanSmf', () => {
  it('collects program changes and channel 10 drum notes', () => {
    const r = scanSmf(smf([0x00, 0xc0, 21, 0x00, 0xc1, 48, 0x00, 0x99, 36, 100]));
    expect([...r.programs].sort((a, b) => a - b)).toEqual([21, 48]);
    expect([...r.drums]).toEqual([36]);
  });

  it('handles running status without mistaking notes for programs', () => {
    const r = scanSmf(smf([0x00, 0xc0, 5, 0x00, 0x90, 0x3c, 0x40, 0x00, 0x3e, 0x40]));
    expect([...r.programs]).toEqual([5]);
    expect([...r.drums]).toEqual([]);
  });

  it('assumes program 0 for melodic channels that play without a program change', () => {
    const r = scanSmf(smf([0x00, 0x92, 60, 100]));
    expect([...r.programs]).toEqual([0]);
  });

  it('skips meta and sysex events', () => {
    const r = scanSmf(smf([0x00, 0xff, 0x51, 0x03, 7, 161, 32, 0x00, 0xf0, 0x02, 0x7e, 0xf7, 0x00, 0xc0, 9]));
    expect([...r.programs]).toEqual([9]);
  });

  it('returns empty sets for garbage', () => {
    const r = scanSmf(new Uint8Array([1, 2, 3]));
    expect(r.programs.size + r.drums.size).toBe(0);
  });
});

describe('scanMds', () => {
  it('reads program changes and drums from MIDS short messages', () => {
    const r = scanMds(mds([0x00000ac0, 0x00642699]));
    expect([...r.programs]).toEqual([10]);
    expect([...r.drums]).toEqual([38]);
  });

  it('returns empty sets for non-MIDS data', () => {
    const r = scanMds(new Uint8Array(40));
    expect(r.programs.size + r.drums.size).toBe(0);
  });
});
