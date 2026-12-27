import type { ElementScheme } from '../chars';
import type { NameChart } from '../chart';
import {
  type Confidence,
  FIT_DEFAULTS,
  FIT_PRESETS,
  type FitParams,
  type FitPresetId,
  type FitRange,
  type FitScale,
  type FitWeights,
  fitRange,
  fitScore,
  fitWeights,
  nameValue,
  unitsOf,
  wantedElements,
} from '../fit';
import { defineScoreModule } from '../registry';
import { SCHOOLS } from '../schools';
import { step } from '../step';
import type { Flag, NameContext } from '../types';

export interface ElementFitParams {
  /**
   * `useful`: how many characters carry a useful element. `balance`: how balanced the chart plus name is.
   * `coverage`: which of the wanted elements the name carries, by the sources below (`docs/DESIGN.md`).
   */
  mode: 'useful' | 'balance' | 'coverage';
  /** Where a character's element comes from: see ElementScheme. */
  scheme: ElementScheme;
  /** Score the surname too (it is fixed, so the default is the given name only). `useful` mode. */
  includeSurname: boolean;
  /** `useful` mode: the season's 调候 elements also count as useful. */
  useTiaohou: boolean;
  /** `balance` mode: how many tally units one character adds. */
  charWeight: number;
  /** `coverage`: the four sources (0 = off) ... */
  wFuyi: number;
  wSeason: number;
  wLack: number;
  wManual: number;
  /** ... the user's own elements (-1 avoid, 0 nothing, +1 wanted) ... */
  manualWood: number;
  manualFire: number;
  manualEarth: number;
  manualMetal: number;
  manualWater: number;
  /** ... the confidence of 扶抑 ... */
  conf: Confidence;
  /** ... whose units count: the whole name, or the given name only ... */
  scope: 'full' | 'given';
  /** ... and the finer conventions. */
  nu: number;
  gate: boolean;
  otherStems: boolean;
  delta: number;
  aMin: number;
  scale: FitScale;
}

/** The modes each parameter applies to; the page shows a parameter only in these modes. */
export const ELEMENT_FIT_PARAM_MODES: Record<
  keyof ElementFitParams,
  readonly ElementFitParams['mode'][]
> = {
  mode: ['useful', 'balance', 'coverage'],
  scheme: ['useful', 'balance', 'coverage'],
  includeSurname: ['useful'],
  useTiaohou: ['useful'],
  charWeight: ['balance'],
  wFuyi: ['coverage'],
  wSeason: ['coverage'],
  wLack: ['coverage'],
  wManual: ['coverage'],
  manualWood: ['coverage'],
  manualFire: ['coverage'],
  manualEarth: ['coverage'],
  manualMetal: ['coverage'],
  manualWater: ['coverage'],
  conf: ['coverage'],
  scope: ['coverage'],
  nu: ['coverage'],
  gate: ['coverage'],
  otherStems: ['coverage'],
  delta: ['coverage'],
  aMin: ['coverage'],
  scale: ['coverage'],
};

/** Parameters the page keeps under "advanced". */
export const ELEMENT_FIT_ADVANCED: readonly (keyof ElementFitParams)[] = [
  'scope',
  'nu',
  'gate',
  'otherStems',
  'delta',
  'aMin',
  'scale',
];

const FAVORABLE = 100;
const NEUTRAL = 50;
const AVOIDED = 0;

/**
 * `useful` mode: the points of an element, 100 if the chart wants it (useful, or the season's when
 * asked), 0 if it avoids it, else 50. The suggestion pool uses the same function.
 */
export function usefulPoints(chart: NameChart, useTiaohou: boolean): (e: number) => number {
  const favorable = new Set([...chart.useful, ...(useTiaohou ? chart.needs : [])]);
  const avoided = new Set(chart.avoid);
  return (e) => (favorable.has(e) ? FAVORABLE : avoided.has(e) ? AVOIDED : NEUTRAL);
}

