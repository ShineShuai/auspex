import { describe, expect, it } from 'vitest';
import numerology from '../../data/numerology81.json';
import { analyze, DEFAULT_RULES, DEFAULT_SELECTION, evaluate } from '../../src/engine';
import {
  buildNameContext,
  confidenceOf,
  createCharTable,
  FIT_DEFAULTS,
  grids,
  nameChartFrom,
  numberElement,
  parsePinyin,
  reduceNumber,
} from '../../src/engine/name';
import { tinyTable } from '../fixtures/chars-helpers';
import oracle from '../fixtures/chars-oracle.json';

describe('parsePinyin', () => {
  it.each([
    ['zhōng', 'zhong', 1],
    ['hé', 'he', 2],
    ['yǔ', 'yu', 3],
    ['mù', 'mu', 4],
    ['lǜ', 'lv', 4],
    ['nǚ', 'nv', 3],
    ['lǘ', 'lv', 2],
    ['ma', 'ma', 5],
    ['ń', 'n', 2],
    ['hé, hè', 'he', 2], // first reading
    ['qiǎnɡ', 'qiang', 3], // single-storey g in the source data
  ])('%s -> %s/%i', (py, base, tone) => {
    expect(parsePinyin(py)).toEqual({ base, tone });
  });

  it('rejects what is not pinyin', () => {
    expect(parsePinyin('')).toBeNull();
    expect(parsePinyin('  ')).toBeNull();
    expect(parsePinyin('a1')).toBeNull();
    expect(parsePinyin('字')).toBeNull();
  });
});

describe('char table', () => {
  const t = tinyTable(
    [
      { ch: '河', k: 9, p: 'hé', er: 4, et: 4 },
      { ch: '宸', k: 10, p: 'chén', et: 3 },
      { ch: '丁', k: 2, p: 'dīng', er: 2, et: 1 }, // radical and table disagree
      { ch: '甲', k: 5, p: 'jiǎ' }, // no element anywhere
    ],
    { 甲: 0 },
  );

  it('looks characters up and reports unknown ones as null', () => {
    expect(t.size).toBe(4);
    expect(t.get('河')).toMatchObject({
      kangxi: 9,
      pinyin: 'hé',
      elementRadical: 4,
      elementTable: 4,
      elementManual: null,
    });
    expect(t.get('字')).toBeNull();
    expect(t.element('字', 'auto')).toEqual({ element: null, source: null, contested: false });
  });

  it('auto: manual, then radical, then table; radical and table schemes are strict', () => {
    expect(t.element('河', 'auto')).toEqual({ element: 4, source: 'radical', contested: false });
    expect(t.element('宸', 'auto')).toEqual({ element: 3, source: 'table', contested: false });
    expect(t.element('宸', 'radical').element).toBeNull();
    expect(t.element('丁', 'auto')).toEqual({ element: 2, source: 'radical', contested: true });
    expect(t.element('丁', 'table')).toEqual({ element: 1, source: 'table', contested: true });
    expect(t.element('丁', 'radical').element).toBe(2);
  });

  it('a manual override wins in every scheme', () => {
    for (const scheme of ['auto', 'radical', 'table'] as const) {
      expect(t.element('甲', scheme)).toEqual({ element: 0, source: 'manual', contested: false });
    }
  });

  it('rejects a document whose columns do not match the characters', () => {
    expect(() =>
      createCharTable({
        c: 'ab',
        k: [1],
        m: [1, 1],
        r: [0, 0],
        p: ['a', 'b'],
        er: [-1, -1],
        et: [-1, -1],
      }),
    ).toThrow();
  });
});

describe('buildNameContext', () => {
  const t = tinyTable([{ ch: '李', k: 7, p: 'lǐ' }]);
  it('accepts one or two Han characters per part and records which are unknown', () => {
    const r = buildNameContext({ surname: '李', given: '沐宸' }, t, null);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ctx.chars.map((c) => [c.ch, c.role, c.record !== null])).toEqual([
        ['李', 'surname', true],
        ['沐', 'given', false],
        ['宸', 'given', false],
      ]);
    }
  });
  it.each([
    [{ surname: '', given: '宸' }, 'surname-length'],
    [{ surname: '欧阳修', given: '宸' }, 'surname-length'],
    [{ surname: '李', given: '' }, 'given-length'],
    [{ surname: '李', given: '一二三' }, 'given-length'],
    [{ surname: '李', given: 'ab' }, 'not-han'],
    [{ surname: '李', given: '宸1' }, 'not-han'],
  ])('rejects %j (%s)', (name, issue) => {
    const r = buildNameContext(name, t, null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issue).toBe(issue);
  });
});

