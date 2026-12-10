// `npm run verify:data` runs this folder. Independent oracles only: Kangxi stroke counts worked out
// by hand from the counting rule, known pronunciations, and structural invariants.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import taboo from '../../data/chars-taboo.json';
import numerology from '../../data/numerology81.json';
import { type CharDoc, createCharTable } from '../../src/engine/name';

const doc = chars as unknown as CharDoc & { meta: Record<string, unknown> };
const table = createCharTable(doc);
const list = Array.from(doc.c);

describe('chars.json: structure', () => {
  it('has aligned columns and covers the main CJK block (at least 15000 characters)', () => {
    expect(list.length).toBeGreaterThanOrEqual(15_000);
    expect(doc.meta.count).toBe(list.length);
    for (const col of [doc.k, doc.m, doc.r, doc.p, doc.er, doc.et])
      expect(col).toHaveLength(list.length);
  });

  it('lists each character once, in code point order', () => {
    expect(new Set(list).size).toBe(list.length);
    const cps = list.map((c) => c.codePointAt(0) ?? 0);
    expect(cps).toEqual([...cps].sort((a, b) => a - b));
  });

  it('has valid values everywhere', () => {
    for (const [i, ch] of list.entries()) {
      const k = doc.k[i] ?? 0;
      expect(k, ch).toBeGreaterThanOrEqual(1);
      expect(k, ch).toBeLessThanOrEqual(64);
      expect(doc.r[i] ?? -1, ch).toBeGreaterThanOrEqual(0);
      expect(doc.r[i] ?? 999, ch).toBeLessThanOrEqual(214);
      expect(doc.er[i] ?? 9, ch).toBeGreaterThanOrEqual(-1);
      expect(doc.er[i] ?? 9, ch).toBeLessThanOrEqual(4);
      expect(doc.et[i] ?? 9, ch).toBeGreaterThanOrEqual(-1);
      expect(doc.et[i] ?? 9, ch).toBeLessThanOrEqual(4);
      expect(doc.p[i], ch).toMatch(/^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüńňǹḿ]+( |,|$)/);
    }
  });

  it('keeps the Kangxi count at or above the modern count for 99% of characters (guards shifted columns)', () => {
    const below = list.filter((_, i) => (doc.k[i] ?? 0) < (doc.m[i] ?? 0)).length;
    expect(below / list.length).toBeLessThan(0.01);
  });

  it('agrees with Unihan on the primary reading for at least 90% of characters (generator cross-check; rare characters have several readings)', () => {
    const c = doc.meta.pinyinCrossCheck as { compared: number; agree: number };
    expect(c.compared).toBeGreaterThan(20_000);
    expect(c.agree / c.compared).toBeGreaterThan(0.9);
  });
});

describe('chars.json: Kangxi strokes (counting the radical in its full form: 氵=水 4, 艹=艸 6, 忄=心 4, 王=玉 5)', () => {
  // Each count is worked out from the parts, using the traditional form where the character was simplified.
  const GOLDEN: Record<string, number> = {
    河: 9, // 水4 + 可5
    江: 7, // 水4 + 工3
    海: 11, // 水4 + 每7
    沐: 8, // 水4 + 木4
    涵: 12, // 水4 + 函8
    浩: 11, // 水4 + 告7
    清: 12, // 水4 + 青8
    洋: 10, // 水4 + 羊6
    泳: 9, // 水4 + 永5
    宸: 10, // 宀3 + 辰7
    宇: 6,
    辰: 7,
    林: 8,
    森: 12,
    明: 8,
    然: 12, // 犬4 + 月4 + 火4
    欣: 8, // 斤4 + 欠4
    怡: 9, // 心4 + 台5
    慧: 15, // 彗11 + 心4
    琪: 13, // 玉5 + 其8
    婷: 12, // 女3 + 亭9
    雅: 12, // 牙4 + 隹8
    英: 11, // 艸6 + 央5
    芳: 10, // 艸6 + 方4
    莉: 13, // 艸6 + 利7
    菲: 14, // 艸6 + 非8
    振: 11, // 手4 + 辰7
    轩: 10, // 軒: 車7 + 干3
    国: 11, // 國: 囗3 + 或8
    伟: 11, // 偉: 人2 + 韋9
    杰: 12, // 傑: 人2 + 桀10
    辉: 15, // 輝: 光6 + 軍9
    静: 16, // 靜: 青8 + 爭8
    龙: 16, // 龍
    泽: 17, // 澤: 水4 + 睪13
  };
  it.each(Object.entries(GOLDEN))('%s = %i', (ch, strokes) => {
    expect(table.get(ch)?.kangxi).toBe(strokes);
  });
});

