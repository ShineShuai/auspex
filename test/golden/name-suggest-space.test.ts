// The suggestion search covers every name of the chosen characters: checked here against brute force.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import names from '../../data/chars-names.json';
import whole from '../../data/chars-names-whole.json';
import {
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  FIT_PRESETS,
  isOtherSexsName,
  type NameChart,
  type NameSelection,
  parseWholeNames,
  type SuggestRequest,
  scoreName,
  suggestMore,
  suggestNames,
  support,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const evidence = parseWholeNames(whole as never);

// fire and earth are wanted, the season is cold
const chart: NameChart = {
  useful: [2, 1],
  avoid: [3, 4, 0],
  needs: [1],
  weighted: [2, 1, 2, 1, 2],
  score: 35,
  band: [42, 58],
  temperature: -2,
  agree: 0.75,
};
const weighted: NameSelection = {
  enabled: ['element-fit', 'yinlv', 'wuge'],
  weights: { 'element-fit': 50, yinlv: 15, wuge: 35 },
  params: { 'element-fit': { ...FIT_PRESETS.find((p) => p.id === 'combined')?.params } },
  veto: 'flag',
};

// 段 has the stroke count (9) and the tone (4) of the reported surname.
const request = (
  options: Partial<SuggestRequest['options']> = {},
  over: Partial<SuggestRequest> = {},
): SuggestRequest => ({
  surname: '段',
  chart,
  avoid: [],
  selection: weighted,
  options: { ...DEFAULT_SUGGEST, gender: 'boy', ...options },
  ...over,
});

const totalOf = (req: SuggestRequest, given: string): number => {
  const built = buildNameContext({ surname: req.surname, given }, table, req.chart, req.avoid);
  if (!built.ok) throw new Error(built.issue);
  return scoreName(built.ctx, req.selection).total ?? Number.NaN;
};

describe('the search against brute force', () => {
  // The most used characters only: small enough to score every pair, full of whole-name records.
  const avoid = Array.from(names.c).slice(130);
  const rank = new Map(Array.from(names.c).map((ch, i) => [ch, i]));

  /** Every ordered pair, scored one at a time and ordered by the documented tie-break. */
  function bruteForce(req: SuggestRequest): { given: string; total: number }[] {
    const pool = buildPool(table, req);
    const favorable = new Set([...chart.useful, ...chart.needs]);
    const sum = (given: string, of: (ch: string) => number): number =>
      Array.from(given).reduce((a, ch) => a + of(ch), 0);
    const all = pool.flatMap((a) =>
      pool.flatMap((b) => {
        const given = a + b;
        const use = evidence.get(given);
        if (a === b || (use && isOtherSexsName(use, req.options.gender))) return [];
        return [{ given, total: totalOf(req, given), use }];
      }),
    );
    const cell = (x: number): number => Math.round(x / 1e-9);
    all.sort(
      (x, y) =>
        cell(y.total) - cell(x.total) ||
        Number(Boolean(y.use)) - Number(Boolean(x.use)) ||
        (y.use?.g ?? 0) - (x.use?.g ?? 0) ||
        sum(x.given, (ch) => rank.get(ch) ?? rank.size) -
          sum(y.given, (ch) => rank.get(ch) ?? rank.size) ||
        sum(y.given, (ch) => support(table, ch, favorable)) -
          sum(x.given, (ch) => support(table, ch, favorable)) ||
        (x.given < y.given ? -1 : 1),
    );
    return all.map(({ given, total }) => ({ given, total }));
  }

  // A surname that shares a syllable with common characters (yu), and one that does not.
  it.each([
    ['段', weighted],
    ['于', weighted],
    ['于', DEFAULT_NAME_SELECTION],
  ])('lists every name with its own score, in order (%s)', (surname, selection) => {
    const req = request({}, { surname, selection, avoid });
    const expected = bruteForce(req);
    expect(expected.length).toBeGreaterThan(3000);
    const all = suggestMore(table, req, { skip: [], count: 1e6 }, evidence);
    expect(all.candidates.map(({ given, total }) => ({ given, total }))).toEqual(expected);
    expect(all.left).toBe(0);
    expect(suggestNames(table, req, evidence).evaluated).toBe(expected.length);
  });
});

describe('a preferred character', () => {
  // 骋 is too rare to have made the old cap of 200 characters, so 宇骋 was never scored.
  const req = request({ prefer: '宇', candidates: 'common' });

  it('is combined with every character of the set, on both sides', () => {
    const pool = buildPool(table, req);
    const all = suggestMore(table, req, { skip: [], count: 1e6 }, evidence).candidates;
    expect(all.length).toBeGreaterThan(2 * pool.length - 100);
    expect(all.every((c) => c.given.includes('宇'))).toBe(true);
  });

  it('lists a rare partner at the score the name has on its own', () => {
    const total = totalOf(req, '宇骋');
    const level = suggestMore(table, req, { total, skip: [], count: 1e6 }, evidence);
    expect(level.candidates.map((c) => c.given)).toContain('宇骋');
  });
});

describe('without a preferred character', () => {
  // 1,200 characters: a million and a half names. The whole common set (over 3,000 characters, ten million names)
  // takes 6 s and shows nothing more: the classes and the pairs are counted the same way.
  const req = request({ candidates: 'common', poolSize: 1200 });

  it('covers the whole set, not a part of it', () => {
    const pool = buildPool(table, req);
    expect(pool.length).toBeGreaterThan(1000);
    const result = suggestNames(table, req, evidence);
    // every ordered pair, less the few hundred names of the other sex
    // The gap is the names of the other sex: 81 of 1.44 million here. The test allows 0.3%, as much (in relative
    // terms) as it allowed on the whole common set (50,000 of 14 million); a search that skipped a class would show.
    const pairs = pool.length * (pool.length - 1);
    expect(result.evaluated).toBeGreaterThan(pairs - pairs * 0.003);
    const byChar = suggestMore(table, req, { contains: '骋', skip: [], count: 1e6 }, evidence);
    expect(byChar.candidates.map((c) => c.given)).toContain('宇骋');
  });
});
