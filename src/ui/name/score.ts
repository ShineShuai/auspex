import { computed } from '@preact/signals';
import {
  buildNameContext,
  type NameChart,
  type NameContext,
  type NameInputIssue,
  nameChartFrom,
  preferredTerms,
  type ScoreReport,
  scoreName,
} from '../../engine/name';
import { analysis, moduleEval, spread } from '../chartState';
import { nameInput } from '../share';
import { avoidTerms, nameSelection, readingChoices, suggestOptions } from './inputs';
import { tableState } from './table';

// --- the chart the name is scored against ---
export const nameChart = computed<NameChart | null>(() => {
  const a = analysis.value;
  const ev = moduleEval.value;
  if (a.status !== 'ok' || !ev) return null;
  // How many of the tally settings give the chart's lean: the confidence of 扶抑 may follow it.
  const sp = spread.value;
  const agree =
    sp && sp.variants.length > 0
      ? sp.variants.filter((v) => v.lean === sp.current.lean).length / sp.variants.length
      : undefined;
  return nameChartFrom(
    <R>(id: string): R | null => (ev.results[id]?.value as R | undefined) ?? null,
    { agree },
  );
});

// --- the score ---
export type NameView =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'invalid'; issue: NameInputIssue }
  | { kind: 'ok'; ctx: NameContext; report: ScoreReport };

export const nameView = computed<NameView>(() => {
  const s = tableState.value;
  if (s.status === 'idle' || s.status === 'loading') return { kind: 'loading' };
  if (s.status === 'error') return { kind: 'error', message: s.message };
  const built = buildNameContext(
    nameInput.value,
    s.table,
    nameChart.value,
    avoidTerms.value,
    readingChoices.value,
  );
  if (!built.ok) return { kind: 'invalid', issue: built.issue };
  const ctx = { ...built.ctx, keep: preferredTerms(suggestOptions.value) };
  return { kind: 'ok', ctx, report: scoreName(ctx, nameSelection.value) };
});
