// The 8,105 characters of the 《通用规范汉字表》 (2013) that the name suggestions draw their candidates from.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import names from '../../data/chars-names.json';
import standard from '../../data/chars-standard.json';

const list = Array.from(standard.c);
const set = new Set(list);

describe('chars-standard.json', () => {
  it('is what tools/gen_chars_standard.mjs gives from the committed source', async () => {
    const run = 'node:child_process';
    const { execFileSync } = (await import(run)) as {
      execFileSync: (cmd: string, args: string[], opts: { cwd: string }) => unknown;
    };
    const root = new URL('../../', import.meta.url).pathname;
    expect(() =>
      execFileSync('node', ['tools/gen_chars_standard.mjs', '--check'], { cwd: root }),
    ).not.toThrow();
  });

  it('has 8,105 distinct Han characters in code point order (the size the standard has)', () => {
    expect(list).toHaveLength(8105);
    expect(standard.meta.count).toBe(8105);
    expect(set.size).toBe(8105);
    expect(list.every((c) => /^\p{Script=Han}$/u.test(c))).toBe(true);
    const cps = list.map((c) => c.codePointAt(0) ?? 0);
    expect(cps).toEqual([...cps].sort((a, b) => a - b));
  });

  it('holds simplified characters in common use, not their traditional forms', () => {
    for (const ch of '一的是龙万学国爱梓睿昊') expect(set.has(ch), ch).toBe(true);
    for (const ch of '龍萬學國愛') expect(set.has(ch), ch).toBe(false);
    expect(set.has('a')).toBe(false);
  });

  it('holds every one of the 500 characters that given names use most, and nearly all of GB 2312 level 1', () => {
    const common = Array.from(names.c).slice(0, names.meta.common);
    expect(common.filter((c) => !set.has(c))).toEqual([]);
    const level1 = Array.from(chars.g1);
    const missing = level1.filter((c) => !set.has(c));
    expect(missing.length).toBeLessThanOrEqual(5); // 3,751 of the 3,754 in the table
  });
});
