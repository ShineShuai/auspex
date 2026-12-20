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
  tiaohouModule.run(
    {
      pillars: {
        year: { stem: 9, branch: 0 },
        month: { stem: 9, branch },
        day: { stem: dayStem, branch: 0 },
        hour: { stem: 9, branch: 0 },
      },
      hourKnown: true,
    } as never,
    { method, chartAware: false },
  )?.value as TiaohouValue | undefined;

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
  it('takes the table as the default, with the simple rule selectable', () => {
    expect(tiaohouModule.params.method).toMatchObject({ default: 'qiongtong' });
    expect(tiaohouModule.params.chartAware).toMatchObject({ default: false });
    expect(run(0, 2, 'seasonal')).toMatchObject({ needs: [], method: 'seasonal' });
    expect(run(0, 2, 'seasonal')?.classic.map(stemChar).join('')).toBe('丙癸');
  });

  it('asks for the element of the preferred stem with the table method', () => {
    expect(run(0, 2, 'qiongtong')?.needs).toEqual([1]); // 甲寅: 丙, fire
    expect(run(0, 4, 'qiongtong')?.needs).toEqual([3]); // 甲辰: 庚, metal (the edition agrees)
    expect(run(8, 6, 'qiongtong')?.needs).toEqual([4]); // 壬午: 癸, water
    expect(run(0, 8, 'qiongtong')?.needs).toEqual([1]); // 甲申: 丁, fire (settled by the full text)
    expect(run(0, 1, 'qiongtong')?.needs).toEqual([3]); // 甲丑: 庚, metal (the table said 丁)
    expect(run(5, 8, 'qiongtong')?.needs).toEqual([4]); // 己申: 癸, water (the table said 丙)
  });

  it('is silent in 6 of 12 months with the simple rule and in 3 of 120 cells with the table', () => {
    let simple = 0;
    let table = 0;
    for (let day = 0; day < 10; day++) {
      for (let branch = 0; branch < 12; branch++) {
        if (run(day, branch, 'seasonal')?.needs.length === 0) simple++;
        if (run(day, branch, 'qiongtong')?.needs.length === 0) table++;
      }
    }
    expect(simple).toBe(60); // 6 months for every day stem
    expect(table).toBe(3);
  });

  it('travels in a share link; a link without it, or with nonsense, gets the table', async () => {
    const chosen = normalizeSelection({
      ...DEFAULT_SELECTION,
      params: { tiaohou: { method: 'seasonal' } },
    });
    const token = await encodeShared({ v: 1, rules: DEFAULT_RULES, modules: chosen });
    const back = await decodeShared(token);
    expect(back?.modules?.params.tiaohou).toEqual({ method: 'seasonal' });
    const specs = tiaohouModule.params;
    expect(resolveParams(specs, undefined)).toEqual({ method: 'qiongtong', chartAware: false });
    expect(resolveParams(specs, { method: 'nonsense' })).toEqual({
      method: 'qiongtong',
      chartAware: false,
    });
  });
});

describe('调候 chart-aware option', () => {
  // 甲寅: the table's first stem is 丙 (stem 2). The hour pillar carries the stem under test.
  const chart = (
    hourStem: number,
    hourKnown: boolean,
    params: object,
    monthBranch = 2,
    dayStem = 0,
  ) =>
    tiaohouModule.run(
      {
        pillars: {
          year: { stem: 8, branch: 0 },
          month: { stem: 0, branch: monthBranch },
          day: { stem: dayStem, branch: 4 },
          hour: { stem: hourStem, branch: 0 },
        },
        hourKnown,
      } as never,
      { method: 'qiongtong', chartAware: false, ...params },
    );

  it('asks for the stem when the chart lacks it, as before', () => {
    expect(chart(4, true, { chartAware: true })?.value).toMatchObject({
      needs: [1],
      revealed: false,
    });
  });

  it('keeps asking when the option is off, even if the chart shows the stem', () => {
    expect(chart(2, true, {})?.value).toMatchObject({ needs: [1], revealed: true });
  });

  it('asks for nothing when the chart shows the first stem, and says why in the trace', () => {
    const out = chart(2, true, { chartAware: true });
    expect(out?.value).toMatchObject({ needs: [], revealed: true });
    expect(out?.trace[0]?.rule).toBe('tiaohou-qiongtong-revealed');
  });

  it('ignores the hour pillar when the hour is unknown', () => {
    expect(chart(2, false, { chartAware: true })?.value).toMatchObject({
      needs: [1],
      revealed: false,
    });
  });

  it('does not change the simple rule, and does not undo a dispute', () => {
    expect(chart(2, true, { method: 'seasonal', chartAware: true })?.value).toMatchObject({
      needs: [],
      method: 'seasonal',
    });
    // 丁亥 is disputed (first stem 甲, which the month stem shows): nothing is asked for either way
    const disputed = chart(3, true, { chartAware: true }, 11, 3);
    expect(disputed?.value).toMatchObject({ needs: [], revealed: true });
    expect(disputed?.trace[0]?.rule).toBe('tiaohou-qiongtong-disputed');
  });
});
