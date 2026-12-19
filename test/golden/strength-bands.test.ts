// The score ranges of the day-master strength bands are the user's: five parameters (the four edges and
// the borderline window), each with a range of its own so that the edges are always in order.
import { describe, expect, it } from 'vitest';
import { pillarFromIndex } from '../../src/engine/ganzhi';
import {
  BORDERLINE,
  type EvalInput,
  evaluate,
  hourRange,
  type ModuleSelection,
  resolveParams,
  STRENGTH_BANDS,
  type StrengthValue,
  strengthModule,
  strengthSpread,
} from '../../src/engine/modules';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(2026);
const randomChart = (): EvalInput => ({
  hourKnown: true,
  pillars: {
    year: pillarFromIndex(Math.floor(rand() * 60)),
    month: pillarFromIndex(Math.floor(rand() * 60)),
    day: pillarFromIndex(Math.floor(rand() * 60)),
    hour: pillarFromIndex(Math.floor(rand() * 60)),
  },
});
const charts = Array.from({ length: 1500 }, randomChart);

const selection = (strength: Record<string, number> = {}): ModuleSelection => ({
  enabled: ['strength'],
  params: { strength },
});
function strengthOf(input: EvalInput, strength: Record<string, number> = {}): StrengthValue {
  const value = evaluate(input, selection(strength)).results.strength?.value as
    | StrengthValue
    | undefined;
  if (!value) throw new Error('no strength');
  return value;
}

describe('strength bands: the defaults are the conventions of before', () => {
  it('has the edges 25, 42, 58, 75 and the window 3', () => {
    expect([...STRENGTH_BANDS]).toEqual([25, 42, 58, 75]);
    expect(BORDERLINE).toBe(3);
    const v = strengthOf(charts[0] as EvalInput);
    expect(v.edges).toEqual([25, 42, 58, 75]);
    expect(v.window).toBe(3);
  });

  it('gives the band and the borderline mark of the fixed constants on 1,500 random charts', () => {
    for (const chart of charts) {
      const v = strengthOf(chart);
      expect(v.band, `score ${v.score}`).toBe(STRENGTH_BANDS.filter((e) => v.score > e).length);
      expect(v.borderline, `score ${v.score}`).toBe(
        STRENGTH_BANDS.some((e) => Math.abs(v.score - e) <= BORDERLINE),
      );
    }
  });
});

describe('strength bands: the user moves them', () => {
  /** A random chart whose score is in (lo, hi]. */
  const chartWithScore = (lo: number, hi: number): EvalInput => {
    const found = charts.find((c) => {
      const s = strengthOf(c).score;
      return s > lo && s <= hi;
    });
    if (!found) throw new Error(`no chart with a score in (${lo}, ${hi}]`);
    return found;
  };

  it('a score between the old and the new edge changes band: weak <-> balanced <-> strong', () => {
    const nearWeakEdge = chartWithScore(42, 46); // balanced by default
    expect(strengthOf(nearWeakEdge).band).toBe(2);
    expect(strengthOf(nearWeakEdge, { weakBelow: 46 }).band).toBe(1); // the user calls up to 46 weak
    const nearStrongEdge = chartWithScore(54, 58); // balanced by default
    expect(strengthOf(nearStrongEdge).band).toBe(2);
    expect(strengthOf(nearStrongEdge, { strongAbove: 54 }).band).toBe(3);
    const veryWeak = chartWithScore(25, 30); // weak by default
    expect(strengthOf(veryWeak).band).toBe(1);
    expect(strengthOf(veryWeak, { veryWeakBelow: 30 }).band).toBe(0);
    const veryStrong = chartWithScore(75, 80); // very strong by default
    expect(strengthOf(veryStrong).band).toBe(4);
    expect(strengthOf(veryStrong, { veryStrongAbove: 80 }).band).toBe(3);
  });

  it('every edge counts with its own number: the band is the number of edges below the score', () => {
    for (const chart of charts.slice(0, 400)) {
      const p = {
        veryWeakBelow: 5 + Math.floor(rand() * 31),
        weakBelow: 36 + Math.floor(rand() * 15),
        strongAbove: 50 + Math.floor(rand() * 15),
        veryStrongAbove: 65 + Math.floor(rand() * 31),
        borderline: Math.floor(rand() * 11),
      };
      const v = strengthOf(chart, p);
      const edges = [p.veryWeakBelow, p.weakBelow, p.strongAbove, p.veryStrongAbove];
      expect(v.edges).toEqual(edges);
      expect(v.band).toBe(edges.filter((e) => v.score > e).length);
      expect(v.borderline).toBe(edges.some((e) => Math.abs(v.score - e) <= p.borderline));
    }
  });

  it('the borderline window is the user\u2019s: 0 marks only an exact edge, 10 marks a wide strip', () => {
    const near = chartWithScore(46, 52); // 4 to 10 points from the edges 42 and 58
    expect(strengthOf(near).borderline).toBe(false);
    expect(strengthOf(near, { borderline: 10 }).borderline).toBe(true);
    expect(strengthOf(near, { borderline: 0 }).borderline).toBe(false);
  });

  it('the trace says which edges and window were used', () => {
    const out = evaluate(charts[0] as EvalInput, selection({ weakBelow: 40, borderline: 5 }));
    const step = out.results.strength?.trace?.[0] as { in: Record<string, unknown> } | undefined;
    expect(step?.in.edges).toEqual([25, 40, 58, 75]);
    expect(step?.in.window).toBe(5);
  });
});

