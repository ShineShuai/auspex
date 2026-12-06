import { effect, signal } from '@preact/signals';
import type { Lang } from '../i18n';

export const ROUTES = ['chart', 'name', 'compare', 'rules', 'learn'] as const;
export type Route = (typeof ROUTES)[number];
export type Theme = 'auto' | 'light' | 'dark';

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable (private mode); preferences are best-effort.
  }
};

/** `#/name?x=1` -> 'name'; unknown or empty hashes fall back to 'chart'. */
export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '').split('?')[0];
  return ROUTES.find((r) => r === name) ?? 'chart';
}

function initialLang(): Lang {
  const stored = read('auspex.lang');
  if (stored === 'zh' || stored === 'en') return stored;
  return navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function initialTheme(): Theme {
  const stored = read('auspex.theme');
  return stored === 'light' || stored === 'dark' ? stored : 'auto';
}

export const lang = signal<Lang>(initialLang());
export const theme = signal<Theme>(initialTheme());
export const route = signal<Route>(parseRoute(location.hash));

window.addEventListener('hashchange', () => {
  route.value = parseRoute(location.hash);
});

effect(() => {
  document.documentElement.lang = lang.value === 'zh' ? 'zh-Hans' : 'en';
  write('auspex.lang', lang.value);
});

effect(() => {
  const root = document.documentElement;
  if (theme.value === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme.value;
  write('auspex.theme', theme.value);
});
