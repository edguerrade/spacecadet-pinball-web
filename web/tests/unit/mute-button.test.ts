import { describe, it, expect, beforeEach, vi } from 'vitest';
import { installMuteButton } from '../../src/ui/mute-button';
import { Command } from '../../src/bridge';
import { setLocale } from '../../src/i18n';

let bridge: { command: ReturnType<typeof vi.fn> };
const button = () => document.querySelector<HTMLButtonElement>('[data-role="mute-button"]')!;

beforeEach(() => {
  document.body.innerHTML = '<div id="ui"></div>';
  localStorage.clear();
  setLocale('es');
  bridge = { command: vi.fn() };
});

describe('quick music mute button', () => {
  it('starts unmuted, next to the menu button', () => {
    installMuteButton(bridge as any);
    expect(button().textContent).toBe('🔊');
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(button().getAttribute('aria-label')).toBe('Silenciar música');
    expect(bridge.command).not.toHaveBeenCalled();
  });

  it('mutes and unmutes the music without pausing the game', () => {
    installMuteButton(bridge as any);
    button().click();
    expect(bridge.command.mock.calls).toEqual([[Command.SetMusicMuted, 1]]);
    expect(button().textContent).toBe('🔇');
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(button().getAttribute('aria-label')).toBe('Activar música');
    button().click();
    expect(bridge.command.mock.calls).toEqual([[Command.SetMusicMuted, 1], [Command.SetMusicMuted, 0]]);
    expect(button().textContent).toBe('🔊');
  });

  it('is remembered after a reload', () => {
    installMuteButton(bridge as any);
    button().click();
    document.body.innerHTML = '<div id="ui"></div>';
    bridge = { command: vi.fn() };
    installMuteButton(bridge as any);
    expect(bridge.command.mock.calls).toEqual([[Command.SetMusicMuted, 1]]);
    expect(button().textContent).toBe('🔇');
  });
});
