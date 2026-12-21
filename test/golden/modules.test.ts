import { describe, expect, it } from 'vitest';
import tiaohouData from '../../data/tiaohou.json';
import {
  createRegistry,
  DEFAULT_SELECTION,
  defineModule,
  type EvalInput,
  evaluate,
  type FuyiValue,
  fuyiModule,
  type ModuleSelection,
  resolveParams,
  type StrengthValue,
  type TallyValue,
  type TiaohouValue,
  tallyModule,
  tiaohouModule,
} from '../../src/engine';

// Synthetic chart 甲子 丙寅 戊辰 壬戌 (a valid 五虎遁/五鼠遁 combination), worked out by hand:
// hidden stems (60:30:10 / 70:30 / 100) give wood 1.9, fire 1.4, earth 2.3, metal 0.3, water 2.1.
const chart: EvalInput = {
  hourKnown: true,
  pillars: {
    year: { stem: 0, branch: 0 },
    month: { stem: 2, branch: 2 },
    day: { stem: 4, branch: 4 },
    hour: { stem: 8, branch: 10 },
  },
};
const sel = (enabled: string[], params: ModuleSelection['params'] = {}): ModuleSelection => ({
  enabled,
  params,
});
const close = (a: readonly number[], b: readonly number[]) => {
  expect(a).toHaveLength(b.length);
  a.forEach((v, i) => {
    expect(v).toBeCloseTo(b[i] ?? Number.NaN, 9);
  });
};
const value = <R>(r: ReturnType<typeof evaluate>, id: string): R => {
  const out = r.results[id];
  if (!out) throw new Error(`${id} unavailable`);
  return out.value as R;
};

describe('tally', () => {
  const run = (params: Record<string, unknown>, input = chart) =>
    value<TallyValue>(evaluate(input, sel(['tally'], { tally: params })), 'tally');

  it('raw count: every character once by main element', () => {
    close(run({ hidden: false, monthK: 1 }).raw, [2, 1, 3, 0, 2]);
  });

  it('hidden stems without month weighting', () => {
    const t = run({ hidden: true, monthK: 1 });
    close(t.weighted, [1.9, 1.4, 2.3, 0.3, 2.1]);
    expect(t.total).toBeCloseTo(8, 9);
  });

  it('month-branch weight 1.5 adds half of the month branch contribution', () => {
    const t = run({ hidden: true, monthK: 1.5 });
    close(t.weighted, [2.2, 1.55, 2.35, 0.3, 2.1]);
    expect(t.total).toBeCloseTo(8.5, 9);
  });

  it('旺相休囚死 weighting in a wood season', () => {
    close(
      run({ hidden: true, monthK: 1, seasonal: true }).weighted,
      [2.28, 1.68, 1.15, 0.21, 1.68],
    );
  });

  it('unknown hour counts six characters', () => {
    const t = run({ hidden: false, monthK: 1 }, { ...chart, hourKnown: false });
    expect(t.pillars).toBe(3);
    expect(t.raw.reduce((a, b) => a + b, 0)).toBe(6);
  });
});

describe('strength', () => {
  it('戊 earth day master: support = earth + fire', () => {
    const r = evaluate(chart, sel(['strength'], { tally: { monthK: 1 } }));
    const s = value<StrengthValue>(r, 'strength');
    expect(s.support).toBeCloseTo(3.7, 9);
    expect(s.drain).toBeCloseTo(4.3, 9);
    expect(s.score).toBeCloseTo(46.25, 9);
    expect(s.band).toBe(2);
    expect(s.borderline).toBe(false);
    expect(s.dmElement).toBe(2);
  });

  it('flags a score within 3 of a band edge as borderline', () => {
    // 甲子 丙寅 戊辰 壬戌 with the hour removed: only a shifted chart can land near an edge,
    // so check the rule directly against the exported edges.
    const near = evaluate(
      { ...chart, pillars: { ...chart.pillars, hour: { stem: 6, branch: 4 } } },
      sel(['strength'], { tally: { monthK: 1 } }),
    );
    const s = value<StrengthValue>(near, 'strength');
    expect(s.borderline).toBe([25, 42, 58, 75].some((e) => Math.abs(s.score - e) <= 3));
  });
});

describe('fuyi', () => {
  it('a weak day master is supported by its own element and its resource', () => {
    const f = value<FuyiValue>(evaluate(chart, sel(['fuyi'], { tally: { monthK: 1 } })), 'fuyi');
    expect(f.lean).toBe('weak');
    expect(f.balanced).toBe(true);
    expect(f.useful).toEqual([2, 1]);
    expect(f.avoid).toEqual([3, 4, 0]);
  });

  it('a strong day master is drained: output, wealth, officer', () => {
    const strong: EvalInput = {
      hourKnown: true,
      pillars: {
        year: { stem: 4, branch: 4 }, // 戊辰
        month: { stem: 5, branch: 5 }, // 己巳 (not a real combo; only the tally matters here)
        day: { stem: 4, branch: 10 }, // 戊戌
        hour: { stem: 5, branch: 7 }, // 己未
      },
    };
    const f = value<FuyiValue>(evaluate(strong, sel(['fuyi'])), 'fuyi');
    expect(f.lean).toBe('strong');
    expect(f.useful).toEqual([3, 4, 0]);
    expect(f.avoid).toEqual([2, 1]);
  });
});

