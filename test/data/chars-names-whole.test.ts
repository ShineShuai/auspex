// data/chars-names-whole.json: whole given names that people have (CHGAT dataset), as a table of byte codes.
import { describe, expect, it } from 'vitest';
import names from '../../data/chars-names.json';
import whole from '../../data/chars-names-whole.json';
import { parseWholeNames, type WholeNamesDoc } from '../../src/engine/name';

const doc = whole as unknown as WholeNamesDoc;
const table = parseWholeNames(doc);

describe('whole given names', () => {
  it('names its source, the terms the authors gave and the paper to cite', () => {
    const { source } = whole.meta;
    expect(source.name).toContain('CHGAT');
    expect(source.terms).toContain('no licence');
    expect(source.terms).toContain('citing the paper');
    expect(source.citation).toContain('Zihao Pan, Kai Peng, Shuai Ling, and Haipeng Zhang');
    expect(source.citation).toContain('AAAI');
    expect(source.citation).toContain('14436-14443');
    expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(source.sha256).toBe('f56ddc9444130daddcc07c17a48fd112f86dbdc14c4133ac51b51377a93c6815');
    // What the data is: not a census and not today's babies.
    expect(source.population).toContain('mostly adults');
    expect(source.population).toContain('Guangdong');
  });

  it('is built on the common characters of chars-names.json, in their order', () => {
    expect(doc.chars).toBe(names.c.slice(0, names.meta.common));
    expect(Array.from(doc.chars)).toHaveLength(500);
  });

  it('holds the names it says it holds, from 50 people up', () => {
    expect(table.size).toBe(whole.meta.names);
    expect(whole.meta.names).toBeGreaterThan(40000);
    expect(whole.meta.minPeople).toBe(50);
    expect(whole.meta.coverage).toBeGreaterThan(0.8);
  });

  it('knows the usual names and the sex they lean to', () => {
    const men = table.get('俊杰');
    const women = table.get('秀英');
    expect(men?.n).toBe(6400); // 94,000 people: the top size class
    expect(men).toEqual({ n: 6400, g: 100 }); // 99.6% men: the last of the 16 classes
    expect(women).toEqual({ n: 6400, g: -100 });
    expect(table.get('晓明')).toEqual({ n: 6400, g: 47 }); // a mixed name: about 73% men
    expect(table.get('志强')?.g).toBeGreaterThanOrEqual(90);
    expect(table.get('丽娟')?.g).toBeLessThanOrEqual(-90);
    // One more kind of fact the characters alone cannot give: the same two characters, the other order.
    const a = table.get('明志');
    const b = table.get('志明');
    expect(b?.n).toBeGreaterThan(a?.n ?? 0);
  });

  it('answers only for one- and two-character names of its characters', () => {
    expect(table.get('')).toBeUndefined();
    expect(table.get('王')).toBeUndefined(); // 王 is not a given name that 50 people have in these data
    expect(table.get('宇宇宇')).toBeUndefined();
    expect(table.get('宇龟')).toBeUndefined(); // 龟 is not among the common characters
    expect(Object.keys(doc.one).length).toBeGreaterThan(100);
    const [one] = Object.keys(doc.one);
    expect(table.get(one ?? '')).toBeDefined();
  });

  it('refuses a table that does not fit its characters', () => {
    expect(() => parseWholeNames({ ...doc, chars: doc.chars.slice(1) })).toThrow('does not fit');
  });
});