/** The chart tells nothing in `useful` mode when it names no useful, season or avoided element. */
export const usefulSilent = (chart: NameChart, useTiaohou: boolean): boolean =>
  chart.useful.length === 0 &&
  chart.avoid.length === 0 &&
  (!useTiaohou || chart.needs.length === 0);

/** The module parameters as the fit's own: the one place that reads the five `manual*` names. */
export function fitParamsOf(p: ElementFitParams): FitParams {
  return {
    ...FIT_DEFAULTS,
    wFuyi: p.wFuyi,
    conf: p.conf,
    aMin: p.aMin,
    nu: p.nu,
    wSeason: p.wSeason,
    gate: p.gate,
    otherStems: p.otherStems,
    wLack: p.wLack,
    wManual: p.wManual,
    manual: [p.manualWood, p.manualFire, p.manualEarth, p.manualMetal, p.manualWater],
    delta: p.delta,
  };
}

export type FitSource = 'fuyi' | 'season' | 'lack' | 'manual';

/** The sources that are switched on but say nothing about this chart (a season need on a chart without one). */
export function silentSources(chart: NameChart, p: FitParams): FitSource[] {
  const w = fitWeights(chart, p);
  const quiet = (v: readonly number[]): boolean => v.every((x) => Math.abs(x) < 1e-9);
  const out: FitSource[] = [];
  if (p.wFuyi > 0 && quiet(w.fuyi)) out.push('fuyi');
  if (p.wSeason > 0 && quiet(w.season)) out.push('season');
  if (p.wManual > 0 && quiet(w.manual)) out.push('manual');
  if (p.wLack > 0 && quiet(w.lack)) out.push('lack');
  return out;
}

/** Distance from a perfectly even spread, 0 (even) .. 1 (one element only). */
function imbalance(counts: readonly number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0) return 1;
  return counts.reduce((a, c) => a + Math.abs(c / total - 0.2), 0) / 1.6;
}

interface Memo {
  chart: NameChart;
  params: object;
  n: number;
  fixed: string;
  weights: FitWeights;
  range: FitRange;
}
let memo: Memo | null = null;

const sameParams = (a: object, b: object): boolean =>
  Object.entries(a).every(([k, v]) => v === (b as Record<string, unknown>)[k]);

/** The weights and the best and worst value for a chart, parameters and name shape: a suggestion search asks 40,000 times. */
function weightsAndRange(
  chart: NameChart,
  p: ElementFitParams,
  fp: FitParams,
  n: number,
  fixed: readonly number[],
): { weights: FitWeights; range: FitRange } {
  const key = fixed.join(',');
  if (
    memo &&
    memo.chart === chart &&
    memo.n === n &&
    memo.fixed === key &&
    (memo.params === p || sameParams(memo.params, p))
  ) {
    return memo;
  }
  const weights = fitWeights(chart, fp);
  const range = fitRange(weights.total, n, fixed, fp.delta);
  memo = { chart, params: p, n, fixed: key, weights, range };
  return { weights, range };
}

/**
 * Element fit: do the name's characters carry the elements the chart wants, or does the name balance the
 * chart? Characters without an element are left out and reported.
 */
