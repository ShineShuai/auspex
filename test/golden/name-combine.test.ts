import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import {
  buildNameContext,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  type NameChart,
  type NameSelection,
  scoreName,
  suggestMore,
  suggestNames,
  VETO_CAP,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const chart: NameChart = {
  useful: [2, 1],
  avoid: [3, 4, 0],
  needs: [1],
  weighted: [1, 1, 1, 1, 1],
};

const mean: NameSelection = {
  ...DEFAULT_NAME_SELECTION,
  weights: { 'element-fit': 40, yinlv: 15, taboo: 10 },
};
const penalty: NameSelection = { ...mean, combine: 'penalty' };

function report(given: string, selection: NameSelection) {
  const built = buildNameContext({ surname: '王', given }, table, chart, []);
  if (!built.ok) throw new Error(built.issue);
  return scoreName(built.ctx, selection);
}
const score = (r: ReturnType<typeof report>, id: string): number =>
  r.modules.find((m) => m.id === id)?.score ?? Number.NaN;

/** Some given names, with the scores of the three modules under the mean. */
const sample = [
  '炎垚',
  '炎宸',
  '沐宸',
  '伟宸',
  '炎伟',
  '垚坤',
  '焱坤',
  '天宇',
  '子轩',
  '梓睿',
  '一',
  '宸',
];

describe('combining the module scores', () => {
  it('the mean is the default, and the report says which combination it used', () => {
    for (const given of sample) {
      const r = report(given, DEFAULT_NAME_SELECTION);
      expect(r.combine).toBe('mean');
      const m = report(given, { ...mean, weights: {} });
      expect(m.total).toBeCloseTo(r.total ?? Number.NaN, 12);
    }
  });

  it('penalty: the mean of the merit modules minus each defect module’s weight times its distance from 100', () => {
    let deductions = 0;
    for (const given of sample) {
      const r = report(given, penalty);
      expect(r.combine).toBe('penalty');
      const merit = score(r, 'element-fit');
      const off = (15 * (100 - score(r, 'yinlv'))) / 100 + (10 * (100 - score(r, 'taboo'))) / 100;
      expect(r.total).toBeCloseTo(Math.max(0, merit - off), 9);
      if (off > 0) deductions++;
    }
    expect(deductions).toBeGreaterThan(0); // the sample holds names with a defect
  });

  it('a name without a defect is worth its merit alone, where the mean lifts it', () => {
    const clean = sample.find((g) => {
      const r = report(g, mean);
      return (
        score(r, 'yinlv') === 100 && score(r, 'taboo') === 100 && score(r, 'element-fit') < 100
      );
    });
    if (!clean) throw new Error('no clean name with a merit below 100 in the sample');
    const merit = score(report(clean, mean), 'element-fit');
    expect(report(clean, penalty).total).toBeCloseTo(merit, 9);
    expect(report(clean, mean).total).toBeGreaterThan(merit + 5); // the lift the penalty mode removes
  });

  it('shares and points: the merit modules share the mean, a defect module has none and takes points off', () => {
    const r = report(sample[0] ?? '', penalty);
    const byId = (id: string) => r.modules.find((m) => m.id === id);
    expect(byId('element-fit')?.share).toBe(1);
    expect(byId('yinlv')?.share).toBe(0);
    expect(byId('taboo')?.role).toBe('defect');
    expect(byId('element-fit')?.role).toBe('merit');
    expect(r.modules.reduce((a, m) => a + m.points, 0)).toBeCloseTo(r.total ?? Number.NaN, 9);
    const m = report(sample[0] ?? '', mean);
    expect(m.modules.reduce((a, x) => a + x.share, 0)).toBeCloseTo(1, 12);
    expect(m.modules.reduce((a, x) => a + x.points, 0)).toBeCloseTo(m.total ?? Number.NaN, 9);
  });

  it('with merit modules only, both combinations agree; with defect modules only, the start is 100', () => {
    const merit = { ...penalty, enabled: ['element-fit'] };
    const defects = { ...penalty, enabled: ['yinlv', 'taboo'] };
    for (const given of sample) {
      expect(report(given, merit).total).toBeCloseTo(
        report(given, { ...merit, combine: 'mean' }).total ?? Number.NaN,
        9,
      );
      const r = report(given, defects);
      const off = (15 * (100 - score(r, 'yinlv'))) / 100 + (10 * (100 - score(r, 'taboo'))) / 100;
      expect(r.total).toBeCloseTo(100 - off, 9);
    }
  });

  it('never below 0 or above 100, whatever the weights', () => {
    const heavy: NameSelection = {
      ...penalty,
      weights: { 'element-fit': 1, yinlv: 100, taboo: 100 },
    };
    for (const given of sample) {
      const total = report(given, heavy).total ?? Number.NaN;
      expect(total).toBeGreaterThanOrEqual(0);
      expect(total).toBeLessThanOrEqual(100);
    }
  });

  it('a defect module with weight 0 takes nothing off and is skipped', () => {
    const r = report(sample[0] ?? '', { ...penalty, weights: { ...penalty.weights, yinlv: 0 } });
    expect(r.skipped).toContainEqual({ id: 'yinlv', reason: 'zero-weight' });
    expect(r.total).toBeCloseTo(
      score(r, 'element-fit') - (10 * (100 - score(r, 'taboo'))) / 100,
      9,
    );
  });

  it('a veto (a character of the avoid-list) still caps the total', () => {
    const built = buildNameContext({ surname: '王', given: '炎垚' }, table, chart, ['垚']);
    if (!built.ok) throw new Error(built.issue);
    const capped = scoreName(built.ctx, { ...penalty, veto: 'cap' });
    expect(capped.capped).toBe(true);
    expect(capped.total).toBe(VETO_CAP);
    const flagged = scoreName(built.ctx, { ...penalty, veto: 'flag' });
    expect(flagged.capped).toBe(false);
    expect(flagged.total).toBeGreaterThan(VETO_CAP);
  });

  it('a suggestion scores what scoreName gives that name, in both combinations', () => {
    for (const selection of [mean, penalty]) {
      const found = suggestNames(table, {
        surname: '王',
        chart,
        avoid: [],
        selection,
        options: { ...DEFAULT_SUGGEST, poolSize: 30, count: 8 },
      });
      expect(found.candidates.length).toBeGreaterThan(0);
      for (const c of found.candidates) {
        expect(report(c.given, selection).total).toBeCloseTo(c.total, 10);
      }
    }
  });

  it('the search follows the combination: the same names, ranked differently', () => {
    // The whole ranking (every scored name), not the first page: the top names are nearly the same either way,
    // because they have a perfect sound, so a list of 30 can come out equal.
    const ranking = (selection: NameSelection) =>
      suggestMore(
        table,
        {
          surname: '王',
          chart,
          avoid: [],
          selection,
          options: { ...DEFAULT_SUGGEST, poolSize: 60 },
        },
        { skip: [], count: 100_000 },
      ).candidates;
    const byMean = ranking(mean);
    const byPenalty = ranking(penalty);
    expect(byMean.length).toBeGreaterThan(1000);
    expect(new Set(byPenalty.map((c) => c.given))).toEqual(new Set(byMean.map((c) => c.given)));
    expect(byPenalty.map((c) => c.given)).not.toEqual(byMean.map((c) => c.given));
    // and each ranking is ordered by its own totals
    for (const [list, selection] of [
      [byMean, mean],
      [byPenalty, penalty],
    ] as const) {
      const totals = list.slice(0, 200).map((c) => report(c.given, selection).total ?? Number.NaN);
      expect(totals.every((t, i) => i === 0 || t <= (totals[i - 1] ?? 0) + 1e-9)).toBe(true);
    }
  });
});
