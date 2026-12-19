import { describe, it, expect, beforeEach, vi } from 'vitest';
import { installTextInput } from '../../src/ui/text-input';
import { setLocale } from '../../src/i18n';

let handlers: Record<string, (d: any) => void>;
let bridge: { on: any; typeText: ReturnType<typeof vi.fn>; pressKey: ReturnType<typeof vi.fn> };

const field = () => document.querySelector<HTMLInputElement>('input[data-role="name-input"]')!;
const box = () => document.querySelector<HTMLElement>('[data-role="name-entry"]')!;
function type(value: string) {
  field().value = value;
  field().dispatchEvent(new Event('input', { bubbles: true }));
}

beforeEach(() => {
  document.body.innerHTML = '<div id="ui"></div>';
  setLocale('es');
  handlers = {};
  bridge = {
    on: (e: string, cb: (d: any) => void) => ((handlers[e] = cb), () => {}),
    typeText: vi.fn(),
    pressKey: vi.fn(),
  };
  installTextInput(bridge as any);
});

describe('text entry for engine dialogs on touch devices', () => {
  it('is hidden until the engine asks for text, then shows a field', () => {
    expect(box().hidden).toBe(true);
    handlers.textinput({ active: true });
    expect(box().hidden).toBe(false);
    expect(field().value).toBe('');
  });

  it('forwards typed text to the engine', () => {
    handlers.textinput({ active: true });
    type('A');
    type('ANA');
    expect(bridge.typeText.mock.calls).toEqual([['A'], ['NA']]);
  });

  it('turns deletions and replacements (autocorrect) into backspaces plus text', () => {
    handlers.textinput({ active: true });
    type('ANX');
    bridge.typeText.mockClear();
    type('AN');
    expect(bridge.pressKey.mock.calls).toEqual([['backspace']]);
    bridge.pressKey.mockClear();
    type('AMY');
    expect(bridge.pressKey.mock.calls).toEqual([['backspace']]);
    expect(bridge.typeText.mock.calls).toEqual([['MY']]);
  });

  it('Enter confirms in the engine', () => {
    handlers.textinput({ active: true });
    box().dispatchEvent(new Event('submit', { cancelable: true }));
    expect(bridge.pressKey).toHaveBeenCalledWith('enter');
  });

  it('keys typed in the field do not also reach the engine keyboard handler', () => {
    handlers.textinput({ active: true });
    const onWindow = vi.fn();
    window.addEventListener('keydown', onWindow);
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    window.removeEventListener('keydown', onWindow);
    expect(onWindow).not.toHaveBeenCalled();
  });

  it('hides and clears when the engine no longer wants text', () => {
    handlers.textinput({ active: true });
    type('ANA');
    handlers.textinput({ active: false });
    expect(box().hidden).toBe(true);
    expect(field().value).toBe('');
  });
});
