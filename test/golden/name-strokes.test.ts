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

describe('data/chars-strokes.json', () => {
  it('has for every entry the sum of radical and remaining strokes', () => {
    const sums = Object.entries(ARITHMETIC).map(([ch, [radical, rest]]) => [ch, radical + rest]);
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
