import { describe, it, expect, vi, beforeEach } from 'vitest';
import { installWakeLock } from '../../src/ui/wake-lock';

function fakeBridge() {
  const handlers: Record<string, (d: any) => void> = {};
  return {
    on: (evt: string, cb: (d: any) => void) => ((handlers[evt] = cb), () => {}),
    emit: (evt: string, d: any) => handlers[evt]?.(d),
  };
}

function fakeWakeLock() {
  const sentinels: { released: boolean; release: () => Promise<void> }[] = [];
  const api = {
    request: vi.fn(async () => {
      const s = { released: false, release: async () => void (s.released = true) };
      sentinels.push(s);
      return s;
    }),
  };
  return { api, sentinels };
}

const flush = () => new Promise((r) => setTimeout(r, 0));
let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
  visibility = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
});

describe('wake lock', () => {
  it('keeps the screen on while playing and lets it sleep when paused or over', async () => {
    const b = fakeBridge();
    const wl = fakeWakeLock();
    installWakeLock(b as any, wl.api as any);
    b.emit('state', { state: 1 }); // Playing
    await flush();
    expect(wl.api.request).toHaveBeenCalledWith('screen');
    b.emit('state', { state: 2 }); // Paused
    await flush();
    expect(wl.sentinels[0].released).toBe(true);
  });

  it('takes the lock again when the page comes back while playing', async () => {
    const b = fakeBridge();
    const wl = fakeWakeLock();
    installWakeLock(b as any, wl.api as any);
    b.emit('state', { state: 1 });
    await flush();
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(wl.api.request).toHaveBeenCalledTimes(2);
  });

  it('does nothing where the browser has no wake lock', () => {
    const b = fakeBridge();
    expect(() => {
      installWakeLock(b as any, undefined);
      b.emit('state', { state: 1 });
    }).not.toThrow();
  });
});
