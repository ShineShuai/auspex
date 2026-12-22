import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import whole from '../../data/chars-names-whole.json';
import {
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  type NameChart,
  type NameSelection,
  parseWholeNames,
  preferredTerms,
  type SuggestRequest,
  scoreName,
  suggestAlternatives,
  suggestMore,
  suggestNames,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const names = parseWholeNames(whole as never);
const cell = (x: number): number => Math.round(x / 1e-9);

// 喜用 土 火, 调候 火, 忌 金 水 木; 五行匹配 50, 音律 15, 三才五格 35; a boy.
const chart: NameChart = {
  useful: [2, 1],
  avoid: [3, 4, 0],
  needs: [1],
  weighted: [1, 1, 1, 1, 1],
};
const selection: NameSelection = {
  ...DEFAULT_NAME_SELECTION,
  enabled: ['element-fit', 'yinlv', 'wuge'],
  weights: { ...DEFAULT_NAME_SELECTION.weights, 'element-fit': 50, yinlv: 15, wuge: 35 },
};
const request = (options: Partial<SuggestRequest['options']> = {}): SuggestRequest => ({
  surname: '王',
  chart,
  avoid: [],
  selection,
  options: { ...DEFAULT_SUGGEST, poolSize: 40, count: 10, gender: 'boy', ...options },
});

/** Every scored name of a search, in order, by walking all its pages. */
function everyName(req: SuggestRequest): { given: string; total: number }[] {
  const out: { given: string; total: number }[] = [];
  const shown: string[] = [];
  for (let i = 0; i < 1000; i++) {
    const page = suggestNames(table, { ...req, skip: [...shown] }, names);
    if (page.candidates.length === 0) break;
    out.push(...page.candidates.map((c) => ({ given: c.given, total: c.total })));
    shown.push(...page.candidates.map((c) => c.given));
    if (page.left === 0) break;
  }
  return out;
}

describe('what a page does not show', () => {
  const req = request();
  const page = suggestNames(table, req, names);
  const all = everyName(req);
  const onPage = new Set(page.candidates.map((c) => c.given));

  it('counts the names that score as much as its last one: `hidden`', () => {
    const lowest = Math.min(...page.candidates.map((c) => cell(c.total)));
    const expected = all.filter((n) => !onPage.has(n.given) && cell(n.total) >= lowest).length;
    expect(page.hidden).toBe(expected);
    expect(page.hidden).toBeGreaterThan(0);
  });

  it('counts, for each name, the others with its score that the page does not show: `same`', () => {
    for (const c of page.candidates) {
      const expected = all.filter(
        (n) => !onPage.has(n.given) && cell(n.total) === cell(c.total),
      ).length;
      expect(c.same ?? 0).toBe(expected);
    }
    expect(page.candidates.some((c) => (c.same ?? 0) > 0)).toBe(true);
  });

  it('lists the names with one score: exactly those, best first', () => {
    const c = page.candidates.find((x) => (x.same ?? 0) > 0);
    if (!c) throw new Error('no tie');
    const got = suggestMore(table, req, { total: c.total, skip: [...onPage], count: 1000 }, names);
    expect(got.candidates).toHaveLength(c.same ?? -1);
    expect(got.left).toBe(0);
    expect(got.candidates.every((n) => cell(n.total) === cell(c.total))).toBe(true);
  });

  it('lists the names with one character, best first, and pages through them', () => {
    const ch = Array.from(page.candidates[0]?.given ?? '')[0] ?? '';
    const first = suggestMore(table, req, { contains: ch, skip: [...onPage], count: 5 }, names);
    expect(first.candidates).toHaveLength(5);
    expect(first.candidates.every((n) => n.given.includes(ch))).toBe(true);
    const totals = first.candidates.map((n) => cell(n.total));
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
    const total = all.filter((n) => n.given.includes(ch) && !onPage.has(n.given)).length;
    expect(first.left).toBe(total - 5);
    const next = suggestMore(
      table,
      req,
      { contains: ch, skip: [...onPage, ...first.candidates.map((n) => n.given)], count: 5 },
      names,
    );
    expect(
      next.candidates
        .map((n) => n.given)
        .filter((g) => first.candidates.some((f) => f.given === g)),
    ).toEqual([]);
    expect(next.left).toBe(total - 10);
  });

  it('shows a hidden name that scores more than the last name of the page', () => {
    const lowest = Math.min(...page.candidates.map((c) => c.total));
    const hidden = all.find((n) => !onPage.has(n.given) && n.total > lowest + 1e-9);
    if (!hidden) throw new Error('no hidden name');
    const ch = Array.from(hidden.given)[0] ?? '';
    const view = suggestMore(table, req, { contains: ch, skip: [...onPage], count: 1000 }, names);
    expect(view.candidates.map((n) => n.given)).toContain(hidden.given);
  });

  it('reads the scan of the page: the same answer after another search replaced it', () => {
    const q = { contains: '炎', skip: [...onPage], count: 8 };
    const cached = suggestMore(table, req, q, names);
    suggestNames(table, { ...request({ poolSize: 30 }), surname: '李' }, names); // replaces the scan
    expect(suggestMore(table, req, q, names)).toEqual(cached);
  });
});

describe('preferred characters', () => {
  // 林 is wood, which this chart avoids: no search steered by the chart offers it
  const plain = request({ poolSize: 200 });
  it('is a character the pool leaves out and a preference puts in', () => {
    expect(buildPool(table, plain)).not.toContain('林');
    expect(buildPool(table, request({ poolSize: 200, prefer: '林' }))).toContain('林');
  });

  it('limits the names to those that hold a preferred character; the score still says how well it fits', () => {
    const req = request({ poolSize: 200, prefer: '林' });
    const page = suggestNames(table, req, names);
    expect(page.candidates.length).toBeGreaterThan(5);
    expect(page.candidates.every((c) => c.given.includes('林'))).toBe(true);
    const best = suggestNames(table, plain, names).candidates[0]?.total ?? 0;
    expect(page.candidates[0]?.total ?? 100).toBeLessThan(best); // an avoided element costs
  });

  it('wants all of them when asked', () => {
    const req = request({ poolSize: 200, prefer: '林炎', preferAll: true });
    const got = suggestNames(table, req, names).candidates.map((c) => c.given);
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((g) => g.includes('林') && g.includes('炎'))).toBe(true);
    const any = suggestNames(
      table,
      { ...req, options: { ...req.options, preferAll: false } },
      names,
    );
    expect(any.candidates.some((c) => !(c.given.includes('林') && c.given.includes('炎')))).toBe(
      true,
    );
  });

  it('keeps at most six characters or sounds, once each', () => {
    expect(preferredTerms({ prefer: '林, lín 林炎!垚金水木' })).toEqual([
      '林',
      'lin2',
      '炎',
      '垚',
      '金',
      '水',
    ]);
    expect(preferredTerms({ prefer: '' })).toEqual([]);
  });
});

