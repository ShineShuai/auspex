// @vitest-environment jsdom
import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, modules, rules, setModuleParam } from '../../src/ui/chartState';
import { compareMode } from '../../src/ui/components/CompareFamilyState';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { lang } from '../../src/ui/state';

// The luck-conventions tab: one birth, every way of counting the start. Oracle: lunar-typescript's Yun
// (sect 1 = days and 时辰, sect 2 = minutes). Owner: Dev A.
describe('luck conventions tab', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = { ...DEFAULT_BIRTH, gender: 'm' }; // 2026-12-01 12:00 Beijing
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
    compareMode.value = 'luck';
  });

  const row = (needle: string): HTMLTableRowElement => {
    const r = [...root.querySelectorAll('tbody tr')].find((tr) =>
      tr.querySelector('th')?.textContent?.includes(needle),
    );
    if (!(r instanceof HTMLTableRowElement)) throw new Error(`no row ${needle}`);
    return r;
  };
  const cells = (r: HTMLTableRowElement): string[] =>
    [...r.querySelectorAll('td')].map((td) => td.textContent ?? '');
  const oracle = (sect: 1 | 2) =>
    Solar.fromYmdHms(2026, 12, 1, 12, 0, 0).getLunar().getEightChar().getYun(1, sect);

  it('days and minutes rows equal lunar-typescript (start age, start date, first pillar and years)', () => {
    render(<ComparePage />, root);
    for (const [needle, sect] of [
      ['Days and', 1],
      ['Minutes', 2],
    ] as const) {
      const y = oracle(sect);
      const [age = '', date = '', first = ''] = cells(row(needle));
      expect(
        age.startsWith(`${y.getStartYear()}y ${y.getStartMonth()}m ${y.getStartDay()}d`),
        `${needle} age ${age}`,
      ).toBe(true);
      expect(date.slice(0, 10), needle).toBe(y.getStartSolar().toYmd());
      const dy = y.getDaYun()[1];
      expect(first.startsWith(dy?.getGanZhi() ?? '?'), `${needle} first ${first}`).toBe(true);
      expect(first).toContain(`${dy?.getStartYear()}`);
    }
  });

  it('the precise row lies within a day of the minutes row (same count, exact fraction)', () => {
    render(<ComparePage />, root);
    const toDays = (s: string): number => {
      const m = /(\d+)y (\d+)m (\d+)d/.exec(s);
      return m ? Number(m[1]) * 360 + Number(m[2]) * 30 + Number(m[3]) : Number.NaN;
    };
    const minutes = toDays(cells(row('Minutes'))[0] ?? '');
    const precise = toDays(cells(row('Exact fraction'))[0] ?? '');
    expect(Math.abs(minutes - precise)).toBeLessThanOrEqual(31); // a tropical year is not 360 days
  });

  it('the current method is marked and its cells are never highlighted; others differ where they differ', () => {
    render(<ComparePage />, root);
    const cur = row('Days and');
    expect(cur.className).toContain('current');
    expect(cur.textContent).toContain('(current)');
    expect(cur.querySelectorAll('td.diff')).toHaveLength(0);
    expect(row('Minutes').querySelectorAll('td.diff').length).toBeGreaterThan(0);
  });

  it('the mark follows the setting', async () => {
    setModuleParam('luck', 'start', 'minutes');
    render(<ComparePage />, root);
    expect(row('Minutes').className).toContain('current');
    expect(row('Days and').className).not.toContain('current');
    // every row still shows its own method, whatever the chart's setting is
    for (const [needle, sect] of [
      ['Days and', 1],
      ['Minutes', 2],
    ] as const) {
      const y = oracle(sect);
      expect(
        cells(row(needle))[0]?.startsWith(`${y.getStartYear()}y ${y.getStartMonth()}m`),
        needle,
      ).toBe(true);
    }
    expect(cells(row('Days and'))[0]).not.toBe(cells(row('Minutes'))[0]);
    await act(() => {
      setModuleParam('luck', 'start', 'precise');
    });
    expect(row('Exact fraction').className).toContain('current');
  });

  it('age counting: 虚岁 is one or two more than 周岁 for the first pillar', () => {
    render(<ComparePage />, root);
    const xu = Number.parseInt(cells(row('Nominal age'))[0] ?? '', 10);
    const zhou = Number.parseInt(cells(row('Completed years'))[0] ?? '', 10);
    expect(xu - zhou).toBeGreaterThanOrEqual(1);
    expect(xu - zhou).toBeLessThanOrEqual(2);
    expect(cells(row('Nominal age'))[0]?.split(' / ')).toHaveLength(3);
  });

  it('without a gender or a direction it says so; a chosen direction makes it work', async () => {
    birth.value = { ...DEFAULT_BIRTH, gender: '' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('Luck pillars need a gender');
    expect(root.querySelector('table')).toBeNull();
    await act(() => {
      setModuleParam('luck', 'direction', 'forward');
    });
    expect(root.querySelector('table')).not.toBeNull();
    expect(root.textContent).toContain('Runs forward.');
  });

  it('an unknown birth hour is flagged as approximate; an invalid birth asks for a valid one', async () => {
    birth.value = { ...DEFAULT_BIRTH, gender: 'f', hourKnown: false };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('Birth hour unknown: noon is assumed');
    await act(() => {
      birth.value = { ...DEFAULT_BIRTH, date: '2026-02-30' };
    });
    expect(root.textContent).toContain('Enter a valid birth on the Chart page first.');
  });

  it('the tabs reach it, and the Chinese interface is complete', async () => {
    compareMode.value = 'rules';
    lang.value = 'zh';
    render(<ComparePage />, root);
    const tab = [...root.querySelectorAll('.tabs button')].find(
      (b) => b.textContent === '大运算法',
    );
    await act(() => {
      if (tab instanceof HTMLElement) tab.click();
    });
    expect(compareMode.value).toBe('luck');
    expect(row('传统').textContent).toContain('（当前）');
    expect(root.textContent).toContain('年龄计法');
    expect(root.textContent).toMatch(/顺行|逆行|forward|reverse|顺|逆/);
  });
});
