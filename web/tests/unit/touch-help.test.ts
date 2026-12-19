import { describe, it, expect, beforeEach, vi } from 'vitest';
import { showTouchHelp, maybeShowTouchHelp } from '../../src/ui/touch-help';
import { setLocale } from '../../src/i18n';

let root: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '';
  localStorage.clear();
  setLocale('es');
  root = document.createElement('div');
  document.body.append(root);
});

const touch = () => ({ setEnabled: vi.fn() });

describe('touch help', () => {
  it('explains the controls and pauses the touch controls until closed', () => {
    const t = touch();
    showTouchHelp(root, t);
    const help = root.querySelector('.touch-help')!;
    expect(help.textContent).toMatch(/flipper/i);
    expect(help.textContent).toMatch(/FALTA/);
    expect(t.setEnabled).toHaveBeenLastCalledWith(false);
    (help.querySelector('button') as HTMLButtonElement).click();
    expect(root.querySelector('.touch-help')).toBeNull();
    expect(t.setEnabled).toHaveBeenLastCalledWith(true);
  });

  it('is shown on the first visit only', () => {
    expect(maybeShowTouchHelp(root, touch())).toBe(true);
    (root.querySelector('.touch-help button') as HTMLButtonElement).click();
    expect(maybeShowTouchHelp(root, touch())).toBe(false);
    expect(root.querySelector('.touch-help')).toBeNull();
  });
});
