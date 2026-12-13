import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import taboo from '../../data/chars-taboo.json';
import {
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type NameChart,
  parsePinyin,
  type SuggestRequest,
  scoreName,
  suggestNames,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc);
// fire and earth are useful, fire is what the season asks for, water is to be avoided
const chart: NameChart = { useful: [1, 2], avoid: [4], needs: [1], weighted: [3, 1, 2, 2, 2] };
// These tests are about element and tone steering, so they search all of GB 2312.
const WIDE = { ...DEFAULT_SUGGEST, nameCharsOnly: false };
const req = (over: Partial<SuggestRequest> = {}): SuggestRequest => ({
  surname: '李',
  chart,
  avoid: [],
  selection: DEFAULT_NAME_SELECTION,
  options: { ...WIDE, poolSize: 80 },
  ...over,
});

describe('buildPool', () => {
  const pool = buildPool(table, req());

  it('draws from GB 2312 level 1 only, up to the pool size, without repeats', () => {
    expect(pool.length).toBe(80);
    expect(new Set(pool).size).toBe(80);
    expect(pool.every((c) => table.commonLevel(c) === 1)).toBe(true);
  });

  it('keeps the characters that fit the chart: no avoided element, favorable first', () => {
    const elements = pool.map((c) => table.element(c, 'auto').element);
    expect(elements).not.toContain(4); // water is avoided
    expect(elements.filter((e) => e === 1 || e === 2).length).toBe(pool.length); // enough favorable ones exist
  });

  it('never admits an avoided element, however large the pool; neutral elements come after the favorable ones', () => {
    const all = buildPool(table, req({ options: { ...WIDE, poolSize: 6000 } }));
    const elements = all.map((c) => table.element(c, 'auto').element);
    expect(elements).not.toContain(4); // water is avoided
    expect(elements.some((e) => e === 0 || e === 3 || e === null)).toBe(true); // neutral ones are there
    const firstNeutral = elements.findIndex((e) => e !== 1 && e !== 2);
    expect(elements.slice(0, firstNeutral).every((e) => e === 1 || e === 2)).toBe(true);
    expect(elements.slice(firstNeutral).filter((e) => e === 1 || e === 2).length).toBeLessThan(
      elements.length / 2,
    );
  });

  it('the season elements steer the pool only when they count as useful', () => {
    const seasonal: NameChart = { useful: [2], avoid: [4], needs: [1], weighted: null };
    const elements = (useTiaohou: boolean) =>
      new Set(
        buildPool(
          table,
          req({
            chart: seasonal,
            selection: { ...DEFAULT_NAME_SELECTION, params: { 'element-fit': { useTiaohou } } },
          }),
        ).map((c) => table.element(c, 'auto').element),
      );
    expect(elements(true)).toEqual(new Set([1, 2])); // fire (season) and earth (useful)
    expect(elements(false)).toEqual(new Set([2])); // earth only: fire is merely neutral
  });

  it('spreads the pool over the four tones', () => {
    const tones = pool.map((c) => parsePinyin(table.get(c)?.pinyin ?? '')?.tone);
    for (const tone of [1, 2, 3, 4]) expect(tones.filter((t) => t === tone).length).toBe(20);
  });

  it('leaves out the surname, the avoid-list and the built-in avoid-list', () => {
    const wide = buildPool(table, req({ options: { ...WIDE, poolSize: 400 } }));
    expect(wide).not.toContain('李');
    const without = buildPool(
      table,
      req({ avoid: [pool[0] ?? ''], options: { ...WIDE, poolSize: 400 } }),
    );
    expect(without).not.toContain(pool[0]);
    expect(wide.some((c) => c in taboo.chars)).toBe(false);
  });

  it('level 2 characters join only when asked', () => {
    const more = buildPool(
      table,
      req({ options: { ...WIDE, poolSize: 3000, commonOnly: false } }),
    );
    expect(more.some((c) => table.commonLevel(c) === 2)).toBe(true);
    expect(
      buildPool(table, req({ options: { ...WIDE, poolSize: 3000 } })).every(
        (c) => table.commonLevel(c) === 1,
      ),
    ).toBe(true);
  });

  it('is deterministic', () => {
    expect(buildPool(table, req())).toEqual(pool);
  });
});

describe('suggestNames', () => {
  const two = suggestNames(
    table,
    req({ options: { ...DEFAULT_SUGGEST, poolSize: 60, count: 8 } }),
  );

  it('scores every ordered pair of the pool', () => {
    expect(two.pool).toBe(60);
    expect(two.evaluated).toBe(60 * 59);
    expect(
      suggestNames(table, req({ options: { ...DEFAULT_SUGGEST, poolSize: 60, givenLength: 1 } }))
        .evaluated,
    ).toBe(60);
  });

  it('returns the best names first, as many as asked, without duplicates', () => {
    expect(two.candidates).toHaveLength(8);
    const totals = two.candidates.map((c) => c.total);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    expect(new Set(two.candidates.map((c) => c.given)).size).toBe(8);
    expect(two.candidates.every((c) => Array.from(c.given).length === 2)).toBe(true);
  });

  it("a suggestion's score is the score scoreName gives that name", () => {
    for (const c of two.candidates) {
      const r = buildNameContext({ surname: '李', given: c.given }, table, chart, []);
      if (!r.ok) throw new Error(r.issue);
      expect(scoreName(r.ctx, DEFAULT_NAME_SELECTION).total).toBeCloseTo(c.total, 10);
    }
  });

  it('the best names carry useful elements and never an avoided one', () => {
    for (const c of two.candidates) {
      for (const ch of c.given) expect([1, 2]).toContain(table.element(ch, 'auto').element);
    }
  });

  it('respects the avoid-list and is deterministic', () => {
    const banned = Array.from(two.candidates[0]?.given ?? '');
    const again = suggestNames(
      table,
      req({ avoid: banned, options: { ...DEFAULT_SUGGEST, poolSize: 60, count: 8 } }),
    );
    for (const c of again.candidates) expect(banned.some((b) => c.given.includes(b))).toBe(false);
    expect(
      suggestNames(table, req({ options: { ...DEFAULT_SUGGEST, poolSize: 60, count: 8 } })),
    ).toEqual(two);
  });

  it('follows the selection: without the element module the chart no longer matters', () => {
    const noFit = suggestNames(
      table,
      req({
        selection: { ...DEFAULT_NAME_SELECTION, enabled: ['yinlv', 'taboo'] },
        options: { ...DEFAULT_SUGGEST, poolSize: 60, count: 8 },
      }),
    );
    expect(noFit.candidates.map((c) => c.given)).not.toEqual(two.candidates.map((c) => c.given));
  });

  it('a zero weight for the element module also frees the pool from the chart', () => {
    const zero = buildPool(
      table,
      req({ selection: { ...DEFAULT_NAME_SELECTION, weights: { 'element-fit': 0 } } }),
    );
    const free = buildPool(table, req({ chart: null }));
    expect(zero).toEqual(free);
  });

  it('declines an unknown or malformed surname', () => {
    expect(suggestNames(table, req({ surname: '' })).candidates).toEqual([]);
    expect(suggestNames(table, req({ surname: '一二三' })).candidates).toEqual([]);
    expect(suggestNames(table, req({ surname: 'ab' })).evaluated).toBe(0);
  });

  it('works without a chart (the pool then ignores elements)', () => {
    const r = suggestNames(
      table,
      req({ chart: null, options: { ...DEFAULT_SUGGEST, poolSize: 40, count: 3 } }),
    );
    expect(r.candidates.length).toBe(3);
  });
});
