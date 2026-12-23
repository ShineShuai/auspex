/**
 * Name-score modules: their own registry (separate from the chart's analysis modules). A module
 * scores 0-100 or declines (null); the aggregator takes a weighted mean over the modules that
 * computed, so unticking a module or a missing input renormalizes the weights. With the `penalty`
 * combination the mean is over the modules that rate merit, and the modules that look for a defect
 * (100 = none found) take points off instead: a clean name is not rewarded for it.
 */
import { type AnySpec, type ParamSpecs, resolveParams } from '../modules/registry';
import type { Step } from '../receipt';
import type { Flag, NameChar, NameContext, ScoreResult } from './types';

export type Need = 'chart' | 'chars';

/** `merit`: a high score is a good sign in itself. `defect`: 100 only says that no defect was found. */
export type ModuleRole = 'merit' | 'defect';

/**
 * What a score reads from one given-name character, so that the suggestion search can score many names at
 * once. Characters with equal `own` score alike in any name, except that a name of two characters with an
 * equal `link` (the same syllable) may score differently; only the equality of the links may matter.
 */
export interface Traits {
  own: string;
  link?: string;
}

/** What every name of one search shares; `chars` are the surname's. */
export type SearchContext = Pick<NameContext, 'table' | 'avoid' | 'keep' | 'chars'>;

export interface ScoreModuleDef<P> {
  id: string;
  /** `chart`: needs an analysis. `chars`: every character must be in the table. */
  needs: readonly Need[];
  defaultWeight: number;
  /** Default `merit`. */
  role?: ModuleRole;
  params: ParamSpecs<P>;
  score(ctx: NameContext, params: P): ScoreResult | null;
  /** Absent: the search scores every character by itself for this module (exact, but much slower). */
  traits?(c: NameChar, ctx: SearchContext, params: P): Traits;
}

export interface RegisteredScoreModule {
  id: string;
  needs: readonly Need[];
  defaultWeight: number;
  role: ModuleRole;
  params: Record<string, AnySpec>;
  run(ctx: NameContext, raw: Record<string, unknown> | undefined): ScoreResult | null;
  /** `run` with the parameters resolved once, for scoring many names. */
  bind(raw: Record<string, unknown> | undefined): (ctx: NameContext) => ScoreResult | null;
  traits(c: NameChar, ctx: SearchContext, raw: Record<string, unknown> | undefined): Traits;
}

export function defineScoreModule<P>(def: ScoreModuleDef<P>): RegisteredScoreModule {
  const specs = def.params as Record<string, AnySpec>;
  // The one unchecked cast: resolveParams returns exactly the keys declared by `specs`.
  const resolve = (raw: Record<string, unknown> | undefined): P => resolveParams(specs, raw) as P;
  return {
    id: def.id,
    needs: def.needs,
    defaultWeight: def.defaultWeight,
    role: def.role ?? 'merit',
    params: specs,
    run: (ctx, raw) => def.score(ctx, resolve(raw)),
    bind: (raw) => {
      const params = resolve(raw);
      return (ctx) => def.score(ctx, params);
    },
    traits: (c, ctx, raw) => def.traits?.(c, ctx, resolve(raw)) ?? { own: c.ch },
  };
}

export interface NameSelection {
  enabled: string[];
  /** Weight per module id (0-100); missing = the module's default. */
  weights: Record<string, number>;
  params: Record<string, Record<string, unknown>>;
  /** `cap`: a veto flag limits the total to VETO_CAP. `flag`: vetoes are only reported. */
  veto: 'flag' | 'cap';
  /**
   * `mean` (the default): every module is a term of one weighted mean. `penalty`: the mean of the `merit` modules,
   * minus, for each `defect` module, its weight in points times how far its score is from 100.
   */
  combine?: 'mean' | 'penalty';
}

export const VETO_CAP = 40;

export type SkipReason =
  | 'unknown-module'
  | 'needs-chart'
  | 'unknown-char'
  | 'not-computable'
  | 'zero-weight';

export interface ModuleScore {
  id: string;
  score: number;
  weight: number;
  /** weight / sum of the weights of the modules that computed (`penalty`: of the merit modules; 0 for a defect module). */
  share: number;
  role: ModuleRole;
  /** What the module adds to the total (`share * score`) or takes off it (a defect module under `penalty`: negative). */
  points: number;
  parts: ScoreResult['parts'];
  flags: Flag[];
}

export interface ScoreReport {
  /** Null when no module computed. */
  total: number | null;
  modules: ModuleScore[];
  skipped: { id: string; reason: SkipReason }[];
  /** Module flags plus `unknown-char` warnings. */
  flags: Flag[];
  combine: 'mean' | 'penalty';
  capped: boolean;
  trace: Step[];
}

