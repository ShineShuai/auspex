import { Fragment } from 'preact';
import type { Analysis } from '../../engine/analysis';
import { fmt, type MessageKey, t } from '../../i18n';
import { fmtOffset, fmtUtc } from '../../i18n/explain';
import { CARDS } from '../cards';
import { analysis, moduleEval, pick } from '../chartState';
import { InputPanel } from '../components/InputPanel';
import { ModulesPanel } from '../components/ModulesPanel';
import { PrintHead } from '../components/PrintHead';
import { SharePanel } from '../components/SharePanel';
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

/** The result cards are discovered from `ui/cards/*.tsx`; nothing here lists them. */
function ChartResults() {
  const L = lang.value;
  const a = analysis.value;
  switch (a.status) {
    case 'ok': {
      const ev = moduleEval.value;
      const val = <R,>(id: string): R | null => (ev?.results[id]?.value as R | undefined) ?? null;
      const ctx = { a, ev, val };
      return (
        <>
          <PrintHead a={a} />
          {CARDS.map((card) => (
            <Fragment key={card.id}>{card.render(ctx)}</Fragment>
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

export function ChartPage() {
  return (
    <div class="layout">
      <div class="stack no-print">
        <InputPanel />
        <ModulesPanel />
        <SharePanel />
      </div>
      <div class="stack">
        <ChartResults />
      </div>
    </div>
  );
}