describe('tiaohou (simplified seasonal)', () => {
  const needs = (branch: number) =>
    value<TiaohouValue>(
      evaluate(
        { ...chart, pillars: { ...chart.pillars, month: { stem: 2, branch } } },
        sel(['tiaohou'], { tiaohou: { method: 'seasonal' } }),
      ),
      'tiaohou',
    ).needs;

  it('cold months need fire, hot months need water, mild months need nothing', () => {
    for (const b of [11, 0, 1]) expect(needs(b), `branch ${b}`).toEqual([1]); // 亥 子 丑
    for (const b of [5, 6, 7]) expect(needs(b), `branch ${b}`).toEqual([4]); // 巳 午 未
    for (const b of [2, 3, 4, 8, 9, 10]) expect(needs(b), `branch ${b}`).toEqual([]);
  });

  it('data file: 12 temperatures in -3..3, marked unreviewed and not 穷通宝鉴', () => {
    expect(tiaohouData.temperature).toHaveLength(12);
    expect(tiaohouData.temperature.every((t) => t >= -3 && t <= 3)).toBe(true);
    expect(tiaohouData.meta.reviewed).toBe(false);
    expect(tiaohouData.meta.source).toContain('NOT');
    expect(tiaohouModule.id).toBe('tiaohou');
  });
});

describe('registry', () => {
  it('pulls in dependencies and reports which modules were added automatically', () => {
    const r = evaluate(chart, sel(['fuyi']));
    expect(r.order).toEqual(['tally', 'strength', 'fuyi']);
    expect(r.auto).toEqual(['tally', 'strength']);
    expect(Object.values(r.results).every((x) => x !== null)).toBe(true);
  });

  it('evaluates exactly the selected modules; unknown ids are ignored', () => {
    expect(evaluate(chart, sel([])).order).toEqual([]);
    expect(evaluate(chart, sel(['nope', 'tally'])).order).toEqual(['tally']);
    expect(evaluate(chart, DEFAULT_SELECTION).order).toEqual([
      'tally',
      'strength',
      'fuyi',
      'tiaohou',
      'relations',
      'extras',
      'luck',
    ]);
  });

  it('memoizes equal inputs and distinguishes different parameters', () => {
    const a = evaluate(chart, sel(['tally'], { tally: { monthK: 1.5 } }));
    expect(evaluate(chart, sel(['tally'], { tally: { monthK: 1.5 } }))).toBe(a);
    expect(evaluate(chart, sel(['tally'], { tally: { monthK: 1.2 } }))).not.toBe(a);
    // an omitted parameter and the explicit default are the same selection
    expect(evaluate(chart, sel(['tally']))).toBe(a);
  });

  it('validates parameters: clamps numbers, falls back on wrong types', () => {
    expect(resolveParams(tallyModule.params, { monthK: 9, hidden: 'x', seasonal: true })).toEqual({
      hidden: true,
      monthK: 2,
      seasonal: true,
    });
    expect(resolveParams(tallyModule.params, { monthK: Number.NaN }).monthK).toBe(1.5);
    expect(resolveParams(tallyModule.params, undefined)).toEqual({
      hidden: true,
      monthK: 1.5,
      seasonal: false,
    });
  });

  const mod = (id: string, deps: string[], out: 'value' | 'null' = 'value') =>
    defineModule<Record<never, never>, number>({
      id,
      kind: 'analysis',
      deps,
      params: {},
      run: () => (out === 'null' ? null : { value: 1, trace: [] }),
    });

  it('rejects cycles, unknown dependencies and duplicate ids at registration', () => {
    expect(() => createRegistry([mod('a', ['b']), mod('b', ['a'])])).toThrow(/cycle/);
    expect(() => createRegistry([mod('a', ['zzz'])])).toThrow(/unknown/);
    expect(() => createRegistry([mod('a', []), mod('a', [])])).toThrow(/duplicate/);
  });

  it('an unavailable module makes its dependents unavailable', () => {
    const r = createRegistry([mod('base', [], 'null'), mod('top', ['base']), mod('free', [])]);
    const out = r.evaluate(chart, sel(['top', 'free']));
    expect(out.results.base).toBeNull();
    expect(out.results.top).toBeNull();
    expect(out.results.free).not.toBeNull();
  });

  it('fuyi module id and kind', () => {
    expect([fuyiModule.id, fuyiModule.kind, fuyiModule.deps]).toEqual([
      'fuyi',
      'analysis',
      ['strength'],
    ]);
  });
});
