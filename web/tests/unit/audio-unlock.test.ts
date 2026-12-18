import { describe, it, expect, vi } from 'vitest';
import { unlockAudio } from '../../src/audio/unlock';

function fakeModule(state = 'suspended') {
  const resume = vi.fn(async () => {});
  return { module: { SDL2: { audioContext: { state, resume } } }, resume };
}

describe('unlockAudio', () => {
  it('resumes the audio context on the first pointerdown only', () => {
    const { module, resume } = fakeModule();
    unlockAudio(module as any, window);
    window.dispatchEvent(new Event('pointerdown'));
    window.dispatchEvent(new Event('pointerdown'));
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('also unlocks on a key press', () => {
    const { module, resume } = fakeModule();
    unlockAudio(module as any, window);
    window.dispatchEvent(new Event('keydown'));
    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('does nothing when there is no audio context yet', () => {
    expect(() => {
      unlockAudio({} as any, window);
      window.dispatchEvent(new Event('pointerdown'));
    }).not.toThrow();
  });
});
