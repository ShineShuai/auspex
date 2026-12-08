import { describe, expect, it } from 'vitest';
import {
  analyze,
  DEFAULT_RULES,
  DEFAULT_SELECTION,
  type EvalInput,
  evaluate,
  hourRange,
  type ModuleSelection,
  type StrengthValue,
  strengthSpread,
} from '../../src/engine';

// Same hand-worked chart as modules.test.ts: 甲子 丙寅 戊辰 壬戌 (hidden stems 60:30:10 / 70:30 / 100).
const chart: EvalInput = {
  hourKnown: true,
  pillars: {
    year: { stem: 0, branch: 0 },
    month: { stem: 2, branch: 2 },
    day: { stem: 4, branch: 4 },
    hour: { stem: 8, branch: 10 },
  },
};
const sel = (params: Record<string, unknown> = {}): ModuleSelection => ({
  enabled: ['strength'],
  params: { tally: params },
});

describe('strengthSpread', () => {
  it('is null when strength is not part of the selection', () => {
    expect(strengthSpread(chart.pillars, true, { enabled: ['tally'], params: {} })).toBeNull();
  });

  it('covers the 12-cell grid and agrees with the module for the current setting', () => {
    const spread = strengthSpread(chart.pillars, true, DEFAULT_SELECTION);
    expect(spread?.variants).toHaveLength(12);
    const direct = evaluate(chart, DEFAULT_SELECTION).results.strength?.value as StrengthValue;
    expect(spread?.current.score).toBeCloseTo(direct.score, 12);
    const same = spread?.variants.find((v) => v.changed.length === 0);
    expect(same?.score).toBeCloseTo(direct.score, 12);
  });

  it('a hand-computed cell: raw count, no weights: 4 of 8 support the earth day master = 50.0', () => {
    // raw [2,1,3,0,2]: earth 3 + its resource fire 1 = 4 of 8.
    const spread = strengthSpread(chart.pillars, true, sel({ hidden: false, monthK: 1 }));
    const raw = spread?.variants.find(
      (v) => !v.params.hidden && v.params.monthK === 1 && !v.params.seasonal,
    );
    expect(raw?.score).toBeCloseTo(50, 9);
    expect(raw?.lean).toBe('weak'); // 50 is not above 50
    expect(raw?.band).toBe(2);
  });

  it('range, band span and single-parameter flips are consistent with the variants', () => {
    const spread = strengthSpread(chart.pillars, true, DEFAULT_SELECTION);
    if (!spread) throw new Error('spread missing');
    const scores = spread.variants.map((v) => v.score);
    expect(spread.scoreMin).toBe(Math.min(...scores));
    expect(spread.scoreMax).toBe(Math.max(...scores));
    expect(spread.leanFlips).toBe(spread.variants.some((v) => v.lean !== spread.current.lean));
    for (const single of spread.singles) {
      expect(single.changed).toHaveLength(1);
      expect(single.lean !== spread.current.lean || single.band !== spread.current.band).toBe(
        true,
      );
    }
    // 12 cells, one of which equals the current setting: 11 others differ in 1..3 parameters.
    expect(spread.variants.filter((v) => v.changed.length === 0)).toHaveLength(1);
  });
});

describe('hour candidates and hourRange', () => {
  const unknown = analyze(
    { date: '2024-06-15', time: '12:00', hourKnown: false, lon: 116.41, tz: 'Asia/Shanghai' },
    DEFAULT_RULES,
  );
  const known = analyze(
    { date: '2024-06-15', time: '12:00', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
    DEFAULT_RULES,
  );

  // 2024 has no China DST: during DST a civil 23:30 is 22:30 standard time, so the late-子 candidate moves.
  it('an unknown hour yields a chart per 时辰; a known hour yields none', () => {
    if (unknown.status !== 'ok' || known.status !== 'ok') throw new Error('analysis failed');
    expect(known.candidates).toEqual([]);
    expect(unknown.candidates).toHaveLength(13);
    expect(new Set(unknown.candidates.map((c) => c.pillars.hour.branch)).size).toBe(12);
    // Year, month and day agree across the whole day, except late 子 which belongs to the next day.
    const [first, ...rest] = unknown.candidates.slice(0, 12);
    for (const c of rest) expect(c.pillars.day).toEqual(first?.pillars.day);
    const late = unknown.candidates[12];
    expect(late?.clock).toBe('23:30');
    expect(late?.pillars.day).not.toEqual(first?.pillars.day);
  });

  it('summarizes strength over the possible hours', () => {
    if (unknown.status !== 'ok') throw new Error('analysis failed');
    const range = hourRange(unknown.candidates, DEFAULT_SELECTION);
    expect(range?.count).toBe(13);
    expect(range?.scoreMin).toBeLessThanOrEqual(range?.scoreMax ?? 0);
    const scores = unknown.candidates.map((c) => {
      const out = evaluate({ pillars: c.pillars, hourKnown: true }, DEFAULT_SELECTION).results;
      return (out.strength?.value as StrengthValue | undefined)?.score ?? Number.NaN;
    });
    expect(range?.scoreMin).toBe(Math.min(...scores));
    expect(range?.scoreMax).toBe(Math.max(...scores));
    expect(hourRange(unknown.candidates, { enabled: ['tally'], params: {} })).toBeNull();
  });

  it('reports a mixed lean when the possible hours disagree', () => {
    if (unknown.status !== 'ok') throw new Error('analysis failed');
    const lean = (min: number, max: number) => (min > 50 ? 'strong' : max > 50 ? 'mixed' : 'weak');
    const range = hourRange(unknown.candidates, DEFAULT_SELECTION);
    expect(range?.lean).toBe(lean(range?.scoreMin ?? 0, range?.scoreMax ?? 0));
  });
});
