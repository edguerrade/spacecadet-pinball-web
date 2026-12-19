import { describe, it, expect } from 'vitest';
import { toScreen, NudgeDetector } from '../../src/ui/motion-nudge';

describe('toScreen', () => {
  it('portrait: device axes are screen axes', () => {
    expect(toScreen(3, 4, 0)).toEqual({ right: 3, up: 4 });
  });
  it('landscape (90°): device +x points up, device +y points left', () => {
    const s = toScreen(3, 4, 90);
    expect(s.right).toBeCloseTo(-4);
    expect(s.up).toBeCloseTo(3);
  });
  it('landscape (270°): the other way round', () => {
    const s = toScreen(3, 4, 270);
    expect(s.right).toBeCloseTo(4);
    expect(s.up).toBeCloseTo(-3);
  });
});

describe('NudgeDetector', () => {
  it('ignores normal handling and small movements', () => {
    const d = new NudgeDetector();
    expect(d.sample({ right: 2, up: 3 }, 0)).toBeNull();
    expect(d.sample({ right: -4, up: 1 }, 50)).toBeNull();
  });

  it('a sharp jolt to the side nudges that side', () => {
    const d = new NudgeDetector();
    expect(d.sample({ right: 18, up: 2 }, 0)).toBe('nudgeRight');
    const e = new NudgeDetector();
    expect(e.sample({ right: -18, up: 2 }, 0)).toBe('nudgeLeft');
  });

  it('a sharp jolt away from the player nudges forward', () => {
    const d = new NudgeDetector();
    expect(d.sample({ right: 1, up: 18 }, 0)).toBe('nudgeUp');
  });

  it('a jolt towards the player does nothing (the table cannot be pulled)', () => {
    const d = new NudgeDetector();
    expect(d.sample({ right: 1, up: -18 }, 0)).toBeNull();
  });

  it('one jolt gives one nudge: the bounce back is ignored for a moment', () => {
    const d = new NudgeDetector();
    expect(d.sample({ right: 18, up: 0 }, 0)).toBe('nudgeRight');
    expect(d.sample({ right: -18, up: 0 }, 120)).toBeNull();
    expect(d.sample({ right: 18, up: 0 }, 600)).toBe('nudgeRight');
  });
});
