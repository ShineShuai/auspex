import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import { analyze, DEFAULT_RULES, DEFAULT_SELECTION, evaluate } from '../../src/engine';
import {
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  effectiveDelta,
  FIT_DEFAULTS,
  FIT_PRESETS,
  type FitParams,
  fitChoiceOf,
  fitRange,
  fitScore,
  fitWeights,
  type NameChart,
  type NameContext,
  type NameSelection,
  nameChartFrom,
  nameRegistry,
  nameValue,
  scoreName,
  suggestNames,
  unitsOf,
  wantedElements,
} from '../../src/engine/name';
import { elementFitModule } from '../../src/engine/name/modules/elementFit';
import { tinyTable } from '../fixtures/chars-helpers';
import cases from '../fixtures/name-fit-cases.json';

// Elements: 0 wood, 1 fire, 2 earth, 3 metal, 4 water. The expected values are those of
// tools/name_fit_reference.py, which checks them when run (it does not write them).

interface Case {
  name: string;
  chart: NameChart;
  params: Partial<FitParams> & { scale: 'confidence' | 'full' };
  given: number[];
  surname: number[];
  score: number;
  weights: number[];
}

function scoreOf(
  chart: NameChart,
  p: FitParams,
  scale: 'confidence' | 'full',
  given: number[],
  surname: number[],
) {
  const w = fitWeights(chart, p).total;
  const fixed = unitsOf(surname.map((e) => [e]));
  const range = fitRange(w, given.length, fixed, p.delta);
  const v = nameValue(w, unitsOf([...given, ...surname].map((e) => [e])), range.d);
  return fitScore(v, range, given.length, scale);
}

describe('coverage fit: the reference script, case by case', () => {
  it.each(cases as unknown as Case[])('$name', (c) => {
    const p: FitParams = { ...FIT_DEFAULTS, ...c.params };
    const w = fitWeights(c.chart, p).total;
    for (const [e, x] of w.entries()) expect(x).toBeCloseTo(c.weights[e] ?? Number.NaN, 9);
    expect(scoreOf(c.chart, p, c.params.scale, c.given, c.surname)).toBeCloseTo(c.score, 9);
  });
});

// A small seeded generator, so a failure can be reproduced.
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A chart of a shape the app produces: 扶抑 splits all five elements into useful and avoid. */
function randomChart(r: () => number): NameChart {
  const dm = Math.floor(r() * 5);
  const weak = r() < 0.5;
  const support = new Set([dm, (dm + 4) % 5]);
  const all = [0, 1, 2, 3, 4];
  const useful = all.filter((e) => support.has(e) === weak);
  const raw = all.map(() => r() + 0.01);
  return {
    useful,
    avoid: all.filter((e) => !useful.includes(e)),
    needs: r() < 0.5 ? [Math.floor(r() * 5)] : [],
    weighted: raw,
    score: weak ? r() * 49 : 51 + r() * 49,
    temperature: [-3, -2, -1, 0, 1, 2, 3][Math.floor(r() * 7)] as number,
    agree: 0.5 + r() * 0.5,
    ...(r() < 0.5 && {
      band: [36 + Math.floor(r() * 15), 50 + Math.floor(r() * 15)] as [number, number],
    }),
  };
}
const pick = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)] as T;