describe('strength bands: the edges are always in order', () => {
  const specs = strengthModule.params;
  const keys = ['veryWeakBelow', 'weakBelow', 'strongAbove', 'veryStrongAbove'] as const;

  it('whatever the five parameters are (all corners of their ranges), the edges rise and stay in 0..100', () => {
    for (let corner = 0; corner < 32; corner++) {
      const raw: Record<string, number> = {};
      Object.entries(specs).forEach(([key, spec], i) => {
        if (spec.type === 'number') raw[key] = corner & (1 << i) ? spec.max : spec.min;
      });
      const r = resolveParams(specs, raw);
      const edges = keys.map((k) => r[k] as number);
      expect(edges[0]).toBeLessThan(edges[1] as number);
      expect(edges[1]).toBeLessThanOrEqual(50);
      expect(edges[2]).toBeGreaterThanOrEqual(50);
      expect(edges[1]).toBeLessThanOrEqual(edges[2] as number);
      expect(edges[2]).toBeLessThan(edges[3] as number);
      expect(edges[0]).toBeGreaterThanOrEqual(0);
      expect(edges[3]).toBeLessThanOrEqual(100);
    }
  });

  it('a link that says something else is clamped into the range of its edge', () => {
    const r = resolveParams(specs, {
      veryWeakBelow: 60,
      weakBelow: 10,
      strongAbove: 20,
      veryStrongAbove: 10,
    });
    expect([r.veryWeakBelow, r.weakBelow, r.strongAbove, r.veryStrongAbove]).toEqual([
      35, 36, 50, 65,
    ]);
    const v = strengthOf(charts[0] as EvalInput, { weakBelow: 10, strongAbove: 20 });
    expect(v.edges[1]).toBe(36);
    expect(v.edges[2]).toBe(50);
  });
});

describe('strength bands: the spread and the hours use the same edges', () => {
  const chart = charts.find(
    (c) => strengthOf(c).score > 44 && strengthOf(c).score < 48,
  ) as EvalInput;
  const custom = { weakBelow: 48, strongAbove: 50 };
  const sel: ModuleSelection = {
    enabled: ['strength'],
    params: { tally: {}, strength: custom },
  };

  it('the current band of the spread is the strength module\u2019s band under the same selection', () => {
    const spread = strengthSpread(chart.pillars, true, sel);
    expect(spread?.current.band).toBe(strengthOf(chart, custom).band);
    expect(spread?.current.band).toBe(1); // 44..48 is weak under weakBelow 48, balanced by default
    expect(strengthSpread(chart.pillars, true, selection())?.current.band).toBe(2);
  });

  it('every variant is banded by the user\u2019s edges, not the defaults', () => {
    const spread = strengthSpread(chart.pillars, true, sel);
    for (const v of spread?.variants ?? []) {
      expect(v.band, `score ${v.score}`).toBe([25, 48, 50, 75].filter((e) => v.score > e).length);
    }
  });

  it('the range over the possible hours is banded by the user\u2019s edges', () => {
    const candidates = Array.from({ length: 12 }, (_, i) => ({
      clock: `${String(i * 2).padStart(2, '0')}:00`,
      pillars: { ...chart.pillars, hour: pillarFromIndex((i * 5) % 60) },
    }));
    const range = hourRange(candidates, sel);
    const bands = candidates.map(
      (c) => strengthOf({ hourKnown: true, pillars: c.pillars }, custom).band,
    );
    expect(range?.bandMin).toBe(Math.min(...bands));
    expect(range?.bandMax).toBe(Math.max(...bands));
  });
});
