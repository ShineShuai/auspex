/**
 * Element fit by sources (`docs/DESIGN.md`; the runnable reference is
 * `tools/name_fit_reference.py`). Four sources (扶抑, 调候, 补缺, the user's own elements) add up to one
 * signed weight per element; a name is valued by the units of each element it carries, a repeat
 * counting for a fraction; the value is scaled against the best and the worst name of that length.
 * Pure functions: no table, no chart module.
 */
import type { NameChart } from './chart';

export type Confidence = 'score' | 'agreement' | 'both';
export type FitScale = 'confidence' | 'full';

export interface FitParams {
  /** 扶抑 (0 = off). */
  wFuyi: number;
  /** Where the confidence of 扶抑 comes from. */
  conf: Confidence;
  /**
   * |score - 50| at which 扶抑 has full weight, for a chart that does not carry its balanced band (half the
   * width of the default band). A chart that does (`NameChart.band`) decides it by the user's own edges.
   */
  aEdge: number;
  /** The share of 扶抑 left at score 50: the lean still breaks ties. */
  aMin: number;
  /** An avoided element weighs this many useful ones. */
  nu: number;
  /** 调候 at temperature ±2 (0 = off). */
  wSeason: number;
  /** A season element the chart already has plenty of weighs less. */
  gate: boolean;
  /** The season also asks, less, for the table's second and third stem (see STEM_RANK). */
  otherStems: boolean;
  /** 补缺, the distribution (0 = off). */
  wLack: number;
  /** The user's own elements (0 = off). */
  wManual: number;
  /** Per element (wood .. water): -1 avoid, 0 nothing, +1 wanted. */
  manual: readonly number[];
  /** A second unit of the same element is worth this much of the first. */
  delta: number;
}

export const FIT_DEFAULTS: FitParams = {
  wFuyi: 1,
  conf: 'score',
  aEdge: 8,
  aMin: 0.2,
  nu: 1,
  wSeason: 1,
  gate: true,
  otherStems: false,
  wLack: 0.5,
  wManual: 0,
  manual: [0, 0, 0, 0, 0],
  delta: 0.3,
};

/** How much the season asks for the element of the table's first, second and third stem. */
const STEM_RANK = [1, 0.5, 0.25];

/** An even tally gives every element this share. */
const EVEN = 0.2;
const EPS = 1e-9;

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** The tally as shares of its total; flat when it is missing or empty. */
export function tallyShares(weighted: readonly number[] | null | undefined): number[] {
  const total = weighted?.length === 5 ? weighted.reduce((a, b) => a + b, 0) : 0;
  return weighted && total > 0 ? weighted.map((x) => x / total) : Array(5).fill(EVEN);
}

export interface Confident {
  /** 0..1: how much 扶抑 counts. */
  a: number;
  /** The chosen confidence needs the agreement of the tally settings and the chart has none. */
  agreementMissing: boolean;
}

export function confidenceOf(chart: NameChart, p: FitParams): Confident {
  // Fully sure at the edge of the balanced band on the lean's side of 50; a band that starts at 50 is no doubt at all.
  const edge =
    chart.band && chart.score !== undefined
      ? chart.score > 50
        ? chart.band[1] - 50
        : 50 - chart.band[0]
      : p.aEdge;
  const byScore =
    chart.score === undefined || edge <= 0
      ? 1
      : clamp(Math.abs(chart.score - 50) / edge, p.aMin, 1);
  const byAgree = chart.agree === undefined ? 1 : clamp(2 * chart.agree - 1, p.aMin, 1);
  const a =
    p.conf === 'score' ? byScore : p.conf === 'agreement' ? byAgree : Math.min(byScore, byAgree);
  return { a, agreementMissing: p.conf !== 'score' && chart.agree === undefined };
}

export interface FitWeights {
  a: number;
  agreementMissing: boolean;
  /** What each source contributes to each element (wood .. water); `lack` is what the distribution adds. */
  fuyi: number[];
  season: number[];
  manual: number[];
  lack: number[];
  /** The sum: > 0 the chart wants the element, < 0 it avoids it. */
  total: number[];
  shares: number[];
}

/** One signed weight per element, and what each source contributed. */
export function fitWeights(chart: NameChart, p: FitParams): FitWeights {
  const { a, agreementMissing } = confidenceOf(chart, p);
  const shares = tallyShares(chart.weighted);
  const seasonScale =
    chart.temperature === undefined ? 1 : clamp(Math.abs(chart.temperature) / 2, 0.5, 1.5);
  const out: FitWeights = {
    a,
    agreementMissing,
    fuyi: [],
    season: [],
    manual: [],
    lack: [],
    total: [],
    shares,
  };
  for (let e = 0; e < 5; e++) {
    const lack = clamp((EVEN - (shares[e] ?? EVEN)) / EVEN, -1, 1); // 1 absent, 0 even, -1 at 40% or more
    const fuyi =
      p.wFuyi * a * (Number(chart.useful.includes(e)) - p.nu * Number(chart.avoid.includes(e)));
    // an element named twice counts once, at its best rank
    const asked =
      p.otherStems && chart.classic
        ? (STEM_RANK[chart.classic.indexOf(e)] ?? 0)
        : Number(chart.needs.includes(e));
    const season =
      asked > 0 ? asked * p.wSeason * seasonScale * (p.gate ? clamp(1 + lack, 0.25, 1) : 1) : 0;
    const manual = p.wManual * (p.manual[e] ?? 0);
    const base = fuyi + season + manual;
    // Nothing else speaks for or against the element: the distribution alone. Otherwise a scarce
    // wanted element gains, and an abundant avoided one is worse (a scarce one less bad).
    const dist =
      Math.abs(base) < EPS
        ? p.wLack * lack
        : base > 0
          ? p.wLack * Math.max(0, lack)
          : (p.wLack / 2) * lack;
    out.fuyi.push(fuyi);
    out.season.push(season);
    out.manual.push(manual);
    out.lack.push(dist);
    out.total.push(base + dist);
  }
  return out;
}

