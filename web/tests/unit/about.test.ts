import { describe, it, expect, beforeEach } from 'vitest';
import { buildAboutSection, shouldShowIosInstallHint } from '../../src/ui/about';
import { setLocale } from '../../src/i18n';

beforeEach(() => localStorage.clear());

describe('about section', () => {
  it('shows the legal notice in Spanish', () => {
    setLocale('es');
    const s = buildAboutSection('abc1234');
    expect(s.textContent).toContain('No afiliado a Microsoft');
    expect(s.textContent).toContain('no incluye ni distribuye archivos del juego');
    expect(s.textContent).toContain('abc1234');
  });

  it('shows the legal notice in English', () => {
    setLocale('en');
    expect(buildAboutSection('x').textContent).toContain('Not affiliated with Microsoft');
  });

  it('credits the upstream project and the instrument bank', () => {
    setLocale('en');
    const txt = buildAboutSection('x').textContent!;
    expect(txt).toContain('k4zmu2a/SpaceCadetPinball');
    expect(txt).toContain('FreePats');
  });
});

describe('iOS install hint', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
  it('appears once on iPhone Safari outside the installed app', () => {
    expect(shouldShowIosInstallHint(iphone, false)).toBe(true);
    expect(shouldShowIosInstallHint(iphone, false)).toBe(false);
  });
  it('does not appear when already installed or on other devices', () => {
    expect(shouldShowIosInstallHint(iphone, true)).toBe(false);
    expect(shouldShowIosInstallHint('Mozilla/5.0 (Linux; Android 14) Chrome/120', false)).toBe(false);
  });
});