describe('chars.json: pronunciation and elements', () => {
  it.each([
    ['河', 'hé'], ['宸', 'chén'], ['沐', 'mù'], ['轩', 'xuān'], ['涵', 'hán'], ['然', 'rán'], ['林', 'lín'],
    ['森', 'sēn'], ['明', 'míng'], ['宇', 'yǔ'], ['欣', 'xīn'], ['怡', 'yí'], ['琪', 'qí'], ['婷', 'tíng'],
    ['雅', 'yǎ'], ['浩', 'hào'], ['英', 'yīng'], ['伟', 'wěi'], ['杰', 'jié'], ['静', 'jìng'],
  ])('%s reads %s', (ch, py) => {
    expect(table.get(ch)?.pinyin.split(/[ ,]/)[0]).toBe(py);
  }); // biome-ignore format: compact table

  it('the radical rule gives the element of 木 火 土 金 水 radicals (氵 灬 钅 share their full form)', () => {
    const expected: Record<string, number> = {
      河: 4,
      沐: 4,
      林: 0,
      森: 0,
      炎: 1,
      然: 1,
      坤: 2,
      城: 2,
      铜: 3,
      钢: 3,
    };
    for (const [ch, e] of Object.entries(expected))
      expect(table.element(ch, 'radical').element, ch).toBe(e);
  });

  it('only five radicals carry the radical rule; the rest fall back to the table', () => {
    const withRule = list.filter((_, i) => (doc.er[i] ?? -1) >= 0).length;
    expect(withRule).toBeGreaterThan(1000);
    expect(withRule).toBeLessThan(list.length / 2);
    expect(table.element('宸', 'radical').element).toBeNull(); // 宀 is not an element radical
    expect(table.element('宸', 'auto').source).toBe('table');
  });

  it('the radical rule and the third-party table agree for at least 90% of characters that have both', () => {
    let both = 0;
    let agree = 0;
    for (const [i] of list.entries()) {
      const er = doc.er[i] ?? -1;
      const et = doc.et[i] ?? -1;
      if (er >= 0 && et >= 0) {
        both++;
        if (er === et) agree++;
      }
    }
    expect(both).toBeGreaterThan(1000);
    expect(agree / both).toBeGreaterThan(0.9);
  });
});

describe('numerology81.json and chars-taboo.json', () => {
  it('has 81 grades from the five tiers and a grade for each of the 125 三才 triples', () => {
    expect(numerology.meta.reviewed).toBe(false);
    expect(numerology.shuli).toHaveLength(81);
    for (const g of [...numerology.shuli, ...Object.values(numerology.sancai)]) {
      expect(numerology.meta.levels).toContain(g);
    }
    const keys = Object.keys(numerology.sancai);
    expect(keys).toHaveLength(125);
    expect(keys.every((k) => /^[木火土金水]{3}$/.test(k))).toBe(true);
    expect(numerology.unverified.every((n) => n >= 1 && n <= 81)).toBe(true);
  });

  it('the avoid-list characters are all in the character table, each with a category', () => {
    const entries = Object.entries(taboo.chars);
    expect(entries.length).toBe(taboo.meta.count);
    for (const [ch, category] of entries) {
      expect(table.get(ch), ch).not.toBeNull();
      expect(category).toMatch(/^[a-z]+$/);
    }
  });
});