export const elementFitModule = defineScoreModule<ElementFitParams>({
  id: 'element-fit',
  needs: ['chart'],
  defaultWeight: 40,
  params: {
    mode: { type: 'enum', options: ['useful', 'balance', 'coverage'], default: 'useful' },
    scheme: {
      type: 'enum',
      options: ['auto', 'radical', 'table', ...SCHOOLS],
      default: 'auto',
    },
    includeSurname: { type: 'boolean', default: false },
    useTiaohou: { type: 'boolean', default: true },
    charWeight: { type: 'number', min: 0.5, max: 3, step: 0.5, default: 1 },
    wFuyi: { type: 'number', min: 0, max: 2, step: 0.5, default: FIT_DEFAULTS.wFuyi },
    wSeason: { type: 'number', min: 0, max: 2, step: 0.5, default: FIT_DEFAULTS.wSeason },
    wLack: { type: 'number', min: 0, max: 1, step: 0.25, default: FIT_DEFAULTS.wLack },
    wManual: { type: 'number', min: 0, max: 2, step: 0.5, default: FIT_DEFAULTS.wManual },
    manualWood: { type: 'number', min: -1, max: 1, step: 1, default: 0 },
    manualFire: { type: 'number', min: -1, max: 1, step: 1, default: 0 },
    manualEarth: { type: 'number', min: -1, max: 1, step: 1, default: 0 },
    manualMetal: { type: 'number', min: -1, max: 1, step: 1, default: 0 },
    manualWater: { type: 'number', min: -1, max: 1, step: 1, default: 0 },
    conf: { type: 'enum', options: ['score', 'agreement', 'both'], default: FIT_DEFAULTS.conf },
    scope: { type: 'enum', options: ['full', 'given'], default: 'full' },
    nu: { type: 'number', min: 1, max: 2, step: 0.5, default: FIT_DEFAULTS.nu },
    gate: { type: 'boolean', default: FIT_DEFAULTS.gate },
    otherStems: { type: 'boolean', default: FIT_DEFAULTS.otherStems },
    delta: { type: 'number', min: 0, max: 0.5, step: 0.1, default: FIT_DEFAULTS.delta },
    aMin: { type: 'number', min: 0, max: 0.5, step: 0.1, default: FIT_DEFAULTS.aMin },
    scale: { type: 'enum', options: ['confidence', 'full'], default: 'confidence' },
  },
  traits(c, ctx, p) {
    const info = ctx.table.element(c.ch, p.scheme, c.record?.pinyin);
    return { own: String(info.elements ?? info.element) };
  },
  score(ctx: NameContext, p) {
    const chart = ctx.chart;
    if (!chart) return null;
    const flags: Flag[] = [];
    const known: {
      index: number;
      ch: string;
      role: 'surname' | 'given';
      element: number;
      elements: number[];
    }[] = [];
    const counts = (role: 'surname' | 'given'): boolean =>
      role === 'given' || (p.mode === 'coverage' ? p.scope === 'full' : p.includeSurname);
    ctx.chars.forEach((c, index) => {
      if (!counts(c.role)) return;
      const info = ctx.table.element(c.ch, p.scheme, c.record?.pinyin);
      if (info.element === null) {
        flags.push({
          id: 'element-unknown',
          severity: 'info',
          chars: [index],
          data: { ch: c.ch },
        });
        return;
      }
      if (info.contested) {
        flags.push({
          id: 'element-contested',
          severity: 'info',
          chars: [index],
          data: { ch: c.ch },
        });
      }
      const elements = info.elements ?? [info.element];
      known.push({ index, ch: c.ch, role: c.role, element: info.element, elements });
    });
    const given = known.filter((k) => k.role === 'given');
    if (p.mode === 'coverage' ? given.length === 0 : known.length === 0) return null;

    if (p.mode === 'balance') {
      const w = chart.weighted;
      if (w?.length !== 5) return null;
      const after = [...w];
      // A character with several elements splits its weight between them.
      for (const k of known) {
        for (const e of k.elements) after[e] = (after[e] ?? 0) + p.charWeight / k.elements.length;
      }
      const before = 100 * (1 - imbalance(w));
      const score = 100 * (1 - imbalance(after));
      return {
        score,
        parts: [
          { id: 'balance-before', score: before },
          { id: 'balance-after', score },
        ],
        flags,
        trace: [
          step(
            'name.element-fit',
            'element-fit-balance',
            {
              chars: known.map((k) => k.ch),
              elements: known.map((k) => k.element),
              tally: w,
              charWeight: p.charWeight,
            },
            { before, after: score },
          ),
        ],
      };
    }

    if (p.mode === 'coverage') {
      const fp = fitParamsOf(p);
      const fixed = unitsOf(known.filter((k) => k.role === 'surname').map((k) => k.elements));
      const { weights, range } = weightsAndRange(chart, p, fp, given.length, fixed);
      const units = unitsOf(known.map((k) => k.elements));
      const value = nameValue(weights.total, units, range.d);
      const score = fitScore(value, range, given.length, p.scale);
      if (score === null) return null;
      if (fp.wFuyi > 0 && weights.a < 0.5) {
        flags.push({
          id: 'element-low-confidence',
          severity: 'info',
          data: { a: Math.round(weights.a * 100) },
        });
      }
      if (weights.agreementMissing) {
        flags.push({ id: 'element-no-agreement', severity: 'info' });
      }
      const wmin = Math.min(...weights.total);
      const wmax = Math.max(...weights.total);
      const charScore = (elements: readonly number[]): number => {
        const wc = elements.reduce((a, e) => a + (weights.total[e] ?? 0), 0) / elements.length;
        return wmax > wmin ? (100 * (wc - wmin)) / (wmax - wmin) : 50;
      };
      const wanted = wantedElements(weights.total);
      const have = (e: number): boolean => (units[e] ?? 0) > 0;
      return {
        score,
        parts: given.map((k) => ({ id: `char:${k.index}:${k.ch}`, score: charScore(k.elements) })),
        flags,
        trace: [
          step(
            'name.element-fit',
            'element-fit-coverage',
            {
              chars: known.map((k) => k.ch),
              elements: known.map((k) => k.element),
              useful: chart.useful,
              avoid: chart.avoid,
              needs: chart.needs,
              strength: chart.score ?? null,
              temperature: chart.temperature ?? null,
              agree: chart.agree ?? null,
              sources: { fuyi: fp.wFuyi, season: fp.wSeason, lack: fp.wLack, manual: fp.wManual },
              scope: p.scope,
              scale: p.scale,
            },
            {
              confidence: weights.a,
              weights: {
                fuyi: weights.fuyi,
                season: weights.season,
                lack: weights.lack,
                manual: weights.manual,
                total: weights.total,
              },
              units,
              value,
              lo: range.lo,
              hi: range.hi,
              covered: wanted.filter(have),
              missing: wanted.filter((e) => !have(e)),
              score,
            },
          ),
        ],
      };
    }

    // `useful` mode: no chart information at all means no information about the name.
    if (usefulSilent(chart, p.useTiaohou)) return null;
    const points = usefulPoints(chart, p.useTiaohou);
    // Several elements: the average, since the data does not say which one the family will use.
    const parts = known.map((k) => ({
      id: `char:${k.index}:${k.ch}`,
      score: k.elements.reduce((a, e) => a + points(e), 0) / k.elements.length,
    }));
    const score = parts.reduce((a, x) => a + x.score, 0) / parts.length;
    return {
      score,
      parts,
      flags,
      trace: [
        step(
          'name.element-fit',
          'element-fit-useful',
          {
            chars: known.map((k) => k.ch),
            elements: known.map((k) => k.element),
            useful: chart.useful,
            needs: p.useTiaohou ? chart.needs : [],
            avoid: chart.avoid,
          },
          { points: parts.map((x) => x.score), score },
        ),
      ],
    };
  },
});

/**
 * Which reading the (resolved) parameters are: `useful`, `balance`, a preset of the coverage mode (every
 * coverage parameter equal to the preset's, else to its default), or `custom`.
 */
export function fitChoiceOf(
  values: Readonly<Record<string, unknown>>,
): FitPresetId | 'useful' | 'balance' | 'custom' {
  if (values.mode === 'useful' || values.mode === 'balance') return values.mode;
  const specs = elementFitModule.params;
  for (const preset of FIT_PRESETS) {
    const same = (Object.keys(ELEMENT_FIT_PARAM_MODES) as (keyof ElementFitParams)[])
      .filter((k) => ELEMENT_FIT_PARAM_MODES[k].join() === 'coverage' && k !== 'scope')
      .every((k) => values[k] === (preset.params[k] ?? specs[k]?.default));
    if (same && values.mode === 'coverage') return preset.id;
  }
  return 'custom';
}
