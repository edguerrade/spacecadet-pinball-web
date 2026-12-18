import { describe, it, expect, vi } from 'vitest';
import { installResize } from '../../src/ui/resize';

describe('installResize', () => {
  it('reports the size once immediately and once per frame after resize/rotation', async () => {
    const calls: number[][] = [];
    const raf = vi.fn((cb: FrameRequestCallback) => (setTimeout(() => cb(0), 0), 1));
    const win = Object.assign(new EventTarget(), { innerWidth: 390, innerHeight: 844, devicePixelRatio: 3, requestAnimationFrame: raf });
    installResize((w, h, dpr) => calls.push([w, h, dpr]), win as any);
    expect(calls).toEqual([[390, 844, 3]]);
    win.innerWidth = 844;
    win.innerHeight = 390;
    win.dispatchEvent(new Event('resize'));
    win.dispatchEvent(new Event('orientationchange'));
    await new Promise((r) => setTimeout(r, 5));
    expect(calls).toEqual([[390, 844, 3], [844, 390, 3]]);
  });
});
