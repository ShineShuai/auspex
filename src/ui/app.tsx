import { type MessageKey, t } from '../i18n';
import { ConventionsNotice } from './components/ConventionsNotice';
import { SettingsButton, Unlock } from './components/Settings';
import { PAGES } from './pages';
import { activeId, locked } from './profilesState';
import { lang, ROUTES, type Route, route, type Theme, theme } from './state';

const NAV_KEYS = {
  chart: 'navChart',
  name: 'navName',
  compare: 'navCompare',
  rules: 'navRules',
  learn: 'navLearn',
} as const satisfies Record<Route, MessageKey>;

const NEXT_THEME: Record<Theme, Theme> = { auto: 'dark', dark: 'light', light: 'auto' };
const THEME_KEYS = {
  auto: 'themeAuto',
  light: 'themeLight',
  dark: 'themeDark',
} as const satisfies Record<Theme, MessageKey>;

/** Shell only: header, navigation and the current page. Features live in pages/ and cards/. */
export function App() {
  const L = lang.value;
  const Page = PAGES[route.value];
  return (
    <div class="shell">
      <header>
        <div>
          <h1>{t(L, 'appTitle')}</h1>
          <p class="muted">{t(L, 'appTagline')}</p>
        </div>
        <div class="actions">
          <button type="button" onClick={() => (lang.value = L === 'zh' ? 'en' : 'zh')}>
            {t(L, 'switchLang')}
          </button>
          <button type="button" onClick={() => (theme.value = NEXT_THEME[theme.value])}>
            {t(L, 'switchTheme')}: {t(L, THEME_KEYS[theme.value])}
          </button>
          <SettingsButton />
        </div>
      </header>
      <nav>
        {ROUTES.map((r) => (
          <a key={r} href={`#/${r}`} aria-current={route.value === r ? 'page' : undefined}>
            {t(L, NAV_KEYS[r])}
          </a>
        ))}
      </nav>
      <main>
        {locked.value ? (
          <Unlock />
        ) : (
          <>
            <ConventionsNotice />
            {/* remount: no component keeps the previous profile's local state */}
            <Page key={activeId.value} />
          </>
        )}
      </main>
    </div>
  );
}
