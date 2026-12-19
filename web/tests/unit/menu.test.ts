import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderMenu } from '../../src/ui/menu';
import { Command, type GameState } from '../../src/bridge';
import { setLocale } from '../../src/i18n';

function state(over: Partial<GameState> = {}): GameState {
  return {
    paused: false, gameMode: 1, players: 1, sounds: true, music: true, soundVolume: 100, musicVolume: 100,
    language: 6, languages: [{ index: 5, short: 'en', name: 'English' }, { index: 6, short: 'es', name: 'Spanish' }, { index: 0, short: 'ar', name: 'Arabic' }],
    resolution: -1, maxResolution: 0, prefer3dpb: false, fullTilt: false,
    highScores: [{ name: 'ANA', score: 1200 }], ...over,
  };
}

function setup(s = state()) {
  const commands: [Command, number | undefined][] = [];
  const bridge = {
    command: vi.fn((c: Command, a?: number) => commands.push([c, a])),
    getState: vi.fn(() => s),
  };
  const touch = { setEnabled: vi.fn(), getOptions: () => ({ showNudge: true, plungerScale: 1, swapSides: false, haptics: true }), setOptions: vi.fn() };
  const store = { clear: vi.fn(async () => {}) };
  const menu = renderMenu(document.body, bridge as any, touch as any, store);
  return { commands, bridge, touch, store, menu };
}
const q = (sel: string) => document.querySelector(sel) as HTMLElement;
const byText = (txt: string) => [...document.querySelectorAll('button')].find((b) => b.textContent === txt)!;

beforeEach(() => {
  document.body.innerHTML = '';
  setLocale('es');
});

describe('web menu', () => {
  it('opening the menu pauses the game and disables touch controls', () => {
    const { commands, touch } = setup();
    q('[data-role="menu-button"]').click();
    expect(commands).toContainEqual([Command.Pause, 1]);
    expect(touch.setEnabled).toHaveBeenCalledWith(false);
    expect(q('[data-screen="menu"]').hidden).toBe(false);
  });

  it('continue resumes and re-enables touch', () => {
    const { commands, touch } = setup();
    q('[data-role="menu-button"]').click();
    byText('Continuar').click();
    expect(commands).toContainEqual([Command.Pause, 0]);
    expect(touch.setEnabled).toHaveBeenLastCalledWith(true);
    expect(q('[data-screen="menu"]').hidden).toBe(true);
  });

  it('new game sets the number of players and then starts', () => {
    const { commands } = setup();
    q('[data-role="menu-button"]').click();
    (q('select[name="players"]') as HTMLSelectElement).value = '2';
    byText('Partida nueva').click();
    const i = commands.findIndex(([c]) => c === Command.SetPlayers);
    expect(commands[i]).toEqual([Command.SetPlayers, 2]);
    expect(commands[i + 1][0]).toBe(Command.NewGame);
  });

  it('the music switch reflects the state and toggles it', () => {
    const { commands } = setup(state({ music: true }));
    q('[data-role="menu-button"]').click();
    const music = q('input[name="music"]') as HTMLInputElement;
    expect(music.checked).toBe(true);
    music.click();
    expect(commands).toContainEqual([Command.SetMusic, 0]);
  });

  it('delete data asks for confirmation first', async () => {
    const { store } = setup();
    q('[data-role="menu-button"]').click();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    byText('Borrar datos del juego').click();
    expect(store.clear).not.toHaveBeenCalled();
  });

  it('only offers game languages that render with the built-in font', () => {
    setup();
    q('[data-role="menu-button"]').click();
    const opts = [...(q('select[name="language"]') as HTMLSelectElement).options].map((o) => o.value);
    expect(opts).toEqual(['5', '6']);
  });

  it('lists the high scores', () => {
    setup();
    q('[data-role="menu-button"]').click();
    expect(q('[data-role="high-scores"]').textContent).toContain('ANA');
  });
});

describe('engine failure', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    setLocale('es');
  });

  it('shows the error with a way to delete the data, without calling the stopped engine', async () => {
    const { bridge, store, menu } = setup();
    bridge.command.mockClear();
    menu.showError('El juego no ha podido cargar los datos.');
    expect(q('[data-screen="menu"]').hidden).toBe(false);
    expect(q('[data-role="engine-error"]').textContent).toBe('El juego no ha podido cargar los datos.');
    expect(bridge.command).not.toHaveBeenCalled();
    expect(bridge.getState).not.toHaveBeenCalled();
    vi.stubGlobal('confirm', () => true);
    byText('Borrar datos del juego').click();
    await Promise.resolve();
    expect(store.clear).toHaveBeenCalled();
  });

  it('the menu button keeps showing the error afterwards', () => {
    const { bridge, menu } = setup();
    menu.showError('x');
    q('[data-screen="menu"]').hidden = true;
    q('[data-role="menu-button"]').click();
    expect(q('[data-role="engine-error"]')).not.toBeNull();
    expect(bridge.getState).not.toHaveBeenCalled();
  });
});

// Spanish puts a no-break space before %; compare with a plain space.
const shown = (name: string) => q(`[data-value-for="${name}"]`).textContent!.replace(/\u00a0/g, ' ');

describe('volume sliders', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    setLocale('es');
  });

  for (const [name, cmd] of [['musicVolume', Command.SetMusicVolume], ['soundVolume', Command.SetSoundVolume]] as const) {
    it(`${name}: shows the current percentage`, () => {
      setup(state({ [name]: 70 }));
      q('[data-role="menu-button"]').click();
      expect(shown(name)).toBe('70 %');
    });

    it(`${name}: applies the volume live while dragging and updates the percentage`, () => {
      const { commands } = setup(state({ [name]: 70 }));
      q('[data-role="menu-button"]').click();
      const input = q(`input[name="${name}"]`) as HTMLInputElement;
      input.value = '35';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      expect(commands).toContainEqual([cmd, 35]);
      expect(shown(name)).toBe('35 %');
      input.value = '40';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      expect(commands.filter(([c]) => c === cmd)).toEqual([[cmd, 35], [cmd, 40]]);
    });
  }

  it('the percentage follows the interface language', () => {
    setLocale('en');
    setup(state({ musicVolume: 70 }));
    q('[data-role="menu-button"]').click();
    expect(shown('musicVolume')).toBe('70%');
  });
});

describe('menu layout', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    setLocale('es');
  });

  it('toggles show the text first and the checkbox after it, like the other rows', () => {
    setup();
    q('[data-role="menu-button"]').click();
    const label = q('input[name="music"]').closest('label')!;
    expect(label.firstElementChild!.textContent).toBe('Música');
    expect(label.lastElementChild!.getAttribute('name')).toBe('music');
  });
});
