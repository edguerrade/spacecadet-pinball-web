import { describe, it, expect, beforeEach } from 'vitest';
import es from '../../src/i18n/es.json';
import en from '../../src/i18n/en.json';
import { t, setLocale, getLocale, detectLocale } from '../../src/i18n';

describe('i18n', () => {
  beforeEach(() => localStorage.clear());

  it('has the same keys in Spanish and English', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });

  it('returns the key for missing translations', () => {
    expect(t('missing.key')).toBe('missing.key');
  });

  it('interpolates variables', () => {
    setLocale('en');
    expect(t('import.detected', { kind: 'X' })).toContain('X');
  });

  it('detects Spanish from navigator language, defaults to English, and remembers a manual choice', () => {
    expect(detectLocale('es-ES')).toBe('es');
    expect(detectLocale('fr-FR')).toBe('en');
    setLocale('es');
    expect(getLocale()).toBe('es');
    expect(detectLocale('en-US')).toBe('es');
  });
});
