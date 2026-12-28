import { describe, expect, it } from 'vitest';
import { pillarFromIndex } from '../../src/engine/ganzhi';
import { DEFAULT_SELECTION, evaluate, type FuyiValue } from '../../src/engine/modules';
import { rankUseful } from '../../src/engine/usefulRank';

describe('order of use of the 扶抑 elements', () => {
  it('puts first what answers the heaviest group (甲 day; weights 木火土金水)', () => {
    const first = (lean: 'weak' | 'strong', weighted: number[]) =>
      rankUseful(0, lean, weighted).order[0]?.group;
    expect(first('weak', [1, 0, 0, 3, 0])).toBe('resource'); // 官杀 → 印
    expect(first('weak', [1, 0, 3, 0, 0])).toBe('peer'); // 财 → 比劫
    expect(first('strong', [3, 0, 0, 0, 2.5])).toBe('wealth'); // 印, the day's own 1 aside
  });

  it('marks what the chart lacks, the day’s own unit not counting as 比劫', () => {
    const present = (weighted: number[]) =>
      rankUseful(0, 'weak', weighted).order.map((o) => o.present);
    expect(present([1, 0, 0, 3, 0])).toEqual([false, false]); // no 印, no other 比劫
    expect(present([2, 3, 0, 0, 0])).toEqual([false, true]); // 食伤 weighs: 印 absent, 比劫 there
  });

  it('orders exactly the elements the fuyi module calls useful', () => {
    for (let i = 0; i < 60; i += 7) {
      const day = pillarFromIndex(i);
      const pillars = { year: day, month: pillarFromIndex((i * 7) % 60), day, hour: day };
      const ev = evaluate({ pillars, hourKnown: true }, DEFAULT_SELECTION);
      const fuyi = ev.results.fuyi?.value as FuyiValue;
      const order = rankUseful(day.stem, fuyi.lean, [1, 1, 1, 1, 1]).order;
      expect(order.map((o) => o.element).sort()).toEqual([...fuyi.useful].sort());
    }
  });
});
