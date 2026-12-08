import type { Analysis } from '../engine/analysis';
import type {
  FuyiValue,
  LuckValue,
  Relation,
  StrengthValue,
  TallyValue,
  TiaohouValue,
} from '../engine/modules';
import { fmt, type MessageKey, t } from '../i18n';
import { fmtOffset, fmtUtc } from '../i18n/explain';
import { analysis, hourSpread, moduleEval, pick, spread } from './chartState';
import { ChartTable } from './components/ChartTable';
import { Elements } from './components/Elements';
import { InputPanel } from './components/InputPanel';
import { Luck, LuckHint } from './components/Luck';
import { ModulesPanel } from './components/ModulesPanel';
import { Receipt } from './components/Receipt';
import { Relations } from './components/Relations';
import { RulesPage } from './components/RulesPage';
import { Sensitivity } from './components/Sensitivity';
import { SharePanel } from './components/SharePanel';
import { Strength } from './components/Strength';
import { Useful } from './components/Useful';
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

const ERROR_KEYS = {
  date: 'errDate',
  time: 'errTime',
  tz: 'errTz',
  lon: 'errLon',
} as const satisfies Record<string, MessageKey>;

function ResolvePrompt({ a }: { a: Extract<Analysis, { status: 'gap' | 'ambiguous' }> }) {
  const L = lang.value;
  return (
    <section class="card">
      <p>{t(L, a.status === 'gap' ? 'resolveGap' : 'resolveOverlap')}</p>
      {a.candidates.map((c, i) => (
        <label class="inline" key={c}>
          <input
            type="radio"
            name="pick"
            checked={pick.value === i}
            onChange={() => {
              pick.value = i;
            }}
          />
          {fmt(t(L, 'resolveOption'), { offset: fmtOffset(a.localMs - c), utc: fmtUtc(c) })}
        </label>
      ))}
    </section>
  );
}

function ChartResults() {
  const L = lang.value;
  const a = analysis.value;
  switch (a.status) {
    case 'ok': {
      const ev = moduleEval.value;
      const val = <R,>(id: string): R | null => (ev?.results[id]?.value as R | undefined) ?? null;
      const tally = val<TallyValue>('tally');
      const strength = val<StrengthValue>('strength');
      const fuyi = val<FuyiValue>('fuyi');
      const tiaohou = val<TiaohouValue>('tiaohou');
      const relations = val<Relation[]>('relations');
      const luck = val<LuckValue>('luck');
      const luckWanted = ev?.order.includes('luck') === true;
      const steps = ev ? ev.order.flatMap((id) => ev.results[id]?.trace ?? []) : [];
      return (
        <>
          <ChartTable pillars={a.result.pillars} hourKnown={a.hourKnown} uncertain={a.uncertain} />
          {tally && <Elements tally={tally} />}
          {strength && <Strength s={strength} spread={spread.value} range={hourSpread.value} />}
          {(fuyi || tiaohou) && <Useful fuyi={fuyi} tiaohou={tiaohou} />}
          {relations && <Relations relations={relations} pillars={a.result.pillars} />}
          {luck ? <Luck v={luck} /> : luckWanted && <LuckHint />}
          <Sensitivity a={a} />
          <Receipt trace={[...a.trace, ...steps]} />
        </>
      );
    }
    case 'gap':
    case 'ambiguous':
      return <ResolvePrompt a={a} />;
    case 'range':
      return <p class="card error">{t(L, 'errRange')}</p>;
    case 'invalid':
      return <p class="card error">{t(L, ERROR_KEYS[a.reason])}</p>;
  }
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
          <div class="layout">
            <div class="stack">
              <InputPanel />
              <ModulesPanel />
              <SharePanel />
            </div>
            <div class="stack">
              <ChartResults />
            </div>
          </div>
        ) : route.value === 'rules' ? (
          <RulesPage />
        ) : (
          <section class="card">
            <p class="muted">{t(L, 'soon')}</p>
          </section>
        )}
      </main>
    </div>
  );
}
