import { describe, it, expect, beforeEach } from 'vitest';
import { createMemFs } from './memfs';
import { createBackup, parseBackup, stageRestore, applyPendingRestore } from '../../src/data/backup';

function fsWithPrefs() {
  const fs = createMemFs();
  fs.mkdir('/data');
  fs.writeFile('/data/PINBALL.DAT', new Uint8Array([1, 2, 3]));
  fs.mkdir('/libsdl');
  fs.mkdir('/libsdl/SpaceCadetPinball');
  fs.writeFile('/libsdl/SpaceCadetPinball/imgui_pb.ini', '[Settings]\nTable1Name=CADET\nTable1Score=123456\n');
  return fs;
}

beforeEach(() => localStorage.clear());

describe('backup', () => {
  it('holds the engine settings and scores plus the web options, never the game files', () => {
    localStorage.setItem('scp.touch', '{"haptics":false}');
    localStorage.setItem('other.app', 'x');
    const b = createBackup(fsWithPrefs());
    expect(Object.keys(b.files)).toEqual(['SpaceCadetPinball/imgui_pb.ini']);
    expect(b.local).toEqual({ 'scp.touch': '{"haptics":false}' });
    expect(JSON.stringify(b)).not.toContain('PINBALL');
  });

  it('round-trips through a file and is restored on the next start', () => {
    localStorage.setItem('scp.locale', 'en');
    const text = JSON.stringify(createBackup(fsWithPrefs()));

    localStorage.clear();
    const fresh = createMemFs();
    fresh.mkdir('/libsdl');
    stageRestore(parseBackup(text));
    expect(localStorage.getItem('scp.locale')).toBe('en');

    expect(applyPendingRestore(fresh)).toBe(true);
    const ini = new TextDecoder().decode(fresh.readFile('/libsdl/SpaceCadetPinball/imgui_pb.ini'));
    expect(ini).toContain('Table1Score=123456');
    expect(applyPendingRestore(fresh)).toBe(false); // applied once
  });

  it('rejects files that are not a backup, and paths outside the settings folder', () => {
    expect(() => parseBackup('hello')).toThrow('invalid-backup');
    expect(() => parseBackup('{"format":"other"}')).toThrow('invalid-backup');
    const evil = JSON.stringify({ format: 'scp-backup', version: 1, files: { '../data/x': '' }, local: {} });
    expect(() => parseBackup(evil)).toThrow('invalid-backup');
  });
});
