import { describe, it, expect, beforeEach, vi } from 'vitest';
import { setupTouch } from '../../src/ui/touch-setup';

describe('setupTouch', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="ui"></div>';
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });

  it('lets taps through to the canvas while the engine shows a dialog', () => {
    const handlers: Record<string, (d: any) => void> = {};
    const bridge = { on: (e: string, cb: (d: any) => void) => ((handlers[e] = cb), () => {}), input: () => {} } as any;
    setupTouch(bridge);
    const root = document.getElementById('touch-root')!;
    handlers.dialog({ open: true });
    expect(root.style.pointerEvents).toBe('none');
    handlers.dialog({ open: false });
    expect(root.style.pointerEvents).toBe('');
  });
});
