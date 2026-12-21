import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import whole from '../../data/chars-names-whole.json';
import {
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  type NameChart,
  type NameSelection,
  parseWholeNames,
  type SuggestRequest,
  type SuggestResult,
  suggestMore,
  suggestNames,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const names = parseWholeNames(whole as never);

// A chart with 喜用 土 火, 调候 火 and 忌 金 水 木 (a weak earth day master born in winter; the test sets the
// elements by hand, so it needs no birth data); 五行匹配 50, 音律 15, 三才五格 35; a boy.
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
const request = (patch: Partial<SuggestRequest> = {}, count = 30): SuggestRequest => ({
  surname: '王',
  chart,
  avoid: [],
  selection,
  options: { ...DEFAULT_SUGGEST, count, gender: 'boy' },
  ...patch,
});

function pagesOf(req: SuggestRequest, max: number): SuggestResult[] {
  const pages: SuggestResult[] = [];
  const shown: string[] = [];
  for (let i = 0; i < max; i++) {
    const page = suggestNames(table, { ...req, skip: [...shown] }, names);
    if (page.candidates.length === 0) break;
    pages.push(page);
    shown.push(...page.candidates.map((c) => c.given));
    if (page.left === 0) break;
  }
  return pages;
}

describe('a page lists names that share no character', () => {
  const first = suggestNames(table, request(), names);
  const lowest = Math.min(...first.candidates.map((c) => c.total));
  /** The best name of a later page that scores more than the last name of the first page. */
  const hidden = (() => {
    for (const page of pagesOf(request(), 40).slice(1)) {
      const found = page.candidates.find((c) => c.total > lowest + 1e-9);
      if (found) return found;
    }
    return undefined;
  })();

  it('so a name can be missing although it scores more than the last name listed', () => {
    expect(hidden).toBeDefined();
    expect(first.candidates.map((c) => c.given)).not.toContain(hidden?.given);
    // the first page holds names that score less than it
    expect(lowest).toBeLessThan(hidden?.total ?? 0);
  });

  it('because a listed name that scores at least as much already holds one of its characters', () => {
    const given = Array.from(hidden?.given ?? '');
    const blockers = first.candidates.filter(
      (c) =>
        c.total >= (hidden?.total ?? 0) - 1e-9 &&
        Array.from(c.given).some((x) => given.includes(x)),
    );
    expect(blockers.length).toBeGreaterThan(0);
    const listed = first.candidates.flatMap((c) => Array.from(c.given));
    expect(new Set(listed).size).toBe(listed.length); // no character twice on the page
  });

  it('and it is shown on a later page', () => {
    const pages = pagesOf(request(), 40);
    const at = pages.findIndex((p) => p.candidates.some((c) => c.given === hidden?.given));
    expect(at).toBeGreaterThan(0);
  });
});

describe('pages', () => {
  it('show every name once, each page in order and without a shared character', () => {
    const req = request({
      options: { ...DEFAULT_SUGGEST, poolSize: 14, count: 6, gender: 'boy' },
    });
    const pages = pagesOf(req, 100);
    const all = pages.flatMap((p) => p.candidates.map((c) => c.given));
    expect(new Set(all).size).toBe(all.length); // a name appears once over all pages
    expect(pages.at(-1)?.left).toBe(0);
    // everything that was scored is shown in the end
    const first = pages[0];
    expect(all.length).toBe((first?.candidates.length ?? 0) + (first?.left ?? 0));
    for (const p of pages) {
      const totals = p.candidates.map((c) => c.total);
      expect([...totals].sort((a, b) => b - a)).toEqual(totals); // best first inside a page
    }
    // `left` counts down by what each page shows
    for (let i = 1; i < pages.length; i++) {
      expect(pages[i]?.left).toBe((pages[i - 1]?.left ?? 0) - (pages[i]?.candidates.length ?? 0));
    }
    // while there is room, a page holds names that share no character
    for (const p of pages.slice(0, 3)) {
      const c = p.candidates.flatMap((x) => Array.from(x.given));
      expect(new Set(c).size).toBe(c.length);
    }
  });

  it('do not depend on the cached scan: a rescan gives the same page', () => {
    const req = request({
      options: { ...DEFAULT_SUGGEST, poolSize: 40, count: 8, gender: 'boy' },
    });
    const one = suggestNames(table, req, names);
    const skip = one.candidates.map((c) => c.given);
    const cached = suggestNames(table, { ...req, skip }, names);
    // another search replaces the cached scan
    suggestNames(
      table,
      request({ surname: '李', options: { ...req.options, poolSize: 30 } }),
      names,
    );
    const rescanned = suggestNames(table, { ...req, skip }, names);
    expect(rescanned).toEqual(cached);
    expect(suggestNames(table, { ...req, skip: [] }, names)).toEqual(one);
  });

  it('leave the first page as it was', () => {
    const plain = suggestNames(table, request(), names);
    expect(plain.candidates.length).toBe(30);
    expect(plain.left).toBeGreaterThan(1000);
  });
});

describe('each name once: the names that fold under a score', () => {
  const cell = (x: number): number => Math.round(x / 1e-9);
  const base = request({ options: { ...DEFAULT_SUGGEST, poolSize: 14, count: 6, gender: 'boy' } });

  /** Walks the pages the way the page does; with `unique` the folded scores are passed on. */
  function walk(unique: boolean) {
    const req = { ...base, options: { ...base.options, uniqueNames: unique } };
    const pages: SuggestResult[] = [];
    const shown: string[] = [];
    const levels: number[] = [];
    for (let i = 0; i < 200; i++) {
      const page = suggestNames(
        table,
        {
          ...req,
          skip: [...shown],
          ...(unique && levels.length > 0 && { skipLevels: [...levels] }),
        },
        names,
      );
      if (page.candidates.length === 0) break;
      pages.push(page);
      shown.push(...page.candidates.map((c) => c.given));
      if (unique) levels.push(...page.candidates.filter((c) => c.same).map((c) => c.total));
      if (page.left === 0) break;
    }
    return { req, pages, shown };
  }

  /** The names behind each badge, opened the way the page opens them: the names with that score, not on the page. */
  function folded(req: SuggestRequest, pages: SuggestResult[]): string[] {
    const out: string[] = [];
    for (const page of pages) {
      const onPage = page.candidates.map((c) => c.given);
      for (const total of new Set(page.candidates.filter((c) => c.same).map((c) => c.total))) {
        out.push(
          ...suggestMore(
            table,
            req,
            { total, skip: onPage, count: 100_000 },
            names,
          ).candidates.map((c) => c.given),
        );
      }
    }
    return out;
  }

  it('without the option a name behind a badge comes back on a later page', () => {
    const { req, pages, shown } = walk(false);
    expect(folded(req, pages.slice(0, 1)).some((g) => shown.includes(g))).toBe(true);
  });

  it('with the option every name is on exactly one page or behind exactly one badge, and none is lost', () => {
    const { req, pages, shown } = walk(true);
    const behind = folded(req, pages);
    expect(new Set(shown).size).toBe(shown.length); // no name on two pages
    expect(new Set(behind).size).toBe(behind.length); // behind one badge only
    expect(behind.filter((g) => shown.includes(g))).toEqual([]); // not on a page as well
    const all = pagesOf(request({ options: base.options }), 1000).flatMap((p) => p.candidates);
    expect(shown.length + behind.length).toBe(all.length); // every scored name is somewhere
  });

  it('`skipLevels` leaves out exactly the names with those scores', () => {
    const first = suggestNames(table, base, names);
    const level = first.candidates.find((c) => c.same)?.total;
    if (level === undefined) throw new Error('no tie on the first page');
    const rest = suggestNames(
      table,
      { ...base, skip: first.candidates.map((c) => c.given), skipLevels: [level] },
      names,
    );
    expect(rest.candidates.some((c) => cell(c.total) === cell(level))).toBe(false);
    const without = suggestNames(
      table,
      { ...base, skip: first.candidates.map((c) => c.given) },
      names,
    );
    const group = suggestMore(
      table,
      base,
      { total: level, skip: first.candidates.map((c) => c.given), count: 100_000 },
      names,
    );
    expect(without.left - rest.left).toBe(group.candidates.length);
    expect(group.candidates.length).toBeGreaterThan(0);
  });
});
