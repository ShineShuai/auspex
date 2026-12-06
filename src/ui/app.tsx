import { useState } from 'preact/hooks';
import { dayPillar, pillarName } from '../engine';
import { type MessageKey, t } from '../i18n';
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

function EngineSmoke() {
  const [date, setDate] = useState('2000-01-01');
  const [y, m, d] = date.split('-').map(Number);
  const valid = y !== undefined && m !== undefined && d !== undefined && !Number.isNaN(y + m + d);
  const L = lang.value;
  return (
    <section class="card">
      <h2>{t(L, 'devTitle')}</h2>
      <label>
        {t(L, 'devDate')}{' '}
        <input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} />
      </label>
      {valid && (
        <p>
          {t(L, 'devDayPillar')}: <strong class="pillar">{pillarName(dayPillar(y, m, d))}</strong>
        </p>
      )}
    </section>
  );
}

export function App() {
  const L = lang.value;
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
        {route.value === 'chart' ? (
          <EngineSmoke />
        ) : (
          <section class="card">
            <p class="muted">{t(L, 'soon')}</p>
          </section>
        )}
      </main>
    </div>
  );
}
