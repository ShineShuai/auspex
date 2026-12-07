import { describe, expect, it } from 'vitest';
import { BRANCH_ELEMENT, stemElement } from '../../src/engine/ganzhi';
import { HIDDEN_STEMS, TEN_GODS, tenGodIndex } from '../../src/engine/stems';

const gods = (dm: number) =>
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => TEN_GODS[tenGodIndex(dm, s)]);

describe('ten gods', () => {
  it('甲 day master sees 甲乙丙丁戊己庚辛壬癸 as the textbook sequence', () => {
    expect(gods(0)).toEqual([
      '比肩',
      '劫财',
      '食神',
      '伤官',
      '偏财',
      '正财',
      '七杀',
      '正官',
      '偏印',
      '正印',
    ]);
  });

  it('乙 day master', () => {
    expect(gods(1)).toEqual([
      '劫财',
      '比肩',
      '伤官',
      '食神',
      '正财',
      '偏财',
      '正官',
      '七杀',
      '正印',
      '偏印',
    ]);
  });

  it('壬 day master: 丙 is 偏财, 丁 is 正财, 戊 is 七杀', () => {
    expect(TEN_GODS[tenGodIndex(8, 2)]).toBe('偏财');
    expect(TEN_GODS[tenGodIndex(8, 3)]).toBe('正财');
    expect(TEN_GODS[tenGodIndex(8, 4)]).toBe('七杀');
  });
});

describe('hidden stems', () => {
  it('has one entry per branch and the main qi matches the branch element', () => {
    expect(HIDDEN_STEMS).toHaveLength(12);
    HIDDEN_STEMS.forEach((stems, branch) => {
      expect(stemElement(stems[0] ?? 0), `branch ${branch}`).toBe(BRANCH_ELEMENT[branch]);
    });
  });

  it('子 has only 癸 and 寅 has 甲丙戊', () => {
    expect(HIDDEN_STEMS[0]).toEqual([9]);
    expect(HIDDEN_STEMS[2]).toEqual([0, 2, 4]);
  });
});