/** What `c` units of one wanted element are worth: 1, 1 + d, 1 + d + d^2 ... (interpolated). */
export function gain(c: number, d: number): number {
  const whole = Math.floor(c);
  let sum = 0;
  for (let k = 0; k < whole; k++) sum += d ** k;
  return sum + (c - whole) * d ** whole;
}

/** Clamp the repeat value so that the two heaviest wanted elements always beat a repeat of the heavier. */
export function effectiveDelta(w: readonly number[], d: number): number {
  const pos = w.filter((x) => x > 0).sort((x, y) => y - x);
  const [first, second] = pos;
  return first !== undefined && second !== undefined ? Math.min(d, (0.9 * second) / first) : d;
}

/** The value of a name by its units of each element. */
export function nameValue(w: readonly number[], units: readonly number[], d: number): number {
  let v = 0;
  for (let e = 0; e < 5; e++) {
    const x = w[e] ?? 0;
    const u = units[e] ?? 0;
    v += x > 0 ? x * gain(u, d) : x * u;
  }
  return v;
}

/** Units of each element for characters given as their element lists (a unit is split evenly). */
export function unitsOf(chars: readonly (readonly number[])[]): number[] {
  const u = [0, 0, 0, 0, 0];
  for (const elements of chars) {
    for (const e of elements) u[e] = (u[e] ?? 0) + 1 / elements.length;
  }
  return u;
}

export interface FitRange {
  lo: number;
  hi: number;
  /** The repeat value after the per-chart clamp. */
  d: number;
}

/** Best and worst value over every multiset of `n` single-element given characters (at most 15). */
export function fitRange(
  w: readonly number[],
  n: number,
  fixed: readonly number[],
  delta: number,
): FitRange {
  const d = effectiveDelta(w, delta);
  let lo = Number.POSITIVE_INFINITY;
  let hi = Number.NEGATIVE_INFINITY;
  const visit = (picked: number[]): void => {
    const u = [...fixed];
    for (const e of picked) u[e] = (u[e] ?? 0) + 1;
    const v = nameValue(w, u, d);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  };
  const walk = (from: number, picked: number[]): void => {
    if (picked.length === n) {
      visit(picked);
      return;
    }
    for (let e = from; e < 5; e++) walk(e, [...picked, e]);
  };
  walk(0, []);
  return { lo, hi, d };
}

/**
 * 50 + 100 (V - mid) / max(range, ref). ref = 2n (n units times a useful minus an avoided element) with
 * `confidence`: a clear chart gives 0 and 100 to the worst and the best name, a vague one is squeezed
 * toward 50. ref = 0 with `full`. Null when nothing tells names apart.
 */
export function fitScore(v: number, range: FitRange, n: number, scale: FitScale): number | null {
  const span = range.hi - range.lo;
  if (!(span >= EPS)) return null;
  const ref = scale === 'confidence' ? 2 * n : 0;
  const s = 50 + (100 * (v - (range.hi + range.lo) / 2)) / Math.max(span, ref);
  return clamp(s, 0, 100);
}

/** The elements with a positive weight, heaviest first. */
export const wantedElements = (w: readonly number[]): number[] =>
  [0, 1, 2, 3, 4].filter((e) => (w[e] ?? 0) > 0).sort((x, y) => (w[y] ?? 0) - (w[x] ?? 0));

// --- the options the page offers -------------------------------------------------------------

export type FitPresetId = 'combined' | 'fuyi' | 'tiaohou' | 'lack' | 'manual';

/** Parameter values of a preset, as the module's parameter names. The page applies them as they are. */
export interface FitPreset {
  id: FitPresetId;
  params: Record<string, number | string | boolean>;
}

const SOURCES_OFF = { wFuyi: 0, wSeason: 0, wLack: 0, wManual: 0 } as const;

export const FIT_PRESETS: readonly FitPreset[] = [
  {
    id: 'combined',
    params: {
      mode: 'coverage',
      wFuyi: 1,
      wSeason: 1,
      wLack: 0.5,
      wManual: 0,
      conf: 'score',
      scale: 'confidence',
    },
  },
  {
    id: 'fuyi',
    params: { mode: 'coverage', ...SOURCES_OFF, wFuyi: 1, conf: 'score', scale: 'full' },
  },
  {
    id: 'tiaohou',
    params: { mode: 'coverage', ...SOURCES_OFF, wSeason: 1, scale: 'full' },
  },
  {
    id: 'lack',
    params: { mode: 'coverage', ...SOURCES_OFF, wLack: 1, scale: 'full' },
  },
  {
    id: 'manual',
    params: { mode: 'coverage', ...SOURCES_OFF, wManual: 1, scale: 'full' },
  },
];
