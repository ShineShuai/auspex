// @vitest-environment jsdom
import { Solar } from 'lunar-typescript';
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { birth, DEFAULT_BIRTH, rules } from '../../src/ui/chartState';
import {
  compareMode,
  parentPicks,
  parents,
  zodiacBasis,
} from '../../src/ui/components/CompareFamilyState';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { collectShared } from '../../src/ui/shareHooks';
import { lang } from '../../src/ui/state';

// The family view: child (the chart) and parents. Owner: Dev A.
describe('family view', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH; // 2026-12-01 12:00 Beijing: 丙午 year
    rules.value = DEFAULT_RULES;
    compareMode.value = 'family';
    parents.value = { father: null, mother: null };
    parentPicks.value = { father: undefined, mother: undefined };
    zodiacBasis.value = 'lichun';
  });

  const click = async (el: Element | null | undefined) => {
    await act(() => {
      if (el instanceof HTMLElement) el.click();
    });
  };
  const button = (text: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent === text);
  const person = (n: number): HTMLElement => {
    const el = root.querySelectorAll('.family-person')[n];
    if (!(el instanceof HTMLElement)) throw new Error(`no family-person ${n}`);
    return el;
  };
  const setDate = async (scope: HTMLElement, date: string) => {
    const input = scope.querySelector('input[type="date"]');
    if (!(input instanceof HTMLInputElement)) throw new Error('no date input');
    await act(() => {
      input.value = date;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
  };
  const row = (label: string): HTMLTableRowElement => {
    const r = [...root.querySelectorAll('tbody tr')].find(
      (tr) => tr.querySelector('th')?.textContent === label,
    );
    if (!(r instanceof HTMLTableRowElement)) throw new Error(`no row ${label}`);
    return r;
  };
  const cells = (label: string): string[] =>
    [...row(label).querySelectorAll('td')].map((td) => td.textContent ?? '');
  const addFatherWith = async (date: string) => {
    await click(button('Add the father'));
    await setDate(person(0), date);
  };

  it('starts with only the add buttons and the privacy note; no table', () => {
    render(<ComparePage />, root);
    expect(root.textContent).toContain('not put into share links and not stored');
    expect(button('Add the father')).toBeDefined();
    expect(button('Add the mother')).toBeDefined();
    expect(root.querySelector('table')).toBeNull();
  });

  it('the tabs switch between the time-rule comparison and the family view', async () => {
    compareMode.value = 'rules';
    render(<ComparePage />, root);
    expect(root.querySelector('.compare-rules')).not.toBeNull();
    await click(button('Family'));
    expect(root.querySelector('.compare-rules')).toBeNull();
    expect(button('Add the father')).toBeDefined();
    await click(button('Time rules'));
    expect(root.querySelector('.compare-rules')).not.toBeNull();
  });

  it('asks for the child first when the chart has no valid birth', () => {
    birth.value = { ...DEFAULT_BIRTH, date: '2024-02-30' };
    render(<ComparePage />, root);
    expect(root.textContent).toContain('Enter a valid birth for the child');
  });

  it('a parent without a date shows no chart; adding the date shows the table with the oracle pillars', async () => {
    render(<ComparePage />, root);
    await click(button('Add the father'));
    expect(root.textContent).toContain('Enter the date to see the chart.');
    expect(root.querySelector('table')).toBeNull();
    await setDate(person(0), '1988-03-04'); // hour unknown by default
    const o = Solar.fromYmdHms(1988, 3, 4, 12, 0, 0).getLunar().getEightChar();
    expect(cells('Year')[1]).toBe(o.getYear());
    expect(cells('Month')[1]).toBe(o.getMonth());
    expect(cells('Day')[1]).toBe(o.getDay());
    expect(cells('Hour')[1]).toBe('–'); // unknown hour: no hour pillar, nothing invented
    expect(root.querySelector('thead')?.textContent).toContain('Family (all characters pooled)');
  });

  it('the parent form is not rebuilt when the table appears or goes (the focused field keeps its element)', async () => {
    render(<ComparePage />, root);
    await click(button('Add the father'));
    const form = person(0);
    const dateInput = form.querySelector('input[type="date"]');
    await setDate(form, '1988-03-04');
    expect(root.querySelector('table')).not.toBeNull();
    expect(person(0)).toBe(form);
    expect(form.isConnected).toBe(true);
    expect(form.querySelector('input[type="date"]')).toBe(dateInput);
    await setDate(form, '');
    expect(root.querySelector('table')).toBeNull();
    expect(person(0)).toBe(form);
  });

  it('element shares: every column adds up to 100% (rounding aside) and the pooled column sits between the people', async () => {
    render(<ComparePage />, root);
    await addFatherWith('1988-03-04');
    const names = ['Wood', 'Fire', 'Earth', 'Metal', 'Water'];
    const table = names.map((n) => cells(n).map((c) => Number.parseInt(c, 10)));
    for (let col = 0; col < 3; col++) {
      const sum = table.reduce((n, r) => n + (r[col] ?? 0), 0);
      expect(Math.abs(sum - 100), `column ${col}`).toBeLessThanOrEqual(3);
    }
    for (const r of table) {
      const [child = 0, father = 0, pooled = 0] = r;
      expect(pooled).toBeGreaterThanOrEqual(Math.min(child, father) - 1);
      expect(pooled).toBeLessThanOrEqual(Math.max(child, father) + 1);
    }
  });

  it('zodiac: born between 立春 and 春节 the two readings differ and are flagged', async () => {
    render(<ComparePage />, root);
    await addFatherWith('2024-02-06');
    expect(cells('Zodiac by 立春 (BaZi year)')[1]).toBe('Dragon');
    expect(cells('Zodiac by 春节 (lunar year)')[1]).toBe('Rabbit');
    expect(row('Zodiac by 春节 (lunar year)').querySelectorAll('td')[1]?.className).toContain(
      'diff',
    );
    expect(root.textContent).toContain('The two zodiacs differ');
  });

  it('relations: child 马 (午) and a 子 father are in 六冲; the basis switch changes who relates to whom', async () => {
    render(<ComparePage />, root);
    await addFatherWith('2020-06-15'); // 庚子 year: 鼠
    expect(root.querySelector('.relations')?.textContent).toMatch(/子/);
    expect(root.querySelector('.relations')?.textContent).toMatch(/午/);
    expect(root.querySelector('.relations')?.textContent).toContain('child – father');
    // 2024-02-06: 龙 by 立春 (辰, no relation with 午), 兔 by 春节 (卯午相破)
    await setDate(person(0), '2024-02-06');
    expect(root.textContent).toContain('No relations between these branches.');
    const select = root.querySelector('select option[value="spring"]')?.parentElement;
    await act(() => {
      if (select instanceof HTMLSelectElement) {
        select.value = 'spring';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(root.querySelector('.relations')?.textContent).toMatch(/卯/);
  });

  it('三合: 申 father and 子 mother with a 辰 child make a water triad', async () => {
    birth.value = { ...DEFAULT_BIRTH, date: '2024-06-15' }; // 甲辰 (龙, 辰)
    render(<ComparePage />, root);
    await addFatherWith('2016-06-15'); // 丙申 (猴)
    await click(button('Add the mother'));
    await setDate(person(1), '2020-06-15'); // 庚子 (鼠)
    const items = [...root.querySelectorAll('.relations li')].map((li) => li.textContent ?? '');
    expect(items.some((x) => /child – father – mother/.test(x) && /Water|水/.test(x))).toBe(true);
  });

  it('a skipped clock time asks which reading is meant (the parent forms never guess)', async () => {
    render(<ComparePage />, root);
    await click(button('Add the father'));
    const scope = person(0);
    const known = scope.querySelector('input[type="checkbox"]'); // "Hour unknown"
    await act(() => {
      if (known instanceof HTMLElement) known.click();
    });
    const time = scope.querySelector('input[type="time"]');
    if (!(time instanceof HTMLInputElement)) throw new Error('no time input');
    await setDate(scope, '1986-05-04');
    await act(() => {
      time.value = '02:30';
      time.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(scope.textContent).toContain('did not exist');
    expect(root.querySelector('table')).toBeNull();
    await click(scope.querySelector('input[name="pick-father"]'));
    expect(root.querySelector('table')).not.toBeNull();
  });

  it('a parent can be entered in the lunar calendar', async () => {
    render(<ComparePage />, root);
    await addFatherWith('2024-02-10'); // 春节 2024
    const before = cells('Day')[1];
    const calendar = [...person(0).querySelectorAll('label')]
      .find((l) => l.textContent?.startsWith('Calendar'))
      ?.querySelector('select');
    await act(() => {
      if (calendar instanceof HTMLSelectElement) {
        calendar.value = 'lunar';
        calendar.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    expect(parents.value.father?.calendar).toBe('lunar');
    expect(parents.value.father?.date).toBe('2024-01-01');
    expect(cells('Day')[1]).toBe(before);
  });

  it('a parent can be removed, and nothing about them reaches a share link or storage', async () => {
    render(<ComparePage />, root);
    await addFatherWith('1988-03-04');
    const link = JSON.stringify(collectShared({ includeBirth: true }));
    expect(link).not.toContain('1988');
    expect(JSON.stringify({ ...localStorage })).not.toContain('1988');
    await click(
      [...root.querySelectorAll('.family-person button')].find((b) => b.textContent === 'Remove'),
    );
    expect(parents.value.father).toBeNull();
    expect(root.querySelector('table')).toBeNull();
  });

  it('Chinese interface', async () => {
    lang.value = 'zh';
    render(<ComparePage />, root);
    await click(button('添加父亲'));
    await setDate(person(0), '2024-02-06');
    expect(root.textContent).toContain('生肖（按立春，八字年）');
    const zodiac = [...root.querySelectorAll('tbody tr')].find((tr) =>
      tr.querySelector('th')?.textContent?.includes('按春节'),
    );
    expect(zodiac?.textContent).toContain('兔');
    expect(root.textContent).toContain('不会写入分享链接');
  });
});
