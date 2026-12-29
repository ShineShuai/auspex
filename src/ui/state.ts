import { effect, signal } from '@preact/signals';
import type { Lang } from '../i18n';

export const ROUTES = ['chart', 'name', 'compare', 'settings'] as const;
export const SETTINGS_TABS = ['data', 'appearance', 'share', 'about'] as const;
export type SettingsTab = (typeof SETTINGS_TABS)[number];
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

const segments = (hash: string): string[] =>
  hash.replace(/^#\/?/, '').replace(/\?.*/, '').split('/');

/** `#/name?x=1` -> 'name'; old `#/learn` is settings, `#/rules` the chart; unknown -> 'chart'. */
export function parseRoute(hash: string): Route {
  const [name] = segments(hash);
  if (name === 'learn') return 'settings';
  return ROUTES.find((r) => r === name) ?? 'chart';
}

/** `#/settings/share` -> 'share'; defaults to the profile data. */
export function parseSettingsTab(hash: string): SettingsTab {
  const [name, tab] = segments(hash);
  if (name === 'learn') return 'about';
  return SETTINGS_TABS.find((x) => x === tab) ?? 'data';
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

export const settingsTab = signal<SettingsTab>(parseSettingsTab(location.hash));

window.addEventListener('hashchange', () => {
  settingsTab.value = parseSettingsTab(location.hash);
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
