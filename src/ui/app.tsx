import type { ComponentType } from 'preact';
import { type MessageKey, t } from '../i18n';
import { ConventionsNotice } from './components/ConventionsNotice';
import { DamagedNotice } from './components/DamagedNotice';
import { ErrorBanner } from './components/ErrorBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LangButton } from './components/Preferences';
import { Unlock } from './components/Settings';
import { UpdateBanner } from './components/UpdateBanner';
import { ChartPage } from './pages/ChartPage';
import { ComparePage } from './pages/ComparePage';
import { NamePage } from './pages/NamePage';
import { SettingsPage } from './pages/SettingsPage';
import { activeId, locked } from './profilesState';
import { lang, ROUTES, type Route, route } from './state';

/** One page component per route. */
const PAGES: Record<Route, ComponentType> = {
  chart: ChartPage,
  name: NamePage,
  compare: ComparePage,
  settings: SettingsPage,
};

const NAV_KEYS = {
  chart: 'navChart',
  name: 'navName',
  compare: 'navCompare',
  settings: 'settingsTitle',
} as const satisfies Record<Route, MessageKey>;

const GLYPHS: Record<Route, string> = { chart: '命', name: '名', compare: '比', settings: '设' };

/** Shell only: header, navigation and the current page. Features live in pages/ and cards.tsx. */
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
          {/* the settings page is closed while locked */}
          {locked.value && <LangButton />}
        </div>
      </header>
      <ErrorBanner />
      <UpdateBanner />
      <nav class="tabbar">
        {ROUTES.map((r) => (
          <a
            key={r}
            data-glyph={GLYPHS[r]}
            href={`#/${r}`}
            aria-current={route.value === r ? 'page' : undefined}
          >
            {t(L, NAV_KEYS[r])}
          </a>
        ))}
      </nav>
      <main>
        {locked.value ? (
          <Unlock />
        ) : (
          <>
            <DamagedNotice />
            <ConventionsNotice />
            {/* remount: no component keeps the previous profile's local state, and a failed page starts again
                on another route or profile */}
            <ErrorBoundary key={`${route.value}:${activeId.value}`}>
              <Page />
            </ErrorBoundary>
          </>
        )}
      </main>
    </div>
  );
}