describe('coverage fit: properties on random charts and source choices', () => {
  it('holds', () => {
    const r = rng(11);
    let checked = 0;
    for (let i = 0; i < 3000; i++) {
      const chart = randomChart(r);
      const p: FitParams = {
        ...FIT_DEFAULTS,
        wFuyi: pick(r, [0, 1, 1.5]),
        conf: pick(r, ['score', 'agreement', 'both'] as const),
        wSeason: pick(r, [0, 1]),
        wLack: pick(r, [0, 0.5, 1]),
        wManual: pick(r, [0, 1]),
        manual: [0, 1, 2, 3, 4].map(() => pick(r, [-1, 0, 1])),
        delta: pick(r, [0, 0.3, 0.5, 0.9]),
        gate: r() < 0.5,
        nu: pick(r, [1, 2]),
      };
      const scale = pick(r, ['confidence', 'full'] as const);
      const n = pick(r, [1, 2]);
      const given = Array.from({ length: n }, () => Math.floor(r() * 5));

      if (p.wLack === 0) {
        const off = { ...p, wFuyi: 0, wSeason: 0, wManual: 0 };
        const whole = fitWeights(chart, p).total;
        const sources = (['wFuyi', 'wSeason', 'wManual'] as const).map(
          (k) => fitWeights(chart, { ...off, [k]: p[k] }).total,
        );
        for (let e = 0; e < 5; e++) {
          expect(whole[e]).toBeCloseTo(
            sources.reduce((a, x) => a + (x[e] ?? 0), 0),
            9,
          ); // sources add up
        }
      }
      const w = fitWeights(chart, p).total;
      const range = fitRange(w, n, [0, 0, 0, 0, 0], p.delta);
      const s = scoreOf(chart, p, scale, given, []);
      if (s === null) continue;
      checked++;
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
      expect(scoreOf(chart, p, scale, [...given].reverse(), [])).toBeCloseTo(s, 9); // order of characters
      // the best name is at least 50 and the worst at most 50; the scores are centred on 50
      const all: number[] = [];
      const walk = (from: number, picked: number[]): void => {
        if (picked.length === n) {
          all.push(scoreOf(chart, p, scale, picked, []) ?? Number.NaN);
          return;
        }
        for (let e = from; e < 5; e++) walk(e, [...picked, e]);
      };
      walk(0, []);
      expect(Math.max(...all)).toBeGreaterThanOrEqual(50 - 1e-9);
      expect(Math.min(...all)).toBeLessThanOrEqual(50 + 1e-9);
      expect((Math.max(...all) + Math.min(...all)) / 2).toBeCloseTo(50, 9);
      // the spread of the scores is the confidence of the chart
      const ref = scale === 'confidence' ? 2 * n : 0;
      expect(Math.max(...all) - Math.min(...all)).toBeCloseTo(
        (100 * (range.hi - range.lo)) / Math.max(range.hi - range.lo, ref),
        7,
      );
      // 火土 never below 火火: of two wanted elements, the pair beats the repeat of the heavier
      const wanted = wantedElements(w);
      const [a, b] = wanted;
      if (a !== undefined && b !== undefined) {
        expect(scoreOf(chart, p, scale, [a, b], [])).toBeGreaterThanOrEqual(
          (scoreOf(chart, p, scale, [a, a], []) ?? 0) - 1e-9,
        );
      }
      // a heavier element the name lacks never lowers it; an avoided one lowers it
      const i = Math.floor(r() * n);
      const next = Math.floor(r() * 5);
      const swapped = given.map((e, k) => (k === i ? next : e));
      if (!given.includes(next) && (w[next] ?? 0) >= (w[given[i] ?? 0] ?? 0)) {
        expect(scoreOf(chart, p, scale, swapped, []) ?? 0).toBeGreaterThanOrEqual(s - 1e-9);
      }
      if ((w[given[i] ?? 0] ?? 0) >= 0 && (w[next] ?? 0) < 0) {
        expect(scoreOf(chart, p, scale, swapped, []) ?? 0).toBeLessThan(s);
      }
      expect(effectiveDelta(w, p.delta)).toBeLessThanOrEqual(p.delta);
    }
    expect(checked).toBeGreaterThan(2000);
  });
});

