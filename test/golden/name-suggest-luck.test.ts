import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import {
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  datasetStats,
  type ElementDoc,
  isJi,
  isXiong,
  type SuggestOptions,
  suggestAlternatives,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const wide = { nameCharsOnly: false, commonOnly: false, poolSize: 100_000 };

// The taboo module is off, so that only the filter can leave 凶 characters out.
const request = (options: Partial<SuggestOptions>) => ({
  surname: '王',
  chart: null,
  avoid: [],
  selection: { ...DEFAULT_NAME_SELECTION, enabled: ['element-fit', 'yinlv'] },
  options: { ...DEFAULT_SUGGEST, ...wide, ...options },
});

describe('吉凶 filter', () => {
  it('offers only 吉 characters with `ji`', () => {
    const pool = buildPool(table, request({ luck: 'ji' }));
    expect(pool.length).toBeGreaterThan(2000);
    expect(pool.every(isJi)).toBe(true);
  });

  it('leaves out 凶 characters with `notXiong`, also one the source calls 吉', () => {
    expect(buildPool(table, request({ luck: 'any' }))).toContain('愁');
    const pool = buildPool(table, request({ luck: 'notXiong' }));
    expect(pool.some(isXiong)).toBe(false);
    expect(pool.length).toBeGreaterThan(6000);
  });

  it('takes 凶 from the data as well as from the avoid-list', () => {
    expect(isXiong('病')).toBe(true);
    expect(isXiong('瀚')).toBe(true); // not on the avoid-list
  });

  it('applies to replacing one character of a name', () => {
    const query = { given: '沐宸', index: 1, skip: [], count: 10_000 };
    const r = suggestAlternatives(table, request({ luck: 'ji' }), query);
    expect(r.candidates.length).toBeGreaterThan(1000);
    expect(r.candidates.every((c) => isJi(c.ch))).toBe(true);
  });

  it('counts the chosen set of candidates', () => {
    const names = datasetStats(table, DEFAULT_SUGGEST);
    const all = datasetStats(table, wide);
    expect(names.total).toBe(500);
    expect(all.total).toBe(8105);
    expect(all.xiong).toBeGreaterThan(1000);
    expect(all.ji + all.xiong + all.unrated).toBeLessThanOrEqual(all.total);
  });
});
