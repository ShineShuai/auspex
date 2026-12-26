// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import type { FuyiValue } from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { relationKindName } from '../../src/i18n/glossary';
import {
  analysis,
  analyzeBirth,
  birth,
  DEFAULT_BIRTH,
  evaluateFor,
  modules,
  rules,
} from '../../src/ui/chartState';
import { compareMode, partner, partnerPick, removePartner } from '../../src/ui/compareState';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { collectShared } from '../../src/ui/share';
import { lang } from '../../src/ui/state';

// The partner view (合婚): the chart (born 2026-12-01 12:00 Beijing: 丙午 己亥 己酉 庚午) against a partner.
describe('partner view', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    compareMode.value = 'partner';
    removePartner();
  });

  const click = async (el: Element | null | undefined) => {
    await act(() => {
      if (el instanceof HTMLElement) el.click();
    });
  };
  const button = (text: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent === text);
  const setField = async (selector: string, value: string) => {
    const input = root.querySelector(selector);
    if (!(input instanceof HTMLInputElement)) throw new Error(`no input ${selector}`);
    await act(() => {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const setDate = (date: string) => setField('.partner-person input[type="date"]', date);
  const row = (label: string): HTMLTableRowElement => {
    const r = [...root.querySelectorAll('.partner-table tbody tr')].find(
      (tr) => tr.querySelector('th')?.textContent === label,
    );
    if (!(r instanceof HTMLTableRowElement)) throw new Error(`no row ${label}`);
    return r;
  };
  const cells = (label: string): string[] =>
    [...row(label).querySelectorAll('td')].map((td) => td.textContent ?? '');
  const text = (sel: string): string =>
    root.querySelector(sel)?.textContent?.replace(/\s+/g, ' ') ?? '';
  const partnerWith = async (date: string) => {
    await click(button('Add a partner'));
    await setDate(date);
  };

  it('drops 半合 when the relations setting is off', async () => {
    render(<ComparePage />, root);
    await partnerWith('1986-06-15'); // 寅 year against the chart's 午
    const half = relationKindName('en', 'half-combine');
    expect(root.textContent).toContain(half);
    const before = modules.value;
    await act(() => {
      modules.value = { ...before, params: { relations: { half: false } } };
    });
    expect(root.textContent).not.toContain(half);
    modules.value = before;
  });

  it('starts with an explanation and one button; no table until a valid date is entered', async () => {
    render(<ComparePage />, root);
    expect(root.textContent).toContain('not a verdict or a score');
    expect(root.textContent).toContain('never put into share links');
    expect(button('Add a partner')).toBeDefined();
    expect(root.querySelector('table')).toBeNull();
    await click(button('Add a partner'));
    expect(root.querySelector('fieldset.partner-person')).not.toBeNull();
    expect(root.textContent).toContain('Enter the date to see the chart.');
    expect(root.querySelector('table')).toBeNull();
  });

  it('with a date: both charts, the day masters, the zodiacs and the elements side by side', async () => {
    render(<ComparePage />, root);
    await partnerWith('1990-06-15'); // lunar-typescript: 庚午 壬午 辛亥, the hour unknown
    const head = [...root.querySelectorAll('.partner-table thead th')].map((th) => th.textContent);
    expect(head).toEqual([
      'Item',
      'You (the chart)',
      'Partner',
      'Together (all characters pooled)',
    ]);
    expect(cells('Year')[0]).toBe('丙午');
    expect(cells('Month')[0]).toBe('己亥');
    expect(cells('Day')[0]).toBe('己酉');
    expect(cells('Hour')[0]).toBe('庚午');
    expect(cells('Year')[1]).toBe('庚午');
    expect(cells('Month')[1]).toBe('壬午');
    expect(cells('Day')[1]).toBe('辛亥');
    expect(cells('Hour')[1]).toBe('–'); // unknown hour
    expect(cells('Zodiac by 立春 (BaZi year)')).toEqual(['Horse', 'Horse', '']);
    expect(cells('Day master')[0]).toBe('己 Earth');
    // every element column adds up to 100% (rounding aside)
    for (const col of [0, 1, 2]) {
      const sum = [0, 1, 2, 3, 4]
        .map((e) => ['Wood', 'Fire', 'Earth', 'Metal', 'Water'][e] as string)
        .reduce((n, name) => n + Number.parseFloat(cells(name)[col] ?? '0'), 0);
      expect(sum).toBeGreaterThan(97);
      expect(sum).toBeLessThan(103);
    }
  });

  it("the relations between the two charts are listed under the partner's pillars, once each", async () => {
    render(<ComparePage />, root);
    await partnerWith('1990-06-15'); // partner 庚午 壬午 辛亥 against the chart 丙午 己亥 己酉 庚午
    // the heading and the relations are two blocks of one item: read them with a space between
    const items = [...root.querySelectorAll('.partner-relations > li')].map((li) =>
      [...li.children].map((c) => c.textContent?.trim()).join(' '),
    );
    const self = relationKindName('en', 'self-punish');
    expect(items).toEqual([
      // 午 meets the chart's 午 twice (year, hour); 庚 relates to none of 丙 己 己 庚
      `Partner’s year pillar 庚午 ${self}: your year branch; ${self}: your hour branch`,
      // 壬 clashes 丙 (the chart's year stem); 午 as above
      `Partner’s month pillar 壬午 ${relationKindName('en', 'stem-clash')}: your year stem; ${self}: your year branch; ${self}: your hour branch`,
      // 辛 combines 丙 (water); 亥 meets the chart's 亥 (month branch)
      `Partner’s day pillar 辛亥 ${relationKindName('en', 'stem-combine')}: your year stem → Water; ${self}: your month branch`,
    ]);
  });

  it('the spouse palace is the relation between the two day branches only', async () => {
    render(<ComparePage />, root);
    const spouse = () =>
      [...root.querySelectorAll('h3')].find((x) => x.textContent?.includes('spouse palace'))
        ?.nextElementSibling?.textContent;
    await partnerWith('1990-06-15'); // 辛亥: 亥 has no relation to the chart's day branch 酉
    expect(spouse()).toBe('No relation between the two day branches.');
    await setDate('1990-06-20'); // 丙辰: 辰 and 酉 combine (metal)
    expect(spouse()).toBe(`${relationKindName('en', 'six-combine')}: your day branch → Metal`);
    await setDate('1990-06-19'); // 乙卯: 卯 and 酉 clash
    expect(spouse()).toBe(`${relationKindName('en', 'six-clash')}: your day branch`);
    await setDate('1990-06-25'); // 辛酉: 酉 meets 酉
    expect(spouse()).toBe(`${relationKindName('en', 'self-punish')}: your day branch`);
  });

  it("day masters as ten gods of each other, and each other's share of the useful elements", async () => {
    render(<ComparePage />, root);
    await partnerWith('1990-06-15'); // the chart's day master 己 (yin earth), the partner's 辛 (yin metal)
    // 己 makes 辛 (the same polarity): 食神 seen from 己; 己 makes 辛, so seen from 辛, 己 is its resource, 偏印
    expect(
      [...root.querySelectorAll('p')]
        .find((x) => x.textContent?.startsWith('Seen from your day master'))
        ?.textContent?.replace(/\s+/g, ' '),
    ).toMatch(
      /^Seen from your day master 己, the partner’s day master 辛 is 食神 .+\. Seen from the partner’s, yours is 偏印 /,
    );
    // the useful elements of each (扶抑), and the other's share of them, read back from the table
    const names = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];
    const useful = (a: ReturnType<typeof analyzeBirth>): number[] => {
      if (a.status !== 'ok') throw new Error(a.status);
      const v = evaluateFor(a).results.fuyi?.value as FuyiValue | undefined;
      if (!v) throw new Error('no fuyi value');
      return v.useful;
    };
    const list = (es: number[], column: number): string =>
      es.map((e) => `${names[e]} ${cells(names[e] as string)[column]}`).join(', ');
    const mine = useful(analysis.value);
    const theirs = useful(
      analyzeBirth(partner.value as NonNullable<typeof partner.value>, rules.value),
    );
    expect(mine.length).toBeGreaterThan(0);
    expect(theirs.length).toBeGreaterThan(0);
    expect(root.textContent).toContain(
      `The partner’s share of your useful elements: ${list(mine, 1)}`,
    );
    expect(root.textContent).toContain(
      `Your share of the partner’s useful elements: ${list(theirs, 0)}`,
    );
    expect(list(mine, 1)).not.toBe(list(mine, 0)); // the two columns differ, so the check can tell them apart
  });

  it('the partner form keeps its place (and focus) when the table appears or goes away', async () => {
    render(<ComparePage />, root);
    await click(button('Add a partner'));
    const form = root.querySelector('fieldset.partner-person');
    const input = root.querySelector('.partner-person input[type="date"]');
    await setDate('1990-06-15');
    expect(root.querySelector('table')).not.toBeNull();
    expect(root.querySelector('fieldset.partner-person')).toBe(form);
    expect(root.querySelector('.partner-person input[type="date"]')).toBe(input);
    await setDate('');
    expect(root.querySelector('table')).toBeNull();
    expect(root.querySelector('.partner-person input[type="date"]')).toBe(input);
  });

  it('a skipped clock time asks how to read it; the pick is used (New York, 2026-03-08 02:30)', async () => {
    render(<ComparePage />, root);
    await click(button('Add a partner'));
    await act(() => {
      partner.value = {
        ...(partner.value as NonNullable<typeof partner.value>),
        date: '2026-03-08',
        time: '02:30',
        hourKnown: true,
        placeId: 'custom',
        lon: -74,
        tz: 'America/New_York',
      };
    });
    expect(root.textContent).toContain('did not exist');
    expect(root.querySelector('table')).toBeNull();
    const radio = root.querySelector('.partner-person input[type="radio"]');
    await click(radio);
    expect(partnerPick.value).toBe(0);
    expect(root.querySelector('table')).not.toBeNull();
  });

  it('removing the partner removes the tables; nothing about the partner reaches a link', async () => {
    render(<ComparePage />, root);
    await partnerWith('1988-03-04');
    expect(JSON.stringify(collectShared({ includeBirth: true }))).not.toContain('1988');
    await click(
      [...root.querySelectorAll('.partner-person button')].find((b) => b.textContent === 'Remove'),
    );
    expect(partner.value).toBeNull();
    expect(root.querySelector('table')).toBeNull();
  });

  it('without a valid chart birth it says so', async () => {
    birth.value = { ...DEFAULT_BIRTH, date: '' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('Enter a valid birth on the Chart page first.');
  });

  it('the Chinese interface', async () => {
    lang.value = 'zh';
    render(<ComparePage />, root);
    expect(button('合婚')?.getAttribute('aria-pressed')).toBe('true');
    await click(button('添加对方'));
    await setDate('1990-06-15');
    expect(root.textContent).toContain('你（当前命盘）');
    expect(root.textContent).toContain('夫妻宫');
    expect(text('.partner-relations')).toContain('对方的年柱 庚午');
    expect(text('.partner-relations')).toContain('自刑');
    expect(text('.partner-relations')).toContain('你的年支');
  });
});
