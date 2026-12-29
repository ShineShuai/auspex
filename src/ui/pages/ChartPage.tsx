import { signal } from '@preact/signals';
import { useRef, useState } from 'preact/hooks';
import type { Analysis } from '../../engine/analysis';
import { fmt, type MessageKey, t } from '../../i18n';
import { fmtOffset, fmtUtc } from '../../i18n/explain';
import { CARDS, type CardContext, type CardDef, contextOf } from '../cards';
import { analysis, pick } from '../chartState';
import { ChartBar } from '../components/ChartBar';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ExportCard } from '../components/ExportCard';
import { ModulesPanel } from '../components/ModulesPanel';
import { PinBar } from '../components/PinBar';
import { PrintHead } from '../components/PrintHead';
import { Summary } from '../components/Summary';
import { lang } from '../state';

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

import { RulesPage } from './RulesPage';

/** Runs the card's render function inside its boundary, so a card that fails takes only itself down. */
function CardView({ card, ctx }: { card: CardDef; ctx: CardContext }) {
  return card.render(ctx);
}

/** The result cards are listed in `ui/cards.tsx`; nothing here lists them. */
const TABS = [
  ['luck', 'tabLuck', ['luck']],
  ['relations', 'tabRelations', ['relations']],
  ['steps', 'tabSteps', ['sensitivity', 'receipt']],
] as const;
const TABBED: ReadonlySet<string> = new Set(TABS.flatMap(([, , ids]) => ids));
const tab = signal<(typeof TABS)[number][0]>('luck');

export function ChartResults() {
  const L = lang.value;
  const a = analysis.value;
  switch (a.status) {
    case 'ok': {
      const ctx = contextOf(a);
      const view = (card: CardDef) => (
        <ErrorBoundary key={card.id}>
          <CardView card={card} ctx={ctx} />
        </ErrorBoundary>
      );
      return (
        <>
          <PrintHead a={a} />
          {CARDS.filter((card) => !TABBED.has(card.id)).map(view)}
          <div class="actions no-print" role="tablist">
            {TABS.map(([id, key]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab.value === id}
                onClick={() => {
                  tab.value = id;
                }}
              >
                {t(L, key)}
              </button>
            ))}
          </div>
          {TABS.map(([id, , ids]) => (
            <div key={id} class="tab-panel" data-off={tab.value === id ? undefined : true}>
              {CARDS.filter((card) => (ids as readonly string[]).includes(card.id)).map(view)}
            </div>
          ))}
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

/** Takes the chart out of the app, so it needs one: nothing while the input is wrong or the time is not settled. */
export function ChartExport() {
  const a = analysis.value;
  return a.status === 'ok' ? (
    <ErrorBoundary>
      <ExportCard {...contextOf(a)} />
    </ErrorBoundary>
  ) : null;
}

/**
 * Three stacks in the document order input, tools, results (the order a keyboard and a screen reader have always
 * had); `styles.css` places them: wide, input and tools on the left and the results on the right; narrow, input,
 * results, tools.
 */
export function ChartPage() {
  const L = lang.value;
  const results = useRef<HTMLDivElement>(null);
  // phones: the calculation panel is opened over the lower half; wider screens always show it
  const [open, setOpen] = useState(() => location.hash.startsWith('#/rules'));
  return (
    <div class="layout chart-layout">
      <div class="stack no-print chart-area chart-area-input">
        {/* the first stop of the page: the input panels and the tools are some fifty controls before the results */}
        <button type="button" class="skip-link" onClick={() => results.current?.focus()}>
          {t(L, 'skipToResults')}
        </button>
        <ChartBar />
      </div>
      <div
        id="calc-panel"
        class={`stack no-print chart-area chart-area-tools calc${open ? ' open' : ''}`}
      >
        <button type="button" class="calc-close" onClick={() => setOpen(false)}>
          {t(L, 'calcClose')}
        </button>
        <RulesPage />
        <ModulesPanel />
      </div>
      <div class="stack chart-area chart-area-results" ref={results} tabIndex={-1}>
        <PinBar open={open} onToggle={() => setOpen(!open)} />
        <Summary onRules={() => setOpen(true)} />
        <ChartResults />
      </div>
    </div>
  );
}