describe('another character for one character of a name', () => {
  const req = request({ poolSize: 40 });
  const given = '炎垚';
  const own = (() => {
    const built = buildNameContext({ surname: '王', given }, table, chart, []);
    if (!built.ok) throw new Error(built.issue);
    return scoreName(built.ctx, selection).total;
  })();

  it('tries every character the options allow, not only the pool of the search', () => {
    const r = suggestAlternatives(table, req, { given, index: 1, skip: [], count: 1000 }, names);
    expect(r.candidates.length).toBeGreaterThan(40 * 2); // the pool of the search has 40 characters
    // including characters of the elements this chart avoids (wood, metal, water), which rank low
    const elementOf = (ch: string) => table.element(ch, 'auto').element ?? -1;
    expect(r.candidates.some((c) => [0, 3, 4].includes(elementOf(c.ch)))).toBe(true);
  });

  it('keeps the other character, leaves out the one it replaces, and lists best first', () => {
    const r = suggestAlternatives(table, req, { given, index: 1, skip: [], count: 1000 }, names);
    expect(r.candidates.length).toBeGreaterThan(100);
    expect(r.left).toBe(0);
    expect(
      r.candidates.every((c) => c.given.startsWith('炎') && c.ch !== '垚' && c.ch !== '炎'),
    ).toBe(true);
    const totals = r.candidates.map((c) => cell(c.total));
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
    expect(r.candidates.every((c) => c.given === `炎${c.ch}`)).toBe(true);
  });

  it('says how much better each is than the name as it is, and what each module said', () => {
    const r = suggestAlternatives(table, req, { given, index: 1, skip: [], count: 3 }, names);
    expect(r.current).toBeCloseTo(own ?? Number.NaN, 9);
    for (const c of r.candidates) {
      expect(c.delta).toBeCloseTo(c.total - (own ?? 0), 9);
      expect(Object.keys(c.modules).sort()).toEqual(['element-fit', 'wuge', 'yinlv']);
    }
  });

  it('replaces the first character the same way', () => {
    const r = suggestAlternatives(table, req, { given, index: 0, skip: [], count: 5 }, names);
    expect(r.candidates.every((c) => c.given.endsWith('垚') && c.given === `${c.ch}垚`)).toBe(
      true,
    );
  });

  it('pages: names already on screen are left out, and `left` counts the rest', () => {
    const one = suggestAlternatives(table, req, { given, index: 1, skip: [], count: 4 }, names);
    const two = suggestAlternatives(
      table,
      req,
      { given, index: 1, skip: one.candidates.map((c) => c.given), count: 4 },
      names,
    );
    const seen = new Set(one.candidates.map((c) => c.given));
    expect(two.candidates.filter((c) => seen.has(c.given))).toEqual([]);
    expect(two.left).toBe(one.left - 4);
  });

  it('answers an index outside the name, or an unusable surname, with nothing', () => {
    expect(
      suggestAlternatives(table, req, { given, index: 5, skip: [], count: 3 }, names).candidates,
    ).toEqual([]);
    expect(
      suggestAlternatives(
        table,
        { ...req, surname: '' },
        { given, index: 0, skip: [], count: 3 },
        names,
      ).candidates,
    ).toEqual([]);
  });
});
