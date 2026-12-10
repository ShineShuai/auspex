/**
 * Name-score modules: their own registry (separate from the chart's analysis modules). A module
 * scores 0-100 or declines (null); the aggregator takes a weighted mean over the modules that
 * computed, so unticking a module or a missing input renormalizes the weights.
 */
import { type AnySpec, type ParamSpecs, resolveParams } from '../modules/registry';
import type { Step } from '../receipt';
import type { Flag, NameContext, ScoreResult } from './types';

export type Need = 'chart' | 'chars';

export interface ScoreModuleDef<P> {
  id: string;
  /** `chart`: needs an analysis. `chars`: every character must be in the table. */
  needs: readonly Need[];
  defaultWeight: number;
  params: ParamSpecs<P>;
  score(ctx: NameContext, params: P): ScoreResult | null;
}

export interface RegisteredScoreModule {
  id: string;
  needs: readonly Need[];
  defaultWeight: number;
  params: Record<string, AnySpec>;
  run(ctx: NameContext, raw: Record<string, unknown> | undefined): ScoreResult | null;
}

export function defineScoreModule<P>(def: ScoreModuleDef<P>): RegisteredScoreModule {
  const specs = def.params as Record<string, AnySpec>;
  return {
    id: def.id,
    needs: def.needs,
    defaultWeight: def.defaultWeight,
    params: specs,
    // The one unchecked cast: resolveParams returns exactly the keys declared by `specs`.
    run: (ctx, raw) => def.score(ctx, resolveParams(specs, raw) as P),
  };
}

export interface NameSelection {
  enabled: string[];
  /** Weight per module id (0-100); missing = the module's default. */
  weights: Record<string, number>;
  params: Record<string, Record<string, unknown>>;
  /** `cap`: a veto flag limits the total to VETO_CAP. `flag`: vetoes are only reported. */
  veto: 'flag' | 'cap';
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
  /** weight / sum of the weights of the modules that computed. */
  share: number;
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
  capped: boolean;
  trace: Step[];
}

const clampWeight = (w: number): number => Math.min(100, Math.max(0, Number.isFinite(w) ? w : 0));

export function createNameRegistry(modules: readonly RegisteredScoreModule[]) {
  const byId = new Map(modules.map((m) => [m.id, m]));

  function scoreName(ctx: NameContext, selection: NameSelection): ScoreReport {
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
        const r = m.run(ctx, selection.params[id]);
        if (r) computed.push({ m, r, weight });
        else skipped.push({ id, reason: 'not-computable' });
      }
    }
    const sum = computed.reduce((a, c) => a + c.weight, 0);
    for (const { m, r, weight } of computed) {
      modulesOut.push({
        id: m.id,
        score: r.score,
        weight,
        share: sum > 0 ? weight / sum : 0,
        parts: r.parts,
        flags: r.flags,
      });
      flags.push(...r.flags);
      trace.push(...r.trace);
    }
    let total: number | null =
      sum > 0 ? computed.reduce((a, c) => a + c.weight * c.r.score, 0) / sum : null;
    const vetoed = flags.some((f) => f.severity === 'veto');
    const capped = total !== null && selection.veto === 'cap' && vetoed && total > VETO_CAP;
    if (capped && total !== null) total = VETO_CAP;
    return { total, modules: modulesOut, skipped, flags, capped, trace };
  }

  return { modules, scoreName };
}