describe('nameChartFrom', () => {
  it('builds the chart from the analysis module values', () => {
    const a = analyze(
      { date: '2024-06-15', time: '12:00', hourKnown: true, lon: 116.41, tz: 'Asia/Shanghai' },
      DEFAULT_RULES,
    );
    if (a.status !== 'ok') throw new Error('analysis failed');
    const ev = evaluate({ pillars: a.result.pillars, hourKnown: true }, DEFAULT_SELECTION);
    const val = <R>(id: string): R | null => (ev.results[id]?.value as R | undefined) ?? null;
    const chart = nameChartFrom(val);
    expect(chart).not.toBeNull();
    const fuyi = val<{ useful: number[]; avoid: number[]; score: number }>('fuyi');
    const tiaohou = val<{ needs: number[]; temperature: number }>('tiaohou');
    const tally = val<{ weighted: number[] }>('tally');
    const strength = val<{ edges: number[] }>('strength');
    expect(chart).toEqual({
      useful: fuyi?.useful,
      avoid: fuyi?.avoid,
      needs: tiaohou?.needs,
      classic: [4, 4], // the 穷通宝鉴 cell names two water stems
      weighted: tally?.weighted,
      score: fuyi?.score,
      temperature: tiaohou?.temperature,
      band: [strength?.edges[1], strength?.edges[2]],
    });
    expect(nameChartFrom(val, { agree: 0.75 })?.agree).toBe(0.75);
  });
  it("carries the user's strength edges to the confidence of 扶抑 (the name score)", () => {
    // 甲子 丙寅 戊辰 壬戌 with the month counted once: strength 46.25, a weak lean 3.75 from 50.
    const input = {
      hourKnown: true,
      pillars: {
        year: { stem: 0, branch: 0 },
        month: { stem: 2, branch: 2 },
        day: { stem: 4, branch: 4 },
        hour: { stem: 8, branch: 10 },
      },
    };
    const chartFor = (strength: Record<string, number>) => {
      const ev = evaluate(input, {
        enabled: ['fuyi', 'tiaohou'],
        params: { tally: { monthK: 1 }, strength },
      });
      const chart = nameChartFrom(
        <R>(id: string) => (ev.results[id]?.value as R | undefined) ?? null,
      );
      if (!chart) throw new Error('no chart');
      return chart;
    };
    const byDefault = chartFor({});
    expect(byDefault.band).toEqual([42, 58]);
    expect(confidenceOf(byDefault, FIT_DEFAULTS).a).toBeCloseTo(3.75 / 8, 9);
    const narrow = chartFor({ weakBelow: 46, strongAbove: 54 }); // fully sure 4 from 50
    expect(narrow.band).toEqual([46, 54]);
    expect(confidenceOf(narrow, FIT_DEFAULTS).a).toBeCloseTo(3.75 / 4, 9);
    const asymmetric = chartFor({ weakBelow: 36, strongAbove: 60 }); // the weak side decides: 14 from 50
    expect(confidenceOf(asymmetric, FIT_DEFAULTS).a).toBeCloseTo(3.75 / 14, 9);
    const none = chartFor({ weakBelow: 50 }); // the band starts at 50: no doubt at all
    expect(confidenceOf(none, FIT_DEFAULTS).a).toBe(1);
  });
  it('is null without any analysis value', () => {
    expect(nameChartFrom(() => null)).toBeNull();
  });
});

describe('五格 arithmetic (Kumasaki)', () => {
  it('worked examples for the four surname/given shapes', () => {
    // single surname 7, double given 11+12: 天 8, 人 18, 地 23, 外 12+1 = 13, 总 30
    expect(grids([7], [11, 12])).toEqual({ tian: 8, ren: 18, di: 23, wai: 13, zong: 30 });
    // single + single: 外 is the virtual 2
    expect(grids([7], [10])).toEqual({ tian: 8, ren: 17, di: 11, wai: 2, zong: 17 });
    // compound surname 4+12, single given 21: 天 16, 人 12+21, 地 21+1, 外 4+1, 总 37
    expect(grids([4, 12], [21])).toEqual({ tian: 16, ren: 33, di: 22, wai: 5, zong: 37 });
    // compound + double: 外 = first surname + last given
    expect(grids([7, 30], [7, 2])).toEqual({ tian: 37, ren: 37, di: 9, wai: 9, zong: 46 });
  });
  it('is undefined for shapes it does not handle', () => {
    expect(grids([], [5])).toBeNull();
    expect(grids([5], [])).toBeNull();
    expect(grids([1, 2, 3], [5])).toBeNull();
    expect(grids([1], [1, 2, 3])).toBeNull();
  });

  it(`agrees with the independent implementation on ${oracle.wuge.length} random cases`, () => {
    for (const c of oracle.wuge)
      expect(grids(c.surname, c.given), JSON.stringify(c)).toEqual(c.grids);
  });
});

describe('numerology lookups against the independent implementation', () => {
  const ELEMENT = ['木', '火', '土', '金', '水'];
  it('数理五行 by last digit, after reducing numbers above 81 by 80', () => {
    for (const c of oracle.numbers) {
      expect(ELEMENT[numberElement(reduceNumber(c.n))], String(c.n)).toBe(c.element);
    }
  });
  it('the 81 grades are indexed by the reduced number (n - 1)', () => {
    for (const c of oracle.numbers) {
      expect(numerology.shuli[reduceNumber(c.n) - 1], String(c.n)).toBe(c.level);
    }
  });
  it('the 三才 grade of three grid numbers', () => {
    for (const c of oracle.sancai) {
      const combo = [c.tian, c.ren, c.di]
        .map((n) => ELEMENT[numberElement(reduceNumber(n))])
        .join('');
      expect(combo).toBe(c.combo);
      expect(
        (numerology.sancai as Record<string, string>)[combo],
        `${c.tian}/${c.ren}/${c.di}`,
      ).toBe(c.level);
    }
  });
});
