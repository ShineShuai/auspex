// Language and theme switches.
import { type MessageKey, t } from '../../i18n';
import { lang, type Theme, theme } from '../state';

const NEXT_THEME: Record<Theme, Theme> = { auto: 'dark', dark: 'light', light: 'auto' };
const THEME_KEYS = {
  auto: 'themeAuto',
  light: 'themeLight',
  dark: 'themeDark',
} as const satisfies Record<Theme, MessageKey>;

export function LangButton() {
  const L = lang.value;
  return (
    <button type="button" onClick={() => (lang.value = L === 'zh' ? 'en' : 'zh')}>
      {t(L, 'switchLang')}
    </button>
  );
}

export function ThemeButton() {
  const L = lang.value;
  return (
    <button type="button" onClick={() => (theme.value = NEXT_THEME[theme.value])}>
      {t(L, 'switchTheme')}: {t(L, THEME_KEYS[theme.value])}
    </button>
  );
}
