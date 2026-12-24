// `npm run verify:data` runs this folder. Independent oracles only: Kangxi stroke counts worked out
// by hand from the counting rule, known pronunciations, and structural invariants.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import strokeFixes from '../../data/chars-strokes.json';
import review from '../../data/chars-strokes-review.json';
import taboo from '../../data/chars-taboo.json';
import numerology from '../../data/numerology81.json';
import crosscheck from '../../data/numerology81-crosscheck.json';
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

  it('keeps both readings of 兴', () => {
    expect(table.get('兴')?.readings).toEqual(['xīng', 'xìng']);
  });

  // Each of these was wrong before, or is where a neighbouring source would get it wrong.
  it.each([
    ['子', 'zǐ'],
    ['甲', 'jiǎ'],
    ['颖', 'yǐng'],
    ['爽', 'shuǎng'],
    ['娘', 'niáng'],
    ['了', 'liǎo'],
    ['珩', 'héng'],
    ['茸', 'róng'],
    ['颇', 'pō'],
    ['似', 'sì'], // shì only in 似的 (ruled in patch 14; the 8105 list had shì)
    ['佛', 'fó'], // fú only in 仿佛
    ['碡', 'zhóu'], // the 8105 list says dú
    ['嵴', 'jí'],
    ['兴', 'xīng'],
    ['拓', 'tuò'],
  ])('reads %s as %s', (ch, reading) => {
    expect(table.get(ch)?.pinyin).toBe(reading);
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

describe('chars.json: Kangxi strokes confirmed by a second, Unihan-derived count', () => {
  // The generator derives a count from Unihan alone (radical strokes in the full form + residual strokes,
  // through a simplified character's traditional variants) and records how many Kangxi counts it confirms.
  // What it does not confirm is looked up in the dictionary's own radical and residual strokes
  // (data/chars-strokes-review.json, tools/gen_chars_strokes_review.py); the rest stays unconfirmed.
  const meta = doc.meta as {
    strokeCrossCheck: {
      compared: number;
      exact: number;
      viaTraditional: number;
      reviewed: number;
      unconfirmed: number;
    };
    strokesReviewed: {
      dictionary: string;
      traditional: string;
      book: string;
      zdic: string;
      kept: string;
      variant: string;
    };
    strokesNotCrossChecked: string;
    strokesUnconfirmed: string;
  };
  const unconfirmed = Array.from(meta.strokesUnconfirmed);
  const reviewed = Object.values(meta.strokesReviewed).flatMap((list) => Array.from(list));

  it('confirms at least 99% of the characters', () => {
    const c = meta.strokeCrossCheck;
    expect(c.compared).toBeGreaterThan(20_000);
    expect(c.exact + c.viaTraditional + c.reviewed + c.unconfirmed).toBe(c.compared);
    expect((c.exact + c.viaTraditional) / c.compared).toBeGreaterThan(0.99);
  });

  it('lists the unconfirmed characters for review (a dictionary difference, an estimator miss or a source error)', () => {
    expect(unconfirmed).toHaveLength(meta.strokeCrossCheck.unconfirmed);
    expect(new Set(unconfirmed).size).toBe(unconfirmed.length);
    for (const ch of unconfirmed) expect(table.get(ch), ch).not.toBeNull();
    expect(unconfirmed.length).toBeLessThan(5);
  });

  it('the reviewed characters are counted once, apart from the unconfirmed ones, and the record has the table counts', () => {
    expect(reviewed).toHaveLength(meta.strokeCrossCheck.reviewed);
    expect(new Set([...reviewed, ...unconfirmed]).size).toBe(reviewed.length + unconfirmed.length);
    for (const kind of ['dictionary', 'traditional', 'book', 'zdic', 'variant'] as const) {
      const entries = Object.entries(review[kind]) as [string, number | [string, number]][];
      expect(entries.map(([ch]) => ch).join(''), kind).toBe(meta.strokesReviewed[kind]);
      for (const [ch, entry] of entries) {
        expect(table.get(ch)?.kangxi, ch).toBe(Array.isArray(entry) ? entry[1] : entry);
      }
    }
  });

  it('confirms every character whose Kangxi count was worked out by hand above', () => {
    const golden = '河江海沐涵浩清洋泳宸宇辰林森明然欣怡慧琪婷雅英芳莉菲振轩国伟杰辉静龙泽';
    expect(Array.from(golden).filter((ch) => unconfirmed.includes(ch))).toEqual([]);
  });

  it('counts the radical 禸 (114) with its five strokes and 立 (117) with five: 站 童 端 and the rare ones agree', () => {
    const counts = (list: string) => Array.from(list).map((ch) => table.get(ch)?.kangxi);
    expect(counts('禸禹禺禼禽')).toEqual([5, 9, 9, 12, 13]);
    expect(counts('立站童端竌竝競竸')).toEqual([5, 10, 12, 14, 7, 10, 20, 22]);
    // 竞 counts as its traditional form 競; 竖 as 豎.
    expect(counts('竞竖')).toEqual([20, 15]);
    expect(Array.from('禸禹禺禼禽竌竝競竸竞').filter((ch) => unconfirmed.includes(ch))).toEqual(
      [],
    );
  });

  it("counts by the order of the dictionary where it decides: 暑 13, 姬 9, 廊 13 (not kRSKangXi's 12, 10, 12), 珉 10, 捻 12", () => {
    const counts = (list: string) => Array.from(list).map((ch) => table.get(ch)?.kangxi);
    expect(counts('暑姬廊妍珉捻沓绁鳌')).toEqual([13, 9, 13, 7, 10, 12, 8, 11, 22]);
    expect(Array.from('暑姬廊妍').filter((ch) => unconfirmed.includes(ch))).toEqual([]);
    for (const ch of '暑姬廊妍') expect(meta.strokesReviewed.book, ch).toContain(ch);
    expect(
      Array.from('珉捻沓绁鳌勐咴埝幞桊狍肷苘').filter((ch) => unconfirmed.includes(ch)),
    ).toEqual([]);
  });

  it('lists what the check cannot confirm: the reviewed and the unconfirmed, once each', () => {
    const open = Array.from(meta.strokesNotCrossChecked);
    expect(new Set(open).size).toBe(open.length);
    expect([...open].sort()).toEqual([...reviewed, ...unconfirmed].sort());
  });

  it("counts by zdic's Kangxi stroke counts (patch 17): own entry, or the traditional form for 厩 漤 疴 碱", () => {
    const counts = (list: string) => Array.from(list).map((ch) => table.get(ch)?.kangxi);
    expect(counts('咔厩漤疴碱檐莜郄')).toEqual([8, 14, 25, 13, 24, 17, 13, 13]);
    // zdic prints these as the table has them: the dictionary's own count where Unihan said otherwise
    expect(counts('响夔导朊樨珏礴笄笾糨羲荆览赜暨熙蟒颐')).toEqual([
      22, 23, 16, 7, 16, 9, 22, 10, 24, 18, 17, 14, 22, 17, 16, 13, 18, 15,
    ]);
    for (const ch of '响夔导朊樨珏礴笄笾糨羲荆览赜暨熙蟒颐') {
      expect(meta.strokesReviewed.zdic, ch).toContain(ch);
    }
    expect(unconfirmed).toEqual([]);
  });

  it("keeps 芈 at 6 by a ruling with its reason (zdic has no entry; Unihan's 7 is the lone dissent)", () => {
    expect(table.get('芈')?.kangxi).toBe(6);
    expect(meta.strokesReviewed.kept).toBe('芈');
    expect(Object.keys(strokeFixes.kept)).toEqual(['芈']);
    expect(strokeFixes.kept.芈?.count).toBe(6);
    expect(strokeFixes.kept.芈?.why).toContain('kangxizidian.org');
  });

  it('under 立 only the simplified forms and two characters with a longer Kangxi glyph differ from the modern count', () => {
    // 竖 and 竞 count as 豎 and 競; 竫 has 爭 (8 strokes, modern 争 has 6) and 竮 has 屛 (11, modern 屏 has 9).
    const odd = list.filter((_, i) => doc.r[i] === 117 && doc.k[i] !== doc.m[i]);
    expect(odd.join('')).toBe('竖竞竫竮');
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

describe('chars.json: GB 2312 common-character lists (the suggest pool)', () => {
  // Independent oracle: the platform's own GB 2312 decoder. Level 1 = rows 16-55 (lead bytes B0-D7),
  // level 2 = rows 56-87 (D8-F7). The standard has 3755 + 3008 hanzi.
  const decoder = new TextDecoder('gb2312');
  const standard: { 1: string[]; 2: string[] } = { 1: [], 2: [] };
  for (let hi = 0xb0; hi <= 0xf7; hi++) {
    for (let lo = 0xa1; lo <= 0xfe; lo++) {
      const c = decoder.decode(new Uint8Array([hi, lo]));
      if (/^\p{Script=Han}$/u.test(c)) standard[hi <= 0xd7 ? 1 : 2].push(c);
    }
  }
  const have = (level: 1 | 2) => Array.from(level === 1 ? (doc.g1 ?? '') : (doc.g2 ?? ''));
  // In the standard but missing from the source table (a gap of the Kangxi-derived source).
  const MISSING = { 1: ['酚'], 2: ['嗯', '肀', '鲼'] };

  it('the standard has 3755 + 3008 hanzi', () => {
    expect(standard[1]).toHaveLength(3755);
    expect(standard[2]).toHaveLength(3008);
  });
  it('the table lists each level exactly, except four characters its source lacks', () => {
    for (const level of [1, 2] as const) {
      expect(have(level)).toEqual(standard[level].filter((c) => !MISSING[level].includes(c)));
      for (const c of MISSING[level]) expect(table.get(c), c).toBeNull();
    }
    expect(doc.meta.commonLevels).toEqual({ g1: 3754, g2: 3005 });
  });
  it('answers commonLevel and common()', () => {
    expect([table.commonLevel('清'), table.commonLevel('宸'), table.commonLevel('龘')]).toEqual([
      1, 2, 0,
    ]);
    expect(table.common(1)).toHaveLength(3754);
    expect(table.common(2)).toHaveLength(3005);
    expect(table.common(1).every((c) => table.get(c) !== null)).toBe(true);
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

const classOf = (grade: string): string =>
  grade === '大吉' || grade === '吉' ? 'G' : grade === '半吉' ? 'H' : 'B';
const mine = numerology.shuli.map(classOf);
const elements = Array.from('木火土金水');
const combos = elements.flatMap((a) => elements.flatMap((b) => elements.map((c) => a + b + c)));
const myCombos = combos.map((k) =>
  classOf((numerology.sancai as Record<string, string>)[k] ?? ''),
);

/** Positions where one table says good and the other bad. */
const flips = (a: readonly string[], b: string): number[] =>
  a.flatMap((x, i) => (`${x}${b[i]}` === 'GB' || `${x}${b[i]}` === 'BG' ? [i] : []));

describe('numerology grades against published tables', () => {
  it('81 numbers: no flip, and six differ from both tables by one step', () => {
    const { xingming, epochtimes } = crosscheck.shuli;
    expect([xingming.length, epochtimes.length]).toEqual([81, 81]);
    expect([...flips(mine, xingming), ...flips(mine, epochtimes)]).toEqual([]);
    const alone = mine.flatMap((g, i) =>
      g !== xingming[i] && g !== epochtimes[i] ? [i + 1] : [],
    );
    expect(alone).toEqual([26, 38, 42, 49, 58, 73]);
  });

  it('三才: the same classes as one table, while the other turns 21 around', () => {
    expect(myCombos.join('')).toBe(crosscheck.sancai.newton);
    expect(flips(myCombos, crosscheck.sancai.xingming)).toHaveLength(21);
  });
});
