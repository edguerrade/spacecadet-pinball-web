import es from './es.json';
import en from './en.json';

export type Locale = 'es' | 'en';
const STORAGE_KEY = 'scp.locale';
const dictionaries: Record<Locale, Record<string, string>> = { es, en };

export function detectLocale(navigatorLanguage = navigator.language): Locale {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'es' || saved === 'en') return saved;
  return navigatorLanguage.toLowerCase().startsWith('es') ? 'es' : 'en';
}

let current: Locale = detectLocale();

export function getLocale(): Locale {
  return current;
}

export function setLocale(l: Locale): void {
  current = l;
  localStorage.setItem(STORAGE_KEY, l);
  document.documentElement.lang = l;
}

export function t(key: string, vars?: Record<string, string>): string {
  let s = dictionaries[current][key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}
