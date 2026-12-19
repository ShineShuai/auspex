// data/chars-names.json: the characters that given names use (ChineseNames 2025.8), by use and by sex.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import names from '../../data/chars-names.json';

const table = new Set(Array.from(chars.c));

describe('given-name characters', () => {
  it('names its source, its licence and the citation it asks for', () => {
    const { source } = names.meta;
    expect(source).toMatchObject({ name: 'ChineseNames', version: '2025.8' });
    expect(source.license).toContain('CC BY-NC-SA');
    expect(source.license).toContain('non-commercial');
    expect(source.citation).toContain('doi.org/10.32614/CRAN.package.ChineseNames');
    expect(source.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(source.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('has one use count and one sex share per character, most used first', () => {
    const list = Array.from(names.c);
    expect(list).toHaveLength(names.meta.characters);
    expect(names.n).toHaveLength(list.length);
    expect(names.g).toHaveLength(list.length);
    expect(new Set(list).size).toBe(list.length);
    for (let i = 1; i < names.n.length; i++) {
      expect(names.n[i - 1] ?? 0, `rank ${i}`).toBeGreaterThanOrEqual(names.n[i] ?? 0);
    }
    for (const g of names.g) {
      expect(Number.isInteger(g)).toBe(true);
      expect(Math.abs(g)).toBeLessThanOrEqual(100);
    }
  });

  it('keeps only characters that the character table knows', () => {
    expect(Array.from(names.c).filter((ch) => !table.has(ch))).toEqual([]);
  });

  it('covers nearly all uses, with the "common" ones first', () => {
    expect(names.meta.coverage).toBeGreaterThan(0.98);
    expect(names.meta.common).toBeLessThan(names.meta.characters);
    expect(names.meta.commonCoverage).toBeGreaterThan(0.9);
  });

  it('knows the fashion of the latest cohort and the usual sex of a character', () => {
    const at = (ch: string): number => Array.from(names.c).indexOf(ch);
    const g = (ch: string): number => names.g[at(ch)] ?? 0;
    // The most used characters of people born 2000 to 2008 (not of 1930 to 1959: 英 and 秀 were first then).
    for (const ch of '宇文佳杰子欣浩') expect(at(ch), ch).toBeLessThan(20);
    expect(at('英')).toBeGreaterThan(40);
    for (const ch of '伟勇刚强军浩') expect(g(ch), ch).toBeGreaterThanOrEqual(60);
    for (const ch of '丽芳娟婷雪') expect(g(ch), ch).toBeLessThanOrEqual(-60);
    expect(Math.abs(g('子'))).toBeLessThan(60); // used by both
  });

  it('records the pinned file it was built from (the generator refuses any other hash)', () => {
    expect(names.meta.source.sha256).toBe(
      'd85e2cd23cd1dffaa4b64fe22c2220fe31ceec4daaa70d66ce4d5e99c32ee58e',
    );
  });
});