describe('the partition the fit rests on', () => {
  it('扶抑 labels every element useful or avoid, on every chart of a 40-year sweep', () => {
    let n = 0;
    // A step of 37 days: it shares no factor with the 60-day cycle of the day pillar, so the sweep meets all 60
    // day pillars (a step of 9 days met only 20 of them), and it is a quarter of the charts.
    for (let t = Date.UTC(1980, 0, 1); t < Date.UTC(2020, 0, 1); t += 37 * 86400000) {
      const date = new Date(t).toISOString().slice(0, 10);
      for (const time of ['04:00', '15:30']) {
        const a = analyze(
          { date, time, hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
          DEFAULT_RULES,
        );
        if (a.status !== 'ok') continue;
        const ev = evaluate({ pillars: a.result.pillars, hourKnown: true }, DEFAULT_SELECTION);
        const chart = nameChartFrom(
          <R>(id: string) => (ev.results[id]?.value as R | undefined) ?? null,
        );
        if (!chart) throw new Error('no chart');
        expect([...chart.useful, ...chart.avoid].sort()).toEqual([0, 1, 2, 3, 4]);
        expect(chart.score).toBeGreaterThanOrEqual(0);
        n++;
      }
    }
    expect(n).toBeGreaterThan(700); // 395 dates x 2 times
  });
});

// --- the module ---------------------------------------------------------------------------------

const table = tinyTable([
  { ch: '李', k: 7, p: 'lǐ', er: 0 },
  { ch: '炎', k: 8, p: 'yán', er: 1 },
  { ch: '焱', k: 12, p: 'yàn', er: 1 },
  { ch: '垚', k: 9, p: 'yáo', er: 2 },
  { ch: '坤', k: 8, p: 'kūn', er: 2 },
  { ch: '金', k: 8, p: 'jīn', er: 3 },
  { ch: '沐', k: 8, p: 'mù', er: 4 },
  { ch: '晶', k: 12, p: 'jīng', er: 1 },
  { ch: '无', k: 4, p: 'wú' },
]);

function ctx(surname: string, given: string, chart: NameChart | null): NameContext {
  const r = buildNameContext({ surname, given }, table, chart, []);
  if (!r.ok) throw new Error(r.issue);
  return r.ctx;
}
const runFit = (c: NameContext, p: Record<string, unknown> = {}) =>
  elementFitModule.run(c, { mode: 'coverage', scope: 'given', ...p });

// 1992-12-29 10:30, Beijing: the project owner's case. A weak earth day master born in 子月:
// 喜用 earth and fire, 调候 fire, avoid metal, water and wood.
function ownerChart(): NameChart {
  const a = analyze(
    { date: '1992-12-29', time: '10:30', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
    DEFAULT_RULES,
  );
  if (a.status !== 'ok') throw new Error('analysis failed');
  const ev = evaluate({ pillars: a.result.pillars, hourKnown: true }, DEFAULT_SELECTION);
  const chart = nameChartFrom(<R>(id: string) => (ev.results[id]?.value as R | undefined) ?? null);
  if (!chart) throw new Error('no chart');
  return chart;
}

describe('element-fit: coverage mode on the owner’s chart', () => {
  const chart = ownerChart();
  const score = (given: string, p: Record<string, unknown> = {}) =>
    runFit(ctx('李', given, chart), p)?.score ?? Number.NaN;

  it('is the shape the case names', () => {
    expect([...chart.useful].sort()).toEqual([1, 2]);
    expect(chart.needs).toEqual([1]);
    expect(chart.temperature).toBe(-3);
  });

  it('火土 beats 土土 and 火火; the old mode cannot tell them apart', () => {
    expect(score('炎垚')).toBeGreaterThan(score('炎焱'));
    expect(score('炎垚')).toBeGreaterThan(score('垚坤'));
    const old = (given: string) =>
      elementFitModule.run(ctx('李', given, chart), {})?.score ?? Number.NaN;
    expect(old('炎垚')).toBe(100);
    expect(old('炎焱')).toBe(100);
    expect(old('垚坤')).toBe(100);
  });

  it('火, wanted by 扶抑 and 调候, weighs more than 土, wanted once', () => {
    const w = fitWeights(chart, FIT_DEFAULTS).total;
    expect((w[1] ?? 0) - (w[2] ?? 0)).toBeGreaterThan(1);
    expect(score('炎金')).toBeGreaterThan(score('沐金')); // fire beats water beside the same metal
    expect(score('炎焱')).toBeGreaterThan(score('垚坤')); // two fire characters still beat two earth ones
  });

  it('a repeated element counts less, so 火土 stays ahead of 火火 whatever the repeat value', () => {
    for (const delta of [0, 0.3, 0.5]) {
      expect(score('炎垚', { delta })).toBeGreaterThanOrEqual(score('炎焱', { delta }));
    }
  });

  it('counts the surname only with scope full', () => {
    const wood = (p: Record<string, unknown>) => runFit(ctx('李', '垚坤', chart), p)?.score;
    expect(wood({ scope: 'full' })).not.toBe(wood({ scope: 'given' }));
  });

  it('reports the weights by source, the units, and what the name covers and lacks', () => {
    const r = runFit(ctx('李', '炎金', chart));
    const s = r?.trace[0];
    expect(s?.rule).toBe('element-fit-coverage');
    const out = s?.out as {
      weights: Record<string, number[]>;
      units: number[];
      covered: number[];
      missing: number[];
    };
    expect(Object.keys(out.weights).sort()).toEqual(['fuyi', 'lack', 'manual', 'season', 'total']);
    expect(out.units).toEqual([0, 1, 0, 1, 0]);
    expect(out.covered).toEqual([1]); // 火 is wanted and present
    expect(out.missing).toEqual([2]); // 土 is wanted and absent
    expect(r?.parts.map((x) => x.id)).toEqual(['char:1:炎', 'char:2:金']);
  });
});

describe('element-fit: the sources', () => {
  const chart = ownerChart();
  it('each source alone ranks by that source', () => {
    const only = (id: string) => FIT_PRESETS.find((p) => p.id === id)?.params ?? {};
    const s = (given: string, id: string) =>
      runFit(ctx('李', given, chart), only(id))?.score ?? Number.NaN;
    expect(s('炎焱', 'tiaohou')).toBeGreaterThan(s('炎垚', 'tiaohou')); // the season wants fire only
    expect(s('炎垚', 'fuyi')).toBeGreaterThan(s('炎金', 'fuyi'));
    const manual = { ...only('manual'), manualWater: 1, manualFire: -1 };
    expect(runFit(ctx('李', '沐金', chart), manual)?.score).toBeGreaterThan(
      runFit(ctx('李', '炎金', chart), manual)?.score ?? 100,
    );
  });

  it('declines when no source has anything to say', () => {
    const off = { wFuyi: 0, wSeason: 0, wLack: 0, wManual: 0 };
    expect(runFit(ctx('李', '炎垚', chart), off)).toBeNull();
    expect(runFit(ctx('李', '炎垚', chart), { ...off, wManual: 1 })).toBeNull(); // no element picked
    const noSeason: NameChart = { ...chart, needs: [] };
    expect(runFit(ctx('李', '炎垚', noSeason), { ...off, wSeason: 1 })).toBeNull();
  });

  it('does not collapse in the balanced band', () => {
    const balanced: NameChart = { ...chart, score: 52, needs: [], weighted: [3, 3, 2, 2, 2] };
    const a = runFit(ctx('李', '炎垚', balanced))?.score ?? Number.NaN;
    const b = runFit(ctx('李', '沐金', balanced))?.score ?? Number.NaN;
    expect(a).toBeGreaterThan(b);
    expect(Math.max(a, b)).toBeLessThan(75); // squeezed toward 50: the chart is vague
  });

  it('flags a low confidence, and a missing agreement when it is asked for', () => {
    const balanced: NameChart = { ...chart, score: 50 };
    expect(runFit(ctx('李', '炎垚', balanced))?.flags).toContainEqual({
      id: 'element-low-confidence',
      severity: 'info',
      data: { a: 20 },
    });
    const noAgree: NameChart = { ...chart };
    expect(
      runFit(ctx('李', '炎垚', noAgree), { conf: 'agreement' })?.flags.map((f) => f.id),
    ).toContain('element-no-agreement');
  });

  it('the confidence follows the agreement of the tally settings when asked', () => {
    const doubtful: NameChart = { ...chart, agree: 0.55 };
    const byScore = fitWeights(doubtful, { ...FIT_DEFAULTS, conf: 'score' }).a;
    const byAgree = fitWeights(doubtful, { ...FIT_DEFAULTS, conf: 'agreement' }).a;
    const both = fitWeights(doubtful, { ...FIT_DEFAULTS, conf: 'both' }).a;
    expect(byScore).toBe(1);
    expect(byAgree).toBeCloseTo(0.2, 9);
    expect(both).toBe(Math.min(byScore, byAgree));
  });

  it('the confidence follows the user’s own band: full at the band edge on the lean’s side of 50', () => {
    const a = (score: number, band?: [number, number]) =>
      fitWeights({ ...chart, score, ...(band && { band }) }, FIT_DEFAULTS).a;
    expect(a(55)).toBeCloseTo(55 / 8 - 50 / 8, 9); // no band: 8 from 50
    expect(a(55, [42, 58])).toBeCloseTo(5 / 8, 9);
    expect(a(55, [40, 60])).toBeCloseTo(0.5, 9); // a wider band is more doubt
    expect(a(45, [36, 58])).toBeCloseTo(5 / 14, 9); // the low edge counts for a weak lean
    expect(a(50, [50, 50])).toBe(1); // a band that starts at 50 leaves no doubt
  });

  it('leaves out a character without an element and flags it', () => {
    const r = runFit(ctx('李', '无炎', chart));
    expect(r?.flags.map((f) => f.id)).toEqual(['element-unknown']);
    expect(runFit(ctx('李', '无', chart))).toBeNull();
  });
});

describe('element-fit: choices and the older modes', () => {
  const values = (p: Record<string, unknown>) => {
    const spec = elementFitModule.params;
    const out: Record<string, unknown> = {};
    for (const [k, s] of Object.entries(spec)) out[k] = p[k] ?? s.default;
    return out;
  };
  it('names the reading the parameters make', () => {
    expect(fitChoiceOf(values({}))).toBe('useful');
    expect(fitChoiceOf(values({ mode: 'balance' }))).toBe('balance');
    for (const preset of FIT_PRESETS) expect(fitChoiceOf(values(preset.params))).toBe(preset.id);
    expect(fitChoiceOf(values({ ...(FIT_PRESETS[0]?.params ?? {}), nu: 2 }))).toBe('custom');
    // a choice the user makes elsewhere (the scheme, the surname) does not make a preset custom
    expect(
      fitChoiceOf(
        values({ ...(FIT_PRESETS[0]?.params ?? {}), scheme: 'radical', scope: 'given' }),
      ),
    ).toBe('combined');
  });

  it('the default stays the older mode', () => {
    const m = nameRegistry.modules.find((x) => x.id === 'element-fit');
    expect(m?.params.mode).toMatchObject({ default: 'useful' });
  });

  it('declines when the chart says nothing (useful mode)', () => {
    const empty: NameChart = { useful: [], avoid: [], needs: [], weighted: [2, 2, 2, 2, 2] };
    expect(elementFitModule.run(ctx('李', '炎垚', empty), {})).toBeNull();
  });

  it('keeps the parts of a repeated character apart', () => {
    const chart = ownerChart();
    const ids = elementFitModule.run(ctx('李', '晶晶', chart), {})?.parts.map((x) => x.id);
    expect(ids).toEqual(['char:1:晶', 'char:2:晶']);
  });
});

// --- the suggestions --------------------------------------------------------------------------------

describe('suggestions in coverage mode', () => {
  const real = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
  const chart = ownerChart();
  const coverage: NameSelection = {
    ...DEFAULT_NAME_SELECTION,
    params: { 'element-fit': { mode: 'coverage', scope: 'given' } },
  };
  const request = (selection: NameSelection, options = {}) => ({
    surname: '李',
    chart,
    avoid: [],
    selection,
    options: { ...DEFAULT_SUGGEST, poolSize: 60, count: 5, ...options },
  });
  const elementOf = (ch: string) => real.element(ch, 'auto').element;

  it('gives every wanted element its share of the pool, and drops the avoided ones', () => {
    const pool = buildPool(real, request(coverage, { candidates: 'common' }));
    const by = [0, 1, 2, 3, 4].map((e) => pool.filter((ch) => elementOf(ch) === e).length);
    expect(by[1] ?? 0).toBeGreaterThanOrEqual(20); // fire
    expect(by[2] ?? 0).toBeGreaterThanOrEqual(20); // earth (fire has about twice as many characters)
    expect((by[0] ?? 0) + (by[3] ?? 0) + (by[4] ?? 0)).toBe(0); // wood, metal, water: avoided
  });

  it('leaves the avoided elements out even when the pool has room for them', () => {
    // the default pool (200) is larger than the 72 name characters of fire and earth
    const pool = buildPool(real, request(coverage, { poolSize: 200 }));
    expect(pool.length).toBeGreaterThan(30);
    expect(pool.filter((ch) => [0, 3, 4].includes(elementOf(ch) ?? -1))).toEqual([]);
  });

  it('the best names carry both wanted elements', () => {
    const r = suggestNames(real, request(coverage));
    const top = r.candidates[0]?.given ?? '';
    expect(new Set(Array.from(top).map(elementOf))).toEqual(new Set([1, 2]));
  });

  it('the pool does not steer by the chart in balance mode (the score rates balance, not usefulness)', () => {
    const balance: NameSelection = {
      ...DEFAULT_NAME_SELECTION,
      params: { 'element-fit': { mode: 'balance' } },
    };
    const pool = buildPool(real, request(balance, { candidates: 'common', poolSize: 200 }));
    expect(pool.some((ch) => [0, 3, 4].includes(elementOf(ch) ?? -1))).toBe(true);
  });

  it('a suggestion scores what scoreName gives that name', () => {
    const r = suggestNames(real, request(coverage));
    const best = r.candidates[0];
    if (!best) throw new Error('no suggestion');
    const built = buildNameContext({ surname: '李', given: best.given }, real, chart, []);
    if (!built.ok) throw new Error(built.issue);
    expect(scoreName(built.ctx, coverage).total).toBeCloseTo(best.total, 9);
  });
});
