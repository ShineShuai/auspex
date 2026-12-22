// data/chars-luck.json: the standard characters with a 吉 or 凶 meaning, merged from three sources.
import { describe, expect, it } from 'vitest';
import luck from '../../data/chars-luck.json';
import lists from '../../data/chars-luck-kangxizidian.txt?raw';
import standard from '../../data/chars-standard.json';

const std = new Set(standard.c);

describe('吉凶 characters', () => {
  it('names its sources, each pinned by hash', () => {
    const { sources } = luck.meta;
    expect(sources.map((s) => s.name)).toEqual([
      'characters.json',
      'kangxizidian.cn',
      'babyname/fate',
    ]);
    for (const s of sources) expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('lists standard characters once, each 吉, 凶 or without data', () => {
    const all = Array.from(luck.ji + luck.xiong + luck.unrated);
    expect(new Set(all).size).toBe(all.length);
    expect(all.filter((ch) => !std.has(ch))).toEqual([]);
  });

  it('has every standard character of the kangxizidian.cn lists as 吉', () => {
    const ji = new Set(luck.ji);
    const listed = Array.from(lists.replace(/^#.*$|\s/gm, '')).filter((ch) => std.has(ch));
    expect(listed.length).toBeGreaterThan(400);
    expect(listed.filter((ch) => !ji.has(ch))).toEqual([]);
  });

  it('fills characters of many strokes that the first source lacks', () => {
    for (const ch of '慧鑫瑶燕毅馨霖耀') expect(luck.ji, ch).toContain(ch);
  });
});
