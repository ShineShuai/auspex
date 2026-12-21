import type { Analysis } from './analysis';
import { branchChar, stemChar } from './ganzhi';
import type { EvalResult, ModuleSelection } from './modules';
import type { TimeRules } from './pillars';
import { CONVENTIONS_VERSION, profileId } from './profile';
import type { Step } from './receipt';

/**
 * A chart as a file: everything needed to check or reproduce a result elsewhere (the input, the
 * rules, the module settings, every module's value and the full calculation receipt). Language-free.
 */
export interface ChartExport {
  format: 'auspex-chart';
  version: 1;
  conventions: number;
  profile: string;
  /** The birth input as it was entered (a lunar date stays a lunar date). */
  input: Record<string, unknown>;
  rules: TimeRules;
  modules: ModuleSelection;
  /** The instant, as UTC milliseconds, and the recorded wall clock read as UTC fields. */
  time: { utcMs: number; localMs: number };
  hourKnown: boolean;
  /** Four pillars as text, '丙午'; the hour is null while it is unknown. */
  pillars: { year: string; month: string; day: string; hour: string | null };
  /** Value of every module that produced one, by module id. */
  values: Record<string, unknown>;
  /** The chart's steps, then the modules' steps. */
  trace: Step[];
}

export function exportChart(args: {
  a: Extract<Analysis, { status: 'ok' }>;
  ev: EvalResult | null;
  input: Record<string, unknown>;
  rules: TimeRules;
  /** The selection with every parameter spelled out. */
  selection: ModuleSelection;
}): ChartExport {
  const { a, ev, input, rules, selection } = args;
  const p = a.result.pillars;
  const text = (k: 'year' | 'month' | 'day' | 'hour') =>
    stemChar(p[k].stem) + branchChar(p[k].branch);
  const values: Record<string, unknown> = {};
  for (const id of ev?.order ?? []) {
    const out = ev?.results[id];
    if (out) values[id] = out.value;
  }
  return {
    format: 'auspex-chart',
    version: 1,
    conventions: CONVENTIONS_VERSION,
    profile: profileId({ rules, modules: selection }),
    input,
    rules,
    modules: selection,
    time: { utcMs: a.utcMs, localMs: a.localMs },
    hourKnown: a.hourKnown,
    pillars: {
      year: text('year'),
      month: text('month'),
      day: text('day'),
      hour: a.hourKnown ? text('hour') : null,
    },
    values,
    trace: [...a.trace, ...(ev?.order ?? []).flatMap((id) => ev?.results[id]?.trace ?? [])],
  };
}
