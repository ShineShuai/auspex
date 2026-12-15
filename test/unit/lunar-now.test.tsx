// @vitest-environment jsdom
import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LuckValue } from '../../src/engine/modules';
import { DEFAULT_SELECTION } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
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

// "Now" in the luck card. Chart: 2026-12-01 12:00 Beijing = 丙午 己亥 己酉 庚午, a man; the first luck pillar
// 庚子 starts on 2028-11-21 and the second, 辛丑, on 2038-11-21. The clock is pinned in each test. Owner: Dev A.
describe('luck card: where the chart stands now', () => {
  let root: HTMLElement;
  const pin = (iso: string) => vi.setSystemTime(new Date(iso));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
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

  const show = () => {
    const a = analysis.value;
    if (a.status !== 'ok') throw new Error(a.status);
    const ev = evaluateFor(a);
    const val = <R,>(id: string): R | null => (ev.results[id]?.value as R | undefined) ?? null;
    render(card.render({ a, ev, val }), root);
  };
  const text = (sel: string): string =>
    root.querySelector(sel)?.textContent?.replace(/\s+/g, ' ') ?? '';
  const localDay = (): string => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  it('a fortnight after birth: before the first luck pillar, the year, the month, no marks, nothing opened', () => {
    pin('2026-12-14T12:00:00Z');
    show();
    const now = text('.luck-now');
    expect(now).toContain(`Now · ${localDay()}`);
    expect(now).toContain('Before the first luck pillar: it starts on 2028-11-21.');
    expect(now).toContain('Age now: 1 (虚岁).');
    expect(now).toContain('丙午');
    expect(now).toMatch(/2026, from 立春 2026-02-0\d/);
    expect(now).toContain('庚子'); // the 子 month of a 丙 year
    expect(now).toMatch(/Major Snow \(大雪\) 2026-12-07 \d\d:\d\d/);
    expect(root.querySelectorAll('.luck .now-badge')).toHaveLength(0);
    expect(root.querySelectorAll('.luck details[open]')).toHaveLength(0);
  });

  it('inside the first luck pillar: it, the year and the month are marked, and their lists are open', () => {
    pin('2030-05-10T12:00:00Z');
    show();
    const now = text('.luck-now');
    expect(now).toMatch(/Luck pillar 庚子 2028-11-21 → 2038-11-21 · age now 5/);
    expect(now).toMatch(/Year 庚戌 2030, from 立春 2030-02-0\d/); // 庚 years: 寅 month 戊, 巳 month is 辛巳
    expect(now).toMatch(/Month 辛巳 Start of Summer \(立夏\) 2030-05-0\d/);
    expect(now).not.toContain('Against the luck pillar'); // 庚戌 and 庚子: no relation
    // marks: the period, the year, the month
    const first = root.querySelector('.luck > li');
    expect(first?.querySelector(':scope > .now-badge')).not.toBeNull();
    expect(root.querySelectorAll('.luck > li > .now-badge')).toHaveLength(1);
    const yearRow = [...root.querySelectorAll('ul.annual > li')].find((x) =>
      x.textContent?.trim().startsWith('2030'),
    );
    expect(yearRow?.querySelector(':scope > .now-badge')).not.toBeNull();
    const months = [...(yearRow?.querySelectorAll('ul.months > li') ?? [])];
    expect(months).toHaveLength(12);
    expect(months.map((m) => m.querySelector('.now-badge') !== null)).toEqual(
      months.map((_, i) => i === 3), // 巳 is the fourth month, from 立夏
    );
    // open: the period's annual list and that year's months, nothing else
    expect(root.querySelectorAll('.luck details[open]')).toHaveLength(2);
    expect(root.querySelectorAll('ul.months > li')).toHaveLength(12);
  });

  it('shows how the year meets the luck pillar in force: 戊申 against 庚子 (half combination of water)', () => {
    pin('2028-12-15T12:00:00Z');
    show();
    expect(text('.luck-now')).toMatch(/Year 戊申 2028, from 立春 2028-02-0\d/);
    expect(text('.luck-now')).toContain(
      'Against the luck pillar: Half combination (半合): luck branch → Water',
    );
  });

  it('the second pillar from 2038-11-21; after the last listed pillar a plain sentence', () => {
    pin('2038-11-21T12:00:00Z');
    show();
    expect(text('.luck-now')).toMatch(/Luck pillar 辛丑 2038-11-21 → 2048-11-21/);
    expect(root.querySelectorAll('.luck > li > .now-badge')).toHaveLength(1);
    expect(text('.luck > li:nth-child(2) > .now-badge')).toBe('now');
    render(null, root);
    modules.value = {
      ...DEFAULT_SELECTION,
      params: { ...DEFAULT_SELECTION.params, luck: { count: 3 } },
    };
    pin('2058-11-21T12:00:00Z');
    show();
    expect(text('.luck-now')).toContain(
      'Past the last listed luck pillar (it ended on 2058-11-21). Raise the number of pillars to see more.',
    );
    // the BaZi year now (2058) lies beyond the years the three listed pillars cover: nothing to mark
    expect(root.querySelectorAll('.luck .now-badge')).toHaveLength(0);
  });

  it("uses the viewer's own time zone to decide which day it is", () => {
    // 23:30 UTC on 2028-11-20 is already 2028-11-21 for a viewer at UTC+8: the luck pillar has started for them
    const zone = vi.spyOn(Date.prototype, 'getTimezoneOffset');
    pin('2028-11-20T23:30:00Z');
    zone.mockReturnValue(0);
    show();
    expect(text('.luck-now')).toContain('Now · 2028-11-20');
    expect(text('.luck-now')).toContain('Before the first luck pillar');
    render(null, root);
    zone.mockReturnValue(-480);
    show();
    expect(text('.luck-now')).toContain('Now · 2028-11-21');
    expect(text('.luck-now')).toMatch(/Luck pillar 庚子 2028-11-21/);
    zone.mockRestore();
  });

  it("the 立春 date of the year line is the oracle's", () => {
    pin('2030-05-10T12:00:00Z');
    show();
    const s = Solar.fromYmd(2030, 6, 15).getLunar().getJieQiTable().立春;
    const ymd = `${s?.getYear()}-${String(s?.getMonth()).padStart(2, '0')}-${String(s?.getDay()).padStart(2, '0')}`;
    expect(text('.luck-now')).toContain(`from 立春 ${ymd}`);
  });

  it('every luck pillar names the date it starts', () => {
    pin('2026-12-14T12:00:00Z');
    show();
    expect(
      [...root.querySelectorAll('.luck > li')]
        .slice(0, 3)
        .map((li) => li.textContent?.match(/from (\d{4}-\d\d-\d\d)/)?.[1]),
    ).toEqual(['2028-11-21', '2038-11-21', '2048-11-21']);
  });

  it('the Chinese interface', () => {
    pin('2030-05-10T12:00:00Z');
    lang.value = 'zh';
    show();
    const now = text('.luck-now');
    expect(now).toContain('此刻 ·');
    expect(now).toMatch(/大运 庚子 2028-11-21 → 2038-11-21 · 当前虚岁 5/);
    expect(now).toMatch(/流年 庚戌 2030 年，立春 2030-02-0\d 起/);
    expect(now).toMatch(/流月 辛巳 立夏 2030-05-0\d/);
    expect(text('.luck > li > .now-badge')).toBe('当前');
  });

  it('without natal pillars or without a clock the component shows no "now"', () => {
    const a = analysis.value;
    if (a.status !== 'ok') throw new Error(a.status);
    const v = evaluateFor(a).results.luck?.value as LuckValue | undefined;
    if (!v) throw new Error('no luck value');
    const p = a.result.pillars;
    render(<Luck v={v} />, root);
    expect(root.querySelector('.luck-now')).toBeNull();
    render(<Luck v={v} natal={[p.year, p.month, p.day, p.hour]} />, root);
    expect(root.querySelector('.luck-now')).toBeNull();
    render(<Luck v={v} now={{ ms: Date.now(), offsetMin: 0 }} />, root);
    expect(root.querySelector('.luck-now')).toBeNull();
  });
});
