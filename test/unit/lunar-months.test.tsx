// @vitest-environment jsdom
import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LuckValue } from '../../src/engine/modules';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { relationKindName } from '../../src/i18n/glossary';
import { card } from '../../src/ui/cards/luck';
import {
  analysis,
  birth,
  DEFAULT_BIRTH,
  evaluateFor,
  modules,
  rules,
} from '../../src/ui/chartState';
import { Luck } from '../../src/ui/components/Luck';
import { lang } from '../../src/ui/state';

// 流月 under each annual pillar, in the luck card. Chart: 2026-12-01 12:00 Beijing = 丙午 己亥 己酉 庚午,
// a man (forward); the first period is 庚子 2028-2037 and its first year 2028 is 戊申 (五虎遁: 戊 -> 甲寅 ...).
// Oracle for the instants: lunar-typescript's 节 table. Owner: Dev A.
describe('luck card: months of a year', () => {
  let root: HTMLElement;

  beforeEach(() => {
    // the card marks and opens what is in force today: pin the day (the chart is a baby before its first luck pillar)
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T12:00:00Z'));
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = { ...DEFAULT_BIRTH, gender: 'm' };
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** The luck card as the chart page renders it (it passes the natal pillars). */
  const show = () => {
    const a = analysis.value;
    if (a.status !== 'ok') throw new Error(a.status);
    const ev = evaluateFor(a);
    const val = <R,>(id: string): R | null => (ev.results[id]?.value as R | undefined) ?? null;
    render(card.render({ a, ev, val }), root);
  };
  const yearItem = (year: number): Element => {
    const li = [...root.querySelectorAll('ul.annual > li')].find((x) =>
      x.textContent?.trim().startsWith(String(year)),
    );
    if (!li) throw new Error(`no year ${year}`);
    return li;
  };
  const open = async (year: number): Promise<Element[]> => {
    const d = [...yearItem(year).children].find((c) => c.tagName === 'DETAILS');
    if (!(d instanceof HTMLDetailsElement)) throw new Error('no months section');
    await act(() => {
      d.open = true;
      d.dispatchEvent(new Event('toggle'));
    });
    return [...d.querySelectorAll('ul.months > li')];
  };

  it('builds nothing until a year is opened, then twelve rows for that year only', async () => {
    show();
    expect(root.querySelectorAll('ul.months > li')).toHaveLength(0);
    expect(
      [...root.querySelectorAll('summary')].filter((s) => s.textContent === 'Months (流月)'),
    ).toHaveLength(73); // 8 periods x 10 years = 2028-2107, of which 2028-2100 are in the table
    const rows = await open(2028);
    expect(rows).toHaveLength(12);
    expect(root.querySelectorAll('ul.months > li')).toHaveLength(12);
  });

  it('2028 (戊申): 甲寅 乙卯 丙辰 ... 乙丑, each with its 节 and the Beijing time', async () => {
    show();
    const rows = await open(2028);
    const pillars = rows.map((r) => r.querySelector('.cp')?.textContent ?? '');
    expect(pillars.join(' ')).toBe('甲寅 乙卯 丙辰 丁巳 戊午 己未 庚申 辛酉 壬戌 癸亥 甲子 乙丑');
    const table = Solar.fromYmd(2028, 6, 15).getLunar().getJieQiTable();
    const theirs = (key: string): number => {
      const s = table[key];
      if (!s) throw new Error(key);
      return Date.UTC(
        s.getYear(),
        s.getMonth() - 1,
        s.getDay(),
        s.getHour(),
        s.getMinute(),
        s.getSecond(),
      );
    };
    const minute = (ms: number): string =>
      new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
    for (const [i, key, name] of [
      [0, '立春', 'Start of Spring (立春)'],
      [6, '立秋', 'Start of Autumn (立秋)'],
      [10, '大雪', 'Major Snow (大雪)'],
    ] as const) {
      const text = rows[i]?.textContent ?? '';
      expect(text).toContain(name);
      // the table agrees with ours to 3 s: accept the minute on either side of that tolerance
      const ok = [theirs(key) - 3000, theirs(key) + 3000].map(minute);
      expect(
        ok.some((m) => text.includes(m)),
        `${key}: ${text} vs ${ok}`,
      ).toBe(true);
    }
    // the 丑 month opens in January of the next year
    expect(rows[11]?.textContent).toMatch(/Minor Cold \(小寒\) 2029-01-0\d /);
  });

  it('shows how a month meets the chart: 丙辰 six-combines the day branch 酉 (metal)', async () => {
    show();
    const rows = await open(2028);
    const line = rows[2]?.querySelector('.inter')?.textContent ?? '';
    expect(line).toBe(`${relationKindName('en', 'six-combine')}: Day branch → Metal`);
  });

  it('戊午 repeats 午 of the year and the hour (two self-punishments); with the hour unknown only the year', async () => {
    const selfPunish = `${relationKindName('en', 'self-punish')}`;
    show();
    let line = (await open(2028))[4]?.querySelector('.inter')?.textContent ?? '';
    expect(line.split('; ').sort()).toEqual([
      `${selfPunish}: Hour branch`,
      `${selfPunish}: Year branch`,
    ]);
    render(null, root);
    birth.value = { ...DEFAULT_BIRTH, gender: 'm', hourKnown: false };
    show();
    line = (await open(2028))[4]?.querySelector('.inter')?.textContent ?? '';
    expect(line).toBe(`${selfPunish}: Year branch`);
  });

  it('an unknown birth hour is said in a note (a block that wraps as a box), not in a tag', () => {
    birth.value = { ...DEFAULT_BIRTH, gender: 'm', hourKnown: false };
    show();
    expect(root.querySelector('p.note.warn')?.textContent).toContain('Birth hour unknown');
    expect(root.querySelector('.badge')).toBeNull();
    render(null, root);
    birth.value = { ...DEFAULT_BIRTH, gender: 'm' };
    show();
    expect(root.querySelector('.note')).toBeNull();
  });

  it('offers months only for years the solar-term table covers (up to 2100)', () => {
    // born 2090 with twelve periods: the annual list runs to about 2210
    birth.value = { ...DEFAULT_BIRTH, date: '2090-06-15', gender: 'm' };
    modules.value = {
      ...DEFAULT_SELECTION,
      params: { ...DEFAULT_SELECTION.params, luck: { count: 12 } },
    };
    show();
    const years = [...root.querySelectorAll('ul.annual > li')]
      .map((x) => Number.parseInt(x.textContent ?? '', 10))
      .filter((y) => y > 1000);
    expect(Math.max(...years)).toBeGreaterThan(2100);
    const withMonths = [...root.querySelectorAll('summary')].filter((x) =>
      x.textContent?.includes('流月'),
    );
    expect(withMonths).toHaveLength(years.filter((y) => y <= 2100).length);
  });

  it('the Chinese interface: 节 names and the note in Chinese', async () => {
    lang.value = 'zh';
    show();
    const rows = await open(2028);
    expect(rows[0]?.textContent).toMatch(/^立春 2028-02-0\d /);
    expect(root.querySelector('details > p.muted')?.textContent).toContain('北京时间');
  });

  it('the component used without natal pillars (as the tests of the other cards do) has no months', () => {
    const a = analysis.value;
    if (a.status !== 'ok') throw new Error(a.status);
    const v = evaluateFor(a).results.luck?.value as LuckValue | undefined;
    if (!v) throw new Error('no luck value');
    render(<Luck v={v} />, root);
    expect(root.querySelector('ul.annual')).not.toBeNull();
    expect(root.querySelector('ul.months')).toBeNull();
    expect(
      [...root.querySelectorAll('summary')].some((x) => x.textContent?.includes('流月')),
    ).toBe(false);
  });
});
