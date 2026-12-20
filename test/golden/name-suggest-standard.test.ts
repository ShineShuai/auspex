import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import names from '../../data/chars-names.json';
import standard from '../../data/chars-standard.json';
import {
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  type SuggestOptions,
  suggestAlternatives,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const std = new Set(Array.from(standard.c));
const list = Array.from(names.c);
const common = new Set(list.slice(0, names.meta.common));
const g1 = new Set(Array.from(chars.g1));
const g2 = new Set(Array.from(chars.g2));

const pool = (options: Partial<SuggestOptions>) =>
  buildPool(table, {
    surname: '王',
    chart: null,
    avoid: [],
    selection: DEFAULT_NAME_SELECTION,
    options: { ...DEFAULT_SUGGEST, poolSize: 100_000, ...options },
  });

describe('the candidates come from the 8,105 standard characters', () => {
  it('by default they are the 500 characters that names use most, among them those outside GB 2312 level 1', () => {
    const got = new Set(pool({}));
    const level1Only = Array.from(common).filter((c) => g1.has(c));
    expect(got.size).toBeGreaterThanOrEqual(common.size - 5); // the surname and the avoid-list leave a few out
    for (const ch of '梓睿昊琪怡') {
      expect(common.has(ch), ch).toBe(true);
      expect(g1.has(ch), ch).toBe(false); // the old pool left these popular characters out
      expect(got.has(ch), ch).toBe(true);
    }
    expect(got.size).toBeGreaterThan(level1Only.length);
    expect([...got].every((c) => common.has(c) && std.has(c))).toBe(true);
  });

  it('with any character, the commonest are GB 2312 level 1 and the characters names use', () => {
    const got = pool({ nameCharsOnly: false });
    expect(got.every((c) => std.has(c) && (g1.has(c) || list.includes(c)))).toBe(true);
    expect(got.length).toBeGreaterThan(3500);
    const levelTwoOnly = Array.from(std).find((c) => g2.has(c) && !list.includes(c));
    expect(levelTwoOnly && got.includes(levelTwoOnly)).toBe(false);
  });

  it('with any character and the wider list: every standard character that the table can score', () => {
    const got = pool({ nameCharsOnly: false, commonOnly: false });
    expect(got.every((c) => std.has(c))).toBe(true);
    expect(got.length).toBeGreaterThan(7000);
    expect(got.length).toBeLessThanOrEqual(8105);
    const outsideGb = Array.from(std).filter((c) => !g1.has(c) && !g2.has(c) && table.get(c));
    expect(outsideGb.length).toBeGreaterThan(1000);
    expect(outsideGb.some((c) => got.includes(c))).toBe(true); // the characters GB 2312 has not
    expect(got.some((c) => g2.has(c))).toBe(true);
    // a GB 2312 character that is not in the standard list is never offered
    const gbOnly = Array.from(g1)
      .concat(Array.from(g2))
      .find((c) => !std.has(c) && table.get(c));
    expect(gbOnly).toBeDefined();
    expect(got.includes(gbOnly ?? '')).toBe(false);
  });

  it('the other characters for one character of a name come from the same candidates', () => {
    const req = {
      surname: '王',
      chart: null,
      avoid: [],
      selection: DEFAULT_NAME_SELECTION,
      options: { ...DEFAULT_SUGGEST, nameCharsOnly: false, commonOnly: false },
    };
    const r = suggestAlternatives(table, req, {
      given: '沐宸',
      index: 1,
      skip: [],
      count: 10_000,
    });
    expect(r.candidates.length).toBeGreaterThan(5000);
    expect(r.candidates.every((c) => std.has(c.ch))).toBe(true);
  });
});
