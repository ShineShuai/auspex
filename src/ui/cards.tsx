import type { ComponentChild } from 'preact';
import type { Analysis } from '../engine/analysis';
import type {
  EvalResult,
  ExtrasValue,
  FuyiValue,
  LuckValue,
  Relation,
  StrengthValue,
  TallyValue,
  TiaohouValue,
} from '../engine/modules';
import { rankUseful } from '../engine/usefulRank';
import { hourSpread, moduleEval, spread } from './chartState';
import { ChartTable } from './components/ChartTable';
import { Elements } from './components/Elements';
import { Extras } from './components/Extras';
import { Luck, LuckHint } from './components/Luck';
import { Receipt } from './components/Receipt';
import { Relations } from './components/Relations';
import { Sensitivity } from './components/Sensitivity';
import { Strength } from './components/Strength';
import { Useful } from './components/Useful';

export type AnalysisOk = Extract<Analysis, { status: 'ok' }>;

/** What a result card gets. */
export interface CardContext {
  a: AnalysisOk;
  /** Module evaluation under the current selection. */
  ev: EvalResult | null;
  /** A module's value, or null when it is off or unavailable. */
  val: <R>(id: string) => R | null;
}

/** What the cards of a chart get: the analysis, the module evaluation and a reader for one module's value. */
export function contextOf(a: AnalysisOk): CardContext {
  const ev = moduleEval.value;
  const val = <R,>(id: string): R | null => (ev?.results[id]?.value as R | undefined) ?? null;
  return { a, ev, val };
}

/** A card of the results column: a unique id and a render function (null shows nothing). */
export interface CardDef {
  id: string;
  render: (c: CardContext) => ComponentChild;
}

export const luckCard: CardDef = {
  id: 'luck',
  render: ({ a, ev, val }) => {
    const luck = val<LuckValue>('luck');
    if (luck) {
      const p = a.result.pillars;
      return (
        <Luck
          v={luck}
          natal={a.hourKnown ? [p.year, p.month, p.day, p.hour] : [p.year, p.month, p.day]}
          now={{ ms: Date.now(), offsetMin: -new Date().getTimezoneOffset() }}
        />
      );
    }
    return ev?.order.includes('luck') ? <LuckHint /> : null; // enabled but unavailable: say why
  },
};

/** The result cards of the chart page, in page order. The export card is not one: it sits under Share. */
export const CARDS: readonly CardDef[] = [
  {
    id: 'chart-table',
    render: ({ a }) => (
      <ChartTable pillars={a.result.pillars} hourKnown={a.hourKnown} uncertain={a.uncertain} />
    ),
  },
  {
    id: 'extras',
    render: ({ a, val }) => {
      const v = val<ExtrasValue>('extras');
      return v ? <Extras v={v} hourKnown={a.hourKnown} /> : null;
    },
  },
  {
    id: 'elements',
    render: ({ val }) => {
      const tally = val<TallyValue>('tally');
      return tally ? <Elements tally={tally} /> : null;
    },
  },
  {
    id: 'strength',
    render: ({ val }) => {
      const s = val<StrengthValue>('strength');
      return s ? <Strength s={s} spread={spread.value} range={hourSpread.value} /> : null;
    },
  },
  {
    id: 'useful',
    render: ({ a, val }) => {
      const fuyi = val<FuyiValue>('fuyi');
      const tiaohou = val<TiaohouValue>('tiaohou');
      const tally = val<TallyValue>('tally');
      const rank =
        fuyi && tally ? rankUseful(a.result.pillars.day.stem, fuyi.lean, tally.weighted) : null;
      return fuyi || tiaohou ? <Useful fuyi={fuyi} tiaohou={tiaohou} rank={rank} /> : null;
    },
  },
  {
    id: 'relations',
    render: ({ a, val }) => {
      const relations = val<Relation[]>('relations');
      return relations ? <Relations relations={relations} pillars={a.result.pillars} /> : null;
    },
  },
  luckCard,
  { id: 'sensitivity', render: ({ a }) => <Sensitivity a={a} /> },
  {
    id: 'receipt',
    render: ({ a, ev }) => {
      const steps = ev ? ev.order.flatMap((id) => ev.results[id]?.trace ?? []) : [];
      return <Receipt trace={[...a.trace, ...steps]} />;
    },
  },
];
