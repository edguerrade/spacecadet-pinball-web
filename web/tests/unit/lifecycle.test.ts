import { describe, it, expect, vi } from 'vitest';
import { installLifecycle } from '../../src/ui/lifecycle';
import { Command } from '../../src/bridge';

function setVisibility(v: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

function setup() {
  const log: string[] = [];
  const bridge = {
    command: vi.fn((c: Command, a?: number) => log.push(`command:${c}:${a}`)),
    resetTiming: vi.fn(() => log.push('resetTiming')),
  };
  const persist = vi.fn(async () => void log.push('persist'));
  const touch = { setEnabled: vi.fn((on: boolean) => log.push(`touch:${on}`)) };
  const showResume = vi.fn(() => log.push('showResume'));
  const remove = installLifecycle(bridge, persist, () => touch, showResume);
  return { log, remove };
}

describe('lifecycle', () => {
  it('hiding the page pauses, disables touch and persists, in that order', async () => {
    const { log, remove } = setup();
    setVisibility('hidden');
    await Promise.resolve();
    expect(log).toEqual([`command:${Command.Pause}:1`, 'touch:false', 'persist']);
    remove();
  });

  it('coming back resets timing and asks the player to resume, without resuming by itself', () => {
    const { log, remove } = setup();
    setVisibility('visible');
    expect(log).toEqual(['resetTiming', 'showResume']);
    expect(log).not.toContain(`command:${Command.Pause}:0`);
    remove();
  });

  it('pagehide also persists', async () => {
    const { log, remove } = setup();
    window.dispatchEvent(new Event('pagehide'));
    await Promise.resolve();
    expect(log).toContain('persist');
    remove();
  });
});
