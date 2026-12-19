// 调候: the 穷通宝鉴 table against quotations of the text, and the choice of method.
import { describe, expect, it } from 'vitest';
import data from '../../data/tiaohou.json';
import { stemChar } from '../../src/engine/ganzhi';
import { DEFAULT_SELECTION, normalizeSelection, resolveParams } from '../../src/engine/modules';
import { classicStems, type TiaohouValue, tiaohouModule } from '../../src/engine/modules/tiaohou';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { decodeShared, encodeShared } from '../../src/engine/share';

const STEMS = '甲乙丙丁戊己庚辛壬癸';
const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
const cell = (pillar: string): string =>
  classicStems(STEMS.indexOf(pillar[0] ?? ''), BRANCHES.indexOf(pillar[1] ?? ''))
    .map(stemChar)
    .join('');
const run = (dayStem: number, branch: number, method: 'seasonal' | 'qiongtong') =>
  tiaohouModule.run({ pillars: { day: { stem: dayStem }, month: { branch } } } as never, {
    method,
  })?.value as TiaohouValue | undefined;

describe('穷通宝鉴 table', () => {
  it('has for every day stem and month a list of distinct stems', () => {
    expect(data.classic.meta.reviewed).toBe(false);
    for (let stem = 0; stem < 10; stem++) {
      for (let branch = 0; branch < 12; branch++) {
        const stems = classicStems(stem, branch);
        expect(stems.length, `${stem}/${branch}`).toBeGreaterThan(0);
        expect(stems.every((s) => s >= 0)).toBe(true);
        expect(new Set(stems).size).toBe(stems.length);
      }
    }
  });

  // The text itself (甲, day stem of its first chapter).
  it.each([
    ['甲寅', '丙癸'], // 得丙癸逢
    ['甲辰', '庚'], // 先取庚金
    ['甲巳', '癸'], // 先癸後丁
    ['甲未', '丁'], // 丁退氣，先丁後庚
    ['甲酉', '丁'], // 丁火為先
  ])('%s starts with %s', (pillar, stems) => {
    expect(cell(pillar).startsWith(stems)).toBe(true);
  });

  it('counts its months from 寅, so 子 and 丑 come last', () => {
    expect(cell('甲子')).toBe(data.classic.stems.甲[10]);
    expect(cell('癸丑')).toBe(data.classic.stems.癸[11]);
  });
});

describe('调候 method', () => {
  it('keeps the seasonal rule as the default, with the table listed beside it', () => {
    expect(tiaohouModule.params.method).toMatchObject({ default: 'seasonal' });
    expect(run(0, 2, 'seasonal')).toMatchObject({ needs: [], method: 'seasonal' });
    expect(run(0, 2, 'seasonal')?.classic.map(stemChar).join('')).toBe('丙癸');
  });

  it('asks for the element of the preferred stem with the table method', () => {
    expect(run(0, 2, 'qiongtong')?.needs).toEqual([1]); // 甲寅: 丙, fire
    expect(run(0, 4, 'qiongtong')?.needs).toEqual([3]); // 甲辰: 庚, metal (the edition agrees)
    expect(run(8, 6, 'qiongtong')?.needs).toEqual([4]); // 壬午: 癸, water
  });

  it('travels in a share link, and an old link without it keeps the seasonal rule', async () => {
    const chosen = normalizeSelection({
      ...DEFAULT_SELECTION,
      params: { tiaohou: { method: 'qiongtong' } },
    });
    const token = await encodeShared({ v: 1, rules: DEFAULT_RULES, modules: chosen });
    const back = await decodeShared(token);
    expect(back?.modules?.params.tiaohou).toEqual({ method: 'qiongtong' });
    // An old link has no such option; an unknown value is no better. Both mean the seasonal rule.
    const specs = tiaohouModule.params;
    expect(resolveParams(specs, undefined)).toEqual({ method: 'seasonal' });
    expect(resolveParams(specs, { method: 'nonsense' })).toEqual({ method: 'seasonal' });
  });
});
