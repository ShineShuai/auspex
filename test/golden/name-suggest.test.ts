import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import names from '../../data/chars-names.json';
import taboo from '../../data/chars-taboo.json';
import {
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  GENDER_STRONG,
  type NameChart,
  parsePinyin,
  type SuggestRequest,
  scoreName,
  suggestNames,
  type WholeNames,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc);
// fire and earth are useful, fire is what the season asks for, water is to be avoided
const chart: NameChart = { useful: [1, 2], avoid: [4], needs: [1], weighted: [3, 1, 2, 2, 2] };
// These tests are about element and tone steering, so they search all the commonest characters, not only those that names use.
const WIDE = { ...DEFAULT_SUGGEST, candidates: 'common' } as const;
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

  it('draws from the commonest characters only, up to the pool size, without repeats', () => {
    expect(pool.length).toBe(80);
    expect(new Set(pool).size).toBe(80);
    expect(pool.every((c) => table.commonLevel(c) === 1 || names.c.includes(c))).toBe(true);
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

  it('the commonest characters are GB 2312 level 1 and those that names use; the whole standard list joins when asked', () => {
    const common = buildPool(table, req({ options: { ...WIDE, poolSize: 8000 } }));
    expect(common.every((c) => table.commonLevel(c) === 1 || names.c.includes(c))).toBe(true);
    const all = buildPool(table, req({ options: { ...WIDE, poolSize: 8000, candidates: 'all' } }));
    expect(all.some((c) => table.commonLevel(c) === 2)).toBe(true);
    expect(all.length).toBeGreaterThan(common.length);
    expect(common.every((c) => all.includes(c))).toBe(true);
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

describe('gender', () => {
  // A character is of one sex where at least 80% of the people who carry it are (data/chars-names.json).
  const ofSex = (sign: 1 | -1) =>
    new Set(Array.from(names.c).filter((_, i) => sign * (names.g[i] ?? 0) >= GENDER_STRONG));
  const boys = ofSex(1);
  const girls = ofSex(-1);
  const NAMES = { ...DEFAULT_SUGGEST, poolSize: 200 }; // the given-name characters only
  const pool = (gender: 'any' | 'boy' | 'girl') =>
    buildPool(table, req({ options: { ...NAMES, gender } }));

  it('takes the sex of a character from the counts, and knows the usual ones', () => {
    expect(boys.size).toBeGreaterThan(100);
    expect(girls.size).toBeGreaterThan(100);
    expect([...boys].filter((c) => girls.has(c))).toEqual([]);
    for (const c of '伟勇刚强军') expect(boys.has(c), c).toBe(true);
    for (const c of '丽芳娟娜婷') expect(girls.has(c), c).toBe(true);
  });

  it('boy leaves out the characters of girls, girl those of boys, any neither', () => {
    const any = new Set(pool('any'));
    const boy = new Set(pool('boy'));
    const girl = new Set(pool('girl'));
    expect([...boy].filter((c) => girls.has(c))).toEqual([]);
    expect([...girl].filter((c) => boys.has(c))).toEqual([]);
    // Only the characters of the other sex go: a mixed one stays in all three.
    expect([...any].filter((c) => !boy.has(c)).every((c) => girls.has(c))).toBe(true);
    expect([...any].filter((c) => !girl.has(c)).every((c) => boys.has(c))).toBe(true);
    // The pool is capped (200), so a filtered pool is as large as before: it takes the next characters in.
    expect([...any].some((c) => girls.has(c))).toBe(true);
    expect([...any].some((c) => boys.has(c))).toBe(true);
    expect(boy.size).toBe(any.size);
    expect(girl.size).toBe(any.size);
  });

  it('is the default only as "any": the pool then is the same as before', () => {
    expect(DEFAULT_SUGGEST.gender).toBe('any');
    expect(pool('any')).toEqual(buildPool(table, req({ options: { ...NAMES } })));
  });

  it('suggests no character of the other sex', () => {
    for (const [gender, other] of [
      ['boy', girls],
      ['girl', boys],
    ] as const) {
      const r = suggestNames(
        table,
        req({ options: { ...NAMES, poolSize: 120, count: 20, gender } }),
      );
      expect(r.candidates.length).toBe(20);
      expect(r.candidates.filter((c) => Array.from(c.given).some((ch) => other.has(ch)))).toEqual(
        [],
      );
    }
  });
});

describe('ties', () => {
  // One-character names: every scored name is a candidate, so the list holds them all.
  const all = (over: Partial<SuggestRequest> = {}) =>
    suggestNames(
      table,
      req({ options: { ...WIDE, givenLength: 1, poolSize: 120, count: 1000 }, ...over }),
    );

  it('counts the names that share the best score', () => {
    const r = all();
    const top = Math.max(...r.candidates.map((c) => c.total));
    expect(r.top).toBe(top);
    expect(r.ties).toBe(r.candidates.filter((c) => Math.abs(c.total - top) < 1e-9).length);
    expect(r.ties).toBeGreaterThan(1); // the scores saturate: many names are equally good
  });

  it('orders the tie by how much names use the character, then by backing, not by chance', () => {
    const r = all();
    const rank = (ch: string): number => {
      const i = names.c.indexOf(ch);
      return i < 0 ? names.c.length : i;
    };
    const top = r.candidates.filter((c) => c.total === r.top).map((c) => c.given);
    expect(top.length).toBeGreaterThan(10);
    // Within the tie the most used characters come first (a rank of 0 is the most used).
    const ranks = top.map(rank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
    // The same request gives the same order, and no name is listed twice.
    expect(all().candidates.map((c) => c.given)).toEqual(r.candidates.map((c) => c.given));
    expect(new Set(top).size).toBe(top.length);
  });

  it('has no best score when nothing was scored', () => {
    const r = suggestNames(table, req({ surname: 'x' }));
    expect(r).toMatchObject({ candidates: [], top: null, ties: 0 });
  });
});

describe('names use', () => {
  const rank = (ch: string): number => names.c.indexOf(ch);
  const POOL = { ...DEFAULT_SUGGEST, poolSize: 2000 };

  it('offers by default only the characters that names use most, and the rare ones when asked', () => {
    const common = buildPool(table, req({ options: POOL }));
    expect(common.length).toBeGreaterThan(100);
    expect(common.filter((ch) => rank(ch) < 0 || rank(ch) >= names.meta.common)).toEqual([]);
    const wide = buildPool(table, req({ options: { ...POOL, candidates: 'common' } }));
    expect(wide.length).toBeGreaterThan(common.length);
    expect(wide.some((ch) => rank(ch) < 0 || rank(ch) >= names.meta.common)).toBe(true);
  });
});

describe('whole names', () => {
  // A table that knows only the names it is given: the name, how many people, the share of men (-100 .. 100).
  const known = (list: Record<string, [number, number]>): WholeNames => ({
    size: Object.keys(list).length,
    get: (given) => {
      const row = list[given];
      return row ? { n: row[0], g: row[1] } : undefined;
    },
  });
  const run = (gender: 'any' | 'boy' | 'girl', names?: WholeNames) =>
    suggestNames(
      table,
      req({ options: { ...DEFAULT_SUGGEST, poolSize: 60, count: 30, gender } }),
      names,
    );
  const [first = '', second = '', third = ''] = run('boy').candidates.map((c) => c.given);

  it('says whether the table was used and what it knows about each name', () => {
    expect(run('any').evidence).toBe(false);
    const r = run('any', known({ [second]: [400, 60] }));
    expect(r.evidence).toBe(true);
    expect(r.candidates.find((c) => c.given === second)?.use).toEqual({ n: 400, g: 60 });
    expect(r.candidates.find((c) => c.given === first)?.use).toBeUndefined();
  });

  it('puts the names that exist first among equal scores', () => {
    expect(run('any').candidates[0]?.given).not.toBe(third); // not first without the table
    const r = run('any', known({ [third]: [100, 0] }));
    expect(r.candidates[0]?.given).toBe(third);
    expect(r.candidates[0]?.total).toBe(r.top);
  });

  it('leaves out a name that is at least 80% of the other sex, whatever its characters say', () => {
    const women = known({ [first]: [1000, -100] });
    expect(run('any', women).candidates.some((c) => c.given === first)).toBe(true);
    expect(run('boy', women).candidates.some((c) => c.given === first)).toBe(false);
    const men = known({ [first]: [1000, 100] });
    expect(run('boy', men).candidates.some((c) => c.given === first)).toBe(true);
    expect(run('girl', men).candidates.some((c) => c.given === first)).toBe(false);
    // 70% is not "at least 80%": the name stays
    const mostly = known({ [first]: [1000, -40] });
    expect(run('boy', mostly).candidates.some((c) => c.given === first)).toBe(true);
  });

  it('puts the names that the chosen sex bears more often first', () => {
    const table2 = known({ [first]: [100, 20], [second]: [100, 100], [third]: [100, 60] });
    expect(
      run('boy', table2)
        .candidates.slice(0, 3)
        .map((c) => c.given),
    ).toEqual([second, third, first]);
    const women = known({ [first]: [100, -20], [second]: [100, -100], [third]: [100, -60] });
    const girls = run('girl', women).candidates.filter((c) => c.use);
    expect(girls.map((c) => c.given)).toEqual(
      [second, third, first].filter((g) => girls.some((c) => c.given === g)),
    );
  });

  it('does not change a score', () => {
    const plain = run('any');
    const withNames = run('any', known({ [third]: [100, 0] }));
    for (const c of withNames.candidates) {
      const same = plain.candidates.find((p) => p.given === c.given);
      if (same) expect(same.total).toBe(c.total);
    }
  });
});