const clampWeight = (w: number): number => Math.min(100, Math.max(0, Number.isFinite(w) ? w : 0));

export function createNameRegistry(modules: readonly RegisteredScoreModule[]) {
  const byId = new Map(modules.map((m) => [m.id, m]));

  function scorer(selection: NameSelection): (ctx: NameContext) => ScoreReport {
    const runs = new Map(modules.map((m) => [m.id, m.bind(selection.params[m.id])]));
    return (ctx) => score(ctx, selection, runs);
  }

  const scoreName = (ctx: NameContext, selection: NameSelection): ScoreReport =>
    scorer(selection)(ctx);

  function score(
    ctx: NameContext,
    selection: NameSelection,
    runs: ReadonlyMap<string, ReturnType<RegisteredScoreModule['bind']>>,
  ): ScoreReport {
    const modulesOut: ModuleScore[] = [];
    const skipped: ScoreReport['skipped'] = [];
    const flags: Flag[] = [];
    const trace: Step[] = [];
    ctx.chars.forEach((c, i) => {
      if (!c.record)
        flags.push({ id: 'unknown-char', severity: 'warn', chars: [i], data: { ch: c.ch } });
    });
    const allKnown = ctx.chars.every((c) => c.record !== null);
    const computed: { m: RegisteredScoreModule; r: ScoreResult; weight: number }[] = [];
    for (const id of [...new Set(selection.enabled)]) {
      const m = byId.get(id);
      if (!m) {
        skipped.push({ id, reason: 'unknown-module' });
        continue;
      }
      const weight = clampWeight(selection.weights[id] ?? m.defaultWeight);
      if (weight === 0) skipped.push({ id, reason: 'zero-weight' });
      else if (m.needs.includes('chart') && !ctx.chart)
        skipped.push({ id, reason: 'needs-chart' });
      else if (m.needs.includes('chars') && !allKnown)
        skipped.push({ id, reason: 'unknown-char' });
      else {
        const r = runs.get(id)?.(ctx) ?? null;
        if (r) computed.push({ m, r, weight });
        else skipped.push({ id, reason: 'not-computable' });
      }
    }
    const penalty = selection.combine === 'penalty';
    // Under `penalty` only the merit modules share the mean; a defect module takes points off.
    const meritSum = computed.reduce(
      (a, c) => a + (penalty && c.m.role === 'defect' ? 0 : c.weight),
      0,
    );
    let deducted = 0;
    for (const { m, r, weight } of computed) {
      const defect = penalty && m.role === 'defect';
      const share = defect || meritSum <= 0 ? 0 : weight / meritSum;
      const points = defect ? (-weight * (100 - r.score)) / 100 : share * r.score;
      if (defect) deducted -= points;
      modulesOut.push({
        id: m.id,
        score: r.score,
        weight,
        share,
        role: m.role,
        points,
        parts: r.parts,
        flags: r.flags,
      });
      flags.push(...r.flags);
      trace.push(...r.trace);
    }
    // `penalty` with no merit module computed starts from 100: the name is as good as the defects let it be
    const mean = penalty
      ? computed.length === 0
        ? null
        : meritSum > 0
          ? modulesOut.reduce((a, m) => a + (m.role === 'defect' ? 0 : m.points), 0)
          : 100
      : meritSum > 0
        ? modulesOut.reduce((a, m) => a + m.points, 0)
        : null;
    let total: number | null =
      mean === null ? null : penalty ? Math.min(100, Math.max(0, mean - deducted)) : mean;
    const vetoed = flags.some((f) => f.severity === 'veto');
    const capped = total !== null && selection.veto === 'cap' && vetoed && total > VETO_CAP;
    if (capped && total !== null) total = VETO_CAP;
    return {
      total,
      modules: modulesOut,
      skipped,
      flags,
      combine: penalty ? 'penalty' : 'mean',
      capped,
      trace,
    };
  }

  /** The traits of a given-name character under all the modules that can change a total. */
  function traitsFor(
    ctx: SearchContext,
    hasChart: boolean,
    selection: NameSelection,
  ): (c: NameChar) => { key: string; links: string[] } {
    const active = [...new Set(selection.enabled)]
      .map((id) => byId.get(id))
      .filter((m) => m !== undefined)
      .filter((m) => clampWeight(selection.weights[m.id] ?? m.defaultWeight) > 0)
      .filter((m) => hasChart || !m.needs.includes('chart'));
    return (c) => {
      const traits = active.map((m) => ({
        id: m.id,
        ...m.traits(c, ctx, selection.params[m.id]),
      }));
      return {
        key: JSON.stringify(traits.map((t) => t.own)),
        links: traits.flatMap((t) => (t.link === undefined ? [] : [`${t.id}:${t.link}`])),
      };
    };
  }

  return { modules, scoreName, scorer, traitsFor };
}
