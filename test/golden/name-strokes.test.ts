// Stroke corrections and variant folding.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import core from '../../data/chars-elements.json';
import fixes from '../../data/chars-strokes.json';
import {
  buildNameContext,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  suggestNames,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [core as ElementDoc]);

// Each correction as the Kangxi dictionary files it: radical in full form + remaining strokes.
const ARITHMETIC: Record<string, [number, number]> = {
  剩: [2, 10], // 刀
  哌: [3, 6], // 口
  唿: [3, 8],
  嚯: [3, 16],
  垧: [3, 6], // 土
  孵: [3, 11], // 子
  嵴: [3, 10], // 山
  憷: [4, 13], // 心
  曹: [4, 7], // 曰
  服: [4, 4], // 月
  柿: [4, 5], // 木
  母: [4, 1], // 毋
  畲: [5, 7], // 田
  癯: [5, 18], // 疒
  肭: [6, 4], // 肉
  藁: [6, 14], // 艸
  觜: [7, 6], // 角
  采: [7, 1], // 釆
  黻: [12, 5], // 黹
  萬: [6, 9], // 艸 (Unicode files it under 禸)
  谱: [7, 12], // 言, counted as 譜
  鹰: [11, 13], // 鳥, counted as 鷹
};

// The rare characters under 立 (a radical of five strokes): remaining strokes. 竞 counts as its traditional form 競.
const UNDER_LI: Record<string, number> = {
  竌: 2,
  竍: 2,
  竎: 3,
  竏: 3,
  竐: 4,
  竑: 4,
  竒: 4,
  竓: 4,
  竔: 4,
  竗: 4,
  竘: 5,
  竚: 5,
  竛: 5,
  竜: 5,
  竝: 5,
  竞: 15,
  竡: 6,
  竢: 7,
  竤: 7,
  竧: 7,
  竨: 8,
  竩: 8,
  竪: 8,
  竫: 8,
  竬: 9,
  竮: 11,
  竰: 9,
  竱: 11,
  竲: 12,
  竳: 12,
  竴: 12,
  竵: 13,
  競: 15,
  竷: 15,
  竸: 17,
};

// Patch 15: counted by the order of the dictionary itself and kRSKangXi, as [radical, remaining strokes].
// 绁 counts as 紲 and 鳌 as 鰲.
const BY_BOOK: Record<string, [number, number]> = {
  勐: [2, 8], // 力
  咴: [3, 6], // 口
  埝: [3, 8], // 土
  幞: [3, 12], // 巾
  捻: [4, 8], // 手 (the table had 16, the count of 撚)
  桊: [4, 6], // 木
  沓: [4, 4], // 水 + 曰 (the table had 17)
  狍: [4, 5], // 犬
  珉: [5, 5], // 玉 + 民
  肷: [6, 4], // 肉
  苘: [6, 5], // 艸
  绁: [6, 5], // 紲: 糸
  鳌: [11, 11], // 鰲: 魚
};

// Patch 17, from the owner's zdic run (data/chars-strokes-zdic.json): [radical, remaining strokes].
// 厩 漤 疴 碱 count as their traditional forms 廄 灠 痾 鹼; the others as written.
const BY_ZDIC: Record<string, [number, number]> = {
  咔: [3, 5], // 口 + 卡
  厩: [3, 11], // 廄: 广
  漤: [4, 21], // 灠: 水
  疴: [5, 8], // 痾: 疒
  碱: [11, 13], // 鹼: 鹵
  檐: [4, 13], // 木 + 詹 (the table had 19, the count of 簷)
  莜: [6, 7], // 艸 + 攸 (the table had 17)
  郄: [7, 6], // 邑
};

describe('data/chars-strokes.json', () => {
  it('has for every entry the sum of radical and remaining strokes', () => {
    const sums = [
      ...Object.entries(ARITHMETIC).map(([ch, [radical, rest]]) => [ch, radical + rest]),
      ...Object.entries(UNDER_LI).map(([ch, rest]) => [ch, 5 + rest]),
      ...Object.entries(BY_BOOK).map(([ch, [radical, rest]]) => [ch, radical + rest]),
      ...Object.entries(BY_ZDIC).map(([ch, [radical, rest]]) => [ch, radical + rest]),
    ];
    expect(fixes.kangxi).toEqual(Object.fromEntries(sums));
  });

  it.each([
    ['母', 5],
    ['剩', 12],
    ['曹', 11],
    ['萬', 15],
    ['熙', 13], // 𦣞 has six strokes in the Kangxi dictionary: not "corrected" to 14
    ['姬', 9],
    ['颐', 15],
  ])('counts %s as %d Kangxi strokes', (ch, strokes) => {
    expect(table.get(ch)?.kangxi).toBe(strokes);
  });

  it('gives the stroke school the element of the corrected count', () => {
    expect(table.school('母', 'strokesKangxi')).toEqual([2]); // 5: earth
    expect(table.school('曹', 'strokesKangxi')).toEqual([0]); // 11: wood
  });
});

describe('compatibility ideographs', () => {
  const folded = '\uF914'; // 樂 as some input methods and old encodings give it

  it('are read as the character they stand for', () => {
    expect(table.get(folded)).toBeNull();
    const built = buildNameContext({ surname: '王', given: folded }, table, null, [folded]);
    if (!built.ok) throw new Error(built.issue);
    expect(built.ctx.chars[1]?.ch).toBe('樂');
    expect(built.ctx.chars[1]?.record).not.toBeNull();
    expect(built.ctx.avoid).toEqual(['樂']);
  });

  it('work as a surname in suggestions too', () => {
    const request = {
      chart: null,
      avoid: [],
      selection: DEFAULT_NAME_SELECTION,
      options: DEFAULT_SUGGEST,
    };
    const typed = suggestNames(table, { ...request, surname: '\uF9E1' }); // 李
    expect(typed.candidates).toEqual(
      suggestNames(table, { ...request, surname: '李' }).candidates,
    );
    expect(typed.candidates.length).toBeGreaterThan(0);
  });
});
